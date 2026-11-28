"use client";

import { useEffect } from "react";
import type { Level } from "@/lib/sensors";
import type { AlertLevel } from "@/lib/control/model";

export function cx(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(" ");
}

type Variant = "primary" | "secondary" | "danger" | "ghost";

export function Button({
  variant = "secondary",
  size = "md",
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: "sm" | "md" }) {
  return (
    <button
      type="button"
      {...props}
      className={cx(
        "inline-flex items-center justify-center gap-1.5 rounded-md font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-300 disabled:cursor-not-allowed disabled:opacity-50",
        size === "sm" ? "h-7 px-2.5 text-xs" : "h-9 px-3.5 text-sm",
        variant === "primary" && "bg-[#f4f4f5] text-[#09090b] hover:bg-[#ffffff]",
        variant === "secondary" && "border border-white/15 bg-white/[0.04] text-zinc-200 hover:bg-white/[0.08]",
        variant === "danger" && "bg-red-600 text-white hover:bg-red-700",
        variant === "ghost" && "text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-100",
        className,
      )}
    />
  );
}

const LEVEL_STYLE: Record<AlertLevel, { dot: string; text: string; label: string }> = {
  safe: { dot: "bg-emerald-500", text: "text-zinc-300", label: "Normal" },
  warning: { dot: "bg-amber-500", text: "text-amber-400", label: "Warning" },
  danger: { dot: "bg-red-600", text: "text-red-400", label: "Critical" },
  info: { dot: "bg-zinc-400", text: "text-zinc-400", label: "Info" },
};

export function StatusBadge({ level, sos, label }: { level: AlertLevel; sos?: boolean; label?: string }) {
  if (sos) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded bg-red-600 px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-white">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
        SOS
      </span>
    );
  }
  const s = LEVEL_STYLE[level];
  return (
    <span className={cx("inline-flex items-center gap-1.5 text-xs font-medium", s.text)}>
      <span className={cx("h-2 w-2 rounded-full", s.dot)} />
      {label ?? s.label}
    </span>
  );
}

export function Tag({ children, tone = "neutral" }: { children: React.ReactNode; tone?: "neutral" | "warning" | "danger" | "success" }) {
  return (
    <span
      className={cx(
        "inline-flex items-center rounded px-1.5 py-0.5 text-[11px] font-medium ring-1 ring-inset",
        tone === "neutral" && "bg-white/[0.03] text-zinc-400 ring-white/10",
        tone === "warning" && "bg-amber-500/10 text-amber-300 ring-amber-500/25",
        tone === "danger" && "bg-red-500/10 text-red-400 ring-red-500/30",
        tone === "success" && "bg-emerald-500/10 text-emerald-400 ring-emerald-500/25",
      )}
    >
      {children}
    </span>
  );
}

export function levelText(level: Level) {
  return level === "danger" ? "text-red-400 font-semibold" : level === "warning" ? "text-amber-400 font-semibold" : "text-zinc-100";
}

export function PageHeader({ title, description, actions }: { title: string; description?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-zinc-100">{title}</h1>
        {description && <p className="mt-1 text-sm text-zinc-500">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Card({
  title,
  actions,
  children,
  className,
  flush,
}: {
  title?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  flush?: boolean;
}) {
  return (
    <section className={cx("rounded-lg border border-white/[0.08] bg-white/[0.02] ", className)}>
      {(title || actions) && (
        <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] px-4 py-3">
          <h2 className="text-sm font-semibold text-zinc-100">{title}</h2>
          {actions}
        </div>
      )}
      <div className={flush ? "" : "p-4"}>{children}</div>
    </section>
  );
}

export function Stat({ label, value, hint, tone }: { label: string; value: React.ReactNode; hint?: string; tone?: "danger" | "warning" }) {
  return (
    <div className="rounded-lg border border-white/[0.08] bg-white/[0.02] px-4 py-3 ">
      <div className="text-xs font-medium text-zinc-500">{label}</div>
      <div
        className={cx(
          "mt-1 text-2xl font-semibold tabular-nums",
          tone === "danger" ? "text-red-400" : tone === "warning" ? "text-amber-400" : "text-zinc-100",
        )}
      >
        {value}
      </div>
      {hint && <div className="mt-0.5 text-xs text-zinc-500">{hint}</div>}
    </div>
  );
}

export const table = {
  wrap: "overflow-x-auto",
  table: "w-full text-left text-sm",
  th: "whitespace-nowrap border-b border-white/[0.08] bg-white/[0.03] px-3 py-2 text-xs font-medium text-zinc-500 first:pl-4 last:pr-4",
  td: "whitespace-nowrap border-b border-white/[0.05] px-3 py-2.5 align-middle text-zinc-300 first:pl-4 last:pr-4",
  row: "hover:bg-white/[0.04]",
};

export function Empty({ children }: { children: React.ReactNode }) {
  return <div className="px-4 py-10 text-center text-sm text-zinc-500">{children}</div>;
}

export const inputCls =
  "h-9 w-full rounded-md border border-white/15 bg-black/30 px-3 text-sm text-zinc-100 [color-scheme:dark] placeholder:text-zinc-600 disabled:opacity-60 focus:border-zinc-400 focus:outline-none focus:ring-1 focus:ring-zinc-400";

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-zinc-200">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-zinc-500">{hint}</span>}
    </label>
  );
}

export function Modal({
  title,
  description,
  onClose,
  children,
  footer,
}: {
  title: string;
  description?: string;
  onClose: () => void;
  children: React.ReactNode;
  footer: React.ReactNode;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 p-4 pt-[10vh]" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="w-full max-w-lg rounded-lg border border-white/[0.08] bg-[#0f1318] shadow-xl"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="border-b border-white/[0.08] px-5 py-4">
          <h2 className="text-base font-semibold text-zinc-100">{title}</h2>
          {description && <p className="mt-1 text-sm text-zinc-500">{description}</p>}
        </div>
        <div className="space-y-4 px-5 py-4">{children}</div>
        <div className="flex justify-end gap-2 border-t border-white/[0.08] bg-white/[0.03] px-5 py-3">{footer}</div>
      </div>
    </div>
  );
}

export function ErrorText({ children }: { children: React.ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-400">
      {children}
    </p>
  );
}
