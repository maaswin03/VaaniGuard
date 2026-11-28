"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { ago, clock, duration, formatDate, isPast, LANG_NAME, QUICK_REPLIES, type TranscriptLine } from "@/lib/control/model";
import { useControl } from "@/lib/control/store";
import { MAX_RECORDING_MS, useRecorder } from "@/lib/voice";
import type { Lang } from "@/lib/sensors";
import { AddWorkerDialog, AssignHelmetDialog, AssignLocationDialog, CloseIncidentDialog, ReportDialog } from "../dialogs";
import Icon from "../Icon";
import { ReadingTile } from "../readings";
import { Button, Card, cx, Empty, Modal, StatusBadge, Tag } from "../ui";

export default function WorkerDetailView() {
  const { id } = useParams<{ id: string }>();
  const c = useControl();
  const { state, now, levels, history } = c;
  const w = c.worker(id);
  const router = useRouter();
  const [dialog, setDialog] = useState<"assign" | "helmet" | "edit" | "remove" | null>(null);
  const [reportId, setReportId] = useState<string | null>(null);
  const [closing, setClosing] = useState(false);
  const [error, setError] = useState("");
  const [replyError, setReplyError] = useState("");

  if (!w) {
    return (
      <Card>
        <Empty>
          Worker {id} not found.{" "}
          <Link href="/supervisor/workers" className="font-medium text-zinc-100 underline">
            Back to workers
          </Link>
        </Empty>
      </Card>
    );
  }

  const live = !!w.assignment && !!w.helmetId;
  const h = c.helmet(w.helmetId);
  const loc = c.location(w.assignment?.locationId);
  const standby = state.workers.find(
    (x) => x.id !== w.id && x.assignment?.locationId === w.assignment?.locationId && x.assignment?.position === "standby",
  );
  const reports = state.reports.filter((r) => r.workerId === w.id);
  const alerts = state.alerts.filter((a) => a.workerId === w.id).slice(0, 5);
  const hist = history[w.id];
  const act = (p: Promise<{ ok: boolean; error?: string }>) => void p.then((r) => setError(r.ok ? "" : (r.error ?? "")));

  return (
    <>
      <Link href="/supervisor/workers" className="mb-3 inline-flex items-center gap-1 text-sm text-zinc-500 hover:text-zinc-100">
        <Icon name="back" size={15} /> Workers
      </Link>

      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-xl font-semibold tracking-tight text-zinc-100">{w.name}</h1>
            {live ? <StatusBadge level={levels[w.id]} sos={!!w.sos} /> : <Tag>Off shift</Tag>}
            {live && !w.live.online && (
              <span title="Site Control has had no readings from this helmet for over 10 seconds: the helmet is off, out of signal, or (in this prototype) its simulator tab is closed, set offline or paused in the background.">
                <Tag tone="warning">Helmet not sending · last heard {ago(now, w.live.lastSyncAt)}</Tag>
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-zinc-500">
            {w.id} · {w.crew} · Helmet speaks {LANG_NAME[w.lang]}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="ghost" onClick={() => setDialog("edit")}>
            Edit
          </Button>
          <Button
            variant="ghost"
            onClick={() => setDialog("remove")}
            disabled={!!w.assignment}
            title={w.assignment ? "End the shift before removing this worker" : undefined}
          >
            Remove
          </Button>
          <Button onClick={() => setDialog("helmet")} disabled={!!w.assignment}>
            {w.helmetId ? "Change helmet" : "Assign helmet"}
          </Button>
          <Button variant={w.assignment ? "secondary" : "primary"} onClick={() => setDialog("assign")}>
            {w.assignment ? "Move" : "Assign to location"}
          </Button>
          {w.assignment && <Button onClick={() => act(c.endAssignment(w.id))}>End shift</Button>}
        </div>
      </div>
      {error && <p className="mb-4 rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-400">{error}</p>}

      {w.sos && (
        <section className="mb-5 rounded-lg border border-red-500/40 bg-white/[0.02] ">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-red-500/30 bg-red-500/10 px-4 py-3">
            <div className="flex items-center gap-2">
              <StatusBadge level="danger" sos />
              <h2 className="text-sm font-semibold text-red-300">SOS incident · {loc?.id}</h2>
              <span className="text-xs text-red-400">raised {ago(now, w.sos.at)}</span>
            </div>
            <div className="flex gap-2">
              {!w.sos.ackAt && (
                <Button variant="danger" size="sm" onClick={() => c.ackSos(w.id)}>
                  Acknowledge
                </Button>
              )}
              {!w.sos.rescueAt && (
                <Button size="sm" onClick={() => c.dispatchRescue(w.id)}>
                  Dispatch rescue team
                </Button>
              )}
              <Button size="sm" onClick={() => setClosing(true)}>
                Close incident
              </Button>
            </div>
          </div>
          <div className="grid gap-4 px-4 py-4 md:grid-cols-2">
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
              <div className="col-span-2">
                <dt className="text-xs text-zinc-500">Trigger</dt>
                <dd className="text-zinc-100">{w.sos.trigger}</dd>
              </div>
              <div>
                <dt className="text-xs text-zinc-500">Location</dt>
                <dd className="text-zinc-100">
                  {loc?.id} · {loc?.type}, {loc?.depthM} m
                </dd>
              </div>
              <div>
                <dt className="text-xs text-zinc-500">Inside for</dt>
                <dd className="text-zinc-100">{w.assignment ? duration(now, w.assignment.since) : "—"}</dd>
              </div>
              <div className="col-span-2">
                <dt className="text-xs text-zinc-500">Standby attendant</dt>
                <dd className={standby ? "text-zinc-100" : "font-medium text-red-400"}>
                  {standby
                    ? `${standby.name} · ${standby.helmetId} · ${standby.live.online ? "online" : "no link"}`
                    : "None assigned at this location"}
                </dd>
              </div>
            </dl>
            <ol className="space-y-2 border-l border-white/[0.08] pl-4 text-sm">
              <TimelineItem done label="SOS raised by helmet" at={w.sos.at} />
              <TimelineItem
                done={!!w.sos.ackAt}
                label={w.sos.ackAt ? `Acknowledged by ${w.sos.ackBy}` : "Awaiting acknowledgement"}
                at={w.sos.ackAt}
              />
              <TimelineItem
                done={!!w.sos.rescueAt}
                label={w.sos.rescueAt ? "Rescue team dispatched" : "Rescue not dispatched"}
                at={w.sos.rescueAt}
              />
            </ol>
          </div>
        </section>
      )}

      <div className="grid gap-5 xl:grid-cols-3">
        <div className="space-y-5 xl:col-span-2">
          <Card
            title="Live readings"
            actions={
              live && (
                <span className="text-xs text-zinc-500">
                  {c.liveHelmets.has(w.helmetId!) ? "From helmet" : "Simulated"} · updated {ago(now, w.live.lastSyncAt)}
                </span>
              )
            }
          >
            {live ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {(["h2s", "ch4", "co", "o2"] as const).map((sid) => (
                  <ReadingTile key={sid} id={sid} value={w.live.readings[sid]} history={hist?.[sid]} />
                ))}
                {(["temp", "humidity", "hr", "spo2"] as const).map((sid) => (
                  <ReadingTile key={sid} id={sid} value={w.live.readings[sid]} />
                ))}
                <div className="col-span-2 flex flex-wrap gap-x-6 gap-y-1 text-sm text-zinc-400 sm:col-span-4">
                  <span>
                    Movement:{" "}
                    <span className={w.live.moving ? "text-zinc-100" : "font-semibold text-amber-400"}>
                      {w.live.moving ? "Moving" : "No movement"}
                    </span>
                  </span>
                  <span>
                    Last check-in:{" "}
                    <span className={w.live.checkinMissed ? "font-semibold text-amber-400" : "text-zinc-100"}>
                      {w.live.checkinMissed ? "Missed" : ago(now, w.live.lastCheckinAt)}
                    </span>
                  </span>
                </div>
              </div>
            ) : (
              <Empty>Readings appear when {w.name} starts a shift with a helmet.</Empty>
            )}
          </Card>

          <Card title="Conversation" actions={<span className="text-xs text-zinc-500">From the helmet, newest last</span>} flush>
            {w.transcript.length === 0 ? (
              <Empty>No conversation yet.</Empty>
            ) : (
              <ul className="divide-y divide-white/[0.05]">
                {w.transcript.slice(-8).map((l, i) => (
                  <Line key={`${l.at}-${i}`} line={l} now={now} />
                ))}
              </ul>
            )}
            <div className="border-t border-white/[0.08] bg-white/[0.03] px-4 py-3">
              <div className="mb-2 flex items-center justify-between text-xs text-zinc-500">
                <span className="font-medium text-zinc-300">Reply to helmet</span>
                <span>Spoken to the worker in {LANG_NAME[w.lang]}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                <VoiceReplyButton workerId={w.id} lang={w.lang} disabled={!live} onError={setReplyError} />
                {QUICK_REPLIES.map((q) => (
                  <Button
                    key={q.en}
                    size="sm"
                    title={q.en}
                    disabled={!live}
                    onClick={() => c.sendReply(w.id, { local: q[w.lang], en: q.en })}
                  >
                    {q[w.lang]}
                  </Button>
                ))}
              </div>
              <p className="mt-2 text-xs text-zinc-500">
                Speak in any language, up to {MAX_RECORDING_MS / 1000} s. The helmet says it to {w.name} in {LANG_NAME[w.lang]}, translated if
                needed.
              </p>
              {replyError && <p className="mt-1 text-xs text-red-400">{replyError}</p>}
            </div>
          </Card>
        </div>

        <div className="space-y-5">
          <Card title="Assignment">
            {w.assignment && loc ? (
              <dl className="space-y-2 text-sm">
                <Row label="Location" value={`${loc.id} · ${loc.type}`} />
                <Row label="Depth" value={`${loc.depthM} m`} />
                <Row label="Role" value={w.assignment.position === "entry" ? "Entry worker" : "Standby attendant"} />
                <Row label="Since" value={`${clock(w.assignment.since)} (${duration(now, w.assignment.since)})`} />
                {w.assignment.position === "entry" && (
                  <Row label="Standby" value={standby ? standby.name : <span className="text-amber-400">None assigned</span>} />
                )}
              </dl>
            ) : (
              <p className="text-sm text-zinc-500">Off shift.</p>
            )}
          </Card>

          <Card title="Helmet">
            {h ? (
              <dl className="space-y-2 text-sm">
                <Row label="Helmet" value={h.id} />
                <Row label="Serial" value={h.serial} />
                <Row label="Firmware" value={h.firmware} />
                <Row label="Battery" value={`${h.battery}%`} />
                <Row
                  label="Calibration due"
                  value={
                    isPast(h.calibrationDue, now) ? (
                      <span className="text-red-400">{formatDate(h.calibrationDue)} (overdue)</span>
                    ) : (
                      formatDate(h.calibrationDue)
                    )
                  }
                />
                <Row label="Last seen" value={ago(now, h.lastSeenAt)} />
              </dl>
            ) : (
              <p className="text-sm text-zinc-500">No helmet assigned.</p>
            )}
          </Card>

          <Card title="Profile">
            <dl className="space-y-2 text-sm">
              <Row label="Worker ID" value={w.id} />
              <Row label="Phone" value={w.phone || "—"} />
              <Row label="Crew" value={w.crew} />
              <Row label="Language" value={LANG_NAME[w.lang]} />
              <Row
                label="Training valid until"
                value={
                  isPast(w.trainingValidUntil, now) ? (
                    <span className="text-red-400">{formatDate(w.trainingValidUntil)} (expired)</span>
                  ) : (
                    formatDate(w.trainingValidUntil)
                  )
                }
              />
            </dl>
          </Card>

          <Card title="Reports" flush>
            {reports.length === 0 ? (
              <Empty>No reports.</Empty>
            ) : (
              <ul className="divide-y divide-white/[0.05]">
                {reports.map((r) => (
                  <li key={r.id}>
                    <button type="button" onClick={() => setReportId(r.id)} className="block w-full px-4 py-2.5 text-left text-sm hover:bg-white/[0.04]">
                      <div className="flex justify-between gap-2">
                        <span className="font-medium text-zinc-100">{r.locationId}</span>
                        <span className="text-xs text-zinc-500">{ago(now, r.at)}</span>
                      </div>
                      <div className="text-zinc-400">{r.summary}</div>
                      {(r.saidEn || r.saidLocal) && <div className="mt-0.5 truncate text-xs text-zinc-500">“{r.saidEn || r.saidLocal}”</div>}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card title="Recent alerts" flush>
            {alerts.length === 0 ? (
              <Empty>No alerts.</Empty>
            ) : (
              <ul className="divide-y divide-white/[0.05]">
                {alerts.map((a) => (
                  <li key={a.id} className="px-4 py-2.5 text-sm">
                    <div className="flex justify-between gap-2">
                      <StatusBadge level={a.level} sos={a.kind === "sos" && !a.ackAt} label={a.title} />
                      <span className="text-xs text-zinc-500">{ago(now, a.at)}</span>
                    </div>
                    <div className="text-xs text-zinc-500">{a.ackAt ? `Acknowledged by ${a.ackBy}` : "Open"}</div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>

      {dialog === "assign" && <AssignLocationDialog workerId={w.id} onClose={() => setDialog(null)} />}
      {dialog === "helmet" && <AssignHelmetDialog workerId={w.id} onClose={() => setDialog(null)} />}
      {dialog === "edit" && <AddWorkerDialog workerId={w.id} onClose={() => setDialog(null)} />}
      {closing && <CloseIncidentDialog workerId={w.id} onClose={() => setClosing(false)} />}
      {reportId && <ReportDialog reportId={reportId} onClose={() => setReportId(null)} />}
      {dialog === "remove" && (
        <Modal
          title={`Remove ${w.name}?`}
          description={`${w.id} leaves the roster${w.helmetId ? ` and ${w.helmetId} goes back to the store` : ""}. Their conversation is deleted; their reports and alerts stay on record.`}
          onClose={() => setDialog(null)}
          footer={
            <>
              <Button onClick={() => setDialog(null)}>Cancel</Button>
              <Button
                variant="danger"
                onClick={() =>
                  void c.removeWorker(w.id).then((r) => {
                    if (r.ok) router.push("/supervisor/workers");
                    else {
                      setError(r.error);
                      setDialog(null);
                    }
                  })
                }
              >
                Remove worker
              </Button>
            </>
          }
        >
          <p className="text-sm text-zinc-400">To keep their history visible, end their shift instead.</p>
        </Modal>
      )}
    </>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-zinc-500">{label}</dt>
      <dd className="text-right text-zinc-100">{value}</dd>
    </div>
  );
}

function TimelineItem({ done, label, at }: { done: boolean; label: string; at?: number }) {
  return (
    <li className="relative">
      <span
        className={cx(
          "absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-[#0d1015]",
          done ? "bg-white/10" : "bg-zinc-700",
        )}
      />
      <span className={done ? "text-zinc-100" : "text-zinc-500"}>{label}</span>
      {at && <span className="ml-2 text-xs text-zinc-500">{clock(at)}</span>}
    </li>
  );
}

function Line({ line, now }: { line: TranscriptLine; now: number }) {
  const who = line.who === "worker" ? "Worker" : line.who === "helmet" ? "Helmet" : "You";
  return (
    <li className="flex gap-4 px-4 py-2.5">
      <div className="w-16 shrink-0">
        <div className={cx("text-xs font-medium", line.who === "supervisor" ? "text-zinc-100" : "text-zinc-400")}>{who}</div>
        <div className="text-[11px] text-zinc-500">{ago(now, line.at)}</div>
      </div>
      <div className="min-w-0">
        {/* English first for the supervisor; the line as spoken underneath. */}
        <p className="text-sm text-zinc-100">{line.en}</p>
        {line.local && line.local !== line.en && <p className="mt-0.5 text-xs text-zinc-500">{line.local}</p>}
      </div>
    </li>
  );
}

// Records the supervisor; the server transcribes it (translating if needed) and the helmet says it aloud.
function VoiceReplyButton({
  workerId,
  lang,
  disabled,
  onError,
}: {
  workerId: string;
  lang: Lang;
  disabled: boolean;
  onError: (message: string) => void;
}) {
  const c = useControl();
  const [since, setSince] = useState<number | null>(null);
  const [sending, setSending] = useState(false);
  const recorder = useRecorder(() => void stop());

  async function send(audio: Blob) {
    setSending(true);
    try {
      const form = new FormData();
      form.append("audio", audio, audio.type.includes("mp4") ? "reply.m4a" : "reply.webm");
      form.append("lang", lang);
      const res = await fetch("/api/voice/reply", { method: "POST", body: form });
      const body = (await res.json().catch(() => ({}))) as { local?: string; en?: string; error?: string };
      if (!res.ok || !body.en) throw new Error(body.error ?? "Couldn't process the voice reply.");
      const r = await c.sendReply(workerId, { local: body.local || undefined, en: body.en });
      if (!r.ok) throw new Error(r.error);
    } catch (e) {
      onError((e as Error).message);
    } finally {
      setSending(false);
    }
  }

  async function stop() {
    setSince(null);
    const rec = await recorder.stop();
    if (!rec) return;
    // Never send a silent clip: speech-to-text would invent words and the helmet would say them to the worker.
    if (rec.silent) onError("Didn't hear anything. Tap Reply by voice, speak, then tap again to send.");
    else await send(rec.audio);
  }

  async function toggle() {
    if (recorder.recording) return stop();
    onError("");
    try {
      await recorder.start();
      setSince(c.now);
    } catch (e) {
      onError((e as DOMException).name === "NotAllowedError" ? "Microphone access was blocked." : "No microphone was found.");
    }
  }

  return (
    <Button size="sm" variant={since !== null ? "danger" : "secondary"} onClick={() => void toggle()} disabled={disabled || sending}>
      <Icon name="mic" size={14} />
      {sending ? "Sending…" : since !== null ? `Recording ${Math.max(0, Math.round((c.now - since) / 1000))}s · tap to send` : "Reply by voice"}
    </Button>
  );
}
