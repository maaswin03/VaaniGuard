import type { Metadata } from "next";
import Link from "next/link";
import PartExplorer from "@/components/hardware/PartExplorer";
import Reveal from "@/components/home/Reveal";

export const metadata: Metadata = {
  title: "How the helmet works",
  description:
    "The planned VaaniGuard helmet: its parts, how it talks to the surface, and what keeps working with no network.",
  alternates: { canonical: "/hardware" },
};

const YELLOW = "#f2b705";

// Each link between the worker and the supervisor, from the helmet outwards.
const LAYERS = [
  {
    n: "01",
    name: "On the helmet",
    how: "Sensors, speech and safety rules on the helmet's own processor",
    carries:
      "Readings every second, check-ins, warnings, automatic SOS, the alarm, offline speech and built-in safety answers",
    fails:
      "Nothing above it is needed for safety. Everything it records waits in a queue until a link returns.",
    tone: "#22c55e",
  },
  {
    n: "02",
    name: "Helmet to the surface",
    how: "Short-range radio down the shaft to a relay at the manhole opening",
    carries:
      "SOS, alerts, readings, check-in state and short text such as the supervisor's reply",
    fails:
      "The helmet carries on alone. The standby attendant still sees the beacon and hears the alarm at the opening.",
    tone: "#f2b705",
  },
  {
    n: "03",
    name: "Surface to the cloud",
    how: "The relay uses mobile data or site Wi-Fi",
    carries:
      "Everything, including the voice recordings for speech recognition",
    fails:
      "The relay keeps the events and sounds its own siren on an SOS, so people at the surface know straight away.",
    tone: "#38bdf8",
  },
  {
    n: "04",
    name: "Cloud and Site Control",
    how: "Indian-language speech AI, the safety agent and a live database",
    carries:
      "Reports, conversations, alerts and the SOS record to every supervisor's screen",
    fails:
      "Site Control marks the helmet as not sending and shows when it was last heard.",
    tone: "#a78bfa",
  },
];

type Cell = { ok: "yes" | "partial" | "no"; text: string };
const MATRIX: { what: string; cells: [Cell, Cell, Cell] }[] = [
  {
    what: "Gas and vitals warnings, spoken",
    cells: [
      { ok: "yes", text: "Yes" },
      { ok: "yes", text: "Yes" },
      { ok: "yes", text: "Yes" },
    ],
  },
  {
    what: "Check-ins and automatic SOS",
    cells: [
      { ok: "yes", text: "Yes" },
      { ok: "yes", text: "Yes" },
      { ok: "yes", text: "Yes" },
    ],
  },
  {
    what: "SOS alarm at the opening",
    cells: [
      { ok: "yes", text: "Relay siren" },
      { ok: "yes", text: "Relay siren" },
      { ok: "partial", text: "Helmet alarm and beacon" },
    ],
  },
  {
    what: "SOS on the supervisor's screen",
    cells: [
      { ok: "yes", text: "Under a second" },
      { ok: "partial", text: "When signal returns" },
      { ok: "partial", text: "When the link returns" },
    ],
  },
  {
    what: "Voice reports with follow-up questions",
    cells: [
      { ok: "yes", text: "Yes" },
      { ok: "partial", text: "Recorded, finished later" },
      { ok: "partial", text: "Recorded, finished later" },
    ],
  },
  {
    what: "Answers to safety questions",
    cells: [
      { ok: "yes", text: "From the full SOP" },
      { ok: "partial", text: "Built-in answers" },
      { ok: "partial", text: "Built-in answers" },
    ],
  },
  {
    what: "Supervisor's voice reply",
    cells: [
      { ok: "yes", text: "Yes" },
      { ok: "no", text: "No" },
      { ok: "no", text: "No" },
    ],
  },
];

