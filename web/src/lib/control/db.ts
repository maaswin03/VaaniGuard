import type { Lang, Thresholds } from "../sensors";
import type {
  AlertLevel,
  Area,
  AreaKind,
  LngLat,
  Path,
  PathKind,
  Point,
  PointKind,
  ControlState,
  Helmet,
  HelmetStatus,
  Live,
  Location,
  LocationType,
  Position,
  Incident,
  Report,
  Settings,
  SiteAlert,
  Sos,
  TranscriptLine,
  Worker,
} from "./model";

// Row shapes as stored in Supabase (snake_case, ISO timestamps).

export interface SettingsRow {
  id: number;
  site_name: string;
  shift: string;
  supervisor: string;
  role_title: string;
  checkin_interval_sec: number;
  thresholds: Thresholds;
}

export interface LocationRow {
  id: string;
  name: string;
  type: LocationType;
  zone: string;
  depth_m: number;
  ground_m: number;
  lat: number | null;
  lng: number | null;
  area_id: string | null;
  notes: string;
}

export interface AreaRow {
  id: string;
  name: string;
  kind: AreaKind;
  outline: LngLat[];
}

export interface PathRow {
  id: string;
  from_id: string;
  to_id: string;
  kind: PathKind;
  diameter_mm: number | null;
  material: string;
  notes: string;
}

export interface PointRow {
  id: string;
  location_id: string | null;
  path_id: string | null;
  label: string;
  kind: PointKind;
  depth_m: number | null;
  chainage_m: number | null;
  notes: string;
}

export interface HelmetRow {
  id: string;
  serial: string;
  firmware: string;
  status: HelmetStatus;
  battery: number;
  calibration_due: string;
  last_seen_at: string;
}

export interface WorkerRow {
  id: string;
  name: string;
  phone: string;
  crew: string;
  lang: Lang;
  training_valid_until: string;
  helmet_id: string | null;
  location_id: string | null;
  position: Position | null;
  assigned_at: string | null;
  live: Live;
  sos: Sos | null;
}

export interface TranscriptRow {
  id?: number;
  worker_id: string;
  at: string;
  who: TranscriptLine["who"];
  local: string | null;
  en: string;
}

export interface AlertRow {
  id: string;
  worker_id: string | null;
  helmet_id: string;
  location_id: string;
  at: string;
  level: AlertLevel;
  kind: SiteAlert["kind"];
  title: string;
  detail: string;
  ack_at: string | null;
  ack_by: string | null;
}

export interface ReportRow {
  id: string;
  worker_id: string | null;
  helmet_id: string;
  location_id: string;
  at: string;
  summary: string;
  joint: string | null;
  defect: string | null;
  size: string | null;
  leak: boolean | null;
  said_local: string | null;
  said_en: string | null;
  lang: Lang | null;
  photo: boolean;
  point_id: string | null;
  reviewed_at: string | null;
  reviewed_by: string | null;
}

export interface IncidentRow {
  id: string;
  worker_id: string | null;
  worker_name: string;
  helmet_id: string;
  location_id: string;
  source: Incident["source"];
  trigger: string;
  raised_at: string;
  ack_at: string | null;
  ack_by: string | null;
  rescue_at: string | null;
  rescue_by: string | null;
  closed_at: string | null;
  closed_by: string | null;
  outcome: Incident["outcome"] | null;
  note: string;
}

export const iso = (ms: number) => new Date(ms).toISOString();
const ms = (t: string) => new Date(t).getTime();
const msOpt = (t: string | null) => (t ? ms(t) : undefined);

export const toSettings = (r: SettingsRow): Settings => ({
  siteName: r.site_name,
  shift: r.shift,
  supervisor: r.supervisor,
  roleTitle: r.role_title,
  checkinIntervalSec: r.checkin_interval_sec,
  thresholds: r.thresholds ?? {},
});
export const fromSettings = (s: Settings): SettingsRow => ({
  id: 1,
  site_name: s.siteName,
  shift: s.shift,
  supervisor: s.supervisor,
  role_title: s.roleTitle,
  checkin_interval_sec: s.checkinIntervalSec,
  thresholds: s.thresholds,
});

const num = (v: number | string | null) => (v === null ? null : Number(v));

export const toLocation = (r: LocationRow): Location => ({
  id: r.id,
  name: r.name,
  type: r.type,
  zone: r.zone,
  depthM: Number(r.depth_m),
  groundM: Number(r.ground_m),
  lat: r.lat,
  lng: r.lng,
  areaId: r.area_id,
  notes: r.notes,
});
export const fromLocation = (l: Location): LocationRow => ({
  id: l.id,
  name: l.name,
  type: l.type,
  zone: l.zone,
  depth_m: l.depthM,
  ground_m: l.groundM,
  lat: l.lat,
  lng: l.lng,
  area_id: l.areaId,
  notes: l.notes,
});

