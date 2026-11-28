"use client";

import type { PostgrestError } from "@supabase/supabase-js";
import { createContext, useContext, useEffect, useState } from "react";
import {
  limitsError,
  sensorsWith,
  type Lang,
  type Level,
  type SensorDef,
  type SensorId,
} from "../sensors";
import {
  LINK_TIMEOUT_MS,
  LIVE_CHANNEL,
  newId,
  nextId,
  READINGS_EVENT,
  supabase,
  supabaseConfigured,
  type LivePacket,
} from "../supabase";
import {
  fromAlert,
  fromArea,
  fromPath,
  fromPoint,
  toArea,
  toPath,
  toPoint,
  type AreaRow,
  type PathRow,
  type PointRow,
  fromHelmet,
  fromIncident,
  fromLine,
  fromReport,
  fromLocation,
  fromSettings,
  fromWorker,
  iso,
  seedRows,
  toAlert,
  toHelmet,
  toIncident,
  toLine,
  toLocation,
  toReport,
  toSettings,
  toState,
  toWorker,
  type AlertRow,
  type HelmetRow,
  type IncidentRow,
  type LocationRow,
  type ReportRow,
  type SettingsRow,
  type Tables,
  type TranscriptRow,
  type WorkerRow,
} from "./db";
import {
  base,
  createSeed,
  formatDate,
  freshLive,
  isLive,
  isPast,
  insidePolygon,
  jitter,
  reportSummary,
  S,
  workerLevel,
  type Area,
  type AreaKind,
  type ControlState,
  type LngLat,
  type Path,
  type PathKind,
  type Point,
  type PointKind,
  type Helmet,
  type HelmetStatus,
  type Location,
  type LocationType,
  type Position,
  type Incident,
  type IncidentOutcome,
  type IncidentSource,
  type Report,
  type Settings,
  type SiteAlert,
  type Worker,
} from "./model";

const T0 = Date.now();
const HISTORY_LEN = 40;
// Used until the settings row exists, and restored by "Clear all data".
const DEFAULT_SETTINGS: Settings = {
  siteName: "New site",
  shift: "",
  supervisor: "Supervisor",
  roleTitle: "Shift in-charge",
  checkinIntervalSec: 120,
  thresholds: {},
};

type Gas = "h2s" | "ch4" | "co" | "o2";
export type GasHistory = Record<Gas, number[]>;
type History = Record<string, GasHistory>;

export type Result = { ok: true } | { ok: false; error: string };
const ok: Result = { ok: true };
const fail = (error: string): Result => ({ ok: false, error });

type Status = "unconfigured" | "loading" | "ready" | "error";
type TableName = keyof Tables;
type ChangeType = "INSERT" | "UPDATE" | "DELETE";

const EMPTY: ControlState = {
  version: 1,
  settings: DEFAULT_SETTINGS,
  workers: [],
  helmets: [],
  locations: [],
  areas: [],
  paths: [],
  points: [],
  alerts: [],
  reports: [],
  incidents: [],
};

function friendly(e: PostgrestError) {
  if (e.code === "23505") return "That ID, serial or helmet is already in use.";
  if (e.code === "23503") return "This record is still referenced elsewhere.";
  if (e.code === "23514")
    return "That change breaks a site rule (for example, a worker on shift needs a helmet).";
  return e.message;
}

async function fetchAll(): Promise<Tables> {
  const db = supabase();
  const res = await Promise.all([
    db.from("settings").select("*"),
    db.from("locations").select("*").order("id"),
    db.from("helmets").select("*").order("id"),
    db.from("workers").select("*").order("id"),
    db.from("transcript").select("*").order("at").order("id"),
    db.from("alerts").select("*").order("at", { ascending: false }).limit(500),
    db.from("reports").select("*").order("at", { ascending: false }),
    db.from("areas").select("*").order("id"),
    db.from("paths").select("*").order("id"),
    db.from("points").select("*").order("id"),
    db
      .from("incidents")
      .select("*")
      .order("raised_at", { ascending: false })
      .limit(500),
  ]);
  const failed = res.find((r) => r.error);
  if (failed?.error) throw new Error(friendly(failed.error));
  const [
    settings,
    locations,
    helmets,
    workers,
    transcript,
    alerts,
    reports,
    areas,
    paths,
    points,
    incidents,
  ] = res.map((r) => r.data ?? []);
  return {
    incidents: incidents as IncidentRow[],
    areas: areas as AreaRow[],
    paths: paths as PathRow[],
    points: points as PointRow[],
    settings: settings as SettingsRow[],
    locations: locations as LocationRow[],
    helmets: helmets as HelmetRow[],
    workers: workers as WorkerRow[],
    transcript: transcript as TranscriptRow[],
    alerts: alerts as AlertRow[],
    reports: reports as ReportRow[],
  };
}

async function insertSeed(now: number) {
  const db = supabase();
  const rows = seedRows(createSeed(now));
  const steps = [
    () => db.from("settings").upsert(rows.settings),
    () => db.from("areas").insert(rows.areas),
    () => db.from("locations").insert(rows.locations),
    () => db.from("paths").insert(rows.paths),
    () => db.from("points").insert(rows.points),
    () => db.from("helmets").insert(rows.helmets),
    () => db.from("workers").insert(rows.workers),
    () => db.from("transcript").insert(rows.transcript),
    () => db.from("alerts").insert(rows.alerts),
    () => db.from("reports").insert(rows.reports),
    () =>
      rows.incidents.length
        ? db.from("incidents").insert(rows.incidents)
        : Promise.resolve({ error: null }),
  ];
  for (const step of steps) {
    const { error } = await step();
    if (error) throw new Error(friendly(error));
  }
}

async function wipe() {
  const db = supabase();
  const steps = [
    () => db.from("incidents").delete().neq("id", ""),
    () => db.from("transcript").delete().gte("id", 0),
    () => db.from("alerts").delete().neq("id", ""),
    () => db.from("reports").delete().neq("id", ""),
    () => db.from("points").delete().neq("id", ""),
    () => db.from("paths").delete().neq("id", ""),
    () => db.from("workers").delete().neq("id", ""),
    () => db.from("helmets").delete().neq("id", ""),
    () => db.from("locations").delete().neq("id", ""),
    () => db.from("areas").delete().neq("id", ""),
  ];
  for (const step of steps) {
    const { error } = await step();
    if (error) throw new Error(friendly(error));
  }
}

function withTimeout<T>(p: Promise<T>, ms: number, message: string) {
  return Promise.race([
    p,
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error(message)), ms),
    ),
  ]);
}

async function loadSite(): Promise<Tables> {
  // An empty database stays empty: the sample site is loaded only from the Demo page.
  return withTimeout(
    fetchAll(),
    12_000,
    "Couldn't reach the site database. Check your network and the Supabase URL.",
  );
}

