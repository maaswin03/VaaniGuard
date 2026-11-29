import Link from "next/link";
import HeroVoice from "@/components/home/HeroVoice";
import Spotlight from "@/components/home/Spotlight";
import LanguageCycle from "@/components/home/LanguageCycle";
import Reveal from "@/components/home/Reveal";
import DepthStatement from "@/components/home/DepthStatement";
import VoiceOrb from "@/components/home/VoiceOrb";
import { SITE } from "@/lib/site";

const YELLOW = "#f2b705";

// Structured data, so search engines know what this is.
const JSON_LD = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: SITE.name,
  description: SITE.description,
  url: SITE.url,
  applicationCategory: "BusinessApplication",
  operatingSystem: "Web",
  inLanguage: ["en", "ta", "hi", "kn", "te"],
  offers: { "@type": "Offer", price: "0", priceCurrency: "INR" },
};

export default function Home() {
  return (
    <main className="vg-grain relative min-h-dvh overflow-x-clip bg-[#050608] text-zinc-400">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }}
      />
      {/* Floating glass navigation */}
      <header className="sticky top-4 z-40 mx-4 mt-4 flex max-w-5xl items-center justify-between rounded-full border border-white/10 bg-black/40 py-2 pl-3 pr-2 shadow-[0_10px_40px_-15px_rgba(0,0,0,0.8)] backdrop-blur-xl sm:mx-auto">
        <Link href="/" className="flex items-center gap-2.5">
          <Logo />
          <span className="text-[15px] font-semibold tracking-tight text-zinc-100">
            VaaniGuard
          </span>
        </Link>
        <nav className="flex items-center gap-1 text-sm">
          <a
            href="#how"
            className="hidden rounded-full px-4 py-1.5 text-zinc-400 hover:text-zinc-100 md:block"
          >
            How it works
          </a>
          <a
            href="#languages"
            className="hidden rounded-full px-4 py-1.5 text-zinc-400 hover:text-zinc-100 md:block"
          >
            Languages
          </a>
          <Link
            href="/hardware"
            className="hidden rounded-full px-4 py-1.5 text-zinc-400 hover:text-zinc-100 md:block"
          >
            Hardware
          </Link>
          <Link
            href="/supervisor"
            className="hidden whitespace-nowrap rounded-full px-4 py-1.5 text-zinc-300 hover:text-zinc-50 sm:block"
          >
            Site Control
          </Link>
          <Link
            href="/helmet"
            className="whitespace-nowrap rounded-full px-4 py-1.5 font-semibold text-black"
            style={{ background: YELLOW }}
          >
            Open helmet
          </Link>
        </nav>
      </header>

      {/* ================= Hero ================= */}
      <section className="relative">
        <div className="vg-dots pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_60%_55%_at_50%_45%,#000_15%,transparent_75%)]" />
        <div
          className="pointer-events-none absolute left-1/2 top-[-280px] h-[760px] w-[1200px] -translate-x-1/2 rounded-[100%] blur-3xl"
          style={{
            background:
              "radial-gradient(ellipse, rgba(242,183,5,0.16), transparent 65%)",
          }}
        />

        <div className="relative mx-auto max-w-6xl px-6 pt-20 text-center sm:pt-24">
          <div className="vg-pop">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] py-1 pl-1 pr-3 text-xs text-zinc-300 backdrop-blur">
              <span
                className="rounded-full px-2 py-0.5 text-[11px] font-semibold text-black"
                style={{ background: YELLOW }}
              >
                Prototype
              </span>
              A voice-first helmet for sewer and mine workers
            </span>

            <h1 className="mx-auto mt-8 max-w-5xl text-[52px] font-semibold leading-[0.95] tracking-[-0.05em] text-zinc-50 sm:text-7xl lg:text-[104px]">
              Safety you can{" "}
              <span className="relative inline-block">
                <span className="bg-gradient-to-br from-[#ffe27a] via-[#f2b705] to-[#e88a00] bg-clip-text text-transparent">
                  speak to.
                </span>
                <svg
                  viewBox="0 0 300 24"
                  preserveAspectRatio="none"
                  className="absolute -bottom-3 left-0 h-5 w-full"
                  aria-hidden
                >
                  <path
                    d="M0 12 Q 12 2 25 12 T 50 12 T 75 12 T 100 12 T 125 12 T 150 12 T 175 12 T 200 12 T 225 12 T 250 12 T 275 12 T 300 12"
                    fill="none"
                    stroke={YELLOW}
                    strokeWidth="3"
                    strokeLinecap="round"
                    className="vg-wave"
                    opacity="0.8"
                  />
                </svg>
              </span>
            </h1>

            <p className="mx-auto mt-9 max-w-xl text-lg leading-relaxed text-zinc-400">
              Hands busy, no signal, no screen. Workers report, ask and call for
              help by voice, in their own language.
            </p>

            <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/helmet"
                className="group relative inline-flex items-center gap-3 overflow-hidden rounded-full py-2 pl-6 pr-2 text-sm font-semibold text-black shadow-[0_10px_50px_-10px_rgba(242,183,5,0.75)] transition-transform hover:-translate-y-0.5"
                style={{ background: YELLOW }}
              >
                Try the helmet
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-black/85 text-[#f2b705] transition-transform group-hover:translate-x-0.5">
                  →
                </span>
              </Link>
              <Link
                href="/supervisor"
                className="rounded-full border border-white/15 bg-white/[0.03] px-6 py-3 text-sm font-semibold text-zinc-100 backdrop-blur transition-colors hover:bg-white/[0.08]"
              >
                Open Site Control
              </Link>
            </div>
          </div>

          <div className="relative mt-10">
            <HeroVoice />
          </div>

          <ul className="mx-auto flex max-w-3xl flex-wrap justify-center gap-x-8 gap-y-2 pb-10 text-sm text-zinc-500">
            {[
              "Tamil, Hindi, Kannada & Telugu",
              "Works with no signal",
              "SOS in under a second",
            ].map((t) => (
              <li key={t} className="flex items-center gap-2">
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke={YELLOW}
                  strokeWidth="2.5"
                  aria-hidden
                >
                  <path d="M20 6 9 17l-5-5" />
                </svg>
                {t}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ================= Statement: down the manhole ================= */}
      <section className="relative mx-auto max-w-7xl px-6 py-32 sm:py-44">
        <DepthStatement />
      </section>

      {/* ================= What it does (bento) ================= */}
      <section
        id="how"
        className="relative mx-auto max-w-7xl scroll-mt-28 px-6 pb-32 sm:pb-44"
      >
        <Reveal className="mb-14 flex flex-col items-start justify-between gap-6 md:flex-row md:items-end">
          <div>
            <p className="text-sm font-medium" style={{ color: YELLOW }}>
              What it does
            </p>
            <h2 className="mt-3 max-w-xl text-4xl font-semibold tracking-[-0.03em] text-zinc-50 sm:text-5xl">
              Three jobs. <span className="text-zinc-600">All by voice.</span>
            </h2>
          </div>
          <p className="max-w-sm text-zinc-500">
            The safety rules run on the helmet itself, so none of this waits for
            the network.
          </p>
        </Reveal>

        <div className="grid gap-5 md:grid-cols-2">
          <Reveal className="md:col-span-2">
            <WideCard />
          </Reveal>
          <Reveal>
            <Card
              n="02"
              title="Warn"
              text="Gas and vitals checked every second. Warnings spoken out loud before it gets dangerous."
              stat="H₂S 12 ppm · warning"
              statTone="#f59e0b"
            >
              <WarnVisual />
            </Card>
          </Reveal>
          <Reveal delay={100}>
            <Card
              n="03"
              title="Rescue"
              text="SOS by voice, by button, or on its own when something is wrong. Even with no signal."
              stat="SOS sent automatically"
              statTone="#ef4444"
              danger
            >
              <RescueVisual />
            </Card>
          </Reveal>
        </div>
      </section>

      {/* ================= Languages ================= */}
      <section
        id="languages"
        className="relative scroll-mt-20 overflow-hidden py-28 sm:py-36"
      >
        <div
          className="pointer-events-none absolute left-1/2 top-1/2 h-[700px] w-[1100px] -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl"
          style={{
            background:
              "radial-gradient(ellipse, rgba(242,183,5,0.11), transparent 65%)",
          }}
        />
        <div className="vg-dots pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_50%_50%_at_50%_55%,#000_10%,transparent_70%)]" />
        <Reveal className="relative mx-auto max-w-6xl px-6 text-center">
          <p className="text-sm font-medium" style={{ color: YELLOW }}>
            In their language
          </p>
          <h2 className="mt-3 text-4xl font-semibold tracking-[-0.03em] text-zinc-50 sm:text-5xl">
            It speaks the way they speak.
          </h2>
          <div className="mt-6">
            <LanguageCycle />
          </div>
        </Reveal>
      </section>

      {/* ================= Two sides ================= */}
      <section className="relative mx-auto max-w-7xl px-6 pb-28 sm:pb-36">
        <Reveal>
          <h2 className="text-center text-4xl font-semibold tracking-[-0.03em] text-zinc-50 sm:text-5xl">
            Two sides. <span className="text-zinc-600">One second apart.</span>
          </h2>
        </Reveal>
        <div className="mt-16 grid items-stretch gap-5 lg:grid-cols-[1fr_auto_1fr] lg:gap-0">
          <Reveal>
            <Door
              href="/helmet"
              label="For the worker"
              title="The helmet"
              text="Speak to it, raise a gas reading, and hear it respond."
              accent
            >
              <HelmetDoorVisual />
            </Door>
          </Reveal>
          <Beam />
          <Reveal delay={100}>
            <Door
              href="/supervisor"
              label="For the supervisor"
              title="Site Control"
              text="Every helmet live on a map, with alerts and a voice reply."
            >
              <MapDoorVisual />
            </Door>
          </Reveal>
        </div>
      </section>

      {/* ================= The real helmet ================= */}
      <section className="relative mx-auto max-w-7xl px-6 pb-28 sm:pb-36">
        <Reveal>
          <Link
            href="/hardware"
            className="group relative grid items-center gap-10 overflow-hidden rounded-[36px] border border-white/[0.08] bg-[#08090c] p-8 transition-colors hover:border-white/20 sm:p-12 lg:grid-cols-[1fr_1.1fr]"
          >
            <div
              className="pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full blur-3xl"
              style={{
                background:
                  "radial-gradient(circle, rgba(242,183,5,0.18), transparent 65%)",
              }}
            />
            <div className="relative">
              <p className="text-sm font-medium" style={{ color: YELLOW }}>
                The real helmet
              </p>
              <h2 className="mt-3 text-4xl font-semibold tracking-[-0.03em] text-zinc-50 sm:text-5xl">
                How it works,{" "}
                <span className="text-zinc-600">from nine metres down.</span>
              </h2>
              <p className="mt-5 max-w-md leading-relaxed">
                The parts inside it, how it reaches the surface, and why a dead
                network never silences a warning.
              </p>
              <span className="mt-8 inline-flex items-center gap-2 text-sm font-semibold text-zinc-100">
                See the hardware design
                <span className="transition-transform group-hover:translate-x-1">
                  →
                </span>
              </span>
            </div>
            <ol
              className="relative space-y-2.5"
              aria-label="Communication layers"
            >
              {[
                ["On the helmet", "Rules, alarm, offline answers", "#22c55e"],
                [
                  "Radio to the surface",
                  "Down the shaft, to a relay",
                  "#f2b705",
                ],
                ["Mobile data", "From the relay to the cloud", "#38bdf8"],
                ["Site Control", "Every supervisor's screen", "#a78bfa"],
              ].map(([name, text, tone], i) => (
                <li
                  key={name}
                  className="flex items-center gap-4 rounded-2xl border border-white/[0.07] bg-white/[0.02] px-5 py-4"
                  style={{ marginLeft: `${i * 14}px` }}
                >
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ background: tone, boxShadow: `0 0 12px ${tone}` }}
                  />
                  <span className="font-medium text-zinc-100">{name}</span>
                  <span className="ml-auto text-right text-sm text-zinc-500">
                    {text}
                  </span>
                </li>
              ))}
            </ol>
          </Link>
        </Reveal>
      </section>

      {/* ================= Final call ================= */}
      <section className="relative mx-auto max-w-7xl px-6 pb-28">
        <Reveal>
          <div className="relative overflow-hidden rounded-[40px] border border-white/[0.08] bg-[#08090c] px-6 py-24 text-center sm:py-28">
            <div className="pointer-events-none absolute left-1/2 top-1/2 h-[560px] w-[560px] -translate-x-1/2 -translate-y-1/2 opacity-70">
              <VoiceOrb mood="idle" />
            </div>
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_30%,#08090c_75%)]" />
            <div className="relative">
              <h2 className="text-6xl font-semibold tracking-[-0.05em] text-zinc-50 sm:text-8xl">
                Put it on.
              </h2>
              <p className="mx-auto mt-5 max-w-md text-lg text-zinc-300">
                Say something in Tamil, Hindi, Kannada or Telugu, and watch Site
                Control react.
              </p>
              <div className="mt-10 flex flex-wrap justify-center gap-3">
                <Link
                  href="/helmet"
                  className="group inline-flex items-center gap-3 rounded-full py-2 pl-6 pr-2 text-sm font-semibold text-black shadow-[0_10px_50px_-10px_rgba(242,183,5,0.75)] transition-transform hover:-translate-y-0.5"
                  style={{ background: YELLOW }}
                >
                  Try the helmet
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-black/85 text-[#f2b705] transition-transform group-hover:translate-x-0.5">
                    →
                  </span>
                </Link>
                <Link
                  href="/supervisor"
                  className="rounded-full border border-white/15 bg-black/30 px-6 py-3 text-sm font-semibold text-zinc-100 backdrop-blur transition-colors hover:bg-white/[0.08]"
                >
                  Open Site Control
                </Link>
              </div>
            </div>
          </div>
        </Reveal>
      </section>

      {/* ================= Footer ================= */}
      <footer className="relative overflow-hidden border-t border-white/[0.06]">
        <div className="mx-auto max-w-7xl px-6 pt-16">
          <div className="flex flex-col gap-6 text-sm sm:flex-row sm:items-center sm:justify-between">
            <span className="flex items-center gap-2 text-zinc-300">
              <Logo size={22} /> VaaniGuard Saathi
            </span>
            <span className="text-xs text-zinc-600">
              A hackathon prototype. It does not replace certified gas monitors
              or standby attendants.
            </span>
          </div>
          <p
            aria-hidden
            className="mt-10 select-none bg-gradient-to-b from-white/[0.12] to-transparent bg-clip-text text-center whitespace-nowrap text-[15vw] xl:text-[200px] font-semibold leading-[0.8] tracking-[-0.06em] text-transparent"
          >
            VaaniGuard
          </p>
        </div>
      </footer>
    </main>
  );
}

