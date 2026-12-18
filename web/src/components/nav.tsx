"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { useT } from "./i18n";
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
  return <Tabs pathname={usePathname()} />;
}

function NavTabs() {
  return (
    <Suspense fallback={<Tabs pathname={null} />}>
      <ActiveTabs />
    </Suspense>
  );
}

export function TopNav() {
  const t = useT();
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
      </div>
    </header>
  );
}

export function BottomNav() {
  const t = useT();
  return (
    <nav className="bottom-nav" aria-label={t.nav.main}>
      <NavTabs />
    </nav>
  );
}
