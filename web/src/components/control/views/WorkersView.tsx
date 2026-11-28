"use client";

import Link from "next/link";
import { useState } from "react";
import { duration, formatDate, isPast, LANG_NAME } from "@/lib/control/model";
import { useControl } from "@/lib/control/store";
import { AddWorkerDialog, AssignHelmetDialog, AssignLocationDialog } from "../dialogs";
import Icon from "../Icon";
import { Button, Card, cx, Empty, inputCls, PageHeader, StatusBadge, table, Tag } from "../ui";

type Filter = "all" | "on" | "off" | "nohelmet";
type Dialog =
  | { kind: "add" }
  | { kind: "edit"; workerId: string }
  | { kind: "assign"; workerId: string }
  | { kind: "helmet"; workerId: string }
  | null;

export default function WorkersView() {
  const { state, now, levels, endAssignment } = useControl();
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [dialog, setDialog] = useState<Dialog>(null);
  const [error, setError] = useState("");

  const counts = {
    all: state.workers.length,
    on: state.workers.filter((w) => w.assignment).length,
    off: state.workers.filter((w) => !w.assignment).length,
    nohelmet: state.workers.filter((w) => !w.helmetId).length,
  };
  const q = query.trim().toLowerCase();
  const rows = state.workers.filter((w) => {
    if (filter === "on" && !w.assignment) return false;
    if (filter === "off" && w.assignment) return false;
    if (filter === "nohelmet" && w.helmetId) return false;
    return !q || [w.name, w.id, w.crew, w.helmetId ?? "", w.assignment?.locationId ?? ""].some((v) => v.toLowerCase().includes(q));
  });

  return (
    <>
      <PageHeader
        title="Workers"
        description="Crew roster, helmet assignments and where each worker is on shift."
        actions={
          <Button variant="primary" onClick={() => setDialog({ kind: "add" })}>
            <Icon name="plus" size={15} /> Add worker
          </Button>
        }
      />

      <Card flush>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] px-4 py-3">
          <div className="inline-flex rounded-md border border-white/[0.08] bg-white/[0.03] p-0.5 text-sm">
            {(
              [
                ["all", "All"],
                ["on", "On shift"],
                ["off", "Off shift"],
                ["nohelmet", "No helmet"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                aria-pressed={filter === key}
                className={cx(
                  "rounded px-3 py-1",
                  filter === key ? "bg-white/10 font-medium text-zinc-100" : "text-zinc-400 hover:text-zinc-100",
                )}
              >
                {label} <span className="text-zinc-500">{counts[key]}</span>
              </button>
            ))}
          </div>
          <div className="relative w-64">
            <Icon name="search" size={15} className="absolute left-2.5 top-2.5 text-zinc-500" />
            <input
              className={cx(inputCls, "pl-8")}
              placeholder="Search name, ID, helmet, location"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search workers"
            />
          </div>
        </div>
        {error && <p className="border-b border-red-500/30 bg-red-500/10 px-4 py-2 text-sm text-red-400">{error}</p>}
        {rows.length === 0 ? (
          <Empty>No workers match.</Empty>
        ) : (
          <div className={table.wrap}>
            <table className={table.table}>
              <thead>
                <tr>
                  <th className={table.th}>Worker</th>
                  <th className={table.th}>Crew</th>
                  <th className={table.th}>Language</th>
                  <th className={table.th}>Helmet</th>
                  <th className={table.th}>Assignment</th>
                  <th className={table.th}>Status</th>
                  <th className={table.th}>Training valid until</th>
                  <th className={`${table.th} text-right`}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((w) => {
                  const expired = isPast(w.trainingValidUntil, now);
                  return (
                    <tr key={w.id} className={table.row}>
                      <td className={table.td}>
                        <Link href={`/supervisor/workers/${w.id}`} className="font-medium text-zinc-100 hover:underline">
                          {w.name}
                        </Link>
                        <div className="text-xs text-zinc-500">{w.id}</div>
                      </td>
                      <td className={table.td}>{w.crew}</td>
                      <td className={table.td}>{LANG_NAME[w.lang]}</td>
                      <td className={table.td}>{w.helmetId ?? <span className="text-zinc-500">None</span>}</td>
                      <td className={table.td}>
                        {w.assignment ? (
                          <>
                            <div className="text-zinc-100">
                              {w.assignment.locationId} · {w.assignment.position === "entry" ? "Entry" : "Standby"}
                            </div>
                            <div className="text-xs text-zinc-500">for {duration(now, w.assignment.since)}</div>
                          </>
                        ) : (
                          <span className="text-zinc-500">Off shift</span>
                        )}
                      </td>
                      <td className={table.td}>
                        {w.assignment ? (
                          <div className="flex items-center gap-2">
                            <StatusBadge level={levels[w.id]} sos={!!w.sos} />
                            {!w.live.online && (
                              <span title="Site Control has had no readings from this helmet for over 10 seconds: the helmet is off, out of signal, or (in this prototype) its simulator tab is closed, set offline or paused in the background.">
                                <Tag tone="warning">Helmet not sending</Tag>
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-zinc-500">—</span>
                        )}
                      </td>
                      <td className={table.td}>
                        {expired ? <Tag tone="danger">Expired {formatDate(w.trainingValidUntil)}</Tag> : formatDate(w.trainingValidUntil)}
                      </td>
                      <td className={`${table.td} text-right`}>
                        <div className="flex justify-end gap-1.5">
                          <Button size="sm" variant="ghost" onClick={() => setDialog({ kind: "edit", workerId: w.id })}>
                            Edit
                          </Button>
                          {w.assignment ? (
                            <>
                              <Button size="sm" onClick={() => setDialog({ kind: "assign", workerId: w.id })}>
                                Move
                              </Button>
                              <Button
                                size="sm"
                                onClick={() => {
                                  void endAssignment(w.id).then((r) => setError(r.ok ? "" : r.error));
                                }}
                              >
                                End shift
                              </Button>
                            </>
                          ) : (
                            <>
                              <Button size="sm" onClick={() => setDialog({ kind: "assign", workerId: w.id })}>
                                Assign
                              </Button>
                              <Button size="sm" onClick={() => setDialog({ kind: "helmet", workerId: w.id })}>
                                Helmet
                              </Button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {dialog?.kind === "add" && <AddWorkerDialog onClose={() => setDialog(null)} />}
      {dialog?.kind === "edit" && <AddWorkerDialog workerId={dialog.workerId} onClose={() => setDialog(null)} />}
      {dialog?.kind === "assign" && <AssignLocationDialog workerId={dialog.workerId} onClose={() => setDialog(null)} />}
      {dialog?.kind === "helmet" && <AssignHelmetDialog workerId={dialog.workerId} onClose={() => setDialog(null)} />}
    </>
  );
}
