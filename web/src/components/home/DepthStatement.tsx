"use client";

import { useEffect, useRef, useState } from "react";

const TEXT =
  "Below the street there's *no* *screen,* *no* *signal* and *no* *free* *hand.* So the helmet listens instead.";
const WORDS = TEXT.split(" ");
const DEPTHS = [0, 3, 6, 9];

// As the section scrolls past, a worker marker goes down a manhole depth gauge. Signal, screen and free hands
// switch off one by one, the sentence lights up word by word, and at the bottom the helmet's voice comes on.
export default function DepthStatement() {
  const ref = useRef<HTMLDivElement | null>(null);
  const [p, setP] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const f = requestAnimationFrame(() => setP(1));
      return () => cancelAnimationFrame(f);
    }
    let frame = 0;
    const update = () => {
      frame = 0;
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      setP(Math.min(1, Math.max(0, (vh * 0.8 - r.top) / (r.height * 0.9))));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  const depth = p * 9;
  const bars = depth < 1.5 ? 4 : depth < 3.5 ? 2 : depth < 5 ? 1 : 0;
  const states = [
    { label: "Phone signal", on: depth < 4.5 },
    { label: "Readable screen", on: depth < 6 },
    { label: "Free hands", on: depth < 7.5 },
  ];
  const voice = p > 0.92;

  return (
    <div
      ref={ref}
      className="grid items-center gap-16 lg:grid-cols-[1.25fr_1fr]"
    >
      <p className="text-[34px] font-semibold leading-[1.15] tracking-[-0.035em] sm:text-[56px]">
        {WORDS.map((w, i) => {
          const lit = p * 1.1 * WORDS.length > i;
          const accent = w.startsWith("*");
          return (
            <span
              key={i}
              className="transition-colors duration-300"
              style={{
                color: lit
                  ? accent
                    ? "#f2b705"
                    : "#fafafa"
                  : "rgba(250,250,250,0.13)",
              }}
            >
              {w.replaceAll("*", "")}{" "}
            </span>
          );
        })}
      </p>

      <div
        className="relative mx-auto flex h-[440px] w-full max-w-md gap-8"
        aria-hidden
      >
        {/* Depth gauge */}
        <div className="relative w-16 shrink-0">
          <div className="absolute bottom-0 left-1/2 top-0 w-px -translate-x-1/2 bg-gradient-to-b from-white/30 via-white/10 to-white/5" />
          <div
            className="absolute left-1/2 top-0 w-[3px] -translate-x-1/2 rounded-full bg-gradient-to-b from-transparent to-[#f2b705]"
            style={{ height: `${p * 100}%` }}
          />
          {DEPTHS.map((d) => (
            <div
              key={d}
              className="absolute left-0 right-0 flex items-center justify-between"
              style={{ top: `${(d / 9) * 100}%` }}
            >
              <span className="-translate-y-1/2 font-mono text-[11px] text-zinc-600">
                {d} m
              </span>
              <span className="h-px w-3 -translate-y-1/2 bg-white/20" />
            </div>
          ))}
          {/* The worker */}
          <div
            className="absolute left-1/2 -translate-x-1/2 -translate-y-1/2 transition-[top] duration-150"
            style={{ top: `${p * 100}%` }}
          >
            <span
              className={`absolute -inset-4 rounded-full ${voice ? "vg-pulse border-2 border-[#f2b705]/60" : ""}`}
            />
            <span className="relative block h-5 w-5 rounded-full bg-[#f2b705] shadow-[0_0_24px_rgba(242,183,5,0.9)]" />
          </div>
        </div>

        {/* What still works at this depth */}
        <div className="flex flex-1 flex-col justify-center gap-3">
          <div className="mb-3 flex items-end gap-1.5">
            {[0, 1, 2, 3].map((b) => (
              <span
                key={b}
                className="w-2 rounded-sm transition-colors duration-300"
                style={{
                  height: 8 + b * 7,
                  background: b < bars ? "#22c55e" : "rgba(255,255,255,0.1)",
                }}
              />
            ))}
            <span className="ml-3 font-mono text-sm text-zinc-500">
              {depth.toFixed(1)} m below the street
            </span>
          </div>
          {states.map((s) => (
            <div
              key={s.label}
              className={`flex items-center justify-between rounded-xl border px-4 py-3 text-sm transition-all duration-500 ${
                s.on
                  ? "border-white/10 bg-white/[0.03] text-zinc-200"
                  : "border-white/[0.04] text-zinc-600"
              }`}
            >
              <span
                className={s.on ? "" : "line-through decoration-red-500/70"}
              >
                {s.label}
              </span>
              <span
                className={`text-xs ${s.on ? "text-emerald-400" : "text-red-400/80"}`}
              >
                {s.on ? "Yes" : "Gone"}
              </span>
            </div>
          ))}
          <div
            className={`mt-2 flex items-center justify-between rounded-xl border px-4 py-3 text-sm transition-all duration-700 ${
              voice
                ? "border-[#f2b705]/50 bg-[#f2b705]/10 text-zinc-50 shadow-[0_0_40px_-10px_rgba(242,183,5,0.7)]"
                : "border-white/[0.04] text-zinc-600"
            }`}
          >
            <span>Voice, through the helmet</span>
            <span className={`text-xs ${voice ? "text-[#f2b705]" : ""}`}>
              {voice ? "Listening" : "…"}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
