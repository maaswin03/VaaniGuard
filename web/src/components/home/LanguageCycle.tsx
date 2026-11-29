"use client";

import { useEffect, useState } from "react";
import { LANGUAGES } from "@/lib/languages";

// One large greeting that changes language, circled by the five scripts, with the languages listed underneath.
export default function LanguageCycle() {
  const [active, setActive] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(
      () => setActive((a) => (a + 1) % LANGUAGES.length),
      2400,
    );
    return () => clearInterval(id);
  }, []);
  const l = LANGUAGES[active];

  return (
    <div className="flex flex-col items-center">
      <div className="relative flex h-[380px] w-full items-center justify-center sm:h-[620px]">
        {/* The five scripts slowly orbiting the greeting; the active one glows */}
        <div
          className="pointer-events-none absolute left-1/2 top-1/2 h-[330px] w-[330px] -translate-x-1/2 -translate-y-1/2 sm:h-[580px] sm:w-[580px]"
          aria-hidden
        >
          <div className="absolute inset-0 rounded-full border border-white/[0.07]" />
          <div className="absolute inset-[12%] rounded-full border border-dashed border-white/[0.05]" />
          <div className="vg-orbit absolute inset-0">
            {LANGUAGES.map((x, i) => {
              const a = (i / LANGUAGES.length) * Math.PI * 2 - Math.PI / 2;
              return (
                <span
                  key={x.name}
                  className="absolute -translate-x-1/2 -translate-y-1/2"
                  style={{
                    left: `${50 + Math.cos(a) * 50}%`,
                    top: `${50 + Math.sin(a) * 50}%`,
                  }}
                >
                  <span
                    lang={x.lang}
                    className={`vg-orbit-rev block whitespace-nowrap rounded-full border px-3 py-1 text-sm backdrop-blur transition-colors duration-500 ${
                      i === active
                        ? "border-[#f2b705]/60 bg-[#f2b705]/15 text-[#ffd84d]"
                        : "border-white/10 bg-black/60 text-zinc-500"
                    }`}
                  >
                    {x.script}
                  </span>
                </span>
              );
            })}
          </div>
        </div>
        {LANGUAGES.map((x, i) => (
          <span
            key={x.name}
            lang={x.lang}
            aria-hidden={i !== active}
            className="absolute bg-gradient-to-b from-white to-white/40 bg-clip-text text-7xl font-semibold text-transparent transition-all duration-700 sm:text-[84px]"
            style={{
              opacity: i === active ? 1 : 0,
              transform: `translateY(${i === active ? 0 : 18}px)`,
              filter: i === active ? "none" : "blur(8px)",
            }}
          >
            {x.hello}
          </span>
        ))}
      </div>
      <p className="mt-2 text-sm text-zinc-500" aria-live="polite">
        {l.live ? "Spoken by the helmet today" : "Coming next"} · {l.city}
      </p>
      <ul className="mt-10 flex flex-wrap justify-center gap-2">
        {LANGUAGES.map((x, i) => (
          <li key={x.name}>
            <button
              type="button"
              onClick={() => setActive(i)}
              aria-pressed={i === active}
              className={`flex items-center gap-2 rounded-full border px-4 py-1.5 text-sm transition-colors ${
                i === active
                  ? "border-[#f2b705]/60 bg-[#f2b705]/10 text-zinc-50"
                  : "border-white/10 text-zinc-500 hover:text-zinc-200"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${x.live ? "bg-emerald-400" : "bg-zinc-600"}`}
              />
              {x.name}
              {!x.live && <span className="text-zinc-600">· coming next</span>}
            </button>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-sm text-zinc-500">
        Spoken by the helmet today: Tamil, Hindi, Kannada and Telugu. Malayalam is next.
      </p>
    </div>
  );
}