const FLOWS = [
  {
    title: "A voice report",
    tone: YELLOW,
    steps: [
      ["The worker speaks", "“Joint 2-ல crack இருக்கு, leak ஆகுது.”"],
      ["The helmet records", "Checks there is speech, not silence"],
      ["Up through the relay", "Radio, then mobile data"],
      ["Speech AI understands", "Transcribes and pulls out the details"],
      ["The helmet asks what's missing", "“How big is it?”"],
      ["Saved to Site Control", "Pinned to the joint on the map"],
    ],
  },
  {
    title: "Gas reaches danger",
    tone: "#ef4444",
    steps: [
      ["Sensor reads H₂S", "Every second"],
      ["The rule fires on the helmet", "No network needed, under a second"],
      ["Warning, alarm, SOS", "Spoken in the worker's language"],
      ["Relay siren at the opening", "The standby attendant knows"],
      ["Site Control turns red", "With the reading, place and last words"],
    ],
  },
  {
    title: "SOS with no network at all",
    tone: "#a78bfa",
    steps: [
      ["The worker stops moving", "And misses a check-in"],
      ["The helmet raises SOS itself", "From its own rules"],
      ["Alarm and red beacon", "Seen and heard at the opening"],
      ["Standby attendant acts", "Without entering the space"],
      ["Everything syncs later", "The full record reaches Site Control"],
    ],
  },
];

const TARGETS = [
  ["A full shift", "Battery for a full working shift, with a warning at 20%."],
  [
    "Safe in methane",
    "Designed to be certified intrinsically safe for explosive atmospheres.",
  ],
  ["Sealed", "Water and dust sealed for sewers and wet wells."],
  ["Gloves on", "One large SOS button, everything else by voice."],
  [
    "No personal phones",
    "Each helmet has its own ID; workers don't need a phone or an account.",
  ],
  [
    "Certified gas sensing",
    "Detection stays with a certified sensor; VaaniGuard adds the voice and the link.",
  ],
];

