import { classify, SENSORS, worst, type Lang, type Level, type SensorDef, type SensorId, type Thresholds } from "../sensors";

export type Readings = Record<SensorId, number>;

export type LocationType = "Manhole" | "Mine section" | "Tunnel" | "Wet well";
export const LOCATION_TYPES: LocationType[] = ["Manhole", "Mine section", "Tunnel", "Wet well"];

export interface Location {
  id: string;
  name: string;
  type: LocationType;
  zone: string;
  depthM: number;
  groundM: number;
  lat: number | null;
  lng: number | null;
  areaId: string | null;
  notes: string;
}

export type LngLat = [number, number];

export type AreaKind = "Work zone" | "Mine block" | "Restricted";
export const AREA_KINDS: AreaKind[] = ["Work zone", "Mine block", "Restricted"];

export interface Area {
  id: string;
  name: string;
  kind: AreaKind;
  outline: LngLat[];
}

export type PathKind = "Sewer pipe" | "Tunnel" | "Drift" | "Cable duct";
export const PATH_KINDS: PathKind[] = ["Sewer pipe", "Tunnel", "Drift", "Cable duct"];

export interface Path {
  id: string;
  fromId: string;
  toId: string;
  kind: PathKind;
  diameterMm: number | null;
  material: string;
  notes: string;
}

export type PointKind = "Joint" | "Inlet" | "Ladder" | "Landing" | "Level" | "Defect" | "Gas pocket" | "Refuge" | "Other";
export const POINT_KINDS: PointKind[] = ["Joint", "Inlet", "Ladder", "Landing", "Level", "Defect", "Gas pocket", "Refuge", "Other"];

// An inspection point: inside a location at a depth, or along a path at a distance from its start.
export interface Point {
  id: string;
  locationId: string | null;
  pathId: string | null;
  label: string;
  kind: PointKind;
  depthM: number | null;
  chainageM: number | null;
  notes: string;
}

export type HelmetStatus = "in_service" | "maintenance" | "retired";

export interface Helmet {
  id: string;
  serial: string;
  firmware: string;
  status: HelmetStatus;
  battery: number;
  calibrationDue: string;
  lastSeenAt: number;
}

export type Position = "entry" | "standby";

export interface Live {
  baseline: Readings;
  readings: Readings;
  moving: boolean;
  online: boolean;
  lastSyncAt: number;
  lastCheckinAt: number;
  checkinMissed: boolean;
}

export interface Sos {
  at: number;
  trigger: string;
  // The incidents row that records this SOS, kept after it closes.
  incidentId?: string;
  ackAt?: number;
  ackBy?: string;
  rescueAt?: number;
  rescueBy?: string;
}

export interface TranscriptLine {
  id?: number;
  at: number;
  who: "worker" | "helmet" | "supervisor";
  local?: string;
  en: string;
}

export interface Worker {
  id: string;
  name: string;
  phone: string;
  crew: string;
  lang: Lang;
  trainingValidUntil: string;
  helmetId: string | null;
  assignment: { locationId: string; position: Position; since: number } | null;
  live: Live;
  sos: Sos | null;
  transcript: TranscriptLine[];
}

export type AlertLevel = Level | "info";

export interface SiteAlert {
  id: string;
  workerId: string;
  helmetId: string;
  locationId: string;
  at: number;
  level: AlertLevel;
  kind: "sos" | "gas" | "vitals" | "checkin" | "link" | "report" | "incident";
  title: string;
  detail: string;
  ackAt?: number;
  ackBy?: string;
}

export interface Report {
  id: string;
  workerId: string;
  helmetId: string;
  locationId: string;
  at: number;
  summary: string;
  // The fields the helmet collected, in English.
  joint: string | null;
  defect: string | null;
  size: string | null;
  leak: boolean | null;
  // What the worker actually said, in their language and translated.
  saidLocal: string | null;
  saidEn: string | null;
  lang: Lang | null;
  photo: boolean;
  pointId?: string;
  reviewedAt?: number;
  reviewedBy?: string;
}