function Logo({ size = 28 }: { size?: number }) {
  return (
    <span
      className="flex shrink-0 items-center justify-center rounded-lg font-black text-black shadow-[0_0_20px_-4px_rgba(242,183,5,0.7)]"
      style={{
        width: size,
        height: size,
        background: YELLOW,
        fontSize: size * 0.5,
      }}
    >
      V
    </span>
  );
}

// A card with a thin gradient border and a visual at the top.
// A card with a thin gradient border, a visual at the top and a small live readout.
function Card({
  n,
  title,
  text,
  stat,
  statTone,
  danger,
  children,
}: {
  n: string;
  title: string;
  text: string;
  stat: string;
  statTone: string;
  danger?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      className="group h-full rounded-[28px] p-px"
      style={{
        background: `linear-gradient(160deg, ${danger ? "rgba(239,68,68,0.45)" : "rgba(242,183,5,0.45)"}, rgba(255,255,255,0.06) 40%, rgba(255,255,255,0.03))`,
      }}
    >
      <Spotlight
        className="rounded-[27px]"
        color={danger ? "rgba(239,68,68,0.12)" : undefined}
      >
        <div className="relative flex h-full flex-col overflow-hidden rounded-[27px] bg-[#0a0c0f]">
          <div className="relative flex h-64 items-center justify-center overflow-hidden border-b border-white/[0.06]">
            <div className="vg-dots absolute inset-0 opacity-60 [mask-image:radial-gradient(circle_at_50%_50%,#000_30%,transparent_75%)]" />
            {children}
            <span className="absolute bottom-4 left-4 flex items-center gap-2 rounded-full border border-white/10 bg-black/50 px-3 py-1 font-mono text-[11px] text-zinc-300 backdrop-blur">
              <span
                className="h-1.5 w-1.5 animate-pulse rounded-full"
                style={{ background: statTone }}
              />
              {stat}
            </span>
          </div>
          <div className="p-8">
            <span className="font-mono text-xs text-zinc-600">{n}</span>
            <h3 className="mt-2 text-3xl font-semibold tracking-tight text-zinc-50">
              {title}
            </h3>
            <p className="mt-3 max-w-md leading-relaxed">{text}</p>
          </div>
        </div>
      </Spotlight>
    </div>
  );
}

