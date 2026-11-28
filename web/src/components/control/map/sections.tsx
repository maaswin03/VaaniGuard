import type { Location, Path, Point, Report, Worker } from "@/lib/control/model";

const SOIL = "#17130f";
const WALL = "#52525b";
const HOT = "#f59e0b";
const POINT = "#e4e4e7";

function niceStep(range: number) {
  if (range <= 8) return 1;
  if (range <= 20) return 2;
  if (range <= 60) return 10;
  return 20;
}

const isHot = (p: Point, reports: Report[]) =>
  p.kind === "Defect" || p.kind === "Gas pocket" || reports.some((r) => r.pointId === p.id && !r.reviewedAt);

export function ShaftSection({ location, points, crew, reports }: { location: Location; points: Point[]; crew: Worker[]; reports: Report[] }) {
  const W = 560;
  const H = 340;
  const top = 56;
  const bottom = H - 24;
  const maxD = Math.max(location.depthM, ...points.map((p) => p.depthM ?? 0)) + 0.6;
  const y = (d: number) => top + (d / maxD) * (bottom - top);
  const shaftX = 170;
  const shaftW = 64;
  const step = niceStep(maxD);
  const sorted = [...points].sort((a, b) => (a.depthM ?? 0) - (b.depthM ?? 0));
  const entry = crew.filter((w) => w.assignment?.position === "entry");
  const standby = crew.filter((w) => w.assignment?.position === "standby");

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`Shaft section of ${location.id}`}>
      <defs>
        <pattern id="soil" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="10" height="10" fill={SOIL} />
          <line x1="0" y1="0" x2="0" y2="10" stroke="#2a2118" strokeWidth="3" />
        </pattern>
      </defs>
      <rect x="40" y={top} width={W - 40} height={bottom - top + 24} fill="url(#soil)" />
      <line x1="40" x2={W} y1={top} y2={top} stroke="#a1a1aa" strokeWidth="2" />
      <text x={W - 8} y={top - 8} textAnchor="end" fill="#a1a1aa" fontSize="11">
        Ground · {location.groundM} m above datum
      </text>

      {Array.from({ length: Math.floor(maxD / step) + 1 }, (_, i) => i * step).map((d) => (
        <g key={d}>
          <line x1="40" x2="46" y1={y(d)} y2={y(d)} stroke="#71717a" />
          <text x="36" y={y(d) + 4} textAnchor="end" fill="#71717a" fontSize="10">
            {d} m
          </text>
        </g>
      ))}

      <rect x={shaftX - shaftW / 2} y={top} width={shaftW} height={y(location.depthM) - top} fill="#07090c" stroke={WALL} strokeWidth="2" />
      <rect x={shaftX - shaftW / 2 - 6} y={top - 5} width={shaftW + 12} height="5" fill="#71717a" />
      <text x={shaftX} y={y(location.depthM) + 14} textAnchor="middle" fill="#a1a1aa" fontSize="10">
        Floor · {location.depthM} m
      </text>

      {sorted.map((p, i) => {
        const py = y(p.depthM ?? 0);
        const color = isHot(p, reports) ? HOT : POINT;
        const labelY = Math.max(py, top + 10 + i * 0);
        return (
          <g key={p.id}>
            <line x1={shaftX - shaftW / 2} x2={shaftX + shaftW / 2 + 40} y1={py} y2={py} stroke={color} strokeWidth="1.5" strokeDasharray="4 3" />
            <circle cx={shaftX + shaftW / 2} cy={py} r="4" fill={color} />
            <text x={shaftX + shaftW / 2 + 46} y={labelY + 4} fill={color} fontSize="11">
              {p.label}
              {p.label.toLowerCase() === p.kind.toLowerCase() ? "" : ` · ${p.kind}`} · {p.depthM} m{p.notes ? ` — ${p.notes}` : ""}
            </text>
          </g>
        );
      })}

      {standby.map((w, i) => (
        <g key={w.id} transform={`translate(${shaftX + shaftW / 2 + 30 + i * 120} ${top - 22})`}>
          <circle r="7" fill="#0b0f14" stroke="#22c55e" strokeWidth="2" />
          <text x="12" y="4" fill="#e4e4e7" fontSize="11">
            {w.name} · standby
          </text>
        </g>
      ))}
      {entry.map((w, i) => (
        <g key={w.id} transform={`translate(${shaftX} ${y(location.depthM) - 14 - i * 20})`}>
          <circle r="7" fill={w.sos ? "#ef4444" : "#0b0f14"} stroke={w.sos ? "#fecaca" : "#e4e4e7"} strokeWidth="2" />
          <text x="-12" y="4" textAnchor="end" fill="#e4e4e7" fontSize="11">
            {w.name}
          </text>
        </g>
      ))}
      {entry.length > 0 && (
        <text x="48" y={H - 6} fill="#71717a" fontSize="10">
          Entry worker shown at the floor; depth inside the shaft is not tracked.
        </text>
      )}
    </svg>
  );
}