export const toArea = (r: AreaRow): Area => ({ id: r.id, name: r.name, kind: r.kind, outline: r.outline });
export const fromArea = (a: Area): AreaRow => ({ id: a.id, name: a.name, kind: a.kind, outline: a.outline });

export const toPath = (r: PathRow): Path => ({
  id: r.id,
  fromId: r.from_id,
  toId: r.to_id,
  kind: r.kind,
  diameterMm: r.diameter_mm,
  material: r.material,
  notes: r.notes,
});
export const fromPath = (p: Path): PathRow => ({
  id: p.id,
  from_id: p.fromId,
  to_id: p.toId,
  kind: p.kind,
  diameter_mm: p.diameterMm,
  material: p.material,
  notes: p.notes,
});

export const toPoint = (r: PointRow): Point => ({
  id: r.id,
  locationId: r.location_id,
  pathId: r.path_id,
  label: r.label,
  kind: r.kind,
  depthM: num(r.depth_m),
  chainageM: num(r.chainage_m),
  notes: r.notes,
});
export const fromPoint = (p: Point): PointRow => ({
  id: p.id,
  location_id: p.locationId,
  path_id: p.pathId,
  label: p.label,
  kind: p.kind,
  depth_m: p.depthM,
  chainage_m: p.chainageM,
  notes: p.notes,
});

export const toHelmet = (r: HelmetRow): Helmet => ({
  id: r.id,
  serial: r.serial,
  firmware: r.firmware,
  status: r.status,
  battery: r.battery,
  calibrationDue: r.calibration_due,
  lastSeenAt: ms(r.last_seen_at),
});
export const fromHelmet = (h: Helmet): HelmetRow => ({
  id: h.id,
  serial: h.serial,
  firmware: h.firmware,
  status: h.status,
  battery: h.battery,
  calibration_due: h.calibrationDue,
  last_seen_at: iso(h.lastSeenAt),
});

export const toWorker = (r: WorkerRow, transcript: TranscriptLine[] = []): Worker => ({
  id: r.id,
  name: r.name,
  phone: r.phone,
  crew: r.crew,
  lang: r.lang,
  trainingValidUntil: r.training_valid_until,
  helmetId: r.helmet_id,
  assignment:
    r.location_id && r.position && r.assigned_at ? { locationId: r.location_id, position: r.position, since: ms(r.assigned_at) } : null,
  live: r.live,
  sos: r.sos,
  transcript,
});
export const fromWorker = (w: Worker): WorkerRow => ({
  id: w.id,
  name: w.name,
  phone: w.phone,
  crew: w.crew,
  lang: w.lang,
  training_valid_until: w.trainingValidUntil,
  helmet_id: w.helmetId,
  location_id: w.assignment?.locationId ?? null,
  position: w.assignment?.position ?? null,
  assigned_at: w.assignment ? iso(w.assignment.since) : null,
  live: w.live,
  sos: w.sos,
});

export const toLine = (r: TranscriptRow): TranscriptLine => ({ id: r.id, at: ms(r.at), who: r.who, local: r.local ?? undefined, en: r.en });
export const fromLine = (workerId: string, l: TranscriptLine): TranscriptRow => ({
  worker_id: workerId,
  at: iso(l.at),
  who: l.who,
  local: l.local ?? null,
  en: l.en,
});

export const toAlert = (r: AlertRow): SiteAlert => ({
  id: r.id,
  workerId: r.worker_id ?? "",
  helmetId: r.helmet_id,
  locationId: r.location_id,
  at: ms(r.at),
  level: r.level,
  kind: r.kind,
  title: r.title,
  detail: r.detail,
  ackAt: msOpt(r.ack_at),
  ackBy: r.ack_by ?? undefined,
});
export const fromAlert = (a: SiteAlert): AlertRow => ({
  id: a.id,
  worker_id: a.workerId || null,
  helmet_id: a.helmetId,
  location_id: a.locationId,
  at: iso(a.at),
  level: a.level,
  kind: a.kind,
  title: a.title,
  detail: a.detail,
  ack_at: a.ackAt ? iso(a.ackAt) : null,
  ack_by: a.ackBy ?? null,
});

