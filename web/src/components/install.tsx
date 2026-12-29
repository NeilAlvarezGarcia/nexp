"use client";

import Image from "next/image";
import { useState, useSyncExternalStore } from "react";
import {
  getInstallState,
  promptInstall,
  skipInstall,
  subscribeToInstall,
  type InstallState,
} from "@/lib/install";
import { Modal } from "./dialog";
import { useT } from "./i18n";
import { DownloadIcon, ShareIcon } from "./icons";
import { Screen } from "./ui";

/** How the app can be installed here. Null while prerendering and hydrating: it is this browser's. */
export function useInstall(): InstallState | null {
  return useSyncExternalStore(subscribeToInstall, getInstallState, () => null);
}

/**
 * Installs the app: with the browser's own prompt where it has one, and with
 * the steps to do it by hand where it doesn't (Safari, Firefox). iOS lets a
 * page open neither Add to Home Screen nor the share menu that has it (the one
 * `navigator.share()` opens leaves it out), so the steps are all there is.
 */
function InstallButton({ className }: { className: string }) {
  const t = useT();
  const install = useInstall();
  const [explaining, setExplaining] = useState(false);
  const [busy, setBusy] = useState(false);

  async function start() {
    setBusy(true);
    try {
      if (!(await promptInstall())) setExplaining(true);
    } catch {
      setExplaining(true);
    } finally {
      setBusy(false);
    }
  }

  const steps = install?.how === "ios" ? t.install.iosSteps : t.install.manualSteps;
  return (
    <>
      <button type="button" className={className} disabled={busy} onClick={() => void start()}>
        <DownloadIcon size={18} />
        {t.install.install}
      </button>
      <Modal
        open={explaining}
        title={t.install.howTitle}
        onClose={() => setExplaining(false)}
        footer={
          <button type="button" className="btn primary" onClick={() => setExplaining(false)}>
            {t.gotIt}
          </button>
        }
      >
        <ol className="steps">
          {steps.map((step) => (
            <li key={step}>
              {/* "{share}" in a step is where the Share button is drawn. */}
              {step.split("{share}").map((text, index) => (
                <span key={index}>
                  {index > 0 && <ShareIcon size={18} />}
                  {text}
                </span>
              ))}
            </li>
          ))}
        </ol>
      </Modal>
    </>
  );
}

/** What a visitor in the browser sees first: install the app, or carry on here. */
export function InstallScreen() {
  const t = useT();
  return (
    <Screen title={t.install.title} subtitle={t.install.subtitle}>
      <section className="card auth-card">
        <div className="card-body form install-card">
          <Image src="/icons/icon-192.png" alt="" width={72} height={72} unoptimized />
          <InstallButton className="btn primary block" />
          <button type="button" className="btn ghost block" onClick={skipInstall}>
            {t.install.continueWeb}
          </button>
        </div>
      </section>
    </Screen>
  );
}

/** The same button at the top of the account page, for as long as the app isn't installed. */
export function InstallCard() {
  const t = useT();
  const install = useInstall();
  if (!install || install.installed) return null;
  return (
    <section className="card" aria-labelledby="account-install">
      <div className="card-head">
        <h2 id="account-install">{t.install.cardTitle}</h2>
      </div>
      <div className="card-body form install-offer">
        <p className="hint">{t.install.hint}</p>
        <InstallButton className="btn primary block" />
      </div>
    </section>
  );
}
