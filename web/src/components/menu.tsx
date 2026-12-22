"use client";

import { useEffect, useId, useRef, useState } from "react";
import { MoreIcon } from "./icons";

export type MenuAction = {
  label: string;
  icon?: React.ReactNode;
  /** For the one that deletes. */
  danger?: boolean;
  onSelect: () => void;
};

const ITEM_HEIGHT = 40;
/** Between the button and the list. */
const GAP = 4;
/** Between the list and the edge of the screen. */
const EDGE = 8;

/**
 * A button that opens the list of what can be done with an item. Built on a
 * popover, so it sits above the card that holds it, and Escape or a click
 * outside closes it.
 */
export function ActionsMenu({ label, actions }: { label: string; actions: MenuAction[] }) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  // It is placed where the button was when it opened: it can't follow the page.
  useEffect(() => {
    if (!open) return;
    const close = (event: Event) => {
      // Scrolling the list itself, when it is taller than the screen, is not the page moving.
      if (event.target instanceof Node && menu.current?.contains(event.target)) return;
      menu.current?.hidePopover();
    };
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [open]);

  /**
   * Puts the list where it fits, from its real size: under the button and
   * ending at its right edge, above it when there is no room below, and
   * always wholly on screen. On whichever side has more room, scrolling
   * inside, when it fits on neither.
   */
  function place() {
    const button = trigger.current;
    const list = menu.current;
    if (!button || !list) return;
    // Still closed when this runs before it opens: laid out unseen, to measure it.
    const closed = !list.matches(":popover-open");
    if (closed) {
      list.style.visibility = "hidden";
      list.style.display = "flex";
    }
    list.style.maxHeight = "";
    const width = list.offsetWidth;
    const height = list.offsetHeight;
    if (closed) {
      list.style.display = "";
      list.style.visibility = "";
    }

    const rect = button.getBoundingClientRect();
    // Not `innerWidth`: that one counts the scrollbar. The visual viewport is
    // what is left on a phone with its keyboard or toolbars showing.
    const view = window.visualViewport;
    const viewWidth = Math.min(document.documentElement.clientWidth, view?.width ?? Infinity);
    const viewHeight = Math.min(document.documentElement.clientHeight, view?.height ?? Infinity);
    const roomBelow = viewHeight - EDGE - (rect.bottom + GAP);
    const roomAbove = rect.top - GAP - EDGE;
    const below = height <= roomBelow || roomBelow >= roomAbove;
    const shown = Math.min(height, Math.max(below ? roomBelow : roomAbove, ITEM_HEIGHT));
    const top = below ? rect.bottom + GAP : rect.top - GAP - shown;
    const left = rect.right - width;

    const within = (value: number, size: number, limit: number) =>
      Math.max(EDGE, Math.min(value, limit - EDGE - size));
    list.style.maxHeight = shown < height ? `${shown}px` : "";
    list.style.top = `${within(top, shown, viewHeight)}px`;
    list.style.left = `${within(left, width, viewWidth)}px`;
  }

  function items(): HTMLButtonElement[] {
    return Array.from(menu.current?.querySelectorAll("button") ?? []);
  }

  function onKeyDown(event: React.KeyboardEvent) {
    const all = items();
    const at = all.indexOf(document.activeElement as HTMLButtonElement);
    const to =
      event.key === "ArrowDown"
        ? (at + 1) % all.length
        : event.key === "ArrowUp"
          ? (at - 1 + all.length) % all.length
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? all.length - 1
              : -1;
    if (to < 0) return;
    event.preventDefault();
    all[to]?.focus();
  }

  return (
    <>
      <button
        ref={trigger}
        type="button"
        className="btn ghost sm icon-only"
        aria-label={label}
        aria-haspopup="menu"
        popoverTarget={id}
      >
        <MoreIcon size={20} />
      </button>
      <div
        ref={menu}
        id={id}
        popover="auto"
        role="menu"
        aria-label={label}
        className="menu"
        onKeyDown={onKeyDown}
        onBeforeToggle={(event) => {
          if (event.newState === "open") place();
        }}
        onToggle={(event) => {
          const opened = event.newState === "open";
          setOpen(opened);
          if (!opened) return;
          // Again now that it is open, for a browser that didn't say it was about to.
          place();
          items()[0]?.focus({ preventScroll: true });
        }}
      >
        {actions.map((action) => (
          <button
            key={action.label}
            type="button"
            role="menuitem"
            className={`menu-item ${action.danger ? "danger" : ""}`}
            onClick={() => {
              menu.current?.hidePopover();
              action.onSelect();
            }}
          >
            {action.icon}
            {action.label}
          </button>
        ))}
      </div>
    </>
  );
}