function upsert<T extends { id: string }>(
  list: T[],
  item: T,
  front = false,
): T[] {
  const i = list.findIndex((x) => x.id === item.id);
  if (i < 0) return front ? [item, ...list] : [...list, item];
  const copy = [...list];
  copy[i] = item;
  return copy;
}

// Applies a database row change (from Realtime or from our own write) to the in-memory state. Idempotent.
function applyChange(
  s: ControlState,
  table: string,
  type: ChangeType,
  row: Record<string, unknown>,
  old?: Record<string, unknown>,
): ControlState {
  const id = (type === "DELETE" ? old?.id : row.id) as string;
  switch (table) {
    case "settings":
      return type === "DELETE"
        ? s
        : { ...s, settings: toSettings(row as unknown as SettingsRow) };
    case "locations":
      return {
        ...s,
        locations:
          type === "DELETE"
            ? s.locations.filter((x) => x.id !== id)
            : upsert(s.locations, toLocation(row as unknown as LocationRow)),
      };
    case "helmets":
      return {
        ...s,
        helmets:
          type === "DELETE"
            ? s.helmets.filter((x) => x.id !== id)
            : upsert(s.helmets, toHelmet(row as unknown as HelmetRow)),
      };
    case "workers": {
      if (type === "DELETE")
        return { ...s, workers: s.workers.filter((x) => x.id !== id) };
      const prev = s.workers.find((x) => x.id === id);
      return {
        ...s,
        workers: upsert(
          s.workers,
          toWorker(row as unknown as WorkerRow, prev?.transcript ?? []),
        ),
      };
    }
    case "transcript": {
      if (type === "DELETE") {
        const lineId = old?.id as number;
        return {
          ...s,
          workers: s.workers.map((w) => ({
            ...w,
            transcript: w.transcript.filter((l) => l.id !== lineId),
          })),
        };
      }
      const r = row as unknown as TranscriptRow;
      const line = toLine(r);
      return {
        ...s,
        workers: s.workers.map((w) =>
          w.id === r.worker_id && !w.transcript.some((l) => l.id === line.id)
            ? {
                ...w,
                transcript: [...w.transcript, line].sort(
                  (a, b) => a.at - b.at || (a.id ?? 0) - (b.id ?? 0),
                ),
              }
            : w,
        ),
      };
    }
    case "alerts":
      return {
        ...s,
        alerts:
          type === "DELETE"
            ? s.alerts.filter((x) => x.id !== id)
            : upsert(s.alerts, toAlert(row as unknown as AlertRow), true),
      };
    case "areas":
      return {
        ...s,
        areas:
          type === "DELETE"
            ? s.areas.filter((x) => x.id !== id)
            : upsert(s.areas, toArea(row as unknown as AreaRow)),
      };
    case "paths":
      return {
        ...s,
        paths:
          type === "DELETE"
            ? s.paths.filter((x) => x.id !== id)
            : upsert(s.paths, toPath(row as unknown as PathRow)),
      };
    case "points":
      return {
        ...s,
        points:
          type === "DELETE"
            ? s.points.filter((x) => x.id !== id)
            : upsert(s.points, toPoint(row as unknown as PointRow)),
      };
    case "incidents":
      return {
        ...s,
        incidents:
          type === "DELETE"
            ? s.incidents.filter((x) => x.id !== id)
            : upsert(
                s.incidents,
                toIncident(row as unknown as IncidentRow),
                true,
              ).sort((a, b) => b.raisedAt - a.raisedAt),
      };
    case "reports":
      return {
        ...s,
        reports:
          type === "DELETE"
            ? s.reports.filter((x) => x.id !== id)
            : upsert(s.reports, toReport(row as unknown as ReportRow), true),
      };
    default:
      return s;
  }
}

function seedHistory(workers: Worker[]): History {
  const h: History = {};
  for (const w of workers) {
    const samples = Array.from({ length: HISTORY_LEN }, () =>
      jitter(w.live.baseline ?? base()),
    );
    h[w.id] = {
      h2s: samples.map((s) => s.h2s),
      ch4: samples.map((s) => s.ch4),
      co: samples.map((s) => s.co),
      o2: samples.map((s) => s.o2),
    };
  }
  return h;
}

function pushHistory(h: History, w: Worker): History {
  const prev = h[w.id] ?? { h2s: [], ch4: [], co: [], o2: [] };
  const r = w.live.readings;
  return {
    ...h,
    [w.id]: {
      h2s: [...prev.h2s, r.h2s].slice(-HISTORY_LEN),
      ch4: [...prev.ch4, r.ch4].slice(-HISTORY_LEN),
      co: [...prev.co, r.co].slice(-HISTORY_LEN),
      o2: [...prev.o2, r.o2].slice(-HISTORY_LEN),
    },
  };
}

interface Store {
  status: Status;
  error: string;
  data: ControlState;
  history: History;
  // When each helmet last published readings. Helmets that never publish are simulated locally.
  seen: Record<string, number>;
}

// Helmets that publish readings drive their worker's values; the rest are simulated around their stored baseline.
function tick(st: Store, now: number): Store {
  let history = st.history;
  const workers = st.data.workers.map((w) => {
    if (!isLive(w)) return w;
    const seenAt = st.seen[w.helmetId!];
    if (seenAt !== undefined) {
      const online = now - seenAt < LINK_TIMEOUT_MS;
      return online === w.live.online
        ? w
        : { ...w, live: { ...w.live, online } };
    }
    if (!w.live.online) return w;
    const checkedIn =
      !w.live.checkinMissed &&
      !w.sos &&
      now - w.live.lastCheckinAt > st.data.settings.checkinIntervalSec * S;
    const next = {
      ...w,
      live: {
        ...w.live,
        readings: jitter(w.live.baseline),
        lastSyncAt: now,
        lastCheckinAt: checkedIn ? now : w.live.lastCheckinAt,
      },
    };
    history = pushHistory(history, next);
    return next;
  });
  const active = new Set(
    workers.filter((w) => isLive(w) && w.live.online).map((w) => w.helmetId),
  );
  const helmets = st.data.helmets.map((h) =>
    active.has(h.id) ? { ...h, lastSeenAt: now } : h,
  );
  return { ...st, history, data: { ...st.data, workers, helmets } };
}