// One line for lists and alerts, built from the fields: "Joint 2, crack, 10 cm, leaking".
export function reportSummary(r: Pick<Report, "joint" | "defect" | "size" | "leak">) {
  return [
    r.joint ? `Joint ${r.joint.replace(/^J/i, "")}` : null,
    r.defect,
    r.size,
    r.leak === true ? "leaking" : r.leak === false ? "not leaking" : null,
  ]
    .filter(Boolean)
    .join(", ")
    .replace(/^./, (c) => c.toUpperCase());
}

export type IncidentSource = "worker" | "automatic" | "supervisor" | "demo";
export type IncidentOutcome = "out" | "false_alarm" | "cancelled";

// One SOS, from raised to closed. Stays in the history after it is closed.
export interface Incident {
  id: string;
  workerId: string;
  workerName: string;
  helmetId: string;
  locationId: string;
  source: IncidentSource;
  trigger: string;
  raisedAt: number;
  ackAt?: number;
  ackBy?: string;
  rescueAt?: number;
  rescueBy?: string;
  closedAt?: number;
  closedBy?: string;
  outcome?: IncidentOutcome;
  note: string;
}

export const OUTCOME_LABEL: Record<IncidentOutcome, string> = {
  out: "Worker brought out",
  false_alarm: "False alarm, worker continued",
  cancelled: "Cancelled by the worker",
};

export interface Settings {
  siteName: string;
  shift: string;
  supervisor: string;
  roleTitle: string;
  checkinIntervalSec: number;
  thresholds: Thresholds;
}

export interface ControlState {
  version: 1;
  settings: Settings;
  workers: Worker[];
  helmets: Helmet[];
  locations: Location[];
  areas: Area[];
  paths: Path[];
  points: Point[];
  alerts: SiteAlert[];
  reports: Report[];
  incidents: Incident[];
}

export const ROLE_TITLES = ["Shift in-charge", "Entry attendant", "Site supervisor"];
export const LANG_NAME: Record<Lang, string> = { ta: "Tamil", hi: "Hindi", kn: "Kannada", te: "Telugu" };

export const QUICK_REPLIES: Record<Lang | "en", string>[] = [
  { en: "Come up now.", ta: "உடனே மேலே வாருங்கள்.", hi: "तुरंत ऊपर आइए।", kn: "ತಕ್ಷಣ ಮೇಲೆ ಬನ್ನಿ.", te: "వెంటనే పైకి రండి." },
  {
    en: "Stay where you are. Help is coming.",
    ta: "அங்கேயே இருங்கள். உதவி வருகிறது.",
    hi: "वहीं रुकिए। मदद आ रही है।",
    kn: "ಅಲ್ಲೇ ಇರಿ. ಸಹಾಯ ಬರ್ತಿದೆ.",
    te: "అక్కడే ఉండండి. సహాయం వస్తోంది.",
  },
  {
    en: "Stop work and ventilate.",
    ta: "வேலையை நிறுத்தி காற்றோட்டம் செய்யுங்கள்.",
    hi: "काम रोकिए और हवा आने दीजिए।",
    kn: "ಕೆಲಸ ನಿಲ್ಲಿಸಿ, ಗಾಳಿ ಬರಲು ಬಿಡಿ.",
    te: "పని ఆపి, గాలి రానివ్వండి.",
  },
  { en: "Report received, thank you.", ta: "பதிவு கிடைத்தது, நன்றி.", hi: "रिपोर्ट मिल गई, धन्यवाद।", kn: "Report ಸಿಕ್ಕಿದೆ, ಧನ್ಯವಾದ.", te: "Report అందింది, ధన్యవాదాలు." },
];

export const S = 1000;
export const M = 60 * S;

const JITTER: Readings = { h2s: 0.6, ch4: 1, co: 1.2, o2: 0.12, temp: 0.4, humidity: 1, hr: 3, spo2: 0.6 };

