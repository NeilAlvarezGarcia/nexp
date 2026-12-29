"use client";

import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { useAuth } from "./auth";
import { usePath, useT } from "./i18n";
import { CalendarIcon, HomeIcon, TagIcon, UserIcon } from "./icons";

const TABS = [
  { href: "/", label: "home", icon: HomeIcon },
  { href: "/history", label: "history", icon: CalendarIcon },
  { href: "/categories", label: "categories", icon: TagIcon },
] as const;
/** A tab in the phone's bottom bar only: wider screens have it as a button in the top bar. */
const ACCOUNT_TAB = { href: "/account", label: "account", icon: UserIcon } as const;

type TabsProps = {
  pathname: string | null;
  /** With the account as the last tab. */
  account?: boolean;
};

function Tabs({ pathname, account = false }: TabsProps) {
  const t = useT();
  const tabs = account ? [...TABS, ACCOUNT_TAB] : TABS;
  return tabs.map(({ href, label, icon: TabIcon }) => {
    const active =
      pathname !== null && (href === "/" ? pathname === "/" : pathname.startsWith(href));
    return (
      <Link key={href} href={href} className="tab" aria-current={active ? "page" : undefined}>
        <TabIcon />
        <span>{t.nav[label]}</span>
      </Link>
    );
  });
}

// The pathname of a dynamic route isn't known while prerendering, so the
// active tab is filled in behind a Suspense boundary.
function ActiveTabs({ account }: { account?: boolean }) {
  return <Tabs pathname={usePath()} account={account} />;
}

// Signed out, there is nowhere to go but the sign-in pages.
function NavTabs({ account }: { account?: boolean }) {
  const { status } = useAuth();
  if (status !== "signedIn" && status !== "off") return null;
  return (
    <Suspense fallback={<Tabs pathname={null} account={account} />}>
      <ActiveTabs account={account} />
    </Suspense>
  );
}

/**
 * The way to the account page: who is signed in, password, sign out. On a
 * phone it is a tab of the bottom bar instead, and this button is hidden.
 */
function ProfileLink({ pathname }: { pathname: string | null }) {
  const t = useT();
  return (
    <Link
      href="/account"
      className="btn icon-only profile"
      aria-label={t.nav.account}
      title={t.nav.account}
      aria-current={pathname?.startsWith("/account") ? "page" : undefined}
    >
      <UserIcon />
    </Link>
  );
}

function ActiveProfileLink() {
  return <ProfileLink pathname={usePath()} />;
}

export function TopNav() {
  const t = useT();
  const { status } = useAuth();
  return (
    <header className="topnav">
      <div className="topnav-in">
        <Link href="/" className="brand">
          <Image src="/icons/icon-192.png" alt="" width={32} height={32} priority unoptimized />
          Nexp
        </Link>
        <nav className="tabs-nav" aria-label={t.nav.main}>
          <NavTabs />
        </nav>
        {(status === "signedIn" || status === "off") && (
          <Suspense fallback={<ProfileLink pathname={null} />}>
            <ActiveProfileLink />
          </Suspense>
        )}
      </div>
    </header>
  );
}

export function BottomNav() {
  const t = useT();
  const { status } = useAuth();
  if (status !== "signedIn" && status !== "off") return null;
  return (
    <nav className="bottom-nav" aria-label={t.nav.main}>
      <NavTabs account />
    </nav>
  );
}
