// Whether the app is installed on this device, and how it can be.
// Chrome, Edge and Android browsers hand out an event that opens their own
// install prompt. Safari has none: there the way is its Share menu, in words.

type InstallPromptEvent = Event & {
  prompt: () => Promise<unknown>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

export type InstallState = {
  /** Running as the installed app, or installed from this browser. */
  installed: boolean;
  /** The visitor chose to carry on in the browser, this time: it isn't kept. */
  skipped: boolean;
  /** "prompt": the browser's own prompt can be opened. Otherwise the steps are shown. */
  how: "prompt" | "ios" | "manual";
};

const INSTALLED_KEY = "n-exp:installed";

const listeners = new Set<() => void>();
let promptEvent: InstallPromptEvent | null = null;
// Rebuilt on each change only: `useSyncExternalStore` needs the same object back.
let state: InstallState | undefined;

function read(key: string): boolean {
  try {
    return localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}

function write(key: string, value: boolean): void {
  try {
    if (value) localStorage.setItem(key, "1");
    else localStorage.removeItem(key);
  } catch {
    // Storage is blocked: the choice lasts as long as the page.
  }
}

function standalone(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    // iOS, which has its own word for it.
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isIos(): boolean {
  // An iPad says it is a Mac, but a Mac has no touch screen.
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

let skipped = false;
let installed = false;

function changed(): void {
  state = undefined;
  listeners.forEach((listener) => listener());
}

if (typeof window !== "undefined") {
  installed = read(INSTALLED_KEY);
  // Where the browser and the installed app share their storage, opening the
  // app tells the browser it is installed.
  if (standalone()) write(INSTALLED_KEY, true);

  // Listened for as the code loads: the event comes once, often before React is up.
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault(); // no banner of the browser's own: the app's button opens it
    promptEvent = event as InstallPromptEvent;
    // The browser only offers what isn't installed: it was uninstalled since.
    installed = false;
    write(INSTALLED_KEY, false);
    changed();
  });
  window.addEventListener("appinstalled", () => {
    promptEvent = null;
    installed = true;
    write(INSTALLED_KEY, true);
    changed();
  });
  window.matchMedia("(display-mode: standalone)").addEventListener("change", changed);
}

export function getInstallState(): InstallState {
  state ??= {
    installed: installed || standalone(),
    skipped,
    how: promptEvent ? "prompt" : isIos() ? "ios" : "manual",
  };
  return state;
}

export function subscribeToInstall(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Carry on in the browser, for this visit. Not kept: signed out, the install
 * screen is back each time the app is opened.
 */
export function skipInstall(): void {
  skipped = true;
  changed();
}

/**
 * Opens the browser's install prompt. False when this browser has none to
 * open: the steps to install by hand are shown instead.
 */
export async function promptInstall(): Promise<boolean> {
  const event = promptEvent;
  if (!event) return false;
  // An event opens its prompt once. Turned down, the browser sends another later.
  promptEvent = null;
  await event.prompt();
  await event.userChoice.catch(() => null);
  changed();
  return true;
}
