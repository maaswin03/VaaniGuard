"use client";

import { classify, LEVEL_COLOR, LEVEL_LABEL, type SensorDef } from "@/lib/sensors";

function pct(def: SensorDef, v: number) {
  return ((v - def.min) / (def.max - def.min)) * 100;
}

function trackGradient(def: SensorDef) {
  const g = `${LEVEL_COLOR.safe}55`;
  const a = `${LEVEL_COLOR.warning}66`;
  const r = `${LEVEL_COLOR.danger}77`;
  const segs: [number, string][] = [];
  if (def.lowDanger !== undefined) segs.push([def.lowDanger, r]);
  if (def.lowWarn !== undefined) segs.push([def.lowWarn, a]);
  segs.push([def.highWarn ?? def.highDanger ?? def.max, g]);
  if (def.highWarn !== undefined) segs.push([def.highDanger ?? def.max, a]);
  if (def.highDanger !== undefined) segs.push([def.max, r]);

  let prev = 0;
  const stops = segs.map(([end, c]) => {
    const e = pct(def, end);
    const s = `${c} ${prev}%, ${c} ${e}%`;
    prev = e;
    return s;
  });
  return `linear-gradient(90deg, ${stops.join(", ")})`;
}

function thresholdText(def: SensorDef) {
  const parts: string[] = [];
  if (def.lowDanger !== undefined) parts.push(`danger ≤ ${def.lowDanger}`);
  if (def.lowWarn !== undefined) parts.push(`warn ≤ ${def.lowWarn}`);
  if (def.highWarn !== undefined) parts.push(`warn ≥ ${def.highWarn}`);
  if (def.highDanger !== undefined) parts.push(`danger ≥ ${def.highDanger}`);
  return parts.join(" · ");
}

export default function SensorSlider({
  def,
  value,
  onChange,
}: {
  def: SensorDef;
  value: number;
  onChange: (v: number) => void;
}) {
  const level = classify(def, value);
  const color = LEVEL_COLOR[level];

  return (
    <div className="space-y-1">
      <div className="flex items-baseline justify-between gap-2">
        <div className="flex items-baseline gap-2">
          <span className="text-sm font-semibold text-zinc-100">{def.label}</span>
          <span className="text-[11px] text-zinc-500">{def.name}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="font-mono text-sm tabular-nums text-zinc-100">
            {value.toFixed(def.step < 1 ? 1 : 0)}
            <span className="ml-0.5 text-[11px] text-zinc-500">{def.unit}</span>
          </span>
          <span
            className="w-[62px] rounded py-0.5 text-center text-[10px] font-semibold uppercase tracking-wider"
            style={{ color, background: `${color}1f`, border: `1px solid ${color}55` }}
          >
            {LEVEL_LABEL[level]}
          </span>
        </div>
      </div>
      <div className="relative h-5">
        <div className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full" style={{ background: trackGradient(def) }} />
        <input
          type="range"
          aria-label={`${def.name} (${def.unit})`}
          className="vg-range absolute inset-0 w-full"
          min={def.min}
          max={def.max}
          step={def.step}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          style={{ ["--thumb" as string]: color }}
        />
      </div>
      <div className="text-[10px] text-zinc-600">{thresholdText(def)}</div>
    </div>
  );
}
