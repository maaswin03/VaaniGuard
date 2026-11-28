"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ago,
  clock,
  formatDate,
  OUTCOME_LABEL,
  type Incident,
  type IncidentOutcome,
  type IncidentSource,
  type Worker,
} from "@/lib/control/model";
import { useControl } from "@/lib/control/store";
import Select from "@/components/ui/Select";
import { CloseIncidentDialog } from "../dialogs";
import {
  Button,
  Card,
  cx,
  Empty,
  ErrorText,
  inputCls,
  Modal,
  PageHeader,
  StatusBadge,
  table,
  Tag,
} from "../ui";

const REASONS = [
  "Gas alarm",
  "Flooding risk",
  "Structural risk",
  "Heavy rain",
  "Evacuation drill",
];
const SOURCE_LABEL: Record<IncidentSource, string> = {
  worker: "Worker",
  automatic: "Helmet rules",
  supervisor: "Site Control",
  demo: "Demo",
};

function span(from: number, to?: number) {
  if (!to) return "—";
  const s = Math.max(0, Math.round((to - from) / 1000));
  return s < 90
    ? `${s} s`
    : s < 5400
      ? `${Math.round(s / 60)} min`
      : `${(s / 3600).toFixed(1)} h`;
}

export default function SosView() {
  const { state } = useControl();
  const active = state.workers
    .filter((w) => w.sos)
    .sort((a, b) => b.sos!.at - a.sos!.at);
  const activeIds = new Set(
    active.map((w) => w.sos?.incidentId).filter(Boolean),
  );
  const history = state.incidents.filter((i) => !activeIds.has(i.id));

  return (
    <>
      <PageHeader
        title="SOS"
        description="Raise an SOS for everyone at a location, handle the incidents that are open, and look back at every incident since the site started."
      />
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <RaiseCard />
        <ActiveCard workers={active} />
      </div>
      <HistoryCard incidents={history} />
    </>
  );
}

