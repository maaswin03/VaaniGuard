import { classify, SENSORS, type SensorDef, type SensorId } from "@/lib/sensors";
import { useControl } from "@/lib/control/store";
import { cx, levelText } from "./ui";

export const SENSOR: Record<SensorId, SensorDef> = Object.fromEntries(SENSORS.map((s) => [s.id, s])) as Record<SensorId, SensorDef>;

export function fmt(id: SensorId, v: number) {
  return v.toFixed(SENSOR[id].step < 1 ? 1 : 0);
}

// Colour follows the site's thresholds from Settings.
export function Val({ id, value, className }: { id: SensorId; value: number; className?: string }) {
  const { sensor } = useControl();
  return <span className={cx("tabular-nums", levelText(classify(sensor(id), value)), className)}>{fmt(id, value)}</span>;
}

export function Spark({ id, values }: { id: SensorId; values: number[] }) {
  const def = useControl().sensor(id);
  if (values.length < 2) return <div className="h-7" />;
  const lo = def.min;
  const hi = def.highDanger ?? def.max;
  const y = (v: number) => 26 - ((Math.min(hi, Math.max(lo, v)) - lo) / (hi - lo)) * 24;
  const pts = values.map((v, i) => `${((i / (values.length - 1)) * 100).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const level = classify(def, values[values.length - 1]);
  const stroke = level === "danger" ? "#ef4444" : level === "warning" ? "#f59e0b" : "#a1a1aa";
  const warnY = def.highWarn !== undefined ? y(def.highWarn) : def.lowWarn !== undefined ? y(def.lowWarn) : null;
  return (
    <svg viewBox="0 0 100 28" preserveAspectRatio="none" className="h-7 w-full" aria-hidden>
      {warnY !== null && (
        <line
          x1="0"
          x2="100"
          y1={warnY}
          y2={warnY}
          stroke="#f59e0b"
          strokeWidth="1"
          strokeDasharray="2 2"
          vectorEffect="non-scaling-stroke"
          opacity="0.6"
        />
      )}
      <polyline points={pts} fill="none" stroke={stroke} strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export function ReadingTile({ id, value, history }: { id: SensorId; value: number; history?: number[] }) {
  const def = SENSOR[id];
  return (
    <div className="rounded-md border border-white/[0.08] px-3 py-2.5">
      <div className="flex items-baseline justify-between text-xs text-zinc-500">
        <span className="font-medium text-zinc-400">{def.label}</span>
        <span>{def.unit}</span>
      </div>
      <div className="mt-0.5 text-xl font-semibold">
        <Val id={id} value={value} />
      </div>
      {history && <Spark id={id} values={history} />}
    </div>
  );
}