export function base(o: Partial<Readings> = {}): Readings {
  return { h2s: 1, ch4: 2, co: 4, o2: 20.9, temp: 31, humidity: 72, hr: 84, spo2: 98, ...o };
}

export function jitter(b: Readings): Readings {
  const out = { ...b };
  for (const s of SENSORS) {
    const v = b[s.id] + (Math.random() - 0.5) * JITTER[s.id];
    const k = s.step < 1 ? 10 : 1;
    out[s.id] = Math.round(Math.min(s.max, Math.max(s.min, v)) * k) / k;
  }
  return out;
}

export function freshLive(now: number, baseline: Readings = base()): Live {
  return {
    baseline,
    readings: jitter(baseline),
    moving: true,
    online: true,
    lastSyncAt: now,
    lastCheckinAt: now,
    checkinMissed: false,
  };
}

export function isLive(w: Worker) {
  return !!w.helmetId && !!w.assignment;
}

export function workerLevel(w: Worker, sensors: SensorDef[] = SENSORS): Level {
  if (!isLive(w)) return "safe";
  if (w.sos) return "danger";
  return worst(...sensors.map((s) => classify(s, w.live.readings[s.id])), w.live.checkinMissed ? "warning" : "safe");
}

const EARTH_M = 6_371_000;
const RAD = Math.PI / 180;

export function distanceM(a: LngLat, b: LngLat) {
  const dLat = (b[1] - a[1]) * RAD;
  const dLng = (b[0] - a[0]) * RAD;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * RAD) * Math.cos(b[1] * RAD) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_M * Math.asin(Math.sqrt(h));
}

// Moves a point by metres east (dx) and north (dy).
export function offsetM([lng, lat]: LngLat, dx: number, dy: number): LngLat {
  return [lng + dx / (EARTH_M * Math.cos(lat * RAD) * RAD), lat + dy / (EARTH_M * RAD)];
}

export function insidePolygon([x, y]: LngLat, ring: LngLat[]) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export function lngLatOf(l: Location): LngLat | null {
  return l.lat === null || l.lng === null ? null : [l.lng, l.lat];
}

export function pathLengthM(p: Path, locations: Location[]) {
  const a = locations.find((l) => l.id === p.fromId);
  const b = locations.find((l) => l.id === p.toId);
  const pa = a && lngLatOf(a);
  const pb = b && lngLatOf(b);
  return pa && pb ? distanceM(pa, pb) : null;
}

// Sample site: manholes along Lake View Road, Chennai (street geometry from OpenStreetMap). Sample data, not a real survey.
const SITE_ORIGIN: LngLat = [80.223156, 13.037135];
const SITE_BEARING_DEG = 52;
const SPACING_M = 60;

function along(metres: number, sideways = 0): LngLat {
  const b = SITE_BEARING_DEG * RAD;
  return offsetM(SITE_ORIGIN, metres * Math.sin(b) + sideways * Math.cos(b), metres * Math.cos(b) - sideways * Math.sin(b));
}

// Seed helper: a report with its summary built from its fields.
function report(r: Partial<Report> & Pick<Report, "id" | "workerId" | "helmetId" | "locationId" | "at">): Report {
  const full: Report = {
    joint: null,
    defect: null,
    size: null,
    leak: null,
    saidLocal: null,
    saidEn: null,
    lang: null,
    photo: false,
    summary: "",
    ...r,
  };
  return { ...full, summary: full.summary || reportSummary(full) };
}

