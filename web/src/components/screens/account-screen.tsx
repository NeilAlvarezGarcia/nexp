"use client";

import { useState, useSyncExternalStore } from "react";
import { api } from "@/lib/api";
import { emailOf, setSession } from "@/lib/auth/session";
import { eraseLocalData, store, subscribeToSyncStatus, syncPending } from "@/lib/data";
import { useLoad } from "@/lib/use-load";
import { signOut, useAuth } from "../auth";
import { Modal, useNotify } from "../dialog";
import { useT } from "../i18n";
import { InstallCard } from "../install";
import { ErrorNote, Loading, MoneyInput, Screen, useAction } from "../ui";
import { PasswordField, useAuthAction } from "./auth-screens";

/** Mounted each time the pop-up opens, so it always starts from the saved choice. */
function BudgetForm({
  saved,
  onSaved,
  onCancel,
}: {
  saved: number | null;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const t = useT();
  const [fixed, setFixed] = useState(saved !== null);
  const [budget, setBudget] = useState<number | null>(saved);
  const { run, error, busy } = useAction();

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (await run(() => store.setFixedBudget(fixed ? (budget ?? 0) : null))) onSaved();
  }

  const choice = (value: boolean, title: string, hint: string) => (
    <label className="choice">
      <input
        type="radio"
        name="budget-mode"
        checked={fixed === value}
        onChange={() => setFixed(value)}
      />
      <span>
        <span className="title">{title}</span>
        <span className="hint">{hint}</span>
      </span>
    </label>
  );

  return (
    <form className="form" onSubmit={submit}>
      <div className="choices" role="radiogroup" aria-label={t.account.budget}>
        {choice(true, t.account.budgetFixed, t.account.budgetFixedHint)}
        {choice(false, t.account.budgetVaries, t.account.budgetVariesHint)}
      </div>
      {fixed && (
        <div className="field">
          <label htmlFor="fixed-budget">{t.account.budgetEachMonth}</label>
          <MoneyInput id="fixed-budget" value={budget} onChange={setBudget} />
          <span className="hint">{t.account.budgetApplies}</span>
        </div>
      )}
      <ErrorNote message={error} />
      <div className="modal-foot">
        <button type="button" className="btn ghost" onClick={onCancel}>
          {t.cancel}
        </button>
        <button className="btn primary" disabled={busy || (fixed && budget === null)}>
          {t.save}
        </button>
      </div>
    </form>
  );
}

/** Whether every month gets the same budget, or each one is asked for its own. */
function BudgetCard() {
  const t = useT();
  const [editing, setEditing] = useState(false);
  const { data, error, reload } = useLoad("fixed-budget", async () => ({
    fixedBudget: await store.getFixedBudget(),
  }));
  const fixedBudget = data?.fixedBudget ?? null;
  return (
    <section className="card" aria-labelledby="account-budget">
      <div className="card-head">
        <h2 id="account-budget">{t.account.budget}</h2>
      </div>
      <div className="card-body beside">
        <ErrorNote message={error} />
        {data && (
          <>
            <span className="grow">
              <span className="current num">
                {fixedBudget === null
                  ? t.account.budgetVaries
                  : `${t.account.budgetFixed} · ${t.money(fixedBudget)}`}
              </span>
              <span className="hint">
                {fixedBudget === null ? t.account.budgetVariesHint : t.account.budgetFixedHint}
              </span>
            </span>
            <button type="button" className="btn" onClick={() => setEditing(true)}>
              {t.account.change}
            </button>
          </>
        )}
      </div>
      <Modal open={editing} title={t.account.budget} onClose={() => setEditing(false)}>
        <BudgetForm
          saved={fixedBudget}
          onCancel={() => setEditing(false)}
          onSaved={() => {
            setEditing(false);
            reload();
          }}
        />
      </Modal>
    </section>
  );
}

/** Mounted each time the pop-up opens, so the passwords are never left in it. */
function PasswordForm({ onSaved, onCancel }: { onSaved: () => void; onCancel: () => void }) {
  const t = useT();
  const [currentPassword, setCurrentPassword] = useState("");
  const [password, setPassword] = useState("");
  const { run, error, busy } = useAuthAction();

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const done = await run(() =>
      api("/auth/change-password", { method: "POST", body: { currentPassword, password } }),
    );
    if (done) onSaved();
  }

  return (
    <form className="form" onSubmit={submit}>
      <PasswordField
        id="account-current-password"
        label={t.account.currentPassword}
        value={currentPassword}
        onChange={setCurrentPassword}
      />
      <PasswordField
        id="account-new-password"
        label={t.auth.newPassword}
        value={password}
        onChange={setPassword}
        isNew
      />
      <ErrorNote message={error} />
      <div className="modal-foot">
        <button type="button" className="btn ghost" onClick={onCancel}>
          {t.cancel}
        </button>
        <button className="btn primary" disabled={busy}>
          {t.auth.savePassword}
        </button>
      </div>
    </form>
  );
}

