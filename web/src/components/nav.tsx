"use client";

import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { supabase } from "@/lib/auth/supabase";
import { useAuth } from "./auth";
import { usePath, useT } from "./i18n";
import { CalendarIcon, HomeIcon, TagIcon } from "./icons";

const TABS = [
  { href: "/", label: "home", icon: HomeIcon },
  { href: "/history", label: "history", icon: CalendarIcon },
  { href: "/categories", label: "categories", icon: TagIcon },
] as const;

function Tabs({ pathname }: { pathname: string | null }) {
  const t = useT();
  return TABS.map(({ href, label, icon: TabIcon }) => {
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
function ActiveTabs() {
  return <Tabs pathname={usePath()} />;
}

// Signed out, there is nowhere to go but the sign-in pages.
function NavTabs() {
  const { status } = useAuth();
  if (status !== "signedIn" && status !== "off") return null;
  return (
    <Suspense fallback={<Tabs pathname={null} />}>
      <ActiveTabs />
    </Suspense>
  );
}

export function TopNav() {
  const t = useT();
  const { status } = useAuth();
  return (
    <header className="topnav">
      <div className="topnav-in">
        <Link href="/" className="brand">
          <Image src="/icons/icon-192.png" alt="" width={32} height={32} priority />
          Nexp
        </Link>
        <nav className="tabs-nav" aria-label={t.nav.main}>
          <NavTabs />
        </nav>
        {status === "signedIn" && (
          <button
            type="button"
            className="btn ghost sm signout"
            onClick={() => void supabase().auth.signOut()}
          >
            {t.auth.signOut}
          </button>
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
      <NavTabs />
    </nav>
  );
}
