"use client";

import Link from "next/link";
import { useState } from "react";
import { api, ApiError } from "@/lib/api";
import { setSession, type Session } from "@/lib/auth/session";
import type { Translations } from "@/lib/i18n";
import { useAuth, useLinkRefused } from "../auth";
import { useT } from "../i18n";
import { EyeIcon, EyeOffIcon } from "../icons";
import { ErrorNote, Loading, Screen } from "../ui";

/** The API answers in English: the errors people actually hit are translated by their code. */
function messageOf(error: unknown, t: Translations): string {
  // The API couldn't be reached at all.
  if (!(error instanceof ApiError)) return t.auth.errors.network;
  const known: Record<string, string> = {
    invalid_credentials: t.auth.errors.invalidCredentials,
    email_not_confirmed: t.auth.errors.emailNotConfirmed,
    user_already_exists: t.auth.errors.userExists,
    email_exists: t.auth.errors.userExists,
    weak_password: t.auth.errors.weakPassword,
    same_password: t.auth.errors.samePassword,
    wrong_password: t.auth.errors.wrongPassword,
    over_email_send_rate_limit: t.auth.errors.tooManyRequests,
    over_request_rate_limit: t.auth.errors.tooManyRequests,
    email_address_invalid: t.auth.errors.invalidEmail,
    validation_failed: t.auth.errors.invalidEmail,
  };
  if (error.code && known[error.code]) return known[error.code];
  if (error.status === 429) return t.auth.errors.tooManyRequests;
  // The API's own check of the form: only the email can fail it.
  if (error.status === 400 && !error.code) return t.auth.errors.invalidEmail;
  return error.message || t.somethingWrong;
}

/** Runs an API call from a form and keeps its error, translated, for display. */
export function useAuthAction() {
  const t = useT();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function run(action: () => Promise<unknown>): Promise<boolean> {
    setBusy(true);
    setError(null);
    try {
      await action();
      return true;
    } catch (e) {
      setError(messageOf(e, t));
      return false;
    } finally {
      setBusy(false);
    }
  }
  return { run, error, busy };
}

function AuthCard({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  const t = useT();
  const { status } = useAuth();
  return (
    <Screen title={title} subtitle={subtitle}>
      <section className="card auth-card">
        <div className="card-body">
          {status === "off" ? <ErrorNote message={t.auth.notConfigured} /> : children}
        </div>
      </section>
    </Screen>
  );
}

function EmailField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const t = useT();
  return (
    <div className="field">
      <label htmlFor="auth-email">{t.auth.email}</label>
      <input
        id="auth-email"
        className="input"
        type="email"
        autoComplete="email"
        inputMode="email"
        autoCapitalize="none"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required
      />
    </div>
  );
}

const PASSWORD_MIN = 8;

export function PasswordField({
  value,
  onChange,
  isNew = false,
  label,
  id = "auth-password",
}: {
  /** Needed when a screen has more than one. */
  id?: string;
  value: string;
  onChange: (value: string) => void;
  /** A password being chosen: it has a minimum length, and password managers save it. */
  isNew?: boolean;
  label?: string;
}) {
  const t = useT();
  const [visible, setVisible] = useState(false);
  return (
    <div className="field">
      <label htmlFor={id}>{label ?? t.auth.password}</label>
      <div className="password-input">
        <input
          id={id}
          className="input"
          type={visible ? "text" : "password"}
          autoComplete={isNew ? "new-password" : "current-password"}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          minLength={isNew ? PASSWORD_MIN : undefined}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          required
        />
        <button
          type="button"
          className="btn ghost icon-only"
          aria-label={visible ? t.auth.hidePassword : t.auth.showPassword}
          aria-pressed={visible}
          onClick={() => setVisible((shown) => !shown)}
        >
          {visible ? <EyeOffIcon /> : <EyeIcon />}
        </button>
      </div>
      {isNew && <span className="hint">{t.auth.passwordHint(PASSWORD_MIN)}</span>}
    </div>
  );
}

/** A message that takes the form's place once there is nothing left to fill in. */
function Sent({ message }: { message: string }) {
  const t = useT();
  return (
    <div className="form">
      <p className="notice" role="status">
        {message}
      </p>
      <Link href="/sign-in" className="btn block">
        {t.auth.backToSignIn}
      </Link>
    </div>
  );
}