interface ControlContext {
  state: ControlState;
  now: number;
  history: History;
  levels: Record<string, Level>;
  ackBy: string;
  liveHelmets: Set<string>;
  worker: (id: string) => Worker | undefined;
  helmet: (id: string | null | undefined) => Helmet | undefined;
  location: (id: string | null | undefined) => Location | undefined;
  helmetHolder: (helmetId: string) => Worker | undefined;
  // Sensor definitions with the site's thresholds applied.
  sensors: SensorDef[];
  sensor: (id: SensorId) => SensorDef;
  addWorker: (input: {
    name: string;
    phone: string;
    crew: string;
    lang: Lang;
    trainingValidUntil: string;
    helmetId?: string;
  }) => Promise<Result>;
  updateWorker: (id: string, input: WorkerInput) => Promise<Result>;
  removeWorker: (id: string) => Promise<Result>;
  registerHelmet: (input: {
    id: string;
    serial: string;
    firmware: string;
    calibrationDue: string;
    workerId?: string;
  }) => Promise<Result>;
  setHelmetStatus: (id: string, status: HelmetStatus) => Promise<Result>;
  updateHelmet: (
    id: string,
    input: {
      serial: string;
      firmware: string;
      calibrationDue: string;
      battery: number;
    },
  ) => Promise<Result>;
  removeHelmet: (id: string) => Promise<Result>;
  assignHelmet: (workerId: string, helmetId: string | null) => Promise<Result>;
  assignLocation: (
    workerId: string,
    locationId: string,
    position: Position,
    helmetId?: string,
  ) => Promise<Result>;
  endAssignment: (workerId: string) => Promise<Result>;
  addLocation: (input: {
    id: string;
    name: string;
    type: LocationType;
    zone: string;
    depthM: number;
    groundM?: number;
    at?: LngLat | null;
    notes: string;
  }) => Promise<Result>;
  updateLocation: (
    id: string,
    input: {
      name: string;
      type: LocationType;
      zone: string;
      depthM: number;
      groundM: number;
      at: LngLat | null;
      notes: string;
    },
  ) => Promise<Result>;
  moveLocation: (id: string, at: LngLat) => Promise<Result>;
  removeLocation: (id: string) => Promise<Result>;
  addArea: (input: {
    name: string;
    kind: AreaKind;
    outline: LngLat[];
  }) => Promise<Result>;
  updateArea: (
    id: string,
    input: { name: string; kind: AreaKind },
  ) => Promise<Result>;
  removeArea: (id: string) => Promise<Result>;
  addPath: (input: {
    fromId: string;
    toId: string;
    kind: PathKind;
    diameterMm: number | null;
    material: string;
    notes: string;
  }) => Promise<Result>;
  updatePath: (
    id: string,
    input: {
      kind: PathKind;
      diameterMm: number | null;
      material: string;
      notes: string;
    },
  ) => Promise<Result>;
  removePath: (id: string) => Promise<Result>;
  addPoint: (
    input: { label: string; kind: PointKind; notes: string } & (
      | { locationId: string; depthM: number }
      | { pathId: string; chainageM: number }
    ),
  ) => Promise<Result>;
  updatePoint: (
    id: string,
    input: { label: string; kind: PointKind; notes: string; at: number },
  ) => Promise<Result>;
  removePoint: (id: string) => Promise<Result>;
  ackAlert: (id: string) => Promise<Result>;
  ackSos: (workerId: string) => Promise<Result>;
  dispatchRescue: (workerId: string) => Promise<Result>;
  // Closes the incident. "out" also ends the worker's shift: they have left the space.
  resolveSos: (
    workerId: string,
    outcome: Exclude<IncidentOutcome, "cancelled">,
    note?: string,
  ) => Promise<Result>;
  // Raises SOS for everyone on shift at a location; each helmet tells its worker to come out.
  raiseSosAt: (locationId: string, reason: string) => Promise<Result>;
  sendReply: (
    workerId: string,
    line: { local?: string; en: string },
  ) => Promise<Result>;
  reviewReport: (id: string) => Promise<Result>;
  reopenReport: (id: string) => Promise<Result>;
  saveReport: (id: string | null, input: ReportInput) => Promise<Result>;
  removeReport: (id: string) => Promise<Result>;
  updateSettings: (patch: Partial<Settings>) => Promise<Result>;
  runSosDemo: () => string | null;
  // Replaces everything with the sample site (sample: true) or leaves the site empty (sample: false).
  resetDemo: (sample: boolean) => Promise<Result>;
}

export interface WorkerInput {
  name: string;
  phone: string;
  crew: string;
  lang: Lang;
  trainingValidUntil: string;
}

export interface ReportInput {
  workerId: string;
  locationId: string;
  pointId: string | null;
  joint: string | null;
  defect: string;
  size: string | null;
  leak: boolean | null;
  notes: string;
}

const Ctx = createContext<ControlContext | null>(null);

export function useControl() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useControl must be used inside ControlProvider");
  return c;
}

