"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";

export interface SelectOption {
  value: string;
  label: React.ReactNode;
  // Plain text for the closed button and type-to-find; defaults to label when that is a string.
  text?: string;
  hint?: string;
  disabled?: boolean;
}

type Variant = "field" | "compact" | "chip";

const BUTTON: Record<Variant, string> = {
  field:
    "h-9 w-full rounded-md border border-white/15 bg-black/30 px-3 text-sm focus-visible:border-zinc-400 focus-visible:ring-1 focus-visible:ring-zinc-400",
  compact:
    "h-8 w-full rounded-md border border-white/15 bg-black/30 px-2.5 text-xs focus-visible:border-zinc-400 focus-visible:ring-1 focus-visible:ring-zinc-400",
  chip: "h-6 rounded bg-transparent px-0.5 font-mono text-[11px] focus-visible:ring-1 focus-visible:ring-zinc-400",
};

const textOf = (o: SelectOption) =>
  o.text ?? (typeof o.label === "string" ? o.label : o.value);

// Dropdown in the console's dark style. Keyboard: arrows, Home/End, Enter or Space to choose, Escape to close,
// letters to jump. The list renders in a portal so dialogs and scrolling panels don't clip it.
export default function Select({
  value,
  onChange,
  options,
  placeholder = "Choose…",
  variant = "field",
  disabled,
  className,
  "aria-label": ariaLabel,
  id,
}: {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  variant?: Variant;
  disabled?: boolean;
  className?: string;
  "aria-label"?: string;
  id?: string;
}) {
  const listId = useId();
  const button = useRef<HTMLButtonElement | null>(null);
  const list = useRef<HTMLUListElement | null>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [place, setPlace] = useState<{
    left: number;
    width: number;
    top?: number;
    bottom?: number;
    maxHeight: number;
  } | null>(null);
  const typed = useRef({ text: "", at: 0 });
  const selected = options.findIndex((o) => o.value === value);
  const current = selected >= 0 ? options[selected] : null;

  function openList(start = selected) {
    const b = button.current;
    if (!b || disabled) return;
    const r = b.getBoundingClientRect();
    const below = window.innerHeight - r.bottom - 8;
    const above = r.top - 8;
    const up = below < 200 && above > below;
    setPlace({
      left: r.left,
      width: Math.max(r.width, 180),
      ...(up
        ? { bottom: window.innerHeight - r.top + 4 }
        : { top: r.bottom + 4 }),
      maxHeight: Math.min(320, up ? above : below),
    });
    setActive(start >= 0 ? start : options.findIndex((o) => !o.disabled));
    setOpen(true);
  }

  function close(focus = true) {
    setOpen(false);
    if (focus) button.current?.focus();
  }

  function choose(i: number) {
    const o = options[i];
    if (!o || o.disabled) return;
    if (o.value !== value) onChange(o.value);
    close();
  }

  function step(from: number, dir: 1 | -1) {
    for (let i = from + dir; i >= 0 && i < options.length; i += dir)
      if (!options[i].disabled) return i;
    return from;
  }

  function onKey(e: React.KeyboardEvent) {
    if (disabled) return;
    const k = e.key;
    if (!open) {
      if (k === "ArrowDown" || k === "ArrowUp" || k === "Enter" || k === " ") {
        e.preventDefault();
        openList();
      }
      return;
    }
    if (k === "Escape") {
      // Keep Escape from also closing the dialog this sits in.
      e.preventDefault();
      e.stopPropagation();
      close();
    } else if (k === "Tab") {
      close(false);
    } else if (k === "ArrowDown" || k === "ArrowUp") {
      e.preventDefault();
      setActive((a) => step(a, k === "ArrowDown" ? 1 : -1));
    } else if (k === "Home" || k === "End") {
      e.preventDefault();
      setActive(k === "Home" ? step(-1, 1) : step(options.length, -1));
    } else if (k === "Enter" || k === " ") {
      e.preventDefault();
      choose(active);
    } else if (k.length === 1 && /\S/.test(k)) {
      const t = Date.now();
      typed.current = {
        text:
          (t - typed.current.at < 700 ? typed.current.text : "") +
          k.toLowerCase(),
        at: t,
      };
      const hit = options.findIndex(
        (o) =>
          !o.disabled && textOf(o).toLowerCase().startsWith(typed.current.text),
      );
      if (hit >= 0) setActive(hit);
    }
  }

  // Close when clicking elsewhere, or when the page scrolls or resizes under the open list.
  useEffect(() => {
    if (!open) return;
    const outside = (e: Event) => {
      const t = e.target as Node;
      if (button.current?.contains(t) || list.current?.contains(t)) return;
      setOpen(false);
    };
    const moved = (e: Event) => {
      if (list.current?.contains(e.target as Node)) return;
      setOpen(false);
    };
    document.addEventListener("mousedown", outside);
    window.addEventListener("scroll", moved, true);
    window.addEventListener("resize", moved);
    return () => {
      document.removeEventListener("mousedown", outside);
      window.removeEventListener("scroll", moved, true);
      window.removeEventListener("resize", moved);
    };
  }, [open]);

  // Keep the highlighted option in view while moving with the keyboard.
  useEffect(() => {
    if (open && active >= 0)
      list.current
        ?.querySelector<HTMLElement>(`[data-index="${active}"]`)
        ?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  return (
    <>
      <button
        ref={button}
        id={id}
        type="button"
        role="combobox"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={
          open && active >= 0 ? `${listId}-${active}` : undefined
        }
        disabled={disabled}
        onClick={() => (open ? close() : openList())}
        onKeyDown={onKey}
        className={[
          "flex min-w-0 items-center justify-between gap-2 text-left outline-none transition-colors disabled:cursor-not-allowed disabled:opacity-50",
          BUTTON[variant],
          open ? "border-zinc-400" : "hover:border-white/25",
          className ?? "",
        ].join(" ")}
      >
        <span
          className={`truncate ${current ? "text-zinc-100" : "text-zinc-500"}`}
        >
          {current ? textOf(current) : placeholder}
        </span>
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden
          className={`shrink-0 text-zinc-500 transition-transform ${open ? "rotate-180" : ""}`}
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      {open &&
        place &&
        createPortal(
          <ul
            ref={list}
            id={listId}
            role="listbox"
            aria-label={ariaLabel}
            className="fixed z-[100] overflow-y-auto rounded-md border border-white/10 bg-[#12171e] py-1 shadow-2xl shadow-black/60"
            style={{
              left: place.left,
              width: place.width,
              top: place.top,
              bottom: place.bottom,
              maxHeight: place.maxHeight,
            }}
          >
            {options.length === 0 && (
              <li className="px-3 py-2 text-sm text-zinc-500">
                Nothing to choose
              </li>
            )}
            {options.map((o, i) => (
              <li
                key={o.value}
                id={`${listId}-${i}`}
                data-index={i}
                role="option"
                aria-selected={i === selected}
                aria-disabled={o.disabled || undefined}
                onMouseEnter={() => !o.disabled && setActive(i)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(i)}
                className={[
                  "flex cursor-pointer items-start gap-2 px-3 py-1.5 text-sm",
                  o.disabled
                    ? "cursor-not-allowed text-zinc-600"
                    : i === active
                      ? "bg-white/[0.08] text-zinc-50"
                      : "text-zinc-300",
                ].join(" ")}
              >
                <span
                  className="mt-0.5 w-3.5 shrink-0 text-zinc-300"
                  aria-hidden
                >
                  {i === selected && (
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                    >
                      <path d="M20 6 9 17l-5-5" />
                    </svg>
                  )}
                </span>
                <span className="min-w-0">
                  <span className="block truncate">{o.label}</span>
                  {o.hint && (
                    <span className="block truncate text-xs text-zinc-500">
                      {o.hint}
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ul>,
          document.body,
        )}
    </>
  );
}
