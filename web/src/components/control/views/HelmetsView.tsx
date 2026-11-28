"use client";

import Link from "next/link";
import { useState } from "react";
import { ago, formatDate, isPast } from "@/lib/control/model";
import { useControl } from "@/lib/control/store";
import { AssignHelmetDialog, EditHelmetDialog, RegisterHelmetDialog, ScanTagDialog } from "../dialogs";
import Icon from "../Icon";
import { Button, Card, cx, Empty, Modal, PageHeader, table, Tag } from "../ui";

type Filter = "all" | "live" | "assigned" | "available" | "maintenance";

export default function HelmetsView() {
  const { state, now, helmetHolder, setHelmetStatus, removeHelmet } = useControl();
  const [filter, setFilter] = useState<Filter>("all");
  // A scanned tag link (/supervisor/helmets?scan=HLM-07) opens straight into the scan dialog for that helmet.
  const [dialog, setDialog] = useState<
    | { kind: "register" }
    | { kind: "assign"; helmetId: string; workerId?: string }
    | { kind: "scan"; helmetId?: string }
    | { kind: "edit"; helmetId: string }
    | { kind: "remove"; helmetId: string }
    | null
  >(() => {
    const scan = new URLSearchParams(window.location.search).get("scan");
    return scan ? { kind: "scan", helmetId: scan.toUpperCase() } : null;
  });
  function closeDialog() {
    if (window.location.search) window.history.replaceState(null, "", window.location.pathname);
    setDialog(null);
  }
  const [error, setError] = useState("");

  const rows = state.helmets.map((h) => {
    const holder = helmetHolder(h.id);
    const overdue = isPast(h.calibrationDue, now);
    const state: Filter = h.status !== "in_service" ? "maintenance" : holder?.assignment ? "live" : holder ? "assigned" : "available";
    return { h, holder, overdue, state };
  });
  const count = (f: Filter) => (f === "all" ? rows.length : rows.filter((r) => r.state === f).length);
  const shown = rows.filter((r) => filter === "all" || r.state === filter);

  return (
    <>
      <PageHeader
        title="Helmets"
        description="Device inventory: who carries each helmet, battery, firmware and gas sensor calibration."
        actions={
          <>
            <Button onClick={() => setDialog({ kind: "scan" })}>
              <Icon name="scan" size={15} /> Scan helmet tag
            </Button>
            <Button variant="primary" onClick={() => setDialog({ kind: "register" })}>
              <Icon name="plus" size={15} /> Register helmet
            </Button>
          </>
        }
      />
      <Card flush>
        <div className="border-b border-white/[0.08] px-4 py-3">
          <div className="inline-flex rounded-md border border-white/[0.08] bg-white/[0.03] p-0.5 text-sm">
            {(
              [
                ["all", "All"],
                ["live", "In use"],
                ["assigned", "Assigned, off shift"],
                ["available", "Available"],
                ["maintenance", "Maintenance"],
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
                {label} <span className="text-zinc-500">{count(key)}</span>
              </button>
            ))}
          </div>
        </div>
        {error && <p className="border-b border-red-500/30 bg-red-500/10 px-4 py-2 text-sm text-red-400">{error}</p>}
        {shown.length === 0 ? (
          <Empty>No helmets here.</Empty>
        ) : (
          <div className={table.wrap}>
            <table className={table.table}>
              <thead>
                <tr>
                  <th className={table.th}>Helmet</th>
                  <th className={table.th}>Status</th>
                  <th className={table.th}>Carried by</th>
                  <th className={`${table.th} text-right`}>Battery</th>
                  <th className={table.th}>Firmware</th>
                  <th className={table.th}>Calibration due</th>
                  <th className={table.th}>Last seen</th>
                  <th className={`${table.th} text-right`}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {shown.map(({ h, holder, overdue, state: st }) => (
                  <tr key={h.id} className={table.row}>
                    <td className={table.td}>
                      <div className="font-medium text-zinc-100">{h.id}</div>
                      <div className="text-xs text-zinc-500">{h.serial}</div>
                    </td>
                    <td className={table.td}>
                      {st === "live" && <Tag tone="success">In use · {holder?.assignment?.locationId}</Tag>}
                      {st === "assigned" && <Tag>Assigned</Tag>}
                      {st === "available" && (overdue ? <Tag tone="danger">Calibration overdue</Tag> : <Tag>Available</Tag>)}
                      {st === "maintenance" && <Tag tone="warning">{h.status === "retired" ? "Retired" : "Maintenance"}</Tag>}
                    </td>
                    <td className={table.td}>
                      {holder ? (
                        <Link href={`/supervisor/workers/${holder.id}`} className="text-zinc-100 hover:underline">
                          {holder.name}
                        </Link>
                      ) : (
                        <span className="text-zinc-500">—</span>
                      )}
                    </td>
                    <td className={cx(table.td, "text-right tabular-nums")}>
                      <span className={h.battery < 20 ? "font-semibold text-red-400" : ""}>{h.battery}%</span>
                    </td>
                    <td className={table.td}>{h.firmware}</td>
                    <td className={table.td}>
                      <span className={overdue ? "font-medium text-red-400" : ""}>
                        {formatDate(h.calibrationDue)}
                        {overdue && " · overdue"}
                      </span>
                    </td>
                    <td className={table.td}>{ago(now, h.lastSeenAt)}</td>
                    <td className={`${table.td} text-right`}>
                      <div className="flex justify-end gap-1.5">
                        <Button size="sm" variant="ghost" onClick={() => setDialog({ kind: "edit", helmetId: h.id })}>
                          Edit
                        </Button>
                        {!holder && (
                          <Button size="sm" variant="ghost" onClick={() => setDialog({ kind: "remove", helmetId: h.id })}>
                            Delete
                          </Button>
                        )}
                        {h.status === "in_service" && !holder && !overdue && (
                          <Button size="sm" onClick={() => setDialog({ kind: "assign", helmetId: h.id })}>
                            Assign
                          </Button>
                        )}
                        {holder && !holder.assignment && (
                          <Button size="sm" onClick={() => setDialog({ kind: "assign", helmetId: h.id, workerId: holder.id })}>
                            Return
                          </Button>
                        )}
                        {h.status === "in_service" ? (
                          <Button
                            size="sm"
                            disabled={!!holder}
                            title={holder ? "Return the helmet first" : undefined}
                            onClick={() => {
                              void setHelmetStatus(h.id, "maintenance").then((r) => setError(r.ok ? "" : r.error));
                            }}
                          >
                            Maintenance
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            onClick={() => {
                              void setHelmetStatus(h.id, "in_service").then((r) => setError(r.ok ? "" : r.error));
                            }}
                          >
                            Return to service
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {dialog?.kind === "register" && <RegisterHelmetDialog onClose={() => setDialog(null)} />}
      {dialog?.kind === "edit" && <EditHelmetDialog helmetId={dialog.helmetId} onClose={() => setDialog(null)} />}
      {dialog?.kind === "remove" && (
        <Modal
          title={`Delete ${dialog.helmetId}?`}
          description="Removes the helmet from the inventory, for example when it is scrapped or moved to another site. Its past alerts and reports keep its ID."
          onClose={() => setDialog(null)}
          footer={
            <>
              <Button onClick={() => setDialog(null)}>Cancel</Button>
              <Button
                variant="danger"
                onClick={() => {
                  void removeHelmet(dialog.helmetId).then((r) => setError(r.ok ? "" : r.error));
                  setDialog(null);
                }}
              >
                Delete helmet
              </Button>
            </>
          }
        >
          <p className="text-sm text-zinc-400">To take it out of use for a while, send it to maintenance instead.</p>
        </Modal>
      )}
      {dialog?.kind === "scan" && <ScanTagDialog initialHelmetId={dialog.helmetId} onClose={closeDialog} />}
      {dialog?.kind === "assign" && (
        <AssignHelmetDialog helmetId={dialog.helmetId} workerId={dialog.workerId} onClose={() => setDialog(null)} />
      )}
    </>
  );
}