export function createSeed(now: number): ControlState {
  const ago = (ms: number) => now - ms;
  const live = (baseline: Readings, o: Partial<Live> = {}): Live => ({ ...freshLive(now, baseline), ...o });

  const place = (id: string, name: string, type: LocationType, depthM: number, groundM: number, at: LngLat, notes = ""): Location => ({
    id,
    name,
    type,
    zone: "Zone 4",
    depthM,
    groundM,
    lng: at[0],
    lat: at[1],
    areaId: "AR-1",
    notes,
  });
  const locations: Location[] = [
    place("MH-11", "Manhole 11", "Manhole", 3.2, 8.0, along(0)),
    place("MH-12", "Manhole 12", "Manhole", 4.1, 7.9, along(SPACING_M)),
    place("MH-13", "Manhole 13", "Manhole", 4.6, 7.8, along(2 * SPACING_M), "Closed for desilting"),
    place("MH-14", "Manhole 14", "Manhole", 5.4, 7.8, along(3 * SPACING_M)),
    place("MH-15", "Manhole 15", "Manhole", 6.0, 7.7, along(4 * SPACING_M)),
    place("MH-16", "Manhole 16", "Manhole", 6.5, 7.6, along(5 * SPACING_M)),
    place("WW-1", "Pumping station wet well", "Wet well", 7.5, 7.6, along(5 * SPACING_M + 35, -30)),
  ];

  const areas: Area[] = [
    {
      id: "AR-1",
      name: "Zone 4 · Sewer rehab",
      kind: "Work zone",
      outline: [along(-25, 30), along(5 * SPACING_M + 60, 30), along(5 * SPACING_M + 60, -55), along(-25, -55)],
    },
  ];

  const pipe = (from: string, to: string, diameterMm: number): Path => ({
    id: `PA-${from.replace(/\D/g, "")}-${to.replace(/\D/g, "") || to}`,
    fromId: from,
    toId: to,
    kind: "Sewer pipe",
    diameterMm,
    material: "RCC",
    notes: "",
  });
  const paths: Path[] = [
    pipe("MH-11", "MH-12", 450),
    pipe("MH-12", "MH-13", 450),
    pipe("MH-13", "MH-14", 450),
    pipe("MH-14", "MH-15", 450),
    pipe("MH-15", "MH-16", 450),
    { ...pipe("MH-16", "WW-1", 600), id: "PA-16-WW1" },
  ];

  const pt = (id: string, label: string, kind: PointKind, where: { locationId: string; depthM: number } | { pathId: string; chainageM: number }, notes = ""): Point => ({
    id,
    label,
    kind,
    notes,
    locationId: "locationId" in where ? where.locationId : null,
    depthM: "locationId" in where ? where.depthM : null,
    pathId: "pathId" in where ? where.pathId : null,
    chainageM: "pathId" in where ? where.chainageM : null,
  });
  const points: Point[] = [
    pt("PT-1", "Step irons", "Ladder", { locationId: "MH-14", depthM: 0.4 }),
    pt("PT-2", "Landing", "Landing", { locationId: "MH-14", depthM: 2.6 }),
    pt("PT-3", "Inlet from MH-13", "Inlet", { locationId: "MH-14", depthM: 5.0 }),
    pt("PT-4", "Benching", "Other", { locationId: "MH-14", depthM: 5.4 }),
    pt("PT-5", "Pump floor", "Level", { locationId: "WW-1", depthM: 7.5 }),
    pt("PT-6", "Valve platform", "Landing", { locationId: "WW-1", depthM: 3.0 }),
    pt("PT-7", "J1", "Joint", { pathId: "PA-11-12", chainageM: 2.5 }, "Root intrusion found earlier"),
    pt("PT-8", "J3", "Joint", { pathId: "PA-12-13", chainageM: 7.5 }),
    pt("PT-9", "J1", "Joint", { pathId: "PA-14-15", chainageM: 2.5 }),
    pt("PT-10", "J2", "Defect", { pathId: "PA-14-15", chainageM: 5.0 }, "Crack about 10 cm, leaking"),
    pt("PT-11", "J3", "Joint", { pathId: "PA-14-15", chainageM: 7.5 }),
    pt("PT-12", "Sag", "Gas pocket", { pathId: "PA-15-16", chainageM: 31 }, "Low point, H₂S builds up"),
  ];

  const helmets: Helmet[] = [
    {
      id: "HLM-02",
      serial: "VG-24-0102",
      firmware: "1.4.2",
      status: "in_service",
      battery: 81,
      calibrationDue: "2027-02-10",
      lastSeenAt: now,
    },
    {
      id: "HLM-03",
      serial: "VG-24-0103",
      firmware: "1.4.2",
      status: "in_service",
      battery: 64,
      calibrationDue: "2027-01-22",
      lastSeenAt: now,
    },
    {
      id: "HLM-05",
      serial: "VG-24-0105",
      firmware: "1.4.1",
      status: "in_service",
      battery: 58,
      calibrationDue: "2026-12-15",
      lastSeenAt: ago(140 * S),
    },
    {
      id: "HLM-07",
      serial: "VG-24-0107",
      firmware: "1.4.2",
      status: "in_service",
      battery: 77,
      calibrationDue: "2027-03-01",
      lastSeenAt: now,
    },
    {
      id: "HLM-09",
      serial: "VG-24-0109",
      firmware: "1.4.2",
      status: "in_service",
      battery: 92,
      calibrationDue: "2027-02-18",
      lastSeenAt: now,
    },
    {
      id: "HLM-11",
      serial: "VG-24-0111",
      firmware: "1.4.2",
      status: "in_service",
      battery: 70,
      calibrationDue: "2027-01-05",
      lastSeenAt: now,
    },
    {
      id: "HLM-12",
      serial: "VG-24-0112",
      firmware: "1.4.2",
      status: "in_service",
      battery: 100,
      calibrationDue: "2027-03-20",
      lastSeenAt: ago(3 * 60 * M),
    },
    {
      id: "HLM-14",
      serial: "VG-24-0114",
      firmware: "1.4.2",
      status: "in_service",
      battery: 100,
      calibrationDue: "2027-04-02",
      lastSeenAt: ago(20 * 60 * M),
    },
    {
      id: "HLM-15",
      serial: "VG-24-0115",
      firmware: "1.3.9",
      status: "maintenance",
      battery: 12,
      calibrationDue: "2026-11-01",
      lastSeenAt: ago(5 * 24 * 60 * M),
    },
    {
      id: "HLM-17",
      serial: "VG-24-0117",
      firmware: "1.4.2",
      status: "in_service",
      battery: 88,
      calibrationDue: "2027-02-25",
      lastSeenAt: now,
    },
    {
      id: "HLM-18",
      serial: "VG-24-0118",
      firmware: "1.4.2",
      status: "in_service",
      battery: 73,
      calibrationDue: "2027-01-30",
      lastSeenAt: now,
    },
    {
      id: "HLM-19",
      serial: "VG-24-0119",
      firmware: "1.4.2",
      status: "in_service",
      battery: 95,
      calibrationDue: "2027-03-12",
      lastSeenAt: now,
    },
    {
      id: "HLM-20",
      serial: "VG-24-0120",
      firmware: "1.4.2",
      status: "in_service",
      battery: 69,
      calibrationDue: "2027-02-05",
      lastSeenAt: now,
    },
  ];

  const w = (o: Omit<Worker, "sos" | "transcript" | "live"> & Partial<Pick<Worker, "transcript" | "live">>): Worker => ({
    sos: null,
    transcript: [],
    live: freshLive(now),
    ...o,
  });

  const workers: Worker[] = [
    w({
      id: "W-101",
      name: "Murugan K.",
      phone: "+91 98400 11201",
      crew: "Crew B",
      lang: "ta",
      trainingValidUntil: "2027-06-30",
      helmetId: "HLM-07",
      assignment: { locationId: "MH-14", position: "entry", since: ago(18 * M) },
      live: live(base({ h2s: 1.5, temp: 32, hr: 92 }), { lastCheckinAt: ago(40 * S) }),
      transcript: [
        { at: ago(7 * M), who: "worker", local: "joint 2-ல crack, leak ஆகுது", en: "Crack at joint 2, it's leaking" },
        { at: ago(7 * M - 5 * S), who: "helmet", local: "சரி. Crack எவ்வளவு நீளம்?", en: "Okay. How long is the crack?" },
        { at: ago(7 * M - 15 * S), who: "worker", local: "சுமார் பத்து சென்டிமீட்டர்", en: "About ten centimetres" },
        {
          at: ago(7 * M - 20 * S),
          who: "helmet",
          local: "பதிவு செய்தேன்: MH-14, joint 2, crack 10 cm, leak.",
          en: "Saved: MH-14, joint 2, 10 cm crack, leaking.",
        },
      ],
    }),
    w({
      id: "W-102",
      name: "Selvi R.",
      phone: "+91 98400 11202",
      crew: "Crew B",
      lang: "ta",
      trainingValidUntil: "2027-03-31",
      helmetId: "HLM-03",
      assignment: { locationId: "MH-12", position: "entry", since: ago(26 * M) },
      live: live(base({ h2s: 11.5, hr: 101, humidity: 80 }), { lastCheckinAt: ago(25 * S) }),
      transcript: [
        { at: ago(5 * M), who: "worker", local: "joint 3-ல சின்ன crack இருக்கு", en: "There's a small crack at joint 3" },
        {
          at: ago(5 * M - 5 * S),
          who: "helmet",
          local: "பதிவு செய்தேன்: MH-12, joint 3, சிறிய crack.",
          en: "Saved: MH-12, joint 3, small crack.",
        },
        {
          at: ago(95 * S),
          who: "helmet",
          local: "எச்சரிக்கை: ஹைட்ரஜன் சல்பைடு அளவு அதிகரிக்கிறது. கவனமாக இருங்கள்.",
          en: "Warning: hydrogen sulphide is rising. Be careful.",
        },
        { at: ago(88 * S), who: "worker", local: "சரி, கவனிக்கிறேன்", en: "Okay, I'm watching it" },
      ],
    }),
    w({
      id: "W-103",
      name: "Ramesh Yadav",
      phone: "+91 98400 11203",
      crew: "Crew A",
      lang: "hi",
      trainingValidUntil: "2027-01-15",
      helmetId: "HLM-11",
      assignment: { locationId: "MH-15", position: "entry", since: ago(22 * M) },
      live: live(base({ ch4: 6, o2: 20.6, temp: 35, hr: 96 }), { lastCheckinAt: ago(15 * S) }),
      transcript: [
        { at: ago(200 * S), who: "worker", local: "ऑक्सीजन कितनी होनी चाहिए?", en: "What should the oxygen level be?" },
        {
          at: ago(195 * S),
          who: "helmet",
          local: "SOP 3.1 के अनुसार 19.5% से ऊपर। अभी 20.6% है, ठीक है।",
          en: "Per SOP 3.1, above 19.5%. It's 20.6% now, that's fine.",
        },
      ],
    }),
    w({
      id: "W-104",
      name: "Arjun P.",
      phone: "+91 98400 11204",
      crew: "Crew A",
      lang: "ta",
      trainingValidUntil: "2026-12-31",
      helmetId: "HLM-05",
      assignment: { locationId: "MH-11", position: "entry", since: ago(9 * M) },
      live: live(base({ temp: 30, hr: 88 }), { online: false, lastSyncAt: ago(140 * S), lastCheckinAt: ago(150 * S) }),
      transcript: [
        { at: ago(180 * S), who: "worker", local: "MH-11 உள்ள போறேன்", en: "Going into MH-11" },
        { at: ago(175 * S), who: "helmet", local: "சரி. அடிக்கடி ஓகேவா என்று கேட்பேன்.", en: "Okay. I'll check on you regularly." },
      ],
    }),
    w({
      id: "W-105",
      name: "Sunita Devi",
      phone: "+91 98400 11205",
      crew: "Crew A",
      lang: "hi",
      trainingValidUntil: "2027-05-20",
      helmetId: "HLM-09",
      assignment: { locationId: "MH-16", position: "entry", since: ago(14 * M) },
      live: live(base({ co: 12, hr: 88 }), { lastCheckinAt: ago(50 * S) }),
      transcript: [
        { at: ago(260 * S), who: "worker", local: "MH-16 में ब्लॉकेज है, कचरा फँसा है", en: "There's a blockage at MH-16, debris is stuck" },
        { at: ago(255 * S), who: "helmet", local: "रिपोर्ट सेव की: MH-16, ब्लॉकेज, कचरा।", en: "Report saved: MH-16, blockage, debris." },
      ],
    }),
    w({
      id: "W-106",
      name: "Karthik S.",
      phone: "+91 98400 11206",
      crew: "Crew B",
      lang: "ta",
      trainingValidUntil: "2027-04-12",
      helmetId: "HLM-02",
      assignment: { locationId: "MH-14", position: "standby", since: ago(18 * M) },
      live: live(base({ temp: 30, hr: 78 }), { lastCheckinAt: ago(10 * S) }),
    }),
    w({
      id: "W-109",
      name: "Vijay R.",
      phone: "+91 98400 11209",
      crew: "Crew B",
      lang: "ta",
      trainingValidUntil: "2027-05-08",
      helmetId: "HLM-17",
      assignment: { locationId: "MH-12", position: "standby", since: ago(26 * M) },
      live: live(base({ temp: 30, hr: 76 }), { lastCheckinAt: ago(20 * S) }),
    }),
    w({
      id: "W-110",
      name: "Pooja Sharma",
      phone: "+91 98400 11210",
      crew: "Crew A",
      lang: "hi",
      trainingValidUntil: "2027-04-01",
      helmetId: "HLM-18",
      assignment: { locationId: "MH-15", position: "standby", since: ago(22 * M) },
      live: live(base({ temp: 31, hr: 80 }), { lastCheckinAt: ago(35 * S) }),
    }),
    w({
      id: "W-111",
      name: "Anand T.",
      phone: "+91 98400 11211",
      crew: "Crew A",
      lang: "hi",
      trainingValidUntil: "2027-06-14",
      helmetId: "HLM-19",
      assignment: { locationId: "MH-16", position: "standby", since: ago(14 * M) },
      live: live(base({ temp: 30, hr: 74 }), { lastCheckinAt: ago(5 * S) }),
    }),
    w({
      id: "W-112",
      name: "Mani K.",
      phone: "+91 98400 11212",
      crew: "Crew A",
      lang: "ta",
      trainingValidUntil: "2027-01-28",
      helmetId: "HLM-20",
      assignment: { locationId: "MH-11", position: "standby", since: ago(9 * M) },
      live: live(base({ temp: 30, hr: 82 }), { lastCheckinAt: ago(45 * S) }),
    }),
    w({
      id: "W-107",
      name: "Lakshmi N.",
      phone: "+91 98400 11207",
      crew: "Crew B",
      lang: "ta",
      trainingValidUntil: "2027-02-28",
      helmetId: null,
      assignment: null,
    }),
    w({
      id: "W-108",
      name: "Imran Khan",
      phone: "+91 98400 11208",
      crew: "Crew A",
      lang: "hi",
      trainingValidUntil: "2026-12-10",
      helmetId: "HLM-12",
      assignment: null,
    }),
  ];

  const loc = (wid: string) => workers.find((x) => x.id === wid)!;
  const alert = (
    id: string,
    wid: string,
    at: number,
    level: AlertLevel,
    kind: SiteAlert["kind"],
    title: string,
    detail: string,
  ): SiteAlert => ({
    id,
    workerId: wid,
    helmetId: loc(wid).helmetId ?? "",
    locationId: loc(wid).assignment?.locationId ?? "",
    at,
    level,
    kind,
    title,
    detail,
  });

  const alerts: SiteAlert[] = [
    alert(
      "A-1005",
      "W-102",
      ago(95 * S),
      "warning",
      "gas",
      "H₂S above warning level",
      "11.5 ppm at MH-12 and rising. The helmet warned the worker.",
    ),
    alert(
      "A-1004",
      "W-104",
      ago(140 * S),
      "info",
      "link",
      "Helmet lost network",
      "No network at MH-11. Warnings and check-ins continue on the helmet; data will sync when the link returns.",
    ),
    alert("A-1003", "W-105", ago(255 * S), "info", "report", "New defect report", "MH-16: blockage, debris."),
    alert("A-1002", "W-102", ago(5 * M - 5 * S), "info", "report", "New defect report", "MH-12: joint 3, small crack."),
    alert(
      "A-1001",
      "W-101",
      ago(7 * M - 20 * S),
      "info",
      "report",
      "New defect report",
      "MH-14: joint 2, crack about 10 cm, leaking. Photo attached.",
    ),
  ];

  const reports: Report[] = [
    report({
      id: "R-203",
      workerId: "W-105",
      helmetId: "HLM-09",
      locationId: "MH-16",
      at: ago(255 * S),
      defect: "blockage (debris)",
      leak: false,
      saidLocal: "MH-16 में blockage है, कचरा फँसा हुआ है। पानी नहीं रिस रहा।",
      saidEn: "There is a blockage in MH-16, debris is stuck. No water is leaking.",
      lang: "hi",
    }),
    report({
      id: "R-202",
      workerId: "W-102",
      helmetId: "HLM-03",
      locationId: "MH-12",
      at: ago(5 * M - 5 * S),
      joint: "3",
      defect: "crack",
      size: "3 cm",
      leak: false,
      saidLocal: "ஜாயிண்ட் 3-ல சின்ன crack இருக்கு, மூணு சென்டிமீட்டர். leak இல்ல.",
      saidEn: "There is a small crack at joint 3, three centimetres. No leak.",
      lang: "ta",
      pointId: "PT-8",
    }),
    report({
      id: "R-201",
      workerId: "W-101",
      helmetId: "HLM-07",
      locationId: "MH-14",
      at: ago(7 * M - 20 * S),
      joint: "2",
      defect: "crack",
      size: "10 cm",
      leak: true,
      saidLocal: "MH-14 ஜாயிண்ட் 2-ல பத்து சென்டிமீட்டர் crack இருக்கு, leak ஆகுது.",
      saidEn: "There is a ten centimetre crack at MH-14 joint 2, it is leaking.",
      lang: "ta",
      photo: true,
      pointId: "PT-10",
    }),
    report({
      id: "R-198",
      workerId: "W-104",
      helmetId: "HLM-05",
      locationId: "MH-11",
      at: ago(26 * 60 * M),
      joint: "1",
      defect: "root intrusion",
      leak: false,
      saidLocal: "ஜாயிண்ட் 1-ல வேர் உள்ள வந்திருக்கு. தண்ணி கசியல.",
      saidEn: "Roots have come in at joint 1. No water seeping.",
      lang: "ta",
      photo: true,
      pointId: "PT-7",
      reviewedAt: ago(20 * 60 * M),
      reviewedBy: "Shift in-charge (Priya S.)",
    }),
  ];

  return {
    version: 1,
    settings: {
      siteName: "Zone 4 · Sewer line rehabilitation",
      shift: "Shift B · 08:00–16:00",
      supervisor: "Priya S.",
      roleTitle: ROLE_TITLES[0],
      checkinIntervalSec: 120,
      thresholds: {},
    },
    workers,
    helmets,
    locations,
    areas,
    paths,
    points,
    alerts,
    reports,
    incidents: [],
  };
}

export function ago(now: number, at: number) {
  const s = Math.max(0, Math.round((now - at) / S));
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} h ago`;
  return `${Math.floor(h / 24)} d ago`;
}

export function duration(now: number, since: number) {
  const m = Math.max(0, Math.floor((now - since) / M));
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`;
}

export function clock(at: number) {
  return new Date(at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export function formatDate(iso: string) {
  return new Date(`${iso}T00:00:00`).toLocaleDateString([], { day: "2-digit", month: "short", year: "numeric" });
}

export function isPast(iso: string, now: number) {
  return new Date(`${iso}T23:59:59`).getTime() < now;
}

export function initials(name: string) {
  return name
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}
