"use client";

import { useState } from "react";

// The planned helmet, drawn side-on (front to the right). Each numbered part can be selected.
interface Part {
  n: number;
  name: string;
  where: string;
  what: string;
  // Hotspot position in the 640×460 drawing
  x: number;
  y: number;
}

const PARTS: Part[] = [
  {
    n: 1,
    name: "Gas and environment monitor",
    where: "Right side of the shell",
    what: "A certified gas sensor block for H₂S, methane, CO and oxygen, plus temperature and humidity. Read every second.",
    x: 345,
    y: 222,
  },
  {
    n: 2,
    name: "Microphone",
    where: "Boom in front of the mouth",
    what: "Noise-cancelling, so speech carries over pumps and blowers. The worker taps the button or just speaks.",
    x: 488,
    y: 392,
  },
  {
    n: 3,
    name: "Speakers",
    where: "Ear cups",
    what: "Speak warnings, check-ins and replies in the worker's language, loud enough over machinery.",
    x: 300,
    y: 338,
  },
  {
    n: 4,
    name: "Vitals clip",
    where: "Ear lobe",
    what: "Heart rate and blood oxygen (SpO₂). For awareness, not diagnosis.",
    x: 352,
    y: 410,
  },
  {
    n: 5,
    name: "Motion sensor",
    where: "Inside the shell",
    what: "Accelerometer and gyroscope. Notices when the worker stops moving or falls.",
    x: 290,
    y: 165,
  },
  {
    n: 6,
    name: "Headlamp and camera",
    where: "Front",
    what: "Light for the shaft, and a camera for photo evidence on reports.",
    x: 530,
    y: 235,
  },
  {
    n: 7,
    name: "SOS button",
    where: "Left side, large",
    what: "Big enough to press with gloves on. A long press sends SOS even if the worker can't speak.",
    x: 205,
    y: 300,
  },
  {
    n: 8,
    name: "Status beacon",
    where: "Top",
    what: "Green, amber or red, so the standby attendant at the opening can see the worker's state.",
    x: 310,
    y: 92,
  },
  {
    n: 9,
    name: "Brain",
    where: "Back module",
    what: "A low-power processor that runs the safety rules, check-ins, offline speech and safety answers with no network at all.",
    x: 150,
    y: 205,
  },
  {
    n: 10,
    name: "Radio",
    where: "Back module",
    what: "Short-range radio to a relay at the manhole opening. Reaches down the shaft where phones have no signal.",
    x: 128,
    y: 250,
  },
  {
    n: 11,
    name: "Battery",
    where: "Back module",
    what: "Lasts a full shift and warns the worker and the supervisor at 20%.",
    x: 150,
    y: 295,
  },
];

