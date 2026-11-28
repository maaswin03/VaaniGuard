"use client";

import type { PostgrestError, RealtimeChannel } from "@supabase/supabase-js";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import type {
  AlertRow,
  SettingsRow,
  TranscriptRow,
  WorkerRow,
} from "./control/db";
import {
  reportSummary,
  type Live,
  type Readings,
  type Sos,
} from "./control/model";
import type { ReportDraft } from "./agent/report";
import type { Lang } from "./sensors";
import {
  LIVE_CHANNEL,
  newId,
  nextId,
  READINGS_EVENT,
  supabase,
  supabaseConfigured,
  type LivePacket,
} from "./supabase";

export type LinkStatus =
  "off" | "connecting" | "linked" | "unassigned" | "error";

type Job = {
  label: string;
  tries?: number;
  run: () => PromiseLike<{ error: Pick<PostgrestError, "message"> | null }>;
};
const MAX_TRIES = 3;

export interface HelmetLink {
  status: LinkStatus;
  error: string;
  worker: WorkerRow | null;
  settings: SettingsRow | null;
  helmets: { id: string; holder: string | null }[];
  queued: number;
  publish: (readings: Readings, moving: boolean) => void;
  say: (
    who: TranscriptRow["who"],
    line: { local?: string; en: string },
  ) => void;
  raiseAlert: (
    a: Pick<AlertRow, "level" | "kind" | "title" | "detail">,
  ) => void;
  patchLive: (patch: Partial<Live>) => void;
  // Raise (with who raised it) or cancel the worker's SOS. Raising opens an incident record; cancelling closes it.
  setSos: (sos: Sos | null, source?: "worker" | "automatic") => void;
  setLang: (lang: Lang) => void;
  saveReport: (r: {
    location: string;
    report: ReportDraft;
    saidLocal: string;
    saidEn: string;
    lang: Lang;
  }) => string;
  heartbeat: () => void;
  setCheckinInterval: (sec: number) => boolean;
}

