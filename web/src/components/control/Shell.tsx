"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { ago, initials } from "@/lib/control/model";
import { ControlProvider, useControl } from "@/lib/control/store";
import Icon, { type IconName } from "./Icon";
import { cx } from "./ui";

const BASE = "/supervisor";

const NAV: { section: string; items: { href: string; label: string; icon: IconName; badge?: "alerts" | "reports" }[] }[] = [
  {
    section: "Monitor",
    items: [
      { href: BASE, label: "Overview", icon: "overview" },
      { href: `${BASE}/map`, label: "Live map", icon: "map" },
      { href: `${BASE}/alerts`, label: "Alerts", icon: "alerts", badge: "alerts" },
      { href: `${BASE}/reports`, label: "Reports", icon: "reports", badge: "reports" },
    ],
  },
  {
    section: "Manage",
    items: [
      { href: `${BASE}/workers`, label: "Workers", icon: "workers" },
      { href: `${BASE}/helmets`, label: "Helmets", icon: "helmets" },
      { href: `${BASE}/locations`, label: "Locations", icon: "locations" },
    ],
  },
  { section: "Admin", items: [{ href: `${BASE}/settings`, label: "Settings", icon: "settings" }] },
];

export default function Shell({ children }: { children: React.ReactNode }) {
  return (
    <ControlProvider>
      <Frame>{children}</Frame>
    </ControlProvider>
  );
}

function Frame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { state, now } = useControl();
  const openAlerts = state.alerts.filter((a) => !a.ackAt && a.level !== "info").length;
  const openReports = state.reports.filter((r) => !r.reviewedAt).length;
  const sosWorkers = state.workers.filter((w) => w.sos);

  return (
    <div className="flex h-dvh bg-[#07090c] text-zinc-200 [color-scheme:dark]">
      <aside className="hidden w-60 shrink-0 flex-col border-r border-white/[0.08] bg-black/40 md:flex">
        <div className="flex h-14 items-center gap-2.5 border-b border-white/[0.08] px-4">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[#f2b705] text-xs font-bold text-black">V</div>
          <div className="leading-tight">
            <div className="text-sm font-semibold text-zinc-100">VaaniGuard</div>
            <div className="text-[11px] text-zinc-500">Site Control</div>
          </div>
        </div>
        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4" aria-label="Site Control">
          {NAV.map((group) => (
            <div key={group.section}>
              <div className="mb-1 px-2 text-[11px] font-medium uppercase tracking-wider text-zinc-500">{group.section}</div>
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const active = item.href === BASE ? pathname === BASE : pathname.startsWith(item.href);
                  const count = item.badge === "alerts" ? openAlerts : item.badge === "reports" ? openReports : 0;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        className={cx(
                          "flex items-center gap-2.5 rounded-md px-2 py-1.5 text-sm",
                          active ? "bg-white/[0.06] font-medium text-zinc-100" : "text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-100",
                        )}
                      >
                        <Icon name={item.icon} className={active ? "text-zinc-100" : "text-zinc-500"} />
                        <span className="flex-1">{item.label}</span>
                        {count > 0 && (
                          <span
                            className={cx(
                              "min-w-5 rounded-full px-1.5 text-center text-[11px] font-medium tabular-nums",
                              item.badge === "alerts" && sosWorkers.length ? "bg-red-600 text-white" : "bg-white/10 text-zinc-300",
                            )}
                          >
                            {count}
                          </span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>
        <div className="border-t border-white/[0.08] p-3">
          <div className="flex items-center gap-2.5 rounded-md px-2 py-1.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-xs font-semibold text-zinc-300">
              {initials(state.settings.supervisor)}
            </div>
            <div className="min-w-0 leading-tight">
              <div className="truncate text-sm font-medium text-zinc-100">{state.settings.supervisor}</div>
              <div className="truncate text-xs text-zinc-500">{state.settings.roleTitle}</div>
            </div>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-white/[0.08] bg-black/40 px-6">
          <div className="min-w-0">
            <div className="truncate text-sm font-medium text-zinc-100">{state.settings.siteName}</div>
            <div className="truncate text-xs text-zinc-500">{state.settings.shift}</div>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden items-center gap-1.5 text-xs text-zinc-500 sm:flex">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Live · {new Date(now).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
            </span>
            <DemoMenu />
            <Link
              href="/helmet"
              className="hidden h-8 items-center gap-1.5 rounded-md px-2.5 text-xs text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-100 sm:inline-flex"
            >
              Helmet simulator <Icon name="external" size={13} />
            </Link>
          </div>
        </header>

        {sosWorkers.map((w) => (
          <Link
            key={w.id}
            href={`${BASE}/workers/${w.id}`}
            className={cx(
              "flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 px-6 py-2 text-sm",
              w.sos?.rescueAt ? "bg-red-500/10 text-red-200" : "bg-red-600 text-white",
            )}
          >
            <span className={cx("h-2 w-2 rounded-full", w.sos?.rescueAt ? "bg-red-600" : "animate-pulse bg-white")} />
            <span className="font-semibold">SOS</span>
            <span>
              {w.name} · {w.helmetId} · {w.assignment?.locationId}
            </span>
            <span className="opacity-80">raised {w.sos ? ago(now, w.sos.at) : ""}</span>
            <span className="opacity-80">
              · {w.sos?.rescueAt ? "Rescue team dispatched" : w.sos?.ackAt ? `Acknowledged by ${w.sos.ackBy}` : "Not acknowledged"}
            </span>
            <span className="ml-auto text-xs font-medium underline underline-offset-2">View incident</span>
          </Link>
        ))}

        <main className="min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto max-w-[1440px] px-6 py-6">{children}</div>
        </main>
      </div>
    </div>
  );
}

function DemoMenu() {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const { runSosDemo, resetDemo } = useControl();
  const router = useRouter();

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="inline-flex h-8 items-center gap-1 rounded-md border border-white/15 bg-white/[0.04] px-2.5 text-xs font-medium text-zinc-300 hover:bg-white/[0.04]"
      >
        Demo <Icon name="chevron" size={13} />
      </button>
      {open && (
        <div className="absolute right-0 top-9 z-40 w-72 rounded-lg border border-white/[0.08] bg-[#0f1318] p-1.5 shadow-lg">
          <button
            type="button"
            className="block w-full rounded-md px-3 py-2 text-left hover:bg-white/[0.04]"
            onClick={() => {
              const id = runSosDemo();
              if (id) {
                setOpen(false);
                setNote("");
                router.push(`${BASE}/workers/${id}`);
              } else {
                setNote("No entry worker is on shift with a live helmet.");
              }
            }}
          >
            <div className="text-sm font-medium text-zinc-100">Run SOS scenario</div>
            <div className="text-xs text-zinc-500">A worker misses check-ins and stops moving, and the helmet raises SOS.</div>
          </button>
          <button
            type="button"
            className="block w-full rounded-md px-3 py-2 text-left hover:bg-white/[0.04]"
            onClick={() => {
              setOpen(false);
              setNote("");
              void resetDemo().then(() => router.push(BASE));
            }}
          >
            <div className="text-sm font-medium text-zinc-100">Reset demo data</div>
            <div className="text-xs text-zinc-500">Restore the sample crew, helmets and locations.</div>
          </button>
          {note && <p className="px-3 pb-2 text-xs text-red-400">{note}</p>}
          <p className="border-t border-white/[0.05] px-3 pt-2 pb-1 text-[11px] text-zinc-500">
            Sample data. Readings are simulated until real helmets are connected.
          </p>
        </div>
      )}
    </div>
  );
}
