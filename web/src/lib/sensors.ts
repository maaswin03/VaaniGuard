export type Level = "safe" | "warning" | "danger";

export type Lang = "ta" | "hi" | "kn" | "te";

export type SensorId = "h2s" | "ch4" | "co" | "o2" | "temp" | "humidity" | "hr" | "spo2";

export type SensorGroup = "gas" | "environment" | "vitals";

export interface SensorDef {
  id: SensorId;
  group: SensorGroup;
  label: string;
  name: string;
  names: Record<Lang, string>;
  unit: string;
  min: number;
  max: number;
  step: number;
  initial: number;
  lowWarn?: number;
  lowDanger?: number;
  highWarn?: number;
  highDanger?: number;
}

// Demo thresholds for the simulator only — real limits come from the site's certified equipment.
export const SENSORS: SensorDef[] = [
  {
    id: "h2s", group: "gas", label: "H₂S", name: "Hydrogen sulphide",
    names: { ta: "ஹைட்ரஜன் சல்பைடு", hi: "हाइड्रोजन सल्फाइड", kn: "ಹೈಡ್ರೋಜನ್ ಸಲ್ಫೈಡ್", te: "హైడ్రోజన్ సల్ఫైడ్" },
    unit: "ppm", min: 0, max: 50, step: 0.5, initial: 1, highWarn: 10, highDanger: 15,
  },
  {
    id: "ch4", group: "gas", label: "CH₄", name: "Methane",
    names: { ta: "மீத்தேன்", hi: "मीथेन", kn: "ಮೀಥೇನ್", te: "మీథేన్" },
    unit: "%LEL", min: 0, max: 60, step: 1, initial: 2, highWarn: 10, highDanger: 20,
  },
  {
    id: "co", group: "gas", label: "CO", name: "Carbon monoxide",
    names: { ta: "கார்பன் மோனாக்சைடு", hi: "कार्बन मोनोऑक्साइड", kn: "ಕಾರ್ಬನ್ ಮಾನಾಕ್ಸೈಡ್", te: "కార్బన్ మోనాక్సైడ్" },
    unit: "ppm", min: 0, max: 300, step: 1, initial: 4, highWarn: 35, highDanger: 200,
  },
  {
    id: "o2", group: "gas", label: "O₂", name: "Oxygen",
    names: { ta: "ஆக்சிஜன்", hi: "ऑक्सीजन", kn: "ಆಮ್ಲಜನಕ", te: "ఆక్సిజన్" },
    unit: "%vol", min: 15, max: 25, step: 0.1, initial: 20.9, lowWarn: 19.5, lowDanger: 18, highWarn: 23.5,
  },
  {
    id: "temp", group: "environment", label: "Temp", name: "Temperature",
    names: { ta: "வெப்பநிலை", hi: "तापमान", kn: "ತಾಪಮಾನ", te: "ఉష్ణోగ్రత" },
    unit: "°C", min: 20, max: 55, step: 0.5, initial: 31, highWarn: 40, highDanger: 47,
  },
  {
    id: "humidity", group: "environment", label: "RH", name: "Humidity",
    names: { ta: "ஈரப்பதம்", hi: "नमी", kn: "ತೇವಾಂಶ", te: "తేమ" },
    unit: "%RH", min: 20, max: 100, step: 1, initial: 72, highWarn: 85, highDanger: 95,
  },
  {
    id: "hr", group: "vitals", label: "HR", name: "Heart rate",
    names: { ta: "இதயத் துடிப்பு", hi: "दिल की धड़कन", kn: "ಹೃದಯ ಬಡಿತ", te: "గుండె వేగం" },
    unit: "bpm", min: 30, max: 200, step: 1, initial: 84, lowDanger: 40, lowWarn: 50, highWarn: 120, highDanger: 150,
  },
  {
    id: "spo2", group: "vitals", label: "SpO₂", name: "Blood oxygen",
    names: { ta: "இரத்த ஆக்சிஜன்", hi: "रक्त ऑक्सीजन", kn: "ರಕ್ತದ ಆಮ್ಲಜನಕ", te: "రక్తంలో ఆక్సిజన్" },
    unit: "%", min: 80, max: 100, step: 1, initial: 98, lowWarn: 94, lowDanger: 90,
  },
];

export const SENSOR_GROUPS: { id: SensorGroup; title: string; source: string }[] = [
  { id: "gas", title: "Gases", source: "Helmet monitor · right side" },
  { id: "environment", title: "Environment", source: "Same monitor · right side" },
  { id: "vitals", title: "Worker vitals", source: "Ear-clip pulse oximeter · right ear" },
];

export type LimitKey = "lowWarn" | "lowDanger" | "highWarn" | "highDanger";
export const LIMIT_KEYS: LimitKey[] = ["lowDanger", "lowWarn", "highWarn", "highDanger"];
export type Thresholds = Partial<Record<SensorId, Partial<Record<LimitKey, number>>>>;

// The site's thresholds (Settings) over the demo defaults. Only limits a sensor already has can be changed,
// so a one-sided sensor stays one-sided. Cached so the same thresholds give the same array (stable for React).
const withCache = new Map<string, SensorDef[]>();
export function sensorsWith(t: Thresholds | null | undefined): SensorDef[] {
  const key = JSON.stringify(t ?? {});
  const hit = withCache.get(key);
  if (hit) return hit;
  const defs = SENSORS.map((s) => {
    const o = t?.[s.id];
    if (!o) return s;
    const next = { ...s };
    for (const k of LIMIT_KEYS) if (s[k] !== undefined && typeof o[k] === "number" && Number.isFinite(o[k])) next[k] = o[k];
    return next;
  });
  if (withCache.size > 20) withCache.clear();
  withCache.set(key, defs);
  return defs;
}

// Checks one sensor's limits are in order: low danger < low warning < high warning < high danger.
export function limitsError(def: SensorDef): string | null {
  const order = LIMIT_KEYS.map((k) => def[k]).filter((v): v is number => v !== undefined);
  for (let i = 1; i < order.length; i++) if (!(order[i] > order[i - 1])) return `${def.label}: limits must increase from low danger to high danger.`;
  for (const v of order) if (v < def.min || v > def.max) return `${def.label}: limits must be between ${def.min} and ${def.max} ${def.unit}.`;
  return null;
}

export function classify(def: SensorDef, value: number): Level {
  if (def.highDanger !== undefined && value >= def.highDanger) return "danger";
  if (def.lowDanger !== undefined && value <= def.lowDanger) return "danger";
  if (def.highWarn !== undefined && value >= def.highWarn) return "warning";
  if (def.lowWarn !== undefined && value <= def.lowWarn) return "warning";
  return "safe";
}

export function isLowSide(def: SensorDef, value: number) {
  return def.lowWarn !== undefined && value <= def.lowWarn;
}

const RANK: Record<Level, number> = { safe: 0, warning: 1, danger: 2 };

export function worst(...levels: Level[]): Level {
  return levels.reduce<Level>((a, b) => (RANK[b] > RANK[a] ? b : a), "safe");
}

export const LEVEL_COLOR: Record<Level, string> = {
  safe: "#22c55e",
  warning: "#f59e0b",
  danger: "#ef4444",
};

export const LEVEL_LABEL: Record<Level, string> = {
  safe: "Safe",
  warning: "Warning",
  danger: "Danger",
};