export const toReport = (r: ReportRow): Report => ({
  id: r.id,
  workerId: r.worker_id ?? "",
  helmetId: r.helmet_id ?? "",
  locationId: r.location_id,
  at: ms(r.at),
  summary: r.summary,
  joint: r.joint ?? null,
  defect: r.defect ?? null,
  size: r.size ?? null,
  leak: r.leak ?? null,
  saidLocal: r.said_local ?? null,
  saidEn: r.said_en ?? null,
  lang: r.lang ?? null,
  photo: r.photo,
  pointId: r.point_id ?? undefined,
  reviewedAt: msOpt(r.reviewed_at),
  reviewedBy: r.reviewed_by ?? undefined,
});
export const fromReport = (r: Report): ReportRow => ({
  id: r.id,
  worker_id: r.workerId || null,
  helmet_id: r.helmetId,
  location_id: r.locationId,
  at: iso(r.at),
  summary: r.summary,
  joint: r.joint,
  defect: r.defect,
  size: r.size,
  leak: r.leak,
  said_local: r.saidLocal,
  said_en: r.saidEn,
  lang: r.lang,
  photo: r.photo,
  point_id: r.pointId ?? null,
  reviewed_at: r.reviewedAt ? iso(r.reviewedAt) : null,
  reviewed_by: r.reviewedBy ?? null,
});

export const toIncident = (r: IncidentRow): Incident => ({
  id: r.id,
  workerId: r.worker_id ?? "",
  workerName: r.worker_name,
  helmetId: r.helmet_id,
  locationId: r.location_id,
  source: r.source,
  trigger: r.trigger,
  raisedAt: ms(r.raised_at),
  ackAt: msOpt(r.ack_at),
  ackBy: r.ack_by ?? undefined,
  rescueAt: msOpt(r.rescue_at),
  rescueBy: r.rescue_by ?? undefined,
  closedAt: msOpt(r.closed_at),
  closedBy: r.closed_by ?? undefined,
  outcome: r.outcome ?? undefined,
  note: r.note,
});
export const fromIncident = (i: Incident): IncidentRow => ({
  id: i.id,
  worker_id: i.workerId || null,
  worker_name: i.workerName,
  helmet_id: i.helmetId,
  location_id: i.locationId,
  source: i.source,
  trigger: i.trigger,
  raised_at: iso(i.raisedAt),
  ack_at: i.ackAt ? iso(i.ackAt) : null,
  ack_by: i.ackBy ?? null,
  rescue_at: i.rescueAt ? iso(i.rescueAt) : null,
  rescue_by: i.rescueBy ?? null,
  closed_at: i.closedAt ? iso(i.closedAt) : null,
  closed_by: i.closedBy ?? null,
  outcome: i.outcome ?? null,
  note: i.note,
});

export interface Tables {
  settings: SettingsRow[];
  locations: LocationRow[];
  areas: AreaRow[];
  paths: PathRow[];
  points: PointRow[];
  helmets: HelmetRow[];
  workers: WorkerRow[];
  transcript: TranscriptRow[];
  alerts: AlertRow[];
  reports: ReportRow[];
  incidents: IncidentRow[];
}

export function toState(t: Tables, fallback: Settings): ControlState {
  const lines: Record<string, TranscriptLine[]> = {};
  for (const r of [...t.transcript].sort((a, b) => ms(a.at) - ms(b.at) || (a.id ?? 0) - (b.id ?? 0))) (lines[r.worker_id] ??= []).push(toLine(r));
  return {
    version: 1,
    settings: t.settings[0] ? toSettings(t.settings[0]) : fallback,
    locations: t.locations.map(toLocation),
    areas: t.areas.map(toArea),
    paths: t.paths.map(toPath),
    points: t.points.map(toPoint),
    helmets: t.helmets.map(toHelmet),
    workers: t.workers.map((w) => toWorker(w, lines[w.id])),
    alerts: t.alerts.map(toAlert),
    reports: t.reports.map(toReport),
    incidents: t.incidents.map(toIncident),
  };
}

export function seedRows(s: ControlState): Tables {
  return {
    settings: [fromSettings(s.settings)],
    locations: s.locations.map(fromLocation),
    areas: s.areas.map(fromArea),
    paths: s.paths.map(fromPath),
    points: s.points.map(fromPoint),
    helmets: s.helmets.map(fromHelmet),
    workers: s.workers.map(fromWorker),
    transcript: s.workers.flatMap((w) => w.transcript.map((l) => fromLine(w.id, l))),
    alerts: s.alerts.map(fromAlert),
    reports: s.reports.map(fromReport),
    incidents: s.incidents.map(fromIncident),
  };
}