// Connects the simulator to Site Control as if it were the helmet with this ID.
export function useHelmetLink(
  helmetId: string,
  online: boolean,
  onSupervisorLine: (line: { local?: string; en: string }) => void,
  onSosClosed?: () => void,
  onSyncFailed?: (label: string, message: string) => void,
  onSosRaised?: (sos: Sos) => void,
): HelmetLink {
  const [status, setStatus] = useState<LinkStatus>(
    supabaseConfigured ? "connecting" : "off",
  );
  const [error, setError] = useState("");
  const [worker, setWorker] = useState<WorkerRow | null>(null);
  const [settings, setSettings] = useState<SettingsRow | null>(null);
  const [helmets, setHelmets] = useState<
    { id: string; holder: string | null }[]
  >([]);
  const [queued, setQueued] = useState(0);
  const queue = useRef<Job[]>([]);
  const flushing = useRef(false);
  const onlineRef = useRef(online);
  const live = useRef<RealtimeChannel | null>(null);
  const workerRef = useRef<WorkerRow | null>(null);

  const sosClosed = useEffectEvent(() => onSosClosed?.());
  const sosRaised = useEffectEvent((sos: Sos) => onSosRaised?.(sos));
  // Called from the sync queue, outside React's render: keep the latest callback in a ref.
  const syncFailedRef = useRef(onSyncFailed);
  useEffect(() => {
    syncFailedRef.current = onSyncFailed;
  });

  const onLine = useEffectEvent((row: TranscriptRow) => {
    if (row.who === "supervisor" && row.worker_id === workerRef.current?.id)
      onSupervisorLine({ local: row.local ?? undefined, en: row.en });
  });

  useEffect(() => {
    if (!supabaseConfigured) return;
    const db = supabase();
    let cancelled = false;

    async function load() {
      const [w, s, hs, ws] = await Promise.all([
        db.from("workers").select("*").eq("helmet_id", helmetId).maybeSingle(),
        db.from("settings").select("*").maybeSingle(),
        db.from("helmets").select("id").eq("status", "in_service").order("id"),
        db
          .from("workers")
          .select("name, helmet_id")
          .not("helmet_id", "is", null),
      ]);
      if (cancelled) return;
      const err = w.error ?? s.error ?? hs.error ?? ws.error;
      if (err) {
        setStatus("error");
        setError(err.message);
        return;
      }
      const holders = new Map(
        (ws.data ?? []).map((x) => [x.helmet_id as string, x.name as string]),
      );
      setHelmets(
        (hs.data ?? []).map((h) => ({
          id: h.id as string,
          holder: holders.get(h.id as string) ?? null,
        })),
      );
      setSettings(s.data as SettingsRow | null);
      const prev = workerRef.current;
      const next = (w.data as WorkerRow | null) ?? null;
      // Site Control closed the incident: the SOS was on the row and is gone, and no SOS write is still waiting to go out.
      const sosPending = queue.current.some((j) => j.label === "SOS");
      if (prev?.sos && next && prev.id === next.id && !next.sos && !sosPending)
        sosClosed();
      // Site Control raised an SOS for this worker (for example everyone at a manhole): the helmet goes into SOS too.
      if (prev && !prev.sos && next?.sos && prev.id === next.id && !sosPending)
        sosRaised(next.sos);
      workerRef.current = next;
      setWorker(workerRef.current);
      setStatus(w.data ? "linked" : "unassigned");
    }

    void load();

    const changes = db
      .channel(`helmet-${helmetId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "workers" },
        () => void load(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "settings" },
        () => void load(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "helmets" },
        () => void load(),
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "transcript" },
        (p) => onLine(p.new as TranscriptRow),
      )
      .subscribe();
    live.current = db.channel(LIVE_CHANNEL).subscribe();

    return () => {
      cancelled = true;
      void db.removeChannel(changes);
      if (live.current) void db.removeChannel(live.current);
      live.current = null;
    };
  }, [helmetId]);

  async function flush() {
    if (flushing.current) return;
    flushing.current = true;
    // Stops as soon as the helmet goes offline; the rest waits for the link to return.
    while (queue.current.length && onlineRef.current) {
      const job = queue.current[0];
      let e: { message: string } | null = null;
      try {
        e = (await job.run()).error;
      } catch (err) {
        e = { message: (err as Error).message };
      }
      if (e) {
        // Retry a failed write a couple of times; after that drop it and say so, so one bad event can't hold up the rest.
        job.tries = (job.tries ?? 0) + 1;
        setError(`${job.label}: ${e.message}`);
        if (job.tries >= MAX_TRIES) {
          queue.current.shift();
          setQueued(queue.current.length);
          syncFailedRef.current?.(job.label, e.message);
          continue;
        }
        flushing.current = false;
        setTimeout(() => void flush(), 1500 * job.tries);
        return;
      }
      queue.current.shift();
      setQueued(queue.current.length);
    }
    flushing.current = false;
  }

  const onReconnect = useEffectEvent(() => {
    const synced = queue.current.length;
    if (synced === 0) return;
    void flush().then(async () => {
      const w = workerRef.current;
      if (!w) return;
      const { error: e } = await supabase()
        .from("alerts")
        .insert({
          id: newId("A-"),
          worker_id: w.id,
          helmet_id: helmetId,
          location_id: w.location_id ?? "",
          at: new Date().toISOString(),
          level: "info",
          kind: "link",
          title: "Helmet back online",
          detail: `Link restored. ${synced} event${synced === 1 ? "" : "s"} recorded offline were synced.`,
        });
      if (e) setError(`Reconnect alert: ${e.message}`);
    });
  });

  useEffect(() => {
    onlineRef.current = online;
    if (online) onReconnect();
  }, [online]);

  function enqueue(label: string, run: Job["run"]) {
    if (!workerRef.current || !supabaseConfigured) return;
    queue.current.push({ label, run });
    setQueued(queue.current.length);
    if (online) void flush();
  }

  return {
    status,
    error,
    worker,
    settings,
    helmets,
    queued,

    publish(readings, moving) {
      if (!online || !live.current || !workerRef.current) return;
      const payload: LivePacket = {
        helmetId,
        readings,
        moving,
        at: Date.now(),
      };
      void live.current.send({
        type: "broadcast",
        event: READINGS_EVENT,
        payload,
      });
    },

    say(who, line) {
      const w = workerRef.current;
      if (!w) return;
      const at = new Date().toISOString();
      enqueue("Conversation", () =>
        supabase()
          .from("transcript")
          .insert({
            worker_id: w.id,
            at,
            who,
            local: line.local ?? null,
            en: line.en,
          }),
      );
    },

    raiseAlert(a) {
      const w = workerRef.current;
      if (!w) return;
      const row: AlertRow = {
        id: newId("A-"),
        worker_id: w.id,
        helmet_id: helmetId,
        location_id: w.location_id ?? "",
        at: new Date().toISOString(),
        ack_at: null,
        ack_by: null,
        ...a,
      };
      enqueue("Alert", () => supabase().from("alerts").insert(row));
    },

    patchLive(patch) {
      const w = workerRef.current;
      if (!w) return;
      const next = { ...w.live, ...patch };
      workerRef.current = { ...w, live: next };
      enqueue("Helmet state", () =>
        supabase().from("workers").update({ live: next }).eq("id", w.id),
      );
    },

    setSos(sos, source = "worker") {
      const w = workerRef.current;
      if (!w) return;
      const prev = w.sos;
      const now = new Date().toISOString();
      if (sos && !sos.incidentId) {
        const id = newId("SOS-");
        sos = { ...sos, incidentId: id };
        const raised = sos;
        enqueue("SOS", () =>
          supabase()
            .from("incidents")
            .insert({
              id,
              worker_id: w.id,
              worker_name: w.name,
              helmet_id: helmetId,
              location_id: w.location_id ?? "",
              source,
              trigger: raised.trigger,
              raised_at: new Date(raised.at).toISOString(),
            }),
        );
      }
      workerRef.current = { ...w, sos };
      enqueue("SOS", () =>
        supabase().from("workers").update({ sos }).eq("id", w.id),
      );
      if (!sos && prev?.incidentId) {
        const incidentId = prev.incidentId;
        enqueue("SOS", () =>
          supabase()
            .from("incidents")
            .update({
              closed_at: now,
              closed_by: `${w.name} (helmet)`,
              outcome: "cancelled",
            })
            .eq("id", incidentId),
        );
      }
    },

    saveReport({ location: rawLocation, report, saidLocal, saidEn, lang }) {
      const w = workerRef.current;
      const summary = reportSummary(report);
      if (!w) return summary;
      // These values come from speech, so keep them to plain IDs before they reach a query filter.
      const location = /^[A-Za-z0-9-]{1,20}$/.test(rawLocation)
        ? rawLocation
        : (w.location_id ?? "unknown");
      const jointNo =
        report.joint && /^[A-Za-z0-9-]{1,12}$/.test(report.joint)
          ? report.joint.replace(/^J/i, "")
          : null;
      const joint = jointNo ? `J${jointNo}` : null;
      const at = new Date().toISOString();
      enqueue("Report", async () => {
        const db = supabase();
        // Attach to the matching inspection point: a point at this location, or on a path starting here.
        let pointId: string | null = null;
        if (joint) {
          const { data: paths } = await db
            .from("paths")
            .select("id")
            .eq("from_id", location);
          const pathIds = (paths ?? []).map((p) => p.id as string);
          const { data: pts } = await db
            .from("points")
            .select("id, location_id, path_id")
            .ilike("label", joint)
            .or(
              [
                `location_id.eq.${location}`,
                ...(pathIds.length
                  ? [`path_id.in.(${pathIds.join(",")})`]
                  : []),
              ].join(","),
            );
          pointId = (pts?.[0]?.id as string | undefined) ?? null;
        }
        // Numbered like the rest (R-204, R-205…). Two helmets saving at once can pick the same number, so retry on a clash.
        const row = {
          worker_id: w.id,
          helmet_id: helmetId,
          location_id: location,
          at,
          summary,
          joint: jointNo,
          defect: report.defect,
          size: report.size,
          leak: report.leak,
          said_local: saidLocal || null,
          said_en: saidEn || null,
          lang,
          photo: false,
          point_id: pointId,
        };
        let r: { error: PostgrestError | null } = { error: null };
        for (let attempt = 0; attempt < 3; attempt++) {
          const { data: ids, error: idsError } = await db
            .from("reports")
            .select("id");
          if (idsError) return { error: idsError };
          r = await db.from("reports").insert({
            id: nextId(
              "R-",
              (ids ?? []).map((x) => x.id as string),
              201,
            ),
            ...row,
          });
          if (r.error?.code !== "23505") break;
        }
        if (r.error) return r;
        return db.from("alerts").insert({
          id: newId("A-"),
          worker_id: w.id,
          helmet_id: helmetId,
          location_id: location,
          at,
          level: "info",
          kind: "report",
          title: "New defect report",
          detail: `${location}: ${summary}. Reported by voice.`,
        });
      });
      return summary;
    },

    // The check-in interval is one site-wide setting shared with Site Control. Returns false when it can't be shared.
    setCheckinInterval(sec) {
      if (!online || !supabaseConfigured || !workerRef.current) return false;
      setSettings((st) => (st ? { ...st, checkin_interval_sec: sec } : st));
      void supabase()
        .from("settings")
        .update({ checkin_interval_sec: sec })
        .eq("id", 1)
        .then(
          ({ error: e }) => e && setError(`Check-in interval: ${e.message}`),
        );
      return true;
    },

    // Keeps the helmet's "last seen" current in the database, as a real helmet's periodic status message would.
    heartbeat() {
      if (!online || !workerRef.current) return;
      // A Supabase query only runs once it is awaited or then-ed.
      void supabase()
        .from("helmets")
        .update({ last_seen_at: new Date().toISOString() })
        .eq("id", helmetId)
        .then(({ error: e }) => e && setError(`Heartbeat: ${e.message}`));
    },

    setLang(lang) {
      const w = workerRef.current;
      if (!w) return;
      workerRef.current = { ...w, lang };
      setWorker(workerRef.current);
      enqueue("Language", () =>
        supabase().from("workers").update({ lang }).eq("id", w.id),
      );
    },
  };
}
