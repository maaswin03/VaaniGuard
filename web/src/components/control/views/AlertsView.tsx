"use client";

import Select from "@/components/ui/Select";
import Link from "next/link";
import { useState } from "react";
import { ago, clock, type AlertLevel } from "@/lib/control/model";
import { useControl } from "@/lib/control/store";
import { Button, Card, cx, Empty, PageHeader, StatusBadge, table } from "../ui";

const RANK: Record<AlertLevel, number> = { danger: 3, warning: 2, info: 1, safe: 0 };

export default function AlertsView() {
  const { state, now, ackAlert } = useControl();
  const [status, setStatus] = useState<"open" | "acked" | "all">("open");
  const [severity, setSeverity] = useState<"all" | AlertLevel>("all");

  const rows = state.alerts
    .filter((a) => (status === "open" ? !a.ackAt : status === "acked" ? !!a.ackAt : true))
    .filter((a) => severity === "all" || a.level === severity)
    .sort((a, b) => Number(!!a.ackAt) - Number(!!b.ackAt) || RANK[b.level] - RANK[a.level] || b.at - a.at);
  const openInfo = state.alerts.filter((a) => !a.ackAt && a.level === "info");

  return (
    <>
      <PageHeader
        title="Alerts"
        description="Everything the helmets have raised on this site. Acknowledging records your role title and the time."
        actions={
          openInfo.length > 0 && (
            <Button onClick={() => openInfo.forEach((a) => ackAlert(a.id))}>Acknowledge all info ({openInfo.length})</Button>
          )
        }
      />
      <Card flush>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] px-4 py-3">
          <div className="inline-flex rounded-md border border-white/[0.08] bg-white/[0.03] p-0.5 text-sm">
            {(
              [
                ["open", "Open"],
                ["acked", "Acknowledged"],
                ["all", "All"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setStatus(key)}
                aria-pressed={status === key}
                className={cx(
                  "rounded px-3 py-1",
                  status === key ? "bg-white/10 font-medium text-zinc-100" : "text-zinc-400 hover:text-zinc-100",
                )}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="w-44">
            <Select
              aria-label="Severity"
              value={severity}
              onChange={(v) => setSeverity(v as "all" | AlertLevel)}
              options={[
                { value: "all", label: "All severities" },
                { value: "danger", label: "Critical" },
                { value: "warning", label: "Warning" },
                { value: "info", label: "Info" },
              ]}
            />
          </div>
        </div>
        {rows.length === 0 ? (
          <Empty>No alerts match.</Empty>
        ) : (
          <div className={table.wrap}>
            <table className={table.table}>
              <thead>
                <tr>
                  <th className={table.th}>Severity</th>
                  <th className={table.th}>Alert</th>
                  <th className={table.th}>Worker</th>
                  <th className={table.th}>Location</th>
                  <th className={table.th}>Raised</th>
                  <th className={`${table.th} text-right`}>Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((a) => {
                  const w = state.workers.find((x) => x.id === a.workerId);
                  return (
                    <tr key={a.id} className={cx(table.row, !!a.ackAt && "opacity-60")}>
                      <td className={table.td}>
                        <StatusBadge level={a.level} sos={a.kind === "sos" && !a.ackAt} />
                      </td>
                      <td className={`${table.td} min-w-[320px] whitespace-normal`}>
                        <div className="font-medium text-zinc-100">{a.title}</div>
                        <div className="text-xs text-zinc-500">{a.detail}</div>
                      </td>
                      <td className={table.td}>
                        {w ? (
                          <Link href={`/supervisor/workers/${w.id}`} className="text-zinc-100 hover:underline">
                            {w.name}
                          </Link>
                        ) : (
                          a.workerId
                        )}
                        <div className="text-xs text-zinc-500">{a.helmetId}</div>
                      </td>
                      <td className={table.td}>{a.locationId || "—"}</td>
                      <td className={table.td}>
                        <div>{clock(a.at)}</div>
                        <div className="text-xs text-zinc-500">{ago(now, a.at)}</div>
                      </td>
                      <td className={`${table.td} text-right`}>
                        {a.ackAt ? (
                          <div className="text-xs">
                            <div>Acknowledged {clock(a.ackAt)}</div>
                            <div className="text-zinc-500">{a.ackBy}</div>
                          </div>
                        ) : (
                          <Button size="sm" variant={a.level === "danger" ? "danger" : "secondary"} onClick={() => ackAlert(a.id)}>
                            Acknowledge
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