// The wide "Speak" card: a large live waveform beside the words.
function WideCard() {
  const bars = Array.from(
    { length: 56 },
    (_, i) =>
      14 + Math.round(Math.abs(Math.sin(i * 0.55) * Math.cos(i * 0.21)) * 120),
  );
  return (
    <div
      className="rounded-[28px] p-px"
      style={{
        background:
          "linear-gradient(120deg, rgba(242,183,5,0.55), rgba(255,255,255,0.06) 45%, rgba(255,255,255,0.03))",
      }}
    >
      <Spotlight className="rounded-[27px]">
        <div className="relative grid overflow-hidden rounded-[27px] bg-[#0a0c0f] md:grid-cols-[1.4fr_1fr]">
          <div className="relative flex h-72 items-center justify-center overflow-hidden border-b border-white/[0.06] md:h-auto md:min-h-80 md:border-b-0 md:border-r">
            <div className="vg-dots absolute inset-0 opacity-60 [mask-image:radial-gradient(ellipse_at_50%_50%,#000_30%,transparent_75%)]" />
            <div
              className="absolute left-1/2 top-1/2 h-64 w-[80%] -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl"
              style={{
                background:
                  "radial-gradient(ellipse, rgba(242,183,5,0.18), transparent 70%)",
              }}
            />
            <div className="relative flex h-36 items-center gap-[5px]">
              {bars.map((h, i) => (
                <span
                  key={i}
                  className="vg-bar w-[5px] rounded-full"
                  style={{
                    height: h,
                    background: `linear-gradient(to top, #e88a00, ${YELLOW}, #ffe27a)`,
                    opacity:
                      0.35 + 0.65 * Math.sin((i / bars.length) * Math.PI),
                    animationDelay: `${(i % 7) * 0.09}s`,
                    animationDuration: `${0.6 + (i % 5) * 0.12}s`,
                  }}
                />
              ))}
            </div>
            <span className="absolute bottom-4 left-4 flex items-center gap-2 rounded-full border border-white/10 bg-black/50 px-3 py-1 font-mono text-[11px] text-zinc-300 backdrop-blur">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#f2b705]" />
              Listening · Tamil + English
            </span>
          </div>
          <div className="flex flex-col justify-center p-8 sm:p-12">
            <span className="font-mono text-xs text-zinc-600">01</span>
            <h3 className="mt-2 text-3xl font-semibold tracking-tight text-zinc-50 sm:text-4xl">
              Speak
            </h3>
            <p className="mt-4 max-w-sm text-lg leading-relaxed">
              Report a defect or ask a safety question, hands-free. The helmet
              asks for what&apos;s missing and answers only from the site&apos;s
              own rules.
            </p>
          </div>
        </div>
      </Spotlight>
    </div>
  );
}