export function ControlProvider({ children }: { children: React.ReactNode }) {
  const [store, setStore] = useState<Store>(() => ({
    status: supabaseConfigured ? "loading" : "unconfigured",
    error: "",
    data: EMPTY,
    history: {},
    seen: {},
  }));
  const [now, setNow] = useState(T0);
  const state = store.data;

  useEffect(() => {
    if (!supabaseConfigured) return;
    const db = supabase();
    let cancelled = false;
    // Listen before loading, and replay anything that arrives during the load, so no change is missed.
    let loaded = false;
    let started = false;
    const pending: {
      table: string;
      type: ChangeType;
      row: Record<string, unknown>;
      old: Record<string, unknown>;
    }[] = [];

    function start() {
      if (started) return;
      started = true;
      loadSite()
        .then((t) => {
          if (cancelled) return;
          const data = pending.reduce(
            (d, c) => applyChange(d, c.table, c.type, c.row, c.old),
            toState(t, DEFAULT_SETTINGS),
          );
          pending.length = 0;
          loaded = true;
          setStore((st) => ({
            ...st,
            status: "ready",
            error: "",
            data,
            history: seedHistory(data.workers),
          }));
        })
        .catch((e: Error) => {
          if (!cancelled)
            setStore((st) => ({ ...st, status: "error", error: e.message }));
        });
    }

    const changes = db
      .channel("site-control-db")
      .on("postgres_changes", { event: "*", schema: "public" }, (p) => {
        const c = {
          table: p.table,
          type: p.eventType as ChangeType,
          row: p.new,
          old: p.old,
        };
        if (!loaded) pending.push(c);
        else
          setStore((st) => ({
            ...st,
            data: applyChange(st.data, c.table, c.type, c.row, c.old),
          }));
      })
      .subscribe((status) => {
        // Load once listening has started; if Realtime is unavailable, still load so the console works without live updates.
        if (
          status === "SUBSCRIBED" ||
          status === "CHANNEL_ERROR" ||
          status === "TIMED_OUT"
        )
          start();
      });

    const live = db
      .channel(LIVE_CHANNEL)
      .on("broadcast", { event: READINGS_EVENT }, ({ payload }) => {
        const p = payload as LivePacket;
        const t = Date.now();
        setStore((st) => {
          const seen = { ...st.seen, [p.helmetId]: t };
          const w = st.data.workers.find((x) => x.helmetId === p.helmetId);
          if (!w) return { ...st, seen };
          const next = {
            ...w,
            live: {
              ...w.live,
              readings: p.readings,
              moving: p.moving,
              online: true,
              lastSyncAt: p.at,
            },
          };
          return {
            ...st,
            seen,
            history: pushHistory(st.history, next),
            data: {
              ...st.data,
              workers: st.data.workers.map((x) => (x.id === w.id ? next : x)),
              helmets: st.data.helmets.map((h) =>
                h.id === p.helmetId ? { ...h, lastSeenAt: t } : h,
              ),
            },
          };
        });
      })
      .subscribe();

    return () => {
      cancelled = true;
      db.removeChannel(changes);
      db.removeChannel(live);
    };
  }, []);

  useEffect(() => {
    let n = 0;
    const id = setInterval(() => {
      const t = Date.now();
      setNow(t);
      n += 1;
      if (n % 2 === 0)
        setStore((st) => (st.status === "ready" ? tick(st, t) : st));
    }, 1000);
    return () => clearInterval(id);
  }, []);

  const ackBy = `${state.settings.roleTitle} (${state.settings.supervisor})`;
  const sensors = sensorsWith(state.settings.thresholds);
  const sensor = (id: SensorId) => sensors.find((x) => x.id === id)!;
  const levels = Object.fromEntries(
    state.workers.map((w) => [w.id, workerLevel(w, sensors)]),
  );
  const liveHelmets = new Set(Object.keys(store.seen));
  const worker = (id: string) => state.workers.find((w) => w.id === id);
  const helmet = (id: string | null | undefined) =>
    id ? state.helmets.find((h) => h.id === id) : undefined;
  const location = (id: string | null | undefined) =>
    id ? state.locations.find((l) => l.id === id) : undefined;
  const helmetHolder = (helmetId: string) =>
    state.workers.find((w) => w.helmetId === helmetId);

  function applyRows(
    table: TableName,
    type: ChangeType,
    rows: Record<string, unknown>[],
  ) {
    setStore((st) => ({
      ...st,
      data: rows.reduce((d, r) => applyChange(d, table, type, r, r), st.data),
    }));
  }

  // Runs writes in order; each returns the changed rows, which are applied right away (Realtime echoes are idempotent).
  async function write(
    ...steps: [
      TableName,
      ChangeType,
      () => PromiseLike<{ data: unknown; error: PostgrestError | null }>,
    ][]
  ): Promise<Result> {
    for (const [table, type, run] of steps) {
      const { data, error } = await run();
      if (error) return fail(friendly(error));
      if (Array.isArray(data))
        applyRows(table, type, data as Record<string, unknown>[]);
    }
    return ok;
  }

  const db = () => supabase();
  const updWorker = (
    id: string,
    patch: Partial<WorkerRow>,
  ): [
    TableName,
    ChangeType,
    () => PromiseLike<{ data: unknown; error: PostgrestError | null }>,
  ] => [
    "workers",
    "UPDATE",
    () => db().from("workers").update(patch).eq("id", id).select(),
  ];
  // A new incident and the matching SOS for a worker.
  const openIncident = (
    w: Worker,
    source: IncidentSource,
    trigger: string,
    at: number,
  ): Incident => ({
    id: newId("SOS-"),
    workerId: w.id,
    workerName: w.name,
    helmetId: w.helmetId ?? "",
    locationId: w.assignment?.locationId ?? "",
    source,
    trigger,
    raisedAt: at,
    note: "",
  });
  const updIncident = (
    id: string | undefined,
    patch: Partial<IncidentRow>,
  ): [
    TableName,
    ChangeType,
    () => PromiseLike<{ data: unknown; error: PostgrestError | null }>,
  ][] =>
    id
      ? [
          [
            "incidents",
            "UPDATE",
            () => db().from("incidents").update(patch).eq("id", id).select(),
          ],
        ]
      : [];
  const insAlerts = (
    alerts: SiteAlert[],
  ): [
    TableName,
    ChangeType,
    () => PromiseLike<{ data: unknown; error: PostgrestError | null }>,
  ] => [
    "alerts",
    "INSERT",
    () => db().from("alerts").insert(alerts.map(fromAlert)).select(),
  ];

  const ctx: ControlContext = {
    state,
    now,
    history: store.history,
    levels,
    ackBy,
    liveHelmets,
    worker,
    helmet,
    location,
    helmetHolder,
    sensors,
    sensor,

    async addWorker(input) {
      if (!input.name.trim()) return fail("Enter the worker's name.");
      const max = state.workers.reduce(
        (m, w) => Math.max(m, Number(w.id.replace(/\D/g, "")) || 0),
        100,
      );
      const id = `W-${max + 1}`;
      if (input.helmetId) {
        const h = helmet(input.helmetId);
        if (!h || h.status !== "in_service")
          return fail("That helmet is not in service.");
        if (helmetHolder(input.helmetId))
          return fail(`${input.helmetId} is already assigned.`);
      }
      const w: Worker = {
        id,
        name: input.name.trim(),
        phone: input.phone.trim(),
        crew: input.crew.trim() || "Unassigned",
        lang: input.lang,
        trainingValidUntil: input.trainingValidUntil,
        helmetId: input.helmetId || null,
        assignment: null,
        live: freshLive(Date.now()),
        sos: null,
        transcript: [],
      };
      return write([
        "workers",
        "INSERT",
        () => db().from("workers").insert(fromWorker(w)).select(),
      ]);
    },

    async updateWorker(id, input) {
      const w = worker(id);
      if (!w) return fail("Worker not found.");
      if (!input.name.trim()) return fail("Enter the worker's name.");
      if (!input.trainingValidUntil) return fail("Enter the training date.");
      if (w.assignment && isPast(input.trainingValidUntil, Date.now()))
        return fail(
          "This worker is on shift; their training can't be set to an expired date. End the shift first.",
        );
      return write(
        updWorker(id, {
          name: input.name.trim(),
          phone: input.phone.trim(),
          crew: input.crew.trim() || "Unassigned",
          lang: input.lang,
          training_valid_until: input.trainingValidUntil,
        }),
      );
    },

    async removeWorker(id) {
      const w = worker(id);
      if (!w) return fail("Worker not found.");
      if (w.assignment)
        return fail("End this worker's shift before removing them.");
      const r = await write([
        "workers",
        "DELETE",
        () => db().from("workers").delete().eq("id", id),
      ]);
      if (r.ok) applyRows("workers", "DELETE", [{ id }]);
      return r;
    },

    async registerHelmet(input) {
      const id = input.id.trim().toUpperCase();
      if (!/^[A-Z0-9-]{3,}$/.test(id))
        return fail("Use a helmet ID like HLM-21.");
      if (helmet(id)) return fail(`${id} is already registered.`);
      if (!input.serial.trim()) return fail("Enter the serial number.");
      const w = input.workerId ? worker(input.workerId) : undefined;
      if (input.workerId && !w) return fail("Worker not found.");
      if (w?.helmetId) return fail(`${w.name} already has ${w.helmetId}.`);
      const h: Helmet = {
        id,
        serial: input.serial.trim(),
        firmware: input.firmware.trim() || "1.4.2",
        status: "in_service",
        battery: 100,
        calibrationDue: input.calibrationDue,
        lastSeenAt: Date.now(),
      };
      return write(
        [
          "helmets",
          "INSERT",
          () => db().from("helmets").insert(fromHelmet(h)).select(),
        ],
        ...(w ? [updWorker(w.id, { helmet_id: id })] : []),
      );
    },

    async setHelmetStatus(id, status) {
      const holder = helmetHolder(id);
      if (status !== "in_service" && holder)
        return fail(`Return ${id} from ${holder.name} first.`);
      return write([
        "helmets",
        "UPDATE",
        () => db().from("helmets").update({ status }).eq("id", id).select(),
      ]);
    },

    async updateHelmet(id, input) {
      const h = helmet(id);
      if (!h) return fail("Helmet not found.");
      if (!input.serial.trim()) return fail("Enter the serial number.");
      if (!input.calibrationDue) return fail("Enter the calibration due date.");
      if (!(input.battery >= 0 && input.battery <= 100))
        return fail("Battery must be between 0 and 100%.");
      const holder = helmetHolder(id);
      if (holder?.assignment && isPast(input.calibrationDue, Date.now()))
        return fail(
          `${id} is in use on shift; its calibration can't be set to a past date.`,
        );
      return write([
        "helmets",
        "UPDATE",
        () =>
          db()
            .from("helmets")
            .update({
              serial: input.serial.trim(),
              firmware: input.firmware.trim(),
              calibration_due: input.calibrationDue,
              battery: Math.round(input.battery),
            })
            .eq("id", id)
            .select(),
      ]);
    },

    async removeHelmet(id) {
      const holder = helmetHolder(id);
      if (holder) return fail(`Return ${id} from ${holder.name} first.`);
      const r = await write([
        "helmets",
        "DELETE",
        () => db().from("helmets").delete().eq("id", id),
      ]);
      if (r.ok) applyRows("helmets", "DELETE", [{ id }]);
      return r;
    },

    async assignHelmet(workerId, helmetId) {
      const w = worker(workerId);
      if (!w) return fail("Worker not found.");
      if (helmetId === null) {
        if (w.assignment)
          return fail("End the shift before returning the helmet.");
        return write(updWorker(workerId, { helmet_id: null }));
      }
      const h = helmet(helmetId);
      if (!h) return fail("Helmet not found.");
      if (h.status !== "in_service")
        return fail(`${helmetId} is not in service.`);
      if (isPast(h.calibrationDue, Date.now()))
        return fail(`${helmetId} is overdue for calibration.`);
      const holder = helmetHolder(helmetId);
      if (holder && holder.id !== workerId && holder.assignment)
        return fail(`${helmetId} is in use by ${holder.name} on shift.`);
      return write(
        ...(holder && holder.id !== workerId
          ? [updWorker(holder.id, { helmet_id: null })]
          : []),
        updWorker(workerId, { helmet_id: helmetId }),
      );
    },

    async assignLocation(workerId, locationId, position, helmetId) {
      const w = worker(workerId);
      if (!w) return fail("Worker not found.");
      if (!location(locationId)) return fail("Choose a location.");
      if (w.sos) return fail("Resolve the active SOS first.");
      if (isPast(w.trainingValidUntil, Date.now()))
        return fail(
          `${w.name}'s confined-space training expired on ${formatDate(w.trainingValidUntil)}.`,
        );
      const hid = helmetId || w.helmetId;
      if (!hid) return fail(`Choose a helmet for ${w.name}.`);
      const holder = helmetHolder(hid);
      if (hid !== w.helmetId) {
        const h = helmet(hid);
        if (!h || h.status !== "in_service")
          return fail(`${hid} is not in service.`);
        if (isPast(h.calibrationDue, Date.now()))
          return fail(`${hid} is overdue for calibration.`);
        if (holder?.assignment)
          return fail(`${hid} is in use by ${holder.name} on shift.`);
      }
      const t = Date.now();
      const live = freshLive(
        t,
        base({
          temp: 31 + Math.round(Math.random() * 3),
          hr: 80 + Math.round(Math.random() * 12),
        }),
      );
      return write(
        ...(holder && holder.id !== workerId
          ? [updWorker(holder.id, { helmet_id: null })]
          : []),
        updWorker(workerId, {
          helmet_id: hid,
          location_id: locationId,
          position,
          assigned_at: iso(t),
          live,
        }),
        [
          "helmets",
          "UPDATE",
          () =>
            db()
              .from("helmets")
              .update({ last_seen_at: iso(t) })
              .eq("id", hid)
              .select(),
        ],
      );
    },

    async endAssignment(workerId) {
      const w = worker(workerId);
      if (!w) return fail("Worker not found.");
      if (w.sos) return fail("Resolve the active SOS first.");
      return write(
        updWorker(workerId, {
          location_id: null,
          position: null,
          assigned_at: null,
        }),
      );
    },

    async addLocation(input) {
      const id = input.id.trim().toUpperCase();
      if (!id) return fail("Enter a location ID.");
      if (location(id)) return fail(`${id} already exists.`);
      if (!(input.depthM >= 0)) return fail("Enter the depth in metres.");
      const at = input.at ?? null;
      const l: Location = {
        id,
        name: input.name.trim() || id,
        type: input.type,
        zone: input.zone.trim() || "Zone 4",
        depthM: input.depthM,
        groundM: input.groundM ?? 0,
        lng: at ? at[0] : null,
        lat: at ? at[1] : null,
        areaId: at
          ? (state.areas.find((a) => insidePolygon(at, a.outline))?.id ?? null)
          : null,
        notes: input.notes.trim(),
      };
      return write([
        "locations",
        "INSERT",
        () => db().from("locations").insert(fromLocation(l)).select(),
      ]);
    },

    async updateLocation(id, input) {
      const l = location(id);
      if (!l) return fail("Location not found.");
      if (!(input.depthM >= 0)) return fail("Enter the depth in metres.");
      const at = input.at;
      const areaId = at
        ? (state.areas.find((a) => insidePolygon(at, a.outline))?.id ?? null)
        : null;
      return write([
        "locations",
        "UPDATE",
        () =>
          db()
            .from("locations")
            .update({
              name: input.name.trim() || id,
              type: input.type,
              zone: input.zone.trim(),
              depth_m: input.depthM,
              ground_m: input.groundM,
              lng: at ? at[0] : null,
              lat: at ? at[1] : null,
              area_id: areaId,
              notes: input.notes.trim(),
            })
            .eq("id", id)
            .select(),
      ]);
    },

    async moveLocation(id, at) {
      const areaId =
        state.areas.find((a) => insidePolygon(at, a.outline))?.id ?? null;
      return write([
        "locations",
        "UPDATE",
        () =>
          db()
            .from("locations")
            .update({ lng: at[0], lat: at[1], area_id: areaId })
            .eq("id", id)
            .select(),
      ]);
    },

    async removeLocation(id) {
      if (state.workers.some((w) => w.assignment?.locationId === id))
        return fail("Move the workers out of this location first.");
      const r = await write([
        "locations",
        "DELETE",
        () => db().from("locations").delete().eq("id", id),
      ]);
      if (r.ok) {
        const paths = state.paths
          .filter((p) => p.fromId === id || p.toId === id)
          .map((p) => p.id);
        applyRows(
          "points",
          "DELETE",
          state.points
            .filter(
              (p) => p.locationId === id || paths.includes(p.pathId ?? ""),
            )
            .map((p) => ({ id: p.id })),
        );
        applyRows(
          "paths",
          "DELETE",
          paths.map((pid) => ({ id: pid })),
        );
        applyRows("locations", "DELETE", [{ id }]);
      }
      return r;
    },

    async addArea(input) {
      if (!input.name.trim()) return fail("Name the area.");
      if (input.outline.length < 3)
        return fail("Click at least three corners to outline the area.");
      const a: Area = {
        id: nextId(
          "AR-",
          state.areas.map((x) => x.id),
        ),
        name: input.name.trim(),
        kind: input.kind,
        outline: input.outline,
      };
      const inside = state.locations.filter(
        (l) =>
          !l.areaId &&
          l.lat !== null &&
          l.lng !== null &&
          insidePolygon([l.lng, l.lat], a.outline),
      );
      return write(
        [
          "areas",
          "INSERT",
          () => db().from("areas").insert(fromArea(a)).select(),
        ],
        ...inside.map(
          (
            l,
          ): [
            TableName,
            ChangeType,
            () => PromiseLike<{ data: unknown; error: PostgrestError | null }>,
          ] => [
            "locations",
            "UPDATE",
            () =>
              db()
                .from("locations")
                .update({ area_id: a.id })
                .eq("id", l.id)
                .select(),
          ],
        ),
      );
    },

    async updateArea(id, input) {
      if (!input.name.trim()) return fail("Name the area.");
      return write([
        "areas",
        "UPDATE",
        () =>
          db()
            .from("areas")
            .update({ name: input.name.trim(), kind: input.kind })
            .eq("id", id)
            .select(),
      ]);
    },

    async removeArea(id) {
      const r = await write([
        "areas",
        "DELETE",
        () => db().from("areas").delete().eq("id", id),
      ]);
      if (r.ok) {
        applyRows("areas", "DELETE", [{ id }]);
        setStore((st) => ({
          ...st,
          data: {
            ...st.data,
            locations: st.data.locations.map((l) =>
              l.areaId === id ? { ...l, areaId: null } : l,
            ),
          },
        }));
      }
      return r;
    },

    async addPath(input) {
      if (input.fromId === input.toId)
        return fail("Choose two different locations.");
      if (!location(input.fromId) || !location(input.toId))
        return fail("Choose both ends of the path.");
      const dup = state.paths.some(
        (p) =>
          (p.fromId === input.fromId && p.toId === input.toId) ||
          (p.fromId === input.toId && p.toId === input.fromId),
      );
      if (dup) return fail("These two locations are already connected.");
      const ends = `PA-${input.fromId.replace(/\D/g, "") || input.fromId}-${input.toId.replace(/\D/g, "") || input.toId}`;
      const p: Path = {
        id: state.paths.some((x) => x.id === ends) ? newId("PA-") : ends,
        ...input,
        material: input.material.trim(),
        notes: input.notes.trim(),
      };
      return write([
        "paths",
        "INSERT",
        () => db().from("paths").insert(fromPath(p)).select(),
      ]);
    },

    async updatePath(id, input) {
      if (input.diameterMm !== null && !(input.diameterMm > 0))
        return fail("Enter the diameter in millimetres, or leave it empty.");
      return write([
        "paths",
        "UPDATE",
        () =>
          db()
            .from("paths")
            .update({
              kind: input.kind,
              diameter_mm: input.diameterMm,
              material: input.material.trim(),
              notes: input.notes.trim(),
            })
            .eq("id", id)
            .select(),
      ]);
    },

    async removePath(id) {
      const r = await write([
        "paths",
        "DELETE",
        () => db().from("paths").delete().eq("id", id),
      ]);
      if (r.ok) {
        applyRows(
          "points",
          "DELETE",
          state.points
            .filter((p) => p.pathId === id)
            .map((p) => ({ id: p.id })),
        );
        applyRows("paths", "DELETE", [{ id }]);
      }
      return r;
    },

    async addPoint(input) {
      if (!input.label.trim())
        return fail("Give the point a label, for example J2 or Landing.");
      const onPath = "pathId" in input;
      const value = onPath ? input.chainageM : input.depthM;
      if (!(value >= 0))
        return fail(
          onPath
            ? "Enter the distance from the start of the path."
            : "Enter the depth below ground.",
        );
      const p: Point = {
        id: nextId(
          "PT-",
          state.points.map((x) => x.id),
        ),
        label: input.label.trim(),
        kind: input.kind,
        notes: input.notes.trim(),
        locationId: onPath ? null : input.locationId,
        pathId: onPath ? input.pathId : null,
        depthM: onPath ? null : input.depthM,
        chainageM: onPath ? input.chainageM : null,
      };
      return write([
        "points",
        "INSERT",
        () => db().from("points").insert(fromPoint(p)).select(),
      ]);
    },

    async updatePoint(id, input) {
      const p = state.points.find((x) => x.id === id);
      if (!p) return fail("Point not found.");
      if (!input.label.trim()) return fail("Give the point a label.");
      if (!(input.at >= 0))
        return fail(
          p.pathId
            ? "Enter the distance from the start of the path."
            : "Enter the depth below ground.",
        );
      return write([
        "points",
        "UPDATE",
        () =>
          db()
            .from("points")
            .update({
              label: input.label.trim(),
              kind: input.kind,
              notes: input.notes.trim(),
              ...(p.pathId ? { chainage_m: input.at } : { depth_m: input.at }),
            })
            .eq("id", id)
            .select(),
      ]);
    },

    async removePoint(id) {
      const r = await write([
        "points",
        "DELETE",
        () => db().from("points").delete().eq("id", id),
      ]);
      if (r.ok) applyRows("points", "DELETE", [{ id }]);
      return r;
    },

    async ackAlert(id) {
      const t = iso(Date.now());
      const a = state.alerts.find((x) => x.id === id);
      const w = a?.kind === "sos" ? worker(a.workerId) : undefined;
      return write(
        [
          "alerts",
          "UPDATE",
          () =>
            db()
              .from("alerts")
              .update({ ack_at: t, ack_by: ackBy })
              .eq("id", id)
              .select(),
        ],
        ...(w?.sos && !w.sos.ackAt
          ? [
              updWorker(w.id, { sos: { ...w.sos, ackAt: Date.now(), ackBy } }),
              ...updIncident(w.sos.incidentId, { ack_at: t, ack_by: ackBy }),
            ]
          : []),
      );
    },

    async ackSos(workerId) {
      const w = worker(workerId);
      if (!w?.sos) return ok;
      return write(
        updWorker(workerId, { sos: { ...w.sos, ackAt: Date.now(), ackBy } }),
        ...updIncident(w.sos.incidentId, {
          ack_at: iso(Date.now()),
          ack_by: ackBy,
        }),
        [
          "alerts",
          "UPDATE",
          () =>
            db()
              .from("alerts")
              .update({ ack_at: iso(Date.now()), ack_by: ackBy })
              .eq("worker_id", workerId)
              .eq("kind", "sos")
              .is("ack_at", null)
              .select(),
        ],
      );
    },

    async dispatchRescue(workerId) {
      const w = worker(workerId);
      if (!w?.sos) return ok;
      const t = Date.now();
      return write(
        updWorker(workerId, {
          sos: {
            ...w.sos,
            ackAt: w.sos.ackAt ?? t,
            ackBy: w.sos.ackBy ?? ackBy,
            rescueAt: t,
            rescueBy: ackBy,
          },
        }),
        ...updIncident(w.sos.incidentId, {
          ack_at: iso(w.sos.ackAt ?? t),
          ack_by: w.sos.ackBy ?? ackBy,
          rescue_at: iso(t),
          rescue_by: ackBy,
        }),
      );
    },

    async resolveSos(workerId, outcome, note = "") {
      const w = worker(workerId);
      if (!w?.sos) return ok;
      const t = Date.now();
      const out = outcome === "out";
      const closed: SiteAlert = {
        id: newId("A-"),
        workerId,
        helmetId: w.helmetId ?? "",
        locationId: w.assignment?.locationId ?? "",
        at: t,
        level: "info",
        kind: "incident",
        title: "SOS incident closed",
        detail: `Closed by ${ackBy}. ${out ? "Worker brought out; shift ended." : "False alarm; worker continues on shift."}${note ? ` ${note}` : ""}`,
        ackAt: t,
        ackBy,
      };
      return write(
        [
          "alerts",
          "UPDATE",
          () =>
            db()
              .from("alerts")
              .update({ ack_at: iso(t), ack_by: ackBy })
              .eq("worker_id", workerId)
              .in("kind", ["sos", "checkin"])
              .is("ack_at", null)
              .select(),
        ],
        insAlerts([closed]),
        ...updIncident(w.sos.incidentId, {
          ack_at: iso(w.sos.ackAt ?? t),
          ack_by: w.sos.ackBy ?? ackBy,
          closed_at: iso(t),
          closed_by: ackBy,
          outcome,
          note,
        }),
        updWorker(workerId, {
          sos: null,
          live: { ...freshLive(t, base({ hr: 92 })), online: w.live.online },
          // Brought out: the worker is no longer inside, so their shift at this location ends.
          ...(out
            ? { location_id: null, position: null, assigned_at: null }
            : {}),
        }),
      );
    },

    async raiseSosAt(locationId, reason) {
      const l = location(locationId);
      if (!l) return fail("Choose a location.");
      const crew = state.workers.filter(
        (w) => w.assignment?.locationId === locationId && w.helmetId && !w.sos,
      );
      if (!crew.length)
        return fail(
          `No one on shift at ${locationId} is without an active SOS.`,
        );
      const t = Date.now();
      const trigger = `Raised by ${ackBy} for everyone at ${locationId}: ${reason}`;
      const incidents = crew.map((w) =>
        openIncident(w, "supervisor", trigger, t),
      );
      const say: Record<Lang, string> = {
        ta: `அவசரம்: ${locationId}-ல் உள்ள அனைவரும் உடனே வெளியே வாருங்கள். ${reason}.`,
        hi: `आपातकाल: ${locationId} पर सभी लोग तुरंत बाहर आइए। ${reason}.`,
      };
      return write(
        [
          "incidents",
          "INSERT",
          () =>
            db().from("incidents").insert(incidents.map(fromIncident)).select(),
        ],
        ...crew.map((w, i) =>
          updWorker(w.id, {
            sos: { at: t, trigger, incidentId: incidents[i].id },
          }),
        ),
        insAlerts(
          crew.map((w) => ({
            id: newId("A-"),
            workerId: w.id,
            helmetId: w.helmetId ?? "",
            locationId,
            at: t,
            level: "danger" as const,
            kind: "sos" as const,
            title: "SOS raised by Site Control",
            detail: `${reason}. Everyone at ${locationId} told to come out.`,
          })),
        ),
        [
          "transcript",
          "INSERT",
          () =>
            db()
              .from("transcript")
              .insert(
                crew.map((w) =>
                  fromLine(w.id, {
                    at: t,
                    who: "supervisor",
                    local: say[w.lang],
                    en: `Emergency: everyone at ${locationId}, come out now. ${reason}.`,
                  }),
                ),
              )
              .select(),
        ],
      );
    },

    async sendReply(workerId, line) {
      return write([
        "transcript",
        "INSERT",
        () =>
          db()
            .from("transcript")
            .insert(
              fromLine(workerId, {
                at: Date.now(),
                who: "supervisor",
                ...line,
              }),
            )
            .select(),
      ]);
    },

    async reviewReport(id) {
      return write([
        "reports",
        "UPDATE",
        () =>
          db()
            .from("reports")
            .update({ reviewed_at: iso(Date.now()), reviewed_by: ackBy })
            .eq("id", id)
            .select(),
      ]);
    },

    async reopenReport(id) {
      return write([
        "reports",
        "UPDATE",
        () =>
          db()
            .from("reports")
            .update({ reviewed_at: null, reviewed_by: null })
            .eq("id", id)
            .select(),
      ]);
    },

    // Creates a report from Site Control (id null) or corrects one from a helmet. The worker's own words are kept.
    async saveReport(id, input) {
      if (!input.defect.trim())
        return fail(
          "Describe the defect, for example crack, leak or blockage.",
        );
      if (!location(input.locationId)) return fail("Choose the location.");
      const joint = input.joint?.trim().replace(/^J/i, "") || null;
      const fields = {
        joint,
        defect: input.defect.trim(),
        size: input.size?.trim() || null,
        leak: input.leak,
      };
      const summary = [reportSummary(fields), input.notes.trim()]
        .filter(Boolean)
        .join(". ");
      const existing = id ? state.reports.find((r) => r.id === id) : undefined;
      if (id && !existing) return fail("Report not found.");
      if (existing) {
        return write([
          "reports",
          "UPDATE",
          () =>
            db()
              .from("reports")
              .update({
                ...fields,
                summary,
                location_id: input.locationId,
                point_id: input.pointId,
                worker_id: input.workerId || null,
              })
              .eq("id", existing.id)
              .select(),
        ]);
      }
      const w = worker(input.workerId);
      const r: Report = {
        id: nextId(
          "R-",
          state.reports.map((x) => x.id),
          201,
        ),
        workerId: input.workerId,
        helmetId: w?.helmetId ?? "",
        locationId: input.locationId,
        at: Date.now(),
        summary,
        ...fields,
        saidLocal: null,
        saidEn: null,
        lang: null,
        photo: false,
        pointId: input.pointId ?? undefined,
      };
      return write([
        "reports",
        "INSERT",
        () => db().from("reports").insert(fromReport(r)).select(),
      ]);
    },

    async removeReport(id) {
      const r = await write([
        "reports",
        "DELETE",
        () => db().from("reports").delete().eq("id", id),
      ]);
      if (r.ok) applyRows("reports", "DELETE", [{ id }]);
      return r;
    },

    async updateSettings(patch) {
      const next = { ...state.settings, ...patch };
      if (!next.siteName.trim()) return fail("Enter the site name.");
      if (!next.supervisor.trim()) return fail("Enter your name.");
      const bad = sensorsWith(next.thresholds).map(limitsError).find(Boolean);
      if (bad) return fail(bad);
      return write([
        "settings",
        "UPDATE",
        () =>
          db()
            .from("settings")
            .upsert(fromSettings({ ...state.settings, ...patch }))
            .select(),
      ]);
    },

    runSosDemo() {
      const candidates = state.workers.filter(
        (w) =>
          isLive(w) &&
          !w.sos &&
          w.assignment?.position === "entry" &&
          w.live.online,
      );
      const target = candidates.find((w) => w.id === "W-103") ?? candidates[0];
      if (!target) return null;
      const t = Date.now();
      const ask =
        target.lang === "hi" ? "ठीक हो? जवाब दीजिए।" : "ஓகேவா? பதில் சொல்லுங்கள்.";
      const sending =
        target.lang === "hi"
          ? "जवाब नहीं मिला। SOS भेजा जा रहा है।"
          : "பதில் இல்லை. SOS அனுப்பப்படுகிறது.";
      const baseline = { ...target.live.baseline, ch4: 14, hr: 128, spo2: 93 };
      const loc = target.assignment!.locationId;
      const lines = [
        {
          at: t - 40 * S,
          who: "helmet" as const,
          local: ask,
          en: "Are you okay? Please answer.",
        },
        {
          at: t - 20 * S,
          who: "helmet" as const,
          local: ask,
          en: "Are you okay? Please answer. (second ask)",
        },
        {
          at: t - 5 * S,
          who: "helmet" as const,
          local: sending,
          en: "No reply. Sending SOS.",
        },
      ];
      const common = {
        workerId: target.id,
        helmetId: target.helmetId!,
        locationId: loc,
      };
      const trigger =
        "No reply to two check-ins and no movement, with CH₄ at warning level";
      const incident = openIncident(target, "demo", trigger, t - 5 * S);
      void write(
        [
          "incidents",
          "INSERT",
          () => db().from("incidents").insert(fromIncident(incident)).select(),
        ],
        updWorker(target.id, {
          live: {
            ...target.live,
            baseline,
            readings: jitter(baseline),
            moving: false,
            checkinMissed: true,
          },
          sos: { at: t - 5 * S, trigger, incidentId: incident.id },
        }),
        [
          "transcript",
          "INSERT",
          () =>
            db()
              .from("transcript")
              .insert(lines.map((l) => fromLine(target.id, l)))
              .select(),
        ],
        insAlerts([
          {
            ...common,
            id: newId("A-"),
            at: t - 20 * S,
            level: "warning",
            kind: "checkin",
            title: "Missed check-in",
            detail: `No reply to two check-ins at ${loc}.`,
          },
          {
            ...common,
            id: newId("A-"),
            at: t - 5 * S,
            level: "danger",
            kind: "sos",
            title: "SOS raised automatically",
            detail: `No reply to check-ins for 35 s and no movement at ${loc}, with CH₄ at 14 %LEL. Helmet alarm is sounding.`,
          },
        ]),
      );
      return target.id;
    },

    async resetDemo(sample) {
      try {
        await wipe();
        if (sample) await insertSeed(Date.now());
        else {
          const { error } = await db()
            .from("settings")
            .upsert(fromSettings(DEFAULT_SETTINGS));
          if (error) throw new Error(friendly(error));
        }
        const data = toState(await fetchAll(), DEFAULT_SETTINGS);
        setStore((st) => ({
          ...st,
          data,
          history: seedHistory(data.workers),
          seen: {},
        }));
        return ok;
      } catch (e) {
        return fail((e as Error).message);
      }
    },
  };

  if (store.status !== "ready")
    return <StatusScreen status={store.status} error={store.error} />;
  return <Ctx.Provider value={ctx}>{children}</Ctx.Provider>;
}