export function SignInScreen() {
  const t = useT();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const { run, error, busy } = useAuthAction();
  const linkRefused = useLinkRefused();

  // Once signed in, AuthProvider leads to Home.
  function submit(event: React.FormEvent) {
    event.preventDefault();
    void run(async () => {
      setSession(
        await api<Session>("/auth/sign-in", {
          method: "POST",
          body: { email, password },
          anonymous: true,
        }),
      );
    });
  }

  return (
    <AuthCard title={t.auth.signIn} subtitle={t.auth.signInSubtitle}>
      <form className="form" onSubmit={submit}>
        <EmailField value={email} onChange={setEmail} />
        <PasswordField value={password} onChange={setPassword} />
        <ErrorNote message={error ?? (linkRefused ? t.auth.linkExpired : null)} />
        <button className="btn primary block" disabled={busy}>
          {t.auth.signIn}
        </button>
        <p className="auth-links">
          <Link href="/reset-password">{t.auth.forgotPassword}</Link>
          <Link href="/sign-up">{t.auth.createAccount}</Link>
        </p>
      </form>
    </AuthCard>
  );
}

export function SignUpScreen() {
  const t = useT();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [sent, setSent] = useState(false);
  const { run, error, busy } = useAuthAction();

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    await run(async () => {
      const { session } = await api<{ session: Session | null }>("/auth/sign-up", {
        method: "POST",
        body: { email, password },
        anonymous: true,
      });
      // With email confirmation on, there is no session until the link is opened.
      if (session) setSession(session);
      else setSent(true);
    });
  }

  return (
    <AuthCard title={t.auth.signUp} subtitle={t.auth.signUpSubtitle}>
      {sent ? (
        <Sent message={t.auth.confirmSent(email)} />
      ) : (
        <form className="form" onSubmit={submit}>
          <EmailField value={email} onChange={setEmail} />
          <PasswordField value={password} onChange={setPassword} isNew />
          <ErrorNote message={error} />
          <button className="btn primary block" disabled={busy}>
            {t.auth.signUp}
          </button>
          <p className="auth-links">
            <Link href="/sign-in">{t.auth.haveAccount}</Link>
          </p>
        </form>
      )}
    </AuthCard>
  );
}

export function ResetPasswordScreen() {
  const t = useT();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const { run, error, busy } = useAuthAction();

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const done = await run(() =>
      api("/auth/reset-password", { method: "POST", body: { email }, anonymous: true }),
    );
    if (done) setSent(true);
  }

  return (
    <AuthCard title={t.auth.resetPassword} subtitle={t.auth.resetSubtitle}>
      {sent ? (
        <Sent message={t.auth.resetSent(email)} />
      ) : (
        <form className="form" onSubmit={submit}>
          <EmailField value={email} onChange={setEmail} />
          <ErrorNote message={error} />
          <button className="btn primary block" disabled={busy}>
            {t.auth.sendResetLink}
          </button>
          <p className="auth-links">
            <Link href="/sign-in">{t.auth.backToSignIn}</Link>
          </p>
        </form>
      )}
    </AuthCard>
  );
}

/** Where the link in the reset email lands, already signed in by it: choose the new password. */
export function UpdatePasswordScreen() {
  const t = useT();
  const { status } = useAuth();
  const [password, setPassword] = useState("");
  const [saved, setSaved] = useState(false);
  const { run, error, busy } = useAuthAction();

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const done = await run(() =>
      api("/auth/update-password", { method: "POST", body: { password } }),
    );
    if (done) setSaved(true);
  }

  if (status === "loading") return <Loading />;

  return (
    <AuthCard title={t.auth.newPassword} subtitle={t.auth.newPasswordSubtitle}>
      {saved ? (
        <div className="form">
          <p className="notice" role="status">
            {t.auth.passwordSaved}
          </p>
          <Link href="/" className="btn primary block">
            {t.seed.goHome}
          </Link>
        </div>
      ) : status === "signedOut" ? (
        <div className="form">
          <ErrorNote message={t.auth.linkExpired} />
          <Link href="/reset-password" className="btn block">
            {t.auth.sendResetLink}
          </Link>
        </div>
      ) : (
        <form className="form" onSubmit={submit}>
          <PasswordField
            value={password}
            onChange={setPassword}
            label={t.auth.newPassword}
            isNew
          />
          <ErrorNote message={error} />
          <button className="btn primary block" disabled={busy}>
            {t.auth.savePassword}
          </button>
        </form>
      )}
    </AuthCard>
  );
}