export default function HardwarePage() {
  return (
    <main className="vg-grain relative min-h-dvh overflow-x-clip bg-[#050608] text-zinc-400">
      <div
        className="pointer-events-none absolute left-1/2 top-[-300px] h-[760px] w-[1200px] -translate-x-1/2 rounded-[100%] blur-3xl"
        style={{
          background:
            "radial-gradient(ellipse, rgba(242,183,5,0.14), transparent 65%)",
        }}
      />

      <header className="sticky top-4 z-40 mx-4 mt-4 flex max-w-5xl items-center justify-between rounded-full border border-white/10 bg-black/40 py-2 pl-3 pr-2 backdrop-blur-xl sm:mx-auto">
        <Link href="/" className="flex items-center gap-2.5">
          <span
            className="flex h-7 w-7 items-center justify-center rounded-lg text-sm font-black text-black"
            style={{ background: YELLOW }}
          >
            V
          </span>
          <span className="text-[15px] font-semibold tracking-tight text-zinc-100">
            VaaniGuard
          </span>
        </Link>
        <nav className="flex items-center gap-1 text-sm">
          <a
            href="#parts"
            className="hidden rounded-full px-4 py-1.5 text-zinc-400 hover:text-zinc-100 md:block"
          >
            Parts
          </a>
          <a
            href="#layers"
            className="hidden rounded-full px-4 py-1.5 text-zinc-400 hover:text-zinc-100 md:block"
          >
            Layers
          </a>
          <a
            href="#offline"
            className="hidden rounded-full px-4 py-1.5 text-zinc-400 hover:text-zinc-100 md:block"
          >
            No network
          </a>
          <Link
            href="/helmet"
            className="whitespace-nowrap rounded-full px-4 py-1.5 font-semibold text-black"
            style={{ background: YELLOW }}
          >
            Try the simulator
          </Link>
        </nav>
      </header>

      {/* Hero */}
      <section className="relative mx-auto max-w-4xl px-6 pb-20 pt-24 text-center">
        <div className="vg-pop">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] py-1 pl-1 pr-3 text-xs text-zinc-300">
            <span
              className="rounded-full px-2 py-0.5 text-[11px] font-semibold text-black"
              style={{ background: YELLOW }}
            >
              Planned design
            </span>
            The simulator stands in for it today
          </span>
          <h1 className="mt-8 text-5xl font-semibold leading-[1] tracking-[-0.045em] text-zinc-50 sm:text-7xl">
            How the real helmet <span style={{ color: YELLOW }}>works.</span>
          </h1>
          <p className="mx-auto mt-7 max-w-2xl text-lg leading-relaxed">
            What&apos;s inside it, how it reaches the surface from nine metres
            down, and why a dead network never silences a warning.
          </p>
        </div>
      </section>

      {/* Parts */}
      <section
        id="parts"
        className="relative mx-auto max-w-7xl scroll-mt-24 px-6 pb-32"
      >
        <Reveal>
          <SectionHead
            eyebrow="Inside the helmet"
            title="Eleven parts, one job."
            sub="Select a number to see what each part does."
          />
          <PartExplorer />
        </Reveal>
      </section>

      {/* Layers */}
      <section
        id="layers"
        className="relative scroll-mt-24 border-y border-white/[0.06] bg-white/[0.015] py-32"
      >
        <div className="mx-auto max-w-6xl px-6">
          <Reveal>
            <SectionHead
              eyebrow="Communication layers"
              title="From the worker to the supervisor, one layer at a time."
              sub="Safety lives in the first layer. Every layer after it adds reach, and none of them is needed to raise the alarm."
            />
          </Reveal>
          <ol className="relative">
            {LAYERS.map((l, i) => (
              <Reveal key={l.n} delay={i * 90}>
                <li className="relative grid gap-6 pb-10 md:grid-cols-[230px_1fr]">
                  <div className="flex items-start gap-4">
                    <span
                      className="relative z-10 flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border font-mono text-sm font-semibold"
                      style={{
                        borderColor: `${l.tone}80`,
                        color: l.tone,
                        background: `${l.tone}14`,
                      }}
                    >
                      {l.n}
                    </span>
                    <h3 className="pt-3 text-xl font-semibold leading-snug text-zinc-50">
                      {l.name}
                    </h3>
                  </div>
                  {i < LAYERS.length - 1 && (
                    <span
                      aria-hidden
                      className="absolute left-7 top-14 hidden h-[calc(100%-56px)] w-px md:block"
                      style={{
                        background: `linear-gradient(${l.tone}, ${LAYERS[i + 1].tone})`,
                        opacity: 0.5,
                      }}
                    >
                      <span
                        className="vg-drop absolute left-1/2 h-2 w-2 -translate-x-1/2 rounded-full"
                        style={{
                          background: l.tone,
                          boxShadow: `0 0 10px ${l.tone}`,
                        }}
                      />
                    </span>
                  )}
                  <div className="grid gap-px overflow-hidden rounded-2xl border border-white/[0.08] bg-white/[0.06] sm:grid-cols-3">
                    <Fact label="How" text={l.how} />
                    <Fact label="Carries" text={l.carries} />
                    <Fact label="If this link fails" text={l.fails} />
                  </div>
                </li>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      {/* No network */}
      <section
        id="offline"
        className="relative mx-auto max-w-6xl scroll-mt-24 px-6 py-32"
      >
        <Reveal>
          <SectionHead
            eyebrow="When the network drops"
            title="The alarm never waits for a signal."
            sub="What still works as the links fall away, from everything connected to the helmet on its own."
          />
        </Reveal>
        <Reveal delay={100}>
          <div className="overflow-x-auto rounded-2xl border border-white/[0.08]">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead>
                <tr className="bg-white/[0.03]">
                  <th className="px-5 py-4 font-medium text-zinc-400">
                    Feature
                  </th>
                  {[
                    "Everything connected",
                    "No mobile signal at the surface",
                    "Helmet on its own",
                  ].map((h, i) => (
                    <th key={h} className="px-5 py-4 font-medium text-zinc-200">
                      <span
                        className="mr-2 inline-block h-2 w-2 rounded-full"
                        style={{
                          background: ["#22c55e", "#f59e0b", "#ef4444"][i],
                        }}
                      />
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {MATRIX.map((row) => (
                  <tr key={row.what} className="border-t border-white/[0.06]">
                    <td className="px-5 py-3.5 text-zinc-200">{row.what}</td>
                    {row.cells.map((c, i) => (
                      <td key={i} className="px-5 py-3.5">
                        <span className="flex items-center gap-2">
                          <Mark ok={c.ok} />
                          <span
                            className={
                              c.ok === "no" ? "text-zinc-600" : "text-zinc-300"
                            }
                          >
                            {c.text}
                          </span>
                        </span>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Reveal>
      </section>

      {/* Flows */}
      <section className="relative mx-auto max-w-7xl px-6 pb-32">
        <Reveal>
          <SectionHead
            eyebrow="Step by step"
            title="Three moments, end to end."
          />
        </Reveal>
        <div className="grid gap-5 lg:grid-cols-3">
          {FLOWS.map((f, i) => (
            <Reveal key={f.title} delay={i * 100}>
              <div
                className="h-full rounded-[24px] p-px"
                style={{
                  background: `linear-gradient(160deg, ${f.tone}66, rgba(255,255,255,0.05) 45%)`,
                }}
              >
                <div className="h-full rounded-[23px] bg-[#0a0c0f] p-7">
                  <h3 className="text-xl font-semibold text-zinc-50">
                    {f.title}
                  </h3>
                  <ol className="mt-6 space-y-0">
                    {f.steps.map(([title, text], j) => (
                      <li
                        key={title}
                        className="relative flex gap-4 pb-5 last:pb-0"
                      >
                        {j < f.steps.length - 1 && (
                          <span
                            aria-hidden
                            className="absolute left-[11px] top-6 h-[calc(100%-12px)] w-px bg-white/10"
                          />
                        )}
                        <span
                          className="relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-black"
                          style={{ background: f.tone }}
                        >
                          {j + 1}
                        </span>
                        <span>
                          <span className="block text-sm font-medium text-zinc-100">
                            {title}
                          </span>
                          <span className="block text-xs leading-relaxed text-zinc-500">
                            {text}
                          </span>
                        </span>
                      </li>
                    ))}
                  </ol>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Design targets */}
      <section className="relative border-t border-white/[0.06] py-28">
        <div className="mx-auto max-w-6xl px-6">
          <Reveal>
            <SectionHead
              eyebrow="Design targets"
              title="Built for the job, not the office."
              sub="Goals for the hardware build. The prototype runs as a simulator until it is made and certified."
            />
          </Reveal>
          <div className="grid gap-px overflow-hidden rounded-2xl border border-white/[0.08] bg-white/[0.06] sm:grid-cols-2 lg:grid-cols-3">
            {TARGETS.map(([t, d]) => (
              <div key={t} className="bg-[#08090c] p-7">
                <h3 className="font-semibold text-zinc-100">{t}</h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                  {d}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="relative mx-auto max-w-4xl px-6 pb-28 text-center">
        <Reveal>
          <h2 className="text-4xl font-semibold tracking-[-0.03em] text-zinc-50 sm:text-5xl">
            Until it&apos;s built, try it in the browser.
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-zinc-400">
            The simulator sends exactly what this helmet will send, so Site
            Control works the same either way.
          </p>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <Link
              href="/helmet"
              className="rounded-full px-6 py-3 text-sm font-semibold text-black shadow-[0_10px_50px_-10px_rgba(242,183,5,0.75)] transition-transform hover:-translate-y-0.5"
              style={{ background: YELLOW }}
            >
              Open the helmet simulator →
            </Link>
            <Link
              href="/"
              className="rounded-full border border-white/15 px-6 py-3 text-sm font-semibold text-zinc-100 hover:bg-white/[0.06]"
            >
              Back to home
            </Link>
          </div>
        </Reveal>
      </section>

      <footer className="border-t border-white/[0.06]">
        <div className="mx-auto max-w-7xl px-6 py-8 text-xs text-zinc-600">
          Planned design for a hackathon prototype. Certified gas detection,
          entry permits and standby attendants stay in place.
        </div>
      </footer>
    </main>
  );
}

function SectionHead({
  eyebrow,
  title,
  sub,
}: {
  eyebrow: string;
  title: string;
  sub?: string;
}) {
  return (
    <div className="mb-14 max-w-3xl">
      <p className="text-sm font-medium" style={{ color: YELLOW }}>
        {eyebrow}
      </p>
      <h2 className="mt-3 text-4xl font-semibold tracking-[-0.03em] text-zinc-50 sm:text-5xl">
        {title}
      </h2>
      {sub && (
        <p className="mt-4 text-lg leading-relaxed text-zinc-400">{sub}</p>
      )}
    </div>
  );
}

function Fact({ label, text }: { label: string; text: string }) {
  return (
    <div className="bg-[#0a0c0f] p-5">
      <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-zinc-500">
        {label}
      </div>
      <p className="mt-2 text-sm leading-relaxed text-zinc-300">{text}</p>
    </div>
  );
}

function Mark({ ok }: { ok: Cell["ok"] }) {
  if (ok === "yes")
    return (
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="#22c55e"
        strokeWidth="2.5"
        aria-label="Works"
      >
        <path d="M20 6 9 17l-5-5" />
      </svg>
    );
  if (ok === "partial")
    return (
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="#f59e0b"
        strokeWidth="2.5"
        aria-label="Partly"
      >
        <circle cx="12" cy="12" r="8" />
        <path d="M12 8v4l2 2" />
      </svg>
    );
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="#71717a"
      strokeWidth="2.5"
      aria-label="Not available"
    >
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  );
}