export default function PartExplorer() {
  const [active, setActive] = useState(1);
  const part = PARTS.find((p) => p.n === active)!;

  return (
    <div className="grid items-center gap-10 lg:grid-cols-[1.25fr_1fr]">
      <div className="relative rounded-[28px] border border-white/[0.08] bg-[#090b0e] p-4">
        <div className="vg-dots absolute inset-0 rounded-[28px] opacity-50 [mask-image:radial-gradient(ellipse_at_center,#000_30%,transparent_75%)]" />
        <svg
          viewBox="0 0 640 460"
          className="relative w-full"
          role="img"
          aria-label="Side view of the planned VaaniGuard helmet with its numbered parts"
        >
          <defs>
            <linearGradient id="shell" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#ffd84d" />
              <stop offset="1" stopColor="#d99a00" />
            </linearGradient>
            <radialGradient id="beam" cx="0" cy="0.5" r="1">
              <stop offset="0" stopColor="#fde68a" stopOpacity="0.35" />
              <stop offset="1" stopColor="#fde68a" stopOpacity="0" />
            </radialGradient>
          </defs>
          {/* headlamp beam */}
          <path d="M548 232 L640 190 L640 290 Z" fill="url(#beam)" />
          {/* shell */}
          <path
            d="M120 300 C 120 150, 230 90, 330 90 C 440 90, 520 160, 520 300 Z"
            fill="url(#shell)"
          />
          <path
            d="M120 300 C 120 150, 230 90, 330 90 C 440 90, 520 160, 520 300"
            fill="none"
            stroke="#fff3c4"
            strokeOpacity="0.5"
            strokeWidth="2"
          />
          {/* ridges */}
          <path
            d="M200 120 C 260 100, 380 100, 450 130"
            fill="none"
            stroke="#b37f00"
            strokeWidth="3"
            opacity="0.5"
          />
          {/* reflective band */}
          <path
            d="M128 262 C 220 250, 420 250, 516 262 L 517 276 C 420 266, 220 266, 126 278 Z"
            fill="#d4d4d8"
            opacity="0.8"
          />
          {/* brim */}
          <path
            d="M100 300 L 580 300 Q 590 300 588 310 L 100 314 Q 92 307 100 300 Z"
            fill="#c78d00"
          />
          {/* back module: brain, radio, battery */}
          <rect
            x="108"
            y="180"
            width="70"
            height="135"
            rx="14"
            fill="#1f2328"
            stroke="#3a414a"
          />
          <rect x="120" y="195" width="46" height="24" rx="4" fill="#2c333b" />
          <path
            d="M126 238 h34 M126 246 h34 M126 254 h20"
            stroke="#4b5563"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <rect
            x="120"
            y="278"
            width="46"
            height="26"
            rx="4"
            fill="#14532d"
            stroke="#22c55e"
            strokeOpacity="0.6"
          />
          <rect
            x="166"
            y="286"
            width="5"
            height="10"
            rx="1"
            fill="#22c55e"
            opacity="0.6"
          />
          {/* antenna */}
          <path
            d="M120 180 L 104 140"
            stroke="#9ca3af"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <circle cx="103" cy="137" r="4" fill="#9ca3af" />
          {/* SOS button */}
          <circle
            cx="205"
            cy="300"
            r="15"
            fill="#dc2626"
            stroke="#fecaca"
            strokeOpacity="0.5"
          />
          {/* gas monitor */}
          <rect x="300" y="196" width="92" height="56" rx="8" fill="#ea580c" />
          <rect x="310" y="205" width="58" height="36" rx="4" fill="#0b1a12" />
          <path
            d="M316 230 l8 -8 l8 5 l8 -12 l8 9 l8 -4"
            fill="none"
            stroke="#22c55e"
            strokeWidth="2"
          />
          {/* motion sensor (inside, dashed) */}
          <rect
            x="266"
            y="146"
            width="48"
            height="36"
            rx="6"
            fill="none"
            stroke="#fff"
            strokeOpacity="0.55"
            strokeDasharray="4 4"
          />
          {/* headlamp + camera */}
          <rect
            x="508"
            y="214"
            width="40"
            height="36"
            rx="10"
            fill="#27272a"
            stroke="#52525b"
          />
          <circle cx="540" cy="232" r="11" fill="#fef3c7" />
          <rect x="512" y="256" width="30" height="16" rx="4" fill="#18181b" />
          <circle cx="532" cy="264" r="5" fill="#2563eb" />
          {/* beacon */}
          <rect x="296" y="76" width="28" height="16" rx="6" fill="#22c55e" />
          <circle cx="310" cy="84" r="22" fill="#22c55e" opacity="0.15" />
          {/* ear cup */}
          <ellipse
            cx="300"
            cy="345"
            rx="34"
            ry="40"
            fill="#18181b"
            stroke="#3f3f46"
          />
          <ellipse
            cx="300"
            cy="345"
            rx="18"
            ry="22"
            fill="none"
            stroke="#22d3ee"
            strokeWidth="4"
            opacity="0.8"
          />
          {/* boom mic */}
          <path
            d="M325 365 C 380 400, 430 405, 478 392"
            fill="none"
            stroke="#3f3f46"
            strokeWidth="6"
            strokeLinecap="round"
          />
          <circle cx="484" cy="390" r="11" fill="#27272a" />
          {/* ear clip */}
          <path d="M300 385 L 330 405" stroke="#3f3f46" strokeWidth="4" />
          <rect x="326" y="398" width="22" height="18" rx="5" fill="#e4e4e7" />

          {/* hotspots */}
          {PARTS.map((p) => {
            const on = p.n === active;
            return (
              <g
                key={p.n}
                role="button"
                tabIndex={0}
                aria-label={`${p.n}. ${p.name}`}
                aria-pressed={on}
                onClick={() => setActive(p.n)}
                onKeyDown={(e) =>
                  (e.key === "Enter" || e.key === " ") && setActive(p.n)
                }
                className="cursor-pointer outline-none"
              >
                {on && (
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r="20"
                    fill="#f2b705"
                    opacity="0.25"
                    className="vg-pulse"
                    style={{ transformOrigin: `${p.x}px ${p.y}px` }}
                  />
                )}
                <circle
                  cx={p.x}
                  cy={p.y}
                  r="12"
                  fill={on ? "#f2b705" : "#0b0d11"}
                  stroke={on ? "#fff" : "#f2b705"}
                  strokeWidth="2"
                />
                <text
                  x={p.x}
                  y={p.y + 4}
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="700"
                  fill={on ? "#000" : "#f2b705"}
                >
                  {p.n}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div>
        <div
          className="rounded-[24px] border border-[#f2b705]/30 bg-[#f2b705]/[0.04] p-7"
          aria-live="polite"
        >
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#f2b705] text-sm font-bold text-black">
              {part.n}
            </span>
            <span className="text-xs uppercase tracking-[0.18em] text-zinc-500">
              {part.where}
            </span>
          </div>
          <h3 className="mt-4 text-2xl font-semibold tracking-tight text-zinc-50">
            {part.name}
          </h3>
          <p className="mt-2 leading-relaxed text-zinc-300">{part.what}</p>
        </div>
        <ul className="mt-4 flex flex-wrap gap-1.5">
          {PARTS.map((p) => (
            <li key={p.n}>
              <button
                type="button"
                onClick={() => setActive(p.n)}
                aria-pressed={p.n === active}
                className={`rounded-full border px-3 py-1 text-xs transition-colors ${
                  p.n === active
                    ? "border-[#f2b705]/60 bg-[#f2b705]/10 text-zinc-50"
                    : "border-white/10 text-zinc-500 hover:text-zinc-200"
                }`}
              >
                {p.n}. {p.name}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
