"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { CalendarIcon, HomeIcon, TagIcon } from "./icons";

const TABS = [
  { href: "/", label: "Home", icon: HomeIcon },
  { href: "/history", label: "History", icon: CalendarIcon },
  { href: "/categories", label: "Categories", icon: TagIcon },
];

function Tabs({ pathname }: { pathname: string | null }) {
  return TABS.map(({ href, label, icon: TabIcon }) => {
    const active =
      pathname !== null && (href === "/" ? pathname === "/" : pathname.startsWith(href));
    return (
      <Link key={href} href={href} className="tab" aria-current={active ? "page" : undefined}>
        <TabIcon />
        <span>{label}</span>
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
  return (
    <header className="topnav">
      <div className="topnav-in">
        <Link href="/" className="brand">
          <Image src="/icons/icon-192.png" alt="" width={32} height={32} priority />
          Nexp
        </Link>
        <nav className="tabs-nav" aria-label="Main">
          <NavTabs />
        </nav>
      </div>
    </header>
  );
}

export function BottomNav() {
  return (
    <nav className="bottom-nav" aria-label="Main">
      <NavTabs />
    </nav>
  );
}
