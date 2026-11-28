"use client";

import Link from "next/link";
import { useState } from "react";
import { worst, type Level } from "@/lib/sensors";
import { useControl } from "@/lib/control/store";
import { AddLocationDialog, AssignLocationDialog } from "../dialogs";
import Icon from "../Icon";
import { Button, Card, Empty, Modal, PageHeader, StatusBadge, table, Tag } from "../ui";

export default function LocationsView() {
  const { state, levels, removeLocation } = useControl();
  const [dialog, setDialog] = useState<
    | { kind: "add" }
    | { kind: "edit"; locationId: string }
    | { kind: "assign"; locationId: string }
    | { kind: "remove"; locationId: string }
    | null
  >(null);
  const [error, setError] = useState("");

  return (
    <>
      <PageHeader
        title="Locations"
        description="Manholes, mine sections, tunnels and wet wells on this site, and who is working at each."
        actions={
          <Button variant="primary" onClick={() => setDialog({ kind: "add" })}>
            <Icon name="plus" size={15} /> Add location
          </Button>
        }
      />
      <Card flush>
        {error && <p className="border-b border-red-500/30 bg-red-500/10 px-4 py-2 text-sm text-red-400">{error}</p>}
        {state.locations.length === 0 ? (
          <Empty>No locations yet.</Empty>
        ) : (
          <div className={table.wrap}>
            <table className={table.table}>
              <thead>
                <tr>
                  <th className={table.th}>Location</th>
                  <th className={table.th}>Type</th>
                  <th className={table.th}>Area</th>
                  <th className={table.th}>Position</th>
                  <th className={`${table.th} text-right`}>Depth</th>
                  <th className={table.th}>Workers</th>
                  <th className={table.th}>Status</th>
                  <th className={`${table.th} text-right`}>Open reports</th>
                  <th className={`${table.th} text-right`}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {state.locations.map((l) => {
                  const present = state.workers.filter((w) => w.assignment?.locationId === l.id);
                  const entry = present.filter((w) => w.assignment?.position === "entry");
                  const standby = present.filter((w) => w.assignment?.position === "standby");
                  const level: Level = worst(...present.map((w) => levels[w.id]));
                  const sos = present.some((w) => w.sos);
                  const reports = state.reports.filter((r) => r.locationId === l.id && !r.reviewedAt).length;
                  return (
                    <tr key={l.id} className={table.row}>
                      <td className={table.td}>
                        <div className="font-medium text-zinc-100">{l.id}</div>
                        <div className="text-xs text-zinc-500">
                          {l.name !== l.id ? l.name : ""}
                          {l.notes ? `${l.name !== l.id ? " · " : ""}${l.notes}` : ""}
                        </div>
                      </td>
                      <td className={table.td}>{l.type}</td>
                      <td className={table.td}>
                        {state.areas.find((a) => a.id === l.areaId)?.name ?? <span className="text-zinc-500">{l.zone}</span>}
                      </td>
                      <td className={table.td}>
                        {l.lat !== null && l.lng !== null ? (
                          <Link href={`/supervisor/map?location=${encodeURIComponent(l.id)}`} className="font-mono text-xs text-zinc-300 hover:underline">
                            {l.lat.toFixed(5)}, {l.lng.toFixed(5)}
                          </Link>
                        ) : (
                          <Link href={`/supervisor/map?location=${encodeURIComponent(l.id)}`} className="text-xs text-amber-400 hover:underline">
                            Not pinned
                          </Link>
                        )}
                      </td>
                      <td className={`${table.td} text-right tabular-nums`}>{l.depthM} m</td>
                      <td className={`${table.td} whitespace-normal`}>
                        {present.length === 0 ? (
                          <span className="text-zinc-500">None</span>
                        ) : (
                          <div className="space-y-0.5">
                            {[...entry, ...standby].map((w) => (
                              <div key={w.id}>
                                <Link href={`/supervisor/workers/${w.id}`} className="text-zinc-100 hover:underline">
                                  {w.name}
                                </Link>
                                <span className="text-xs text-zinc-500"> · {w.assignment?.position === "entry" ? "Entry" : "Standby"}</span>
                              </div>
                            ))}
                            {entry.length > 0 && standby.length === 0 && <Tag tone="warning">No standby attendant</Tag>}
                          </div>
                        )}
                      </td>
                      <td className={table.td}>
                        {present.length ? <StatusBadge level={level} sos={sos} /> : <span className="text-xs text-zinc-500">Idle</span>}
                      </td>
                      <td className={`${table.td} text-right tabular-nums`}>{reports || <span className="text-zinc-500">0</span>}</td>
                      <td className={`${table.td} text-right`}>
                        <div className="flex justify-end gap-1.5">
                          <Button size="sm" onClick={() => setDialog({ kind: "assign", locationId: l.id })}>
                            Assign worker
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => setDialog({ kind: "edit", locationId: l.id })}>
                            Edit
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={present.length > 0}
                            title={present.length ? "Move the workers out first" : undefined}
                            onClick={() => setDialog({ kind: "remove", locationId: l.id })}
                          >
                            Remove
                          </Button>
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

      {dialog?.kind === "add" && <AddLocationDialog onClose={() => setDialog(null)} />}
      {dialog?.kind === "edit" && <AddLocationDialog editId={dialog.locationId} onClose={() => setDialog(null)} />}
      {dialog?.kind === "remove" && (
        <Modal
          title={`Remove ${dialog.locationId}?`}
          description={(() => {
            const paths = state.paths.filter((p) => p.fromId === dialog.locationId || p.toId === dialog.locationId);
            const points = state.points.filter((p) => p.locationId === dialog.locationId || paths.some((x) => x.id === p.pathId));
            return `Also deletes ${paths.length} connected path${paths.length === 1 ? "" : "s"} and ${points.length} inspection point${points.length === 1 ? "" : "s"}. Reports at this location stay on record.`;
          })()}
          onClose={() => setDialog(null)}
          footer={
            <>
              <Button onClick={() => setDialog(null)}>Cancel</Button>
              <Button
                variant="danger"
                onClick={() => {
                  void removeLocation(dialog.locationId).then((r) => setError(r.ok ? "" : r.error));
                  setDialog(null);
                }}
              >
                Remove location
              </Button>
            </>
          }
        >
          <p className="text-sm text-zinc-400">This can&apos;t be undone.</p>
        </Modal>
      )}
      {dialog?.kind === "assign" && <AssignLocationDialog locationId={dialog.locationId} onClose={() => setDialog(null)} />}
    </>
  );
}