function StatusScreen({ status, error }: { status: Status; error: string }) {
  return (
    <div className="flex h-dvh items-center justify-center bg-[#07090c] p-6 text-zinc-300">
      <div className="max-w-lg rounded-lg border border-white/[0.08] bg-white/[0.02] p-6">
        {status === "loading" && (
          <p className="text-sm text-zinc-400">
            Connecting to the site database…
          </p>
        )}
        {status === "unconfigured" && (
          <>
            <h1 className="text-base font-semibold text-zinc-100">
              Connect Site Control to Supabase
            </h1>
            <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm text-zinc-400">
              <li>Create a project at supabase.com.</li>
              <li>
                Run{" "}
                <code className="text-zinc-200">
                  web/supabase/schema.sql
                </code>{" "}
                in its SQL editor.
              </li>
              <li>
                Add{" "}
                <code className="text-zinc-200">NEXT_PUBLIC_SUPABASE_URL</code>{" "}
                and{" "}
                <code className="text-zinc-200">
                  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
                </code>{" "}
                to <code className="text-zinc-200">web/.env.local</code>.
              </li>
              <li>Restart the dev server. Sample data loads on first visit.</li>
            </ol>
          </>
        )}
        {status === "error" && (
          <>
            <h1 className="text-base font-semibold text-red-400">
              Couldn&apos;t load site data
            </h1>
            <p className="mt-2 text-sm text-zinc-400">{error}</p>
            <p className="mt-2 text-xs text-zinc-500">
              Check that web/supabase/schema.sql has been run and the keys in
              web/.env.local are correct.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