export function LongSection({
  path,
  from,
  to,
  lengthM,
  points,
  reports,
}: {
  path: Path;
  from: Location;
  to: Location;
  lengthM: number;
  points: Point[];
  reports: Report[];
}) {
  const W = 960;
  const H = 320;
  const ml = 58;
  const mr = 30;
  const mt = 40;
  const mb = 44;
  const d = (path.diameterMm ?? 450) / 1000;
  const invA = from.groundM - from.depthM;
  const invB = to.groundM - to.depthM;
  const yMax = Math.max(from.groundM, to.groundM) + 0.8;
  const yMin = Math.min(invA, invB) - 1;
  const x = (c: number) => ml + (c / lengthM) * (W - ml - mr);
  const y = (e: number) => mt + ((yMax - e) / (yMax - yMin)) * (H - mt - mb);
  const xStep = niceStep(lengthM) === 1 ? 5 : niceStep(lengthM);
  const fall = invA - invB;
  const sorted = [...points].sort((a, b) => (a.chainageM ?? 0) - (b.chainageM ?? 0));

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`Long section ${from.id} to ${to.id}`}>
      <defs>
        <pattern id="soil-long" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="10" height="10" fill={SOIL} />
          <line x1="0" y1="0" x2="0" y2="10" stroke="#2a2118" strokeWidth="3" />
        </pattern>
      </defs>
      <polygon
        points={`${x(0)},${y(from.groundM)} ${x(lengthM)},${y(to.groundM)} ${x(lengthM)},${H - mb} ${x(0)},${H - mb}`}
        fill="url(#soil-long)"
      />
      <line x1={x(0)} y1={y(from.groundM)} x2={x(lengthM)} y2={y(to.groundM)} stroke="#a1a1aa" strokeWidth="2" />

      {Array.from({ length: Math.floor((yMax - yMin) / 1) + 1 }, (_, i) => Math.ceil(yMin) + i)
        .filter((e) => e <= yMax)
        .map((e) => (
          <g key={e}>
            <line x1={ml - 5} x2={ml} y1={y(e)} y2={y(e)} stroke="#71717a" />
            <text x={ml - 8} y={y(e) + 4} textAnchor="end" fill="#71717a" fontSize="10">
              {e} m
            </text>
          </g>
        ))}
      {Array.from({ length: Math.floor(lengthM / xStep) + 1 }, (_, i) => i * xStep).map((c) => (
        <g key={c}>
          <line x1={x(c)} x2={x(c)} y1={H - mb} y2={H - mb + 5} stroke="#71717a" />
          <text x={x(c)} y={H - mb + 17} textAnchor="middle" fill="#71717a" fontSize="10">
            {c} m
          </text>
        </g>
      ))}
      <text x={(W + ml) / 2} y={H - 6} textAnchor="middle" fill="#71717a" fontSize="10">
        Distance from {from.id} · vertical scale exaggerated
      </text>

      <polygon
        points={`${x(0)},${y(invA + d)} ${x(lengthM)},${y(invB + d)} ${x(lengthM)},${y(invB)} ${x(0)},${y(invA)}`}
        fill="#3f3f46"
        stroke="#d4a24c"
        strokeWidth="1.5"
      />

      {[
        { l: from, c: 0, inv: invA },
        { l: to, c: lengthM, inv: invB },
      ].map(({ l, c, inv }) => (
        <g key={l.id}>
          <rect x={x(c) - 8} y={y(l.groundM)} width="16" height={y(inv) - y(l.groundM)} fill="#07090c" stroke={WALL} strokeWidth="2" />
          <text
            x={x(c) + (c === 0 ? 10 : -10)}
            y={y(l.groundM) - 8}
            textAnchor={c === 0 ? "start" : "end"}
            fill="#e4e4e7"
            fontSize="11"
            fontWeight="600"
          >
            {l.id}
          </text>
          <text x={x(c) + (c === 0 ? 12 : -12)} y={y(inv) + 14} textAnchor={c === 0 ? "start" : "end"} fill="#a1a1aa" fontSize="10">
            invert {inv.toFixed(2)} m · {l.depthM} m deep
          </text>
        </g>
      ))}

      {sorted.map((p, i) => {
        const c = Math.min(lengthM, p.chainageM ?? 0);
        const inv = invA + (invB - invA) * (c / lengthM);
        const py = y(inv + d / 2);
        const color = isHot(p, reports) ? HOT : POINT;
        const ly = y(Math.max(from.groundM, to.groundM)) + 18 + (i % 3) * 14;
        return (
          <g key={p.id}>
            <line x1={x(c)} x2={x(c)} y1={ly + 4} y2={py} stroke={color} strokeWidth="1" strokeDasharray="3 3" />
            <circle cx={x(c)} cy={py} r="5" fill={color} stroke="#07090c" strokeWidth="1.5" />
            <text x={x(c) + 6} y={ly} fill={color} fontSize="11">
              {p.label} · {c} m
            </text>
          </g>
        );
      })}

      <text x={W - mr} y="16" textAnchor="end" fill="#a1a1aa" fontSize="11">
        {path.kind}
        {path.diameterMm ? ` · ${path.diameterMm} mm` : ""}
        {path.material ? ` ${path.material}` : ""} · {lengthM.toFixed(1)} m · fall {fall.toFixed(2)} m
        {fall > 0 ? ` (1 in ${Math.round(lengthM / fall)})` : ""}
      </text>
    </svg>
  );
}
