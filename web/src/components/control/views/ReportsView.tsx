"use client";

import Link from "next/link";
import { useState } from "react";
import { ago, clock, type Report } from "@/lib/control/model";
import { useControl } from "@/lib/control/store";
import { ReportDialog } from "../dialogs";
import Icon from "../Icon";
import { Button, Card, cx, Empty, inputCls, Modal, PageHeader, table, Tag } from "../ui";

type Filter = "open" | "reviewed" | "all";

export default function ReportsView() {
  const { state, now, reviewReport, reopenReport, removeReport } = useControl();
  const [filter, setFilter] = useState<Filter>("open");
  const [query, setQuery] = useState("");
  const [dialog, setDialog] = useState<{ kind: "new" } | { kind: "edit"; id: string } | { kind: "delete"; id: string } | null>(null);
  const [error, setError] = useState("");
  const act = (p: Promise<{ ok: boolean; error?: string }>) => void p.then((r) => setError(r.ok ? "" : (r.error ?? "")));

  const q = query.trim().toLowerCase();
  const count = (f: Filter) => state.reports.filter((r) => (f === "open" ? !r.reviewedAt : f === "reviewed" ? !!r.reviewedAt : true)).length;
  const rows = state.reports
    .filter((r) => (filter === "open" ? !r.reviewedAt : filter === "reviewed" ? !!r.reviewedAt : true))
    .filter((r) => {
      if (!q) return true;
      const w = state.workers.find((x) => x.id === r.workerId);
      return [r.id, r.locationId, r.summary, r.defect ?? "", r.saidLocal ?? "", r.saidEn ?? "", r.helmetId, w?.name ?? ""].some((v) =>
        v.toLowerCase().includes(q),
      );
    })
    .sort((a, b) => b.at - a.at);
  const deleting = dialog?.kind === "delete" ? state.reports.find((r) => r.id === dialog.id) : undefined;

  return (
    <>
      <PageHeader
        title="Reports"
        description="Defects reported by voice from inside the locations, with what the worker said, the helmet that sent it and the inspection point."
        actions={
          <Button variant="primary" onClick={() => setDialog({ kind: "new" })}>
            <Icon name="plus" size={15} /> New report
          </Button>
        }
      />
      <Card flush>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] px-4 py-3">
          <div className="inline-flex rounded-md border border-white/[0.08] bg-white/[0.03] p-0.5 text-sm">
            {(
              [
                ["open", "To review"],
                ["reviewed", "Reviewed"],
                ["all", "All"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                aria-pressed={filter === key}
                className={cx("rounded px-3 py-1", filter === key ? "bg-white/10 font-medium text-zinc-100" : "text-zinc-400 hover:text-zinc-100")}
              >
                {label} <span className="text-zinc-500">{count(key)}</span>
              </button>
            ))}
          </div>
          <div className="relative w-72">
            <Icon name="search" size={15} className="absolute left-2.5 top-2.5 text-zinc-500" />
            <input
              className={cx(inputCls, "pl-8")}
              placeholder="Search location, defect, worker, words"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search reports"
            />
          </div>
        </div>
        {error && <p className="border-b border-red-500/30 bg-red-500/10 px-4 py-2 text-sm text-red-400">{error}</p>}
        {rows.length === 0 ? (
          <Empty>No reports here.</Empty>
        ) : (
          <div className={table.wrap}>
            <table className={table.table}>
              <thead>
                <tr>
                  <th className={table.th}>Report</th>
                  <th className={table.th}>Where</th>
                  <th className={table.th}>Finding and what the worker said</th>
                  <th className={table.th}>Reported by</th>
                  <th className={table.th}>Status</th>
                  <th className={`${table.th} text-right`}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <ReportRow
                    key={r.id}
                    r={r}
                    now={now}
                    onEdit={() => setDialog({ kind: "edit", id: r.id })}
                    onDelete={() => setDialog({ kind: "delete", id: r.id })}
                    onReview={() => act(reviewReport(r.id))}
                    onReopen={() => act(reopenReport(r.id))}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {dialog?.kind === "new" && <ReportDialog onClose={() => setDialog(null)} />}
      {dialog?.kind === "edit" && <ReportDialog reportId={dialog.id} onClose={() => setDialog(null)} />}
      {deleting && (
        <Modal
          title={`Delete ${deleting.id}?`}
          description={`${deleting.locationId}: ${deleting.summary}. This removes the report for everyone. Its alert stays in the alert log.`}
          onClose={() => setDialog(null)}
          footer={
            <>
              <Button onClick={() => setDialog(null)}>Cancel</Button>
              <Button
                variant="danger"
                onClick={() => {
                  act(removeReport(deleting.id));
                  setDialog(null);
                }}
              >
                Delete report
              </Button>
            </>
          }
        >
          <p className="text-sm text-zinc-400">Use this for duplicates or reports logged by mistake. To correct a report, edit it instead.</p>
        </Modal>
      )}
    </>
  );
}

function ReportRow({
  r,
  now,
  onEdit,
  onDelete,
  onReview,
  onReopen,
}: {
  r: Report;
  now: number;
  onEdit: () => void;
  onDelete: () => void;
  onReview: () => void;
  onReopen: () => void;
}) {
  const { state } = useControl();
  const w = state.workers.find((x) => x.id === r.workerId);
  const point = r.pointId ? state.points.find((p) => p.id === r.pointId) : undefined;
  const path = point?.pathId ? state.paths.find((p) => p.id === point.pathId) : undefined;
  const hasFields = r.defect || r.joint || r.size || r.leak !== null;

  return (
    <tr className={cx(table.row, "align-top")}>
      <td className={cx(table.td, "align-top")}>
        <div className="font-medium text-zinc-100">{r.id}</div>
        <div className="text-xs text-zinc-500">
          {clock(r.at)} · {ago(now, r.at)}
        </div>
      </td>
      <td className={cx(table.td, "align-top")}>
        <Link href={`/supervisor/map?location=${encodeURIComponent(r.locationId)}`} className="text-zinc-100 hover:underline">
          {r.locationId}
        </Link>
        {r.pointId && (
          <div className="text-xs text-zinc-500">
            {point ? `${point.label}${path ? ` · ${path.fromId} → ${path.toId}` : ""}` : "Point removed"}
          </div>
        )}
      </td>
      {/* The table cells default to no-wrap; this one must wrap long sentences in Indian scripts. */}
      <td className={cx(table.td, "w-full min-w-80 align-top !whitespace-normal")}>
        {hasFields ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-medium text-zinc-100 first-letter:uppercase">{r.defect ?? "Defect not given"}</span>
            {r.joint && <Tag>Joint {r.joint}</Tag>}
            {r.size && <Tag>{r.size}</Tag>}
            {r.leak === true && <Tag tone="warning">Leaking</Tag>}
            {r.leak === false && <Tag>Not leaking</Tag>}
            {r.photo && <Tag>Photo</Tag>}
          </div>
        ) : (
          <span className="text-zinc-100">{r.summary}</span>
        )}
        {/* English first; the worker's own words, as spoken, underneath in small type. */}
        {r.saidLocal || r.saidEn ? (
          <blockquote className="mt-1.5 border-l-2 border-white/10 pl-2.5 break-words">
            {r.saidEn && <p className="text-sm text-zinc-200">“{r.saidEn}”</p>}
            {r.saidLocal && (
              <p lang={r.lang ?? undefined} className="mt-0.5 text-xs text-zinc-500">
                {r.saidLocal}
              </p>
            )}
          </blockquote>
        ) : (
          <p className="mt-1 text-xs text-zinc-500">{r.workerId ? "No recording kept" : "Logged in Site Control"}</p>
        )}
      </td>
      <td className={cx(table.td, "align-top")}>
        {w ? (
          <Link href={`/supervisor/workers/${w.id}`} className="text-zinc-100 hover:underline">
            {w.name}
          </Link>
        ) : (
          <span className="text-zinc-400">{r.workerId ? "Removed worker" : "Site Control"}</span>
        )}
        {r.helmetId && <div className="font-mono text-xs text-zinc-500">{r.helmetId}</div>}
      </td>
      <td className={cx(table.td, "align-top")}>
        {r.reviewedAt ? (
          <div className="space-y-1 text-xs">
            <Tag tone="success">Reviewed</Tag>
            <div className="text-zinc-500">
              {clock(r.reviewedAt)} · {r.reviewedBy?.replace(/ \(.*\)$/, "")}
            </div>
            <Button size="sm" variant="ghost" onClick={onReopen}>
              Reopen
            </Button>
          </div>
        ) : (
          <div className="space-y-1.5">
            <Tag tone="warning">To review</Tag>
            <div>
              <Button size="sm" onClick={onReview}>
                Mark reviewed
              </Button>
            </div>
          </div>
        )}
      </td>
      <td className={cx(table.td, "text-right align-top")}>
        <div className="flex justify-end gap-1.5">
          <Button size="sm" onClick={onEdit}>
            Edit
          </Button>
          <Button size="sm" variant="ghost" onClick={onDelete} aria-label={`Delete ${r.id}`}>
            Delete
          </Button>
        </div>
      </td>
    </tr>
  );
}