// The link between the two cards: pulses travel from the helmet to Site Control.
function Beam() {
  return (
    <div
      aria-hidden
      className="relative hidden w-32 items-center justify-center lg:flex"
    >
      <div className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-gradient-to-r from-[#f2b705]/60 via-white/20 to-sky-300/60" />
      {[0, 0.6, 1.2].map((d) => (
        <span
          key={d}
          className="vg-beam absolute top-1/2 h-1.5 w-6 -translate-x-1/2 -translate-y-1/2 rounded-full bg-gradient-to-r from-transparent via-[#ffe27a] to-white shadow-[0_0_12px_#f2b705]"
          style={{ animationDelay: `${d}s` }}
        />
      ))}
      <span className="relative rounded-full border border-white/15 bg-[#050608] px-3 py-1 font-mono text-[11px] text-zinc-300">
        {"< 1 s"}
      </span>
    </div>
  );
}

function WarnVisual() {
  return (
    <div className="relative h-28 w-56">
      <svg
        viewBox="0 0 200 110"
        className="absolute inset-0 h-full w-full"
        aria-hidden
      >
        <defs>
          <linearGradient id="arc" x1="0" x2="1">
            <stop offset="0" stopColor="#22c55e" />
            <stop offset="0.55" stopColor="#f59e0b" />
            <stop offset="1" stopColor="#ef4444" />
          </linearGradient>
        </defs>
        <path
          d="M15 100 A85 85 0 0 1 185 100"
          fill="none"
          stroke="rgba(255,255,255,0.08)"
          strokeWidth="14"
          strokeLinecap="round"
        />
        <path
          d="M15 100 A85 85 0 0 1 185 100"
          fill="none"
          stroke="url(#arc)"
          strokeWidth="14"
          strokeLinecap="round"
          opacity="0.85"
        />
      </svg>
      <span className="vg-needle absolute bottom-[10px] left-1/2 h-[78px] w-[3px] -translate-x-1/2 rounded-full bg-white shadow-[0_0_14px_rgba(255,255,255,0.8)]" />
      <span className="absolute bottom-[4px] left-1/2 h-3.5 w-3.5 -translate-x-1/2 rounded-full bg-white" />
    </div>
  );
}

function RescueVisual() {
  return (
    <div className="relative flex h-32 w-32 items-center justify-center">
      {[0, 0.8, 1.6].map((d) => (
        <span
          key={d}
          className="vg-pulse absolute inset-0 rounded-full border-2 border-red-500/70"
          style={{ animationDelay: `${d}s` }}
        />
      ))}
      <span className="relative flex h-16 w-16 items-center justify-center rounded-full bg-red-600 text-sm font-black tracking-wider text-white shadow-[0_0_40px_rgba(239,68,68,0.7)]">
        SOS
      </span>
    </div>
  );
}

function Door({
  href,
  label,
  title,
  text,
  accent,
  children,
}: {
  href: string;
  label: string;
  title: string;
  text: string;
  accent?: boolean;
  children: React.ReactNode;
}) {
  const tone = accent ? YELLOW : "#7dd3fc";
  return (
    <Link
      href={href}
      className="group relative block h-full rounded-[32px] p-px transition-transform duration-300 hover:-translate-y-1"
      style={{
        background: `linear-gradient(150deg, ${accent ? "rgba(242,183,5,0.5)" : "rgba(125,211,252,0.4)"}, rgba(255,255,255,0.05) 45%)`,
      }}
    >
      <Spotlight
        className="rounded-[31px]"
        color={accent ? undefined : "rgba(125,211,252,0.12)"}
      >
        <div className="relative flex h-full min-h-[340px] flex-col justify-between overflow-hidden rounded-[31px] bg-[#0a0c0f] p-8 sm:p-10">
          {children}
          <div className="relative">
            <p className="text-sm font-medium" style={{ color: tone }}>
              {label}
            </p>
            <h3 className="mt-2 text-4xl font-semibold tracking-tight text-zinc-50">
              {title}
            </h3>
            <p className="mt-3 max-w-xs leading-relaxed">{text}</p>
          </div>
          <span className="relative mt-10 inline-flex h-12 w-12 items-center justify-center rounded-full border border-white/15 text-lg text-zinc-100 transition-colors group-hover:border-transparent group-hover:text-black">
            <span
              className="absolute inset-0 rounded-full opacity-0 transition-opacity group-hover:opacity-100"
              style={{ background: tone }}
            />
            <span className="relative transition-transform group-hover:translate-x-0.5">
              →
            </span>
          </span>
        </div>
      </Spotlight>
    </Link>
  );
}

// Concentric voice rings in the corner of the helmet card.
function HelmetDoorVisual() {
  return (
    <div className="pointer-events-none absolute -right-24 -top-24 h-[380px] w-[380px]">
      {[1, 0.78, 0.56, 0.34].map((s, i) => (
        <span
          key={s}
          className="vg-blink absolute rounded-full border"
          style={{
            inset: `${(1 - s) * 50}%`,
            borderColor: "rgba(242,183,5,0.35)",
            animationDelay: `${i * 0.35}s`,
          }}
        />
      ))}
      <span className="absolute left-1/2 top-1/2 h-24 w-24 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#f2b705]/30 blur-2xl" />
    </div>
  );
}

// A dotted map with live pins in the corner of the Site Control card.
function MapDoorVisual() {
  const pins: [number, number, string][] = [
    [22, 70, "#22c55e"],
    [40, 52, "#22c55e"],
    [58, 40, "#f59e0b"],
    [74, 28, "#ef4444"],
    [88, 18, "#22c55e"],
  ];
  return (
    <div className="pointer-events-none absolute inset-y-0 right-0 w-[62%] [mask-image:linear-gradient(to_left,#000_40%,transparent)]">
      <div className="vg-dots absolute inset-0" />
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full"
      >
        <polyline
          points={pins.map(([x, y]) => `${x},${y}`).join(" ")}
          fill="none"
          stroke="rgba(125,211,252,0.5)"
          strokeWidth="1.2"
          strokeDasharray="2 2"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      {pins.map(([x, y, c], i) => (
        <span
          key={i}
          className="absolute -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${x}%`, top: `${y}%` }}
        >
          {c === "#ef4444" && (
            <span className="vg-pulse absolute -inset-3 rounded-full border-2 border-red-500/70" />
          )}
          <span
            className="relative block h-3.5 w-3.5 rounded-full border-2"
            style={{
              borderColor: c,
              background: c === "#ef4444" ? c : "#0a0c0f",
              boxShadow: `0 0 12px ${c}`,
            }}
          />
        </span>
      ))}
    </div>
  );
}
