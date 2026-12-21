"use client";

import {
  createContext,
  Suspense,
  useContext,
  useEffect,
  useEffectEvent,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { usePath, useT } from "./i18n";

/**
 * A pop-up over the page. Built on <dialog>, so focus stays inside it, Escape
 * closes it, and the page behind can't be used while it is open.
 */
export function Modal({
  open,
  title,
  onClose,
  footer,
  children,
}: {
  open: boolean;
  title: string;
  /** Escape, a click outside, or a button in `footer` asking to close. */
  onClose: () => void;
  /** The buttons, right-aligned. */
  footer?: React.ReactNode;
  children?: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  // Leaving a page hides it rather than unmounting it, and a hidden page keeps
  // its state. Close on the way out, or the pop-up is back on return.
  const closeOnLeave = useEffectEvent(() => {
    if (open) onClose();
  });
  useLayoutEffect(() => {
    const dialog = ref.current;
    return () => {
      if (dialog?.open) dialog.close();
      closeOnLeave();
    };
  }, []);

  return (
    <dialog
      ref={ref}
      className="modal"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault(); // stay in step with `open` instead of closing by itself
        onClose();
      }}
      onClick={(event) => {
        // The dialog element itself is only hit on its backdrop.
        if (event.target === ref.current) onClose();
      }}
    >
      {open && (
        <div className="modal-in">
          <h2 id={titleId}>{title}</h2>
          {children && <div className="modal-body">{children}</div>}
          {footer && <div className="modal-foot">{footer}</div>}
        </div>
      )}
    </dialog>
  );
}

export type ConfirmOptions = {
  title: string;
  message?: React.ReactNode;
  /** The verb on the confirming button, e.g. "Delete". */
  confirmLabel: string;
  cancelLabel?: string;
};

export type NoticeOptions = {
  title: string;
  message?: React.ReactNode;
  okLabel?: string;
};

type Confirm = (options: ConfirmOptions) => Promise<boolean>;
type Notify = (options: NoticeOptions) => Promise<void>;

const ConfirmContext = createContext<{ confirm: Confirm; notify: Notify } | null>(null);

function usePopups() {
  const popups = useContext(ConfirmContext);
  if (!popups) throw new Error("Pop-ups need a <ConfirmProvider> above them");
  return popups;
}

/**
 * Asks the user to confirm in a pop-up and resolves to their answer:
 * `if (await confirm({ title: "Delete it?", confirmLabel: "Delete" })) ...`
 */
export function useConfirm(): Confirm {
  return usePopups().confirm;
}

/**
 * Tells the user something in a pop-up with a single button, and resolves
 * once they dismiss it: `await notify({ title: "Food is over budget" })`
 */
export function useNotify(): Notify {
  return usePopups().notify;
}

/**
 * Runs `onLeave` when the path changes. The confirm pop-up sits above the
 * pages, so it isn't hidden with the one that asked.
 */
function OnPathChange({ onLeave }: { onLeave: () => void }) {
  const path = usePath();
  const leave = useEffectEvent(onLeave);
  useLayoutEffect(() => () => leave(), [path]);
  return null;
}

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const t = useT();
  const [request, setRequest] = useState<{
    title: string;
    message?: React.ReactNode;
    confirmLabel: string;
    /** Absent for a notice, which has nothing to cancel. */
    cancelLabel?: string;
    resolve: (confirmed: boolean) => void;
  } | null>(null);

  const popups = useMemo(
    () => ({
      confirm: (options: ConfirmOptions) =>
        new Promise<boolean>((resolve) =>
          setRequest({ ...options, cancelLabel: options.cancelLabel ?? t.cancel, resolve }),
        ),
      notify: ({ title, message, okLabel }: NoticeOptions) =>
        new Promise<void>((resolve) =>
          setRequest({ title, message, confirmLabel: okLabel ?? t.gotIt, resolve: () => resolve() }),
        ),
    }),
    [t],
  );

  function answer(confirmed: boolean) {
    request?.resolve(confirmed);
    setRequest(null);
  }

  return (
    <ConfirmContext value={popups}>
      {children}
      {/* The path of a dynamic route isn't known while prerendering. */}
      <Suspense fallback={null}>
        <OnPathChange onLeave={() => answer(false)} />
      </Suspense>
      <Modal
        open={request !== null}
        title={request?.title ?? ""}
        onClose={() => answer(false)}
        footer={
          <>
            {request?.cancelLabel && (
              <button type="button" className="btn ghost" onClick={() => answer(false)}>
                {request.cancelLabel}
              </button>
            )}
            <button type="button" className="btn primary" onClick={() => answer(true)}>
              {request?.confirmLabel}
            </button>
          </>
        }
      >
        {request?.message}
      </Modal>
    </ConfirmContext>
  );
}