/** Mounted each time the pop-up opens, so the password is never left in it. */
function DeleteForm({ email, onCancel }: { email: string; onCancel: () => void }) {
  const t = useT();
  const [password, setPassword] = useState("");
  const { run, error, busy } = useAuthAction();

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const done = await run(() =>
      api("/auth/delete-account", { method: "POST", body: { password } }),
    );
    if (!done) return;
    eraseLocalData();
    // Signed out, AuthGate leads to sign-in.
    setSession(null);
  }

  return (
    <form className="form" onSubmit={submit}>
      <p>{t.account.deleteWarning(email)}</p>
      <PasswordField
        id="account-delete-password"
        label={t.account.deleteConfirm}
        value={password}
        onChange={setPassword}
      />
      <ErrorNote message={error} />
      <div className="modal-foot">
        <button type="button" className="btn ghost" onClick={onCancel}>
          {t.cancel}
        </button>
        <button className="btn danger" disabled={busy}>
          {t.account.delete}
        </button>
      </div>
    </form>
  );
}

/** Who is signed in, and what they can do about it: sign out, change password, leave for good. */
export function AccountScreen() {
  const t = useT();
  const auth = useAuth();
  const [signingOut, setSigningOut] = useState(false);
  const [changing, setChanging] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const notify = useNotify();
  // Whether this device has changes the account doesn't have yet.
  const pending = useSyncExternalStore(subscribeToSyncStatus, syncPending, () => false);

  // Without sign-in there is no account, only this browser's settings.
  if (auth.status === "off") {
    return (
      <Screen title={t.nav.account}>
        <InstallCard />
        <BudgetCard />
      </Screen>
    );
  }
  // Signed out, AuthGate is already on its way to sign-in.
  if (auth.status !== "signedIn") return <Loading />;

  const email = emailOf(auth.session) ?? "";

  return (
    <Screen title={t.nav.account}>
      <InstallCard />

      <section className="card">
        <div className="card-body profile-card">
          <span className="avatar" aria-hidden>
            {email.charAt(0).toUpperCase() || "?"}
          </span>
          <span className="grow">
            <span className="title">{email}</span>
            <span className="sub">{t.account.signedIn}</span>
          </span>
        </div>
        <div className="card-foot beside">
          <span className="hint" role="status">
            {pending ? t.account.syncPending : t.account.synced}
          </span>
          <button
            type="button"
            className="btn"
            disabled={signingOut}
            onClick={() => {
              setSigningOut(true);
              void signOut();
            }}
          >
            {t.auth.signOut}
          </button>
        </div>
      </section>

      <BudgetCard />

      <section className="card" aria-labelledby="account-password">
        <div className="card-head">
          <h2 id="account-password">{t.account.changePassword}</h2>
        </div>
        <div className="card-body beside">
          <span className="hint">{t.auth.newPasswordSubtitle}</span>
          <button type="button" className="btn" onClick={() => setChanging(true)}>
            {t.account.changePassword}
          </button>
        </div>
      </section>

      <section className="card" aria-labelledby="account-delete">
        <div className="card-head">
          <h2 id="account-delete">{t.account.delete}</h2>
        </div>
        <div className="card-body beside">
          <span className="hint">{t.account.deleteHint}</span>
          <button type="button" className="btn danger-outline" onClick={() => setDeleting(true)}>
            {t.account.delete}
          </button>
        </div>
      </section>

      <Modal open={changing} title={t.account.changePassword} onClose={() => setChanging(false)}>
        <PasswordForm
          onCancel={() => setChanging(false)}
          onSaved={() => {
            setChanging(false);
            void notify({ title: t.auth.passwordSaved });
          }}
        />
      </Modal>
      <Modal open={deleting} title={t.account.deleteQuestion} onClose={() => setDeleting(false)}>
        <DeleteForm email={email} onCancel={() => setDeleting(false)} />
      </Modal>
    </Screen>
  );
}