// Raise SOS for everyone on shift at one location. Each helmet sounds its alarm and says "come out now" in the worker's language.
function RaiseCard() {
  const { state, raiseSosAt } = useControl();
  const withCrew = state.locations.map((l) => ({
    l,
    crew: state.workers.filter(
      (w) => w.assignment?.locationId === l.id && w.helmetId,
    ),
  }));
  const firstBusy = withCrew.find((x) => x.crew.length)?.l.id ?? "";
  const [locationId, setLocationId] = useState(firstBusy);
  const [reason, setReason] = useState(REASONS[0]);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const crew = withCrew.find((x) => x.l.id === locationId)?.crew ?? [];
  const targets = crew.filter((w) => !w.sos);

  return (
    <Card title="Raise SOS at a location">
      {state.locations.length === 0 ? (
        <Empty>Add a location first.</Empty>
      ) : (
        <div className="space-y-4">
          <div>
            <span className="mb-1 block text-sm font-medium text-zinc-200">
              Location
            </span>
            <Select
              aria-label="Location"
              value={locationId}
              onChange={(v) => {
                setLocationId(v);
                setDone("");
              }}
              placeholder="Choose a location"
              options={withCrew.map(({ l, crew }) => ({
                value: l.id,
                label: l.id,
                hint: crew.length
                  ? `${crew.length} on shift · ${l.type}`
                  : `Nobody on shift · ${l.type}`,
              }))}
            />
          </div>

          <div>
            <span className="mb-1 block text-sm font-medium text-zinc-200">
              Reason
            </span>
            <input
              className={inputCls}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              aria-label="Reason"
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {REASONS.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setReason(r)}
                  className={cx(
                    "rounded-full border px-2.5 py-0.5 text-xs",
                    r === reason
                      ? "border-zinc-300 text-zinc-100"
                      : "border-white/15 text-zinc-400 hover:text-zinc-100",
                  )}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="mb-1.5 block text-sm font-medium text-zinc-200">
              Who will be alerted
            </span>
            {crew.length === 0 ? (
              <p className="text-sm text-zinc-500">
                Nobody is on shift at {locationId || "this location"}.
              </p>
            ) : (
              <ul className="divide-y divide-white/[0.05] rounded-md border border-white/[0.08]">
                {crew.map((w) => (
                  <li
                    key={w.id}
                    className="flex items-center justify-between gap-3 px-3 py-2 text-sm"
                  >
                    <span>
                      <span className="text-zinc-100">{w.name}</span>
                      <span className="text-xs text-zinc-500">
                        {" "}
                        ·{" "}
                        {w.assignment?.position === "entry"
                          ? "inside"
                          : "standby at the opening"}{" "}
                        · {w.helmetId}
                      </span>
                    </span>
                    {w.sos ? (
                      <Tag tone="danger">Already in SOS</Tag>
                    ) : w.live.online ? (
                      <span className="text-xs text-emerald-400">
                        Helmet live
                      </span>
                    ) : (
                      <Tag tone="warning">Helmet not sending</Tag>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <ErrorText>{error}</ErrorText>
          {done && (
            <p className="rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
              {done}
            </p>
          )}
          <Button
            variant="danger"
            disabled={!targets.length || !reason.trim()}
            onClick={() => setConfirm(true)}
          >
            Raise SOS for {targets.length || "no"} worker
            {targets.length === 1 ? "" : "s"}
          </Button>
        </div>
      )}

      {confirm && (
        <Modal
          title={`Raise SOS at ${locationId}?`}
          description={`${targets.map((w) => w.name).join(", ")}. Each helmet sounds its alarm and tells the worker to come out now, in their own language.`}
          onClose={() => setConfirm(false)}
          footer={
            <>
              <Button onClick={() => setConfirm(false)}>Cancel</Button>
              <Button
                variant="danger"
                disabled={busy}
                onClick={() => {
                  setBusy(true);
                  void raiseSosAt(locationId, reason.trim()).then((r) => {
                    setBusy(false);
                    setConfirm(false);
                    setError(r.ok ? "" : r.error);
                    setDone(
                      r.ok
                        ? `SOS raised for ${targets.length} worker${targets.length === 1 ? "" : "s"} at ${locationId}.`
                        : "",
                    );
                  });
                }}
              >
                {busy ? "Raising…" : "Raise SOS"}
              </Button>
            </>
          }
        >
          <p className="text-sm text-zinc-400">Reason: {reason}</p>
        </Modal>
      )}
    </Card>
  );
}

function ActiveCard({ workers }: { workers: Worker[] }) {
  const { now, ackSos, dispatchRescue } = useControl();
  const [closing, setClosing] = useState<string | null>(null);
  return (
    <Card
      title="Active incidents"
      actions={
        workers.length ? (
          <Tag tone="danger">{workers.length} open</Tag>
        ) : (
          <span className="text-xs text-zinc-500">None</span>
        )
      }
      flush
    >
      {workers.length === 0 ? (
        <Empty>No SOS is active. Every worker on shift is accounted for.</Empty>
      ) : (
        <ul className="divide-y divide-white/[0.05]">
          {workers.map((w) => {
            const s = w.sos!;
            return (
              <li key={w.id} className="px-4 py-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <StatusBadge level="danger" sos={!s.ackAt} label="SOS" />
                      <Link
                        href={`/supervisor/workers/${w.id}`}
                        className="font-medium text-zinc-100 hover:underline"
                      >
                        {w.name}
                      </Link>
                      <span className="text-sm text-zinc-500">
                        {w.assignment?.locationId} · {w.helmetId}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-zinc-300">{s.trigger}</p>
                  </div>
                  <span className="text-xs text-zinc-500">
                    raised {ago(now, s.at)}
                  </span>
                </div>
                <ol className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-xs">
                  <Step done label="Raised" at={s.at} />
                  <Step
                    done={!!s.ackAt}
                    label={
                      s.ackAt ? `Acknowledged · ${s.ackBy}` : "Not acknowledged"
                    }
                    at={s.ackAt}
                  />
                  <Step
                    done={!!s.rescueAt}
                    label={
                      s.rescueAt
                        ? "Rescue team dispatched"
                        : "Rescue not dispatched"
                    }
                    at={s.rescueAt}
                  />
                </ol>
                <div className="mt-3 flex flex-wrap gap-2">
                  {!s.ackAt && (
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => void ackSos(w.id)}
                    >
                      Acknowledge
                    </Button>
                  )}
                  {!s.rescueAt && (
                    <Button size="sm" onClick={() => void dispatchRescue(w.id)}>
                      Dispatch rescue team
                    </Button>
                  )}
                  <Button size="sm" onClick={() => setClosing(w.id)}>
                    Close incident
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {closing && (
        <CloseIncidentDialog
          workerId={closing}
          onClose={() => setClosing(null)}
        />
      )}
    </Card>
  );
}

function Step({
  done,
  label,
  at,
}: {
  done: boolean;
  label: string;
  at?: number;
}) {
  return (
    <li className="flex items-center gap-1.5">
      <span
        className={cx(
          "h-2 w-2 rounded-full",
          done ? "bg-emerald-500" : "bg-zinc-700",
        )}
      />
      <span className={done ? "text-zinc-200" : "text-zinc-500"}>{label}</span>
      {at && <span className="text-zinc-500">{clock(at)}</span>}
    </li>
  );
}

type Filter = "all" | IncidentOutcome;

function HistoryCard({ incidents }: { incidents: Incident[] }) {
  const [filter, setFilter] = useState<Filter>("all");
  const rows = incidents.filter(
    (i) => filter === "all" || i.outcome === filter,
  );
  const count = (f: Filter) =>
    incidents.filter((i) => f === "all" || i.outcome === f).length;

  return (
    <Card className="mt-5" title="Incident history" flush>
      <div className="border-b border-white/[0.08] px-4 py-3">
        <div className="inline-flex flex-wrap rounded-md border border-white/[0.08] bg-white/[0.03] p-0.5 text-sm">
          {(
            [
              ["all", "All"],
              ["out", "Brought out"],
              ["false_alarm", "False alarm"],
              ["cancelled", "Cancelled"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              aria-pressed={filter === key}
              className={cx(
                "rounded px-3 py-1",
                filter === key
                  ? "bg-white/10 font-medium text-zinc-100"
                  : "text-zinc-400 hover:text-zinc-100",
              )}
            >
              {label} <span className="text-zinc-500">{count(key)}</span>
            </button>
          ))}
        </div>
      </div>
      {rows.length === 0 ? (
        <Empty>No past incidents{filter === "all" ? " yet" : " here"}.</Empty>
      ) : (
        <div className={table.wrap}>
          <table className={table.table}>
            <thead>
              <tr>
                <th className={table.th}>Raised</th>
                <th className={table.th}>Worker</th>
                <th className={table.th}>Location</th>
                <th className={table.th}>Raised by</th>
                <th className={table.th}>Trigger</th>
                <th className={`${table.th} text-right`}>Acknowledged in</th>
                <th className={`${table.th} text-right`}>Rescue sent in</th>
                <th className={`${table.th} text-right`}>Lasted</th>
                <th className={table.th}>Outcome</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((i) => (
                <tr key={i.id} className={cx(table.row, "align-top")}>
                  <td className={table.td}>
                    <div className="text-zinc-100">{clock(i.raisedAt)}</div>
                    <div className="text-xs text-zinc-500">
                      {formatDate(
                        new Date(i.raisedAt).toISOString().slice(0, 10),
                      )}
                    </div>
                  </td>
                  <td className={table.td}>
                    {i.workerId ? (
                      <Link
                        href={`/supervisor/workers/${i.workerId}`}
                        className="text-zinc-100 hover:underline"
                      >
                        {i.workerName}
                      </Link>
                    ) : (
                      <span className="text-zinc-400">
                        {i.workerName || "Removed worker"}
                      </span>
                    )}
                    <div className="font-mono text-xs text-zinc-500">
                      {i.helmetId}
                    </div>
                  </td>
                  <td className={table.td}>{i.locationId || "—"}</td>
                  <td className={table.td}>
                    <Tag
                      tone={i.source === "supervisor" ? "warning" : undefined}
                    >
                      {SOURCE_LABEL[i.source]}
                    </Tag>
                  </td>
                  <td className={cx(table.td, "min-w-64 !whitespace-normal")}>
                    {i.trigger.replace(/^Automatic: /, "")}
                  </td>
                  <td className={`${table.td} text-right tabular-nums`}>
                    {span(i.raisedAt, i.ackAt)}
                  </td>
                  <td className={`${table.td} text-right tabular-nums`}>
                    {span(i.raisedAt, i.rescueAt)}
                  </td>
                  <td className={`${table.td} text-right tabular-nums`}>
                    {span(i.raisedAt, i.closedAt)}
                  </td>
                  <td className={cx(table.td, "!whitespace-normal")}>
                    {i.outcome ? (
                      <Tag tone={i.outcome === "out" ? "success" : undefined}>
                        {OUTCOME_LABEL[i.outcome]}
                      </Tag>
                    ) : (
                      <Tag tone="warning">Not closed</Tag>
                    )}
                    {i.closedBy && (
                      <div className="mt-1 text-xs text-zinc-500">
                        by {i.closedBy}
                      </div>
                    )}
                    {i.note && (
                      <div className="mt-0.5 text-xs text-zinc-400">
                        {i.note}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
