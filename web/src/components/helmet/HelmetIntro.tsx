"use client";

import { useEffect, useState } from "react";

const SEEN_KEY = "vaaniguard.helmet-intro-seen";

const THINGS = [
  {
    title: "Talk to it",
    text: "Tap the mic and speak in Tamil, Hindi, Kannada or Telugu, mixed with English. Report a defect, ask a safety question, or say SOS.",
    icon: "M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z M19 10v2a7 7 0 0 1-14 0v-2 M12 19v3",
  },
  {
    title: "Change the sensors",
    text: "Drag the gas, oxygen, heat and vitals sliders, or set movement to still. Watch it warn, and send SOS on its own.",
    icon: "M4 21v-7 M4 10V3 M12 21v-9 M12 8V3 M20 21v-5 M20 12V3 M1 14h6 M9 8h6 M17 16h6",
  },
  {
    title: "Answer check-ins",
    text: "Every few minutes it asks “are you okay?”. Reply by voice or button, or stay silent to see it escalate.",
    icon: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M12 6v6l4 2",
  },
  {
    title: "Go offline",
    text: "Switch the network off. Warnings, SOS and the key safety answers keep working; everything else syncs later.",
    icon: "M4 20v-2 M9 20v-6 M14 20v-10 M19 20V6 M3 3l18 18",
  },
];

// First-visit introduction to the simulator. Shown once per browser; reopened from the header.
export function useHelmetIntro() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let seen = true;
    try {
      seen = localStorage.getItem(SEEN_KEY) === "1";
    } catch {
      // Storage blocked (private mode): just don't show it.
    }
    if (seen) return;
    const f = requestAnimationFrame(() => setOpen(true));
    return () => cancelAnimationFrame(f);
  }, []);
  return {
    open,
    show: () => setOpen(true),
    close: () => {
      try {
        localStorage.setItem(SEEN_KEY, "1");
      } catch {
        // Ignore: it simply shows again next time.
      }
      setOpen(false);
    },
  };
}

export default function HelmetIntro({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onMouseDown={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="helmet-intro-title"
        onMouseDown={(e) => e.stopPropagation()}
        className="vg-pop relative w-full max-w-2xl overflow-hidden rounded-3xl border border-white/10 bg-[#0b0d11] shadow-2xl shadow-black/70"
      >
        <div
          className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full blur-3xl"
          style={{
            background:
              "radial-gradient(circle, rgba(242,183,5,0.25), transparent 65%)",
          }}
        />
        <div className="relative p-7 sm:p-9">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] py-1 pl-1 pr-3 text-xs text-zinc-300">
            <span className="rounded-full bg-[#f2b705] px-2 py-0.5 text-[11px] font-semibold text-black">
              Simulator
            </span>
            Stands in for the real helmet
          </span>
          <h2
            id="helmet-intro-title"
            className="mt-5 text-3xl font-semibold tracking-tight text-zinc-50"
          >
            This is the VaaniGuard helmet,{" "}
            <span className="text-[#f2b705]">in your browser.</span>
          </h2>
          <p className="mt-3 max-w-xl leading-relaxed text-zinc-400">
            We&apos;re building a safety helmet that listens, speaks and senses.
            Until the hardware is ready, this page plays its part: your
            microphone is the helmet&apos;s mic, the sliders are its sensors,
            and it sends exactly what the real helmet will send to Site Control.
          </p>

          <ul className="mt-7 grid gap-3 sm:grid-cols-2">
            {THINGS.map((t) => (
              <li
                key={t.title}
                className="flex gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#f2b705]/10 text-[#f2b705]">
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden
                  >
                    <path d={t.icon} />
                  </svg>
                </span>
                <span>
                  <span className="block text-sm font-semibold text-zinc-100">
                    {t.title}
                  </span>
                  <span className="mt-1 block text-[13px] leading-relaxed text-zinc-400">
                    {t.text}
                  </span>
                </span>
              </li>
            ))}
          </ul>

          <p className="mt-6 text-xs leading-relaxed text-zinc-500">
            Tip: open Site Control in another window to watch the
            supervisor&apos;s side react. Your browser will ask for the
            microphone the first time you tap the mic. Sensor values and the
            safety document are samples, not certified limits.
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              autoFocus
              className="rounded-full bg-[#f2b705] px-6 py-2.5 text-sm font-semibold text-black shadow-[0_8px_30px_-8px_rgba(242,183,5,0.7)] hover:bg-[#ffc81a]"
            >
              Start the simulator
            </button>
            <a
              href="/supervisor"
              target="_blank"
              rel="noreferrer"
              className="rounded-full border border-white/15 px-5 py-2.5 text-sm font-medium text-zinc-200 hover:bg-white/[0.06]"
            >
              Open Site Control in a new tab
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
