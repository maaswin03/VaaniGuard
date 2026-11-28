"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ago, isPast } from "@/lib/control/model";
import { useControl } from "@/lib/control/store";
import { Val } from "../readings";
import { Button, Card, Empty, PageHeader, Stat, StatusBadge, table, Tag } from "../ui";

export default function OverviewView() {
  const { state, now, levels, ackAlert, helmetHolder, resetDemo } = useControl();
  const router = useRouter();
  const [seeding, setSeeding] = useState(false);
  const [seedError, setSeedError] = useState("");
  const emptySite = !state.workers.length && !state.helmets.length && !state.locations.length;
  const onShift = state.workers.filter((w) => w.assignment && w.helmetId);
  const inside = onShift.filter((w) => w.assignment?.position === "entry");
  const occupied = new Set(onShift.map((w) => w.assignment!.locationId)).size;
  const sos = state.workers.filter((w) => w.sos);
  const openAlerts = state.alerts.filter((a) => !a.ackAt && a.level !== "info");
  const usable = state.helmets.filter((h) => h.status === "in_service" && !isPast(h.calibrationDue, now));
  const available = usable.filter((h) => !helmetHolder(h.id));
  const openReports = state.reports.filter((r) => !r.reviewedAt);
  const rank = { danger: 2, warning: 1, safe: 0 };
  const crew = [...onShift].sort((a, b) => Number(!!b.sos) - Number(!!a.sos) || rank[levels[b.id]] - rank[levels[a.id]]);

  return (
    <>
      <PageHeader title="Overview" description={`${onShift.length} workers on shift across ${occupied} locations.`} />

      {emptySite && (
        <Card className="mb-5 border-[#f2b705]/30" title="This site has no data yet">
          <p className="text-sm text-zinc-400">
            Load a sample site to see Site Control working: manholes in Chennai on a live map, a crew on shift with
            helmets, and reports from the field. Or start from scratch by adding locations, helmets and workers.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Button
              variant="primary"
              disabled={seeding}
              onClick={() => {
                setSeeding(true);
                setSeedError("");
                void resetDemo(true).then((r) => {
                  setSeeding(false);
                  if (!r.ok) setSeedError(r.error);
                });
              }}
            >
              {seeding ? "Loading…" : "Load sample site"}
            </Button>
            <Button variant="ghost" onClick={() => router.push("/supervisor/locations")}>
              Add a location
            </Button>
          </div>
          {seedError && <p className="mt-2 text-xs text-red-400">{seedError}</p>}
        </Card>
      )}

      {sos.length > 0 && (
        <Card className="mb-5 border-red-500/40" title={<span className="text-red-400">Active incidents</span>} flush>
          <ul className="divide-y divide-white/[0.05]">
            {sos.map((w) => (
              <li key={w.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
                <StatusBadge level="danger" sos />
                <div className="min-w-0">
                  <div className="text-sm font-medium text-zinc-100">
                    {w.name} at {w.assignment?.locationId}
                  </div>
                  <div className="text-xs text-zinc-500">
                    Raised {ago(now, w.sos!.at)} ·{" "}
                    {w.sos!.rescueAt ? "Rescue team dispatched" : w.sos!.ackAt ? `Acknowledged by ${w.sos!.ackBy}` : "Not acknowledged"}
                  </div>
                </div>
                <Button variant="danger" size="sm" className="ml-auto" onClick={() => router.push(`/supervisor/workers/${w.id}`)}>
                  View incident
                </Button>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Workers on shift" value={onShift.length} hint={`of ${state.workers.length} on the roster`} />
        <Stat label="Inside confined spaces" value={inside.length} hint={`${onShift.length - inside.length} standby at the surface`} />
        <Stat
          label="Open alerts"
          value={openAlerts.length}
          hint={sos.length ? `${sos.length} SOS active` : "Warnings and critical"}
          tone={sos.length ? "danger" : openAlerts.length ? "warning" : undefined}
        />
        <Stat label="Helmets available" value={available.length} hint={`${usable.length} usable · ${state.helmets.length} registered`} />
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <Card
          title="Crew on shift"
          className="xl:col-span-2"
          flush
          actions={
            <Link href="/supervisor/workers" className="text-xs font-medium text-zinc-400 hover:text-zinc-100">
              Manage workers
            </Link>
          }
        >
          {crew.length === 0 ? (
            <Empty>No one is on shift. Assign workers to a location from the Workers page.</Empty>
          ) : (
            <div className={table.wrap}>
              <table className={table.table}>
                <thead>
                  <tr>
                    <th className={table.th}>Worker</th>
                    <th className={table.th}>Location</th>
                    <th className={table.th}>Status</th>
                    <th className={`${table.th} text-right`}>H₂S</th>
                    <th className={`${table.th} text-right`}>CH₄</th>
                    <th className={`${table.th} text-right`}>CO</th>
                    <th className={`${table.th} text-right`}>O₂</th>
                    <th className={`${table.th} text-right`}>HR</th>
                    <th className={`${table.th} text-right`}>SpO₂</th>
                    <th className={table.th}>Check-in</th>
                  </tr>
                </thead>
                <tbody>
                  {crew.map((w) => (
                    <tr key={w.id} className={`${table.row} cursor-pointer`} onClick={() => router.push(`/supervisor/workers/${w.id}`)}>
                      <td className={table.td}>
                        <div className="font-medium text-zinc-100">{w.name}</div>
                        <div className="text-xs text-zinc-500">
                          {w.helmetId} · {w.crew}
                        </div>
                      </td>
                      <td className={table.td}>
                        <div className="text-zinc-100">{w.assignment!.locationId}</div>
                        <div className="text-xs text-zinc-500">{w.assignment!.position === "entry" ? "Entry" : "Standby"}</div>
                      </td>
                      <td className={table.td}>
                        <div className="flex items-center gap-2">
                          <StatusBadge level={levels[w.id]} sos={!!w.sos} />
                          {!w.live.online && (
                            <span title="Site Control has had no readings from this helmet for over 10 seconds: the helmet is off, out of signal, or (in this prototype) its simulator tab is closed, set offline or paused in the background.">
                              <Tag tone="warning">Not sending</Tag>
                            </span>
                          )}
                        </div>
                      </td>
                      {(["h2s", "ch4", "co", "o2", "hr", "spo2"] as const).map((id) => (
                        <td key={id} className={`${table.td} text-right`}>
                          <Val id={id} value={w.live.readings[id]} />
                        </td>
                      ))}
                      <td className={table.td}>
                        {w.live.checkinMissed ? (
                          <span className="font-medium text-amber-400">Missed</span>
                        ) : (
                          <span className="text-zinc-400">{ago(now, w.live.lastCheckinAt)}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <div className="space-y-5">
          <Card
            title="Open alerts"
            flush
            actions={
              <Link href="/supervisor/alerts" className="text-xs font-medium text-zinc-400 hover:text-zinc-100">
                View all
              </Link>
            }
          >
            {openAlerts.length === 0 ? (
              <Empty>No open alerts.</Empty>
            ) : (
              <ul className="divide-y divide-white/[0.05]">
                {openAlerts
                  .sort((a, b) => b.at - a.at)
                  .slice(0, 5)
                  .map((a) => (
                    <li key={a.id} className="px-4 py-3">
                      <div className="flex items-start justify-between gap-2">
                        <StatusBadge level={a.level} sos={a.kind === "sos"} label={a.title} />
                        <span className="shrink-0 text-xs text-zinc-500">{ago(now, a.at)}</span>
                      </div>
                      <p className="mt-1 text-xs text-zinc-400">
                        {state.workers.find((w) => w.id === a.workerId)?.name} · {a.locationId}
                      </p>
                      <Button
                        size="sm"
                        className="mt-2"
                        variant={a.level === "danger" ? "danger" : "secondary"}
                        onClick={() => ackAlert(a.id)}
                      >
                        Acknowledge
                      </Button>
                    </li>
                  ))}
              </ul>
            )}
          </Card>

          <Card
            title="Reports to review"
            flush
            actions={
              <Link href="/supervisor/reports" className="text-xs font-medium text-zinc-400 hover:text-zinc-100">
                View all
              </Link>
            }
          >
            {openReports.length === 0 ? (
              <Empty>Nothing to review.</Empty>
            ) : (
              <ul className="divide-y divide-white/[0.05]">
                {openReports.slice(0, 4).map((r) => (
                  <li key={r.id} className="px-4 py-2.5 text-sm">
                    <div className="flex justify-between gap-2">
                      <span className="font-medium text-zinc-100">{r.locationId}</span>
                      <span className="text-xs text-zinc-500">{ago(now, r.at)}</span>
                    </div>
                    <div className="text-zinc-400">{r.summary}</div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
