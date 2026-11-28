"use client";

import dynamic from "next/dynamic";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import SensorSlider from "./SensorSlider";
import {
  classify,
  LEVEL_COLOR,
  LEVEL_LABEL,
  SENSOR_GROUPS,
  SENSORS,
  worst,
  type Lang,
  type Level,
  type SensorDef,
  type SensorGroup,
  type SensorId,
} from "@/lib/sensors";
import { CHECKIN_SHORT, LANGS, PHRASES, warningCaption, type Caption } from "@/lib/i18n";

const Helmet3D = dynamic(() => import("./Helmet3D"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center text-sm text-zinc-500">Loading helmet…</div>
  ),
});

const ASSIGNMENT = {
  helmetId: "HLM-07",
  worker: "Murugan K.",
  crew: "Crew B",
  supervisor: "Shift in-charge: Priya S.",
  location: "Manhole MH-14",
};

interface LogEntry {
  id: number;
  time: string;
  text: string;
  level: Level;
}

type CheckinPhase = "counting" | "asking";

const CHECKIN_OPTIONS = [30, 60, 120];

function now() {
  return new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

function groupLevel(levels: Record<SensorId, Level>, group: SensorGroup) {
  return worst(...SENSORS.filter((s) => s.group === group).map((s) => levels[s.id]));
}

export default function HelmetSimulator() {
  const [lang, setLang] = useState<Lang>("ta");
  const [readings, setReadings] = useState<Record<SensorId, number>>(
    () => Object.fromEntries(SENSORS.map((s) => [s.id, s.initial])) as Record<SensorId, number>,
  );
  const [moving, setMoving] = useState(true);
  const [online, setOnline] = useState(true);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [headlamp, setHeadlamp] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [autoRotate, setAutoRotate] = useState(true);
  const [sos, setSos] = useState(false);
  const [caption, setCaption] = useState<Caption>(PHRASES.greeting);
  const [checkinInterval, setCheckinInterval] = useState(60);
  const [checkin, setCheckin] = useState<{ phase: CheckinPhase; remaining: number; waiting: number }>({
    phase: "counting",
    remaining: 60,
    waiting: 0,
  });
  const [log, setLog] = useState<LogEntry[]>([]);
  const speakTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const logId = useRef(0);

  const levels = Object.fromEntries(SENSORS.map((s) => [s.id, classify(s, readings[s.id])])) as Record<
    SensorId,
    Level
  >;
  const gasLevel = groupLevel(levels, "gas");
  const envLevel = groupLevel(levels, "environment");
  const vitalsLevel = groupLevel(levels, "vitals");
  const checkinLevel: Level = checkin.phase === "asking" ? "warning" : "safe";
  const status: Level = sos ? "danger" : worst(gasLevel, envLevel, vitalsLevel, checkinLevel);
  const short = CHECKIN_SHORT[lang];

  function addLog(text: string, level: Level = "safe") {
    logId.current += 1;
    const entry = { id: logId.current, time: now(), text, level };
    setLog((l) => [entry, ...l].slice(0, 30));
  }

  function speak(c: Caption, ms = 3800) {
    setCaption(c);
    setSpeaking(true);
    if (speakTimer.current) clearTimeout(speakTimer.current);
    speakTimer.current = setTimeout(() => setSpeaking(false), ms);
  }

  useEffect(
    () => () => {
      if (speakTimer.current) clearTimeout(speakTimer.current);
    },
    [],
  );

  function setReading(def: SensorDef, value: number) {
    const before = classify(def, readings[def.id]);
    const after = classify(def, value);
    setReadings((r) => ({ ...r, [def.id]: value }));
    if (after !== before && after !== "safe" && (before === "safe" || after === "danger")) {
      speak(warningCaption(def, after, value));
      addLog(`${def.label} ${LEVEL_LABEL[after].toLowerCase()}: ${value} ${def.unit}`, after);
    } else if (after === "safe" && before !== "safe") {
      addLog(`${def.label} back to safe: ${value} ${def.unit}`);
    }
  }

  const onTick = useEffectEvent(() => {
    if (checkin.phase === "counting") {
      if (checkin.remaining <= 1) {
        setCheckin({ phase: "asking", remaining: 0, waiting: 0 });
        speak(PHRASES.checkinAsk);
        addLog(`Check-in asked: ${short.ask}`, "warning");
      } else {
        setCheckin({ ...checkin, remaining: checkin.remaining - 1 });
      }
    } else {
      setCheckin({ ...checkin, waiting: checkin.waiting + 1 });
    }
  });

  useEffect(() => {
    const id = setInterval(() => onTick(), 1000);
    return () => clearInterval(id);
  }, []);

  function respondCheckin() {
    const wasAsking = checkin.phase === "asking";
    setCheckin({ phase: "counting", remaining: checkinInterval, waiting: 0 });
    if (wasAsking) {
      setCaption(PHRASES.checkinReply);
      addLog(`Check-in answered after ${checkin.waiting}s`);
    }
  }

  function changeInterval(sec: number) {
    setCheckinInterval(sec);
    setCheckin({ phase: "counting", remaining: sec, waiting: 0 });
  }

  function toggleMic() {
    if (listening) {
      setListening(false);
      setCaption({
        who: "system",
        en: "UI preview: speech isn't sent anywhere yet. Sarvam speech-to-text and the agent connect next.",
      });
      return;
    }
    if (speakTimer.current) clearTimeout(speakTimer.current);
    setSpeaking(false);
    setListening(true);
    setCaption(PHRASES.listening);
  }

  function toggleSos() {
    if (sos) {
      setSos(false);
      addLog("SOS cancelled by worker");
      setCaption({ who: "system", en: "SOS cancelled." });
      return;
    }
    setSos(true);
    addLog("SOS raised by worker", "danger");
    speak(PHRASES.sos, 4500);
  }

  function toggleNetwork() {
    const next = !online;
    setOnline(next);
    addLog(next ? "Network restored" : "Network lost: local safety mode", next ? "safe" : "warning");
  }

  function changeLang(next: Lang) {
    setLang(next);
    addLog(`Helmet language set to ${LANGS.find((l) => l.id === next)?.name}`);
  }

  return (
    <div className="flex h-dvh flex-col bg-[#07090c] text-zinc-200">
      <Header online={online} onToggleNetwork={toggleNetwork} status={status} lang={lang} onLangChange={changeLang} />

      <main className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_400px]">
        <section className="relative min-h-[520px] overflow-hidden border-white/5 lg:border-r">
          <div className="vg-stage absolute inset-0" />
          <div className="absolute inset-0">
            <Helmet3D
              status={status}
              gasLevel={gasLevel}
              envLevel={envLevel}
              vitalsLevel={vitalsLevel}
              readings={readings}
              levels={levels}
              listening={listening}
              speaking={speaking}
              sos={sos}
              headlamp={headlamp}
              showLabels={showLabels}
              autoRotate={autoRotate}
            />
          </div>

          <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-4">
            <StatusBadge status={status} sos={sos} />
            <div className="pointer-events-auto flex flex-wrap justify-end gap-1.5">
              <Toggle on={headlamp} onClick={() => setHeadlamp((v) => !v)} label="Headlamp" />
              <Toggle on={showLabels} onClick={() => setShowLabels((v) => !v)} label="Part labels" />
              <Toggle on={autoRotate} onClick={() => setAutoRotate((v) => !v)} label="Auto-rotate" />
            </div>
          </div>

          {!online && (
            <div className="absolute left-4 top-[88px] max-w-xs rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs text-amber-200 backdrop-blur">
              Offline: warnings, check-ins and the SOS alarm keep running on the helmet. Reports queue until the link returns.
            </div>
          )}

          <div className="absolute inset-x-0 bottom-0 p-4">
            <VoiceBar
              caption={caption}
              lang={lang}
              speaking={speaking}
              listening={listening}
              onTestSpeaker={() => speak(PHRASES.greeting)}
              onMic={toggleMic}
            />
          </div>
        </section>

        <aside className="min-h-0 space-y-3 overflow-y-auto p-4">
          <Card
            title="Sensors"
            right={
              <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] uppercase tracking-wider text-zinc-400">
                Simulated
              </span>
            }
          >
            <div className="space-y-5">
              {SENSOR_GROUPS.map((g) => {
                const gl = groupLevel(levels, g.id);
                return (
                  <div key={g.id} className="space-y-3">
                    <div className="flex items-center justify-between border-b border-white/5 pb-1.5">
                      <div className="flex items-center gap-2">
                        <span className="h-1.5 w-1.5 rounded-full" style={{ background: LEVEL_COLOR[gl] }} />
                        <span className="text-xs font-semibold text-zinc-200">{g.title}</span>
                      </div>
                      <span className="text-[10px] text-zinc-500">{g.source}</span>
                    </div>
                    {SENSORS.filter((s) => s.group === g.id).map((def) => (
                      <SensorSlider key={def.id} def={def} value={readings[def.id]} onChange={(v) => setReading(def, v)} />
                    ))}
                    {g.id === "vitals" && (
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="text-sm font-semibold text-zinc-100">Movement</div>
                          <div className="text-[11px] text-zinc-500">Helmet motion sensor</div>
                        </div>
                        <Segmented
                          value={moving ? "moving" : "still"}
                          options={[
                            { value: "moving", label: "Moving" },
                            { value: "still", label: "Still" },
                          ]}
                          onChange={(v) => {
                            setMoving(v === "moving");
                            addLog(v === "moving" ? "Movement detected" : "No movement", v === "moving" ? "safe" : "warning");
                          }}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
              <p className="text-[10px] leading-relaxed text-zinc-600">
                Thresholds are demo defaults, not certified limits. Gas detection stays with the site&apos;s certified
                monitor, and vitals are for awareness, not diagnosis.
              </p>
            </div>
          </Card>

          <Card title="Check-in">
            <CheckinPanel
              phase={checkin.phase}
              remaining={checkin.remaining}
              waiting={checkin.waiting}
              interval={checkinInterval}
              ask={short.ask}
              reply={short.reply}
              onRespond={respondCheckin}
              onIntervalChange={changeInterval}
            />
          </Card>

          <Card title="Emergency">
            <SosPanel active={sos} onToggle={toggleSos} />
          </Card>

          <Card title="Session log">
            {log.length === 0 ? (
              <p className="text-xs text-zinc-600">Events from this helmet will show here.</p>
            ) : (
              <ul className="space-y-1.5">
                {log.map((e) => (
                  <li key={e.id} className="flex items-start gap-2 text-xs">
                    <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: LEVEL_COLOR[e.level] }} />
                    <span className="font-mono text-[10px] text-zinc-600">{e.time}</span>
                    <span className="text-zinc-300">{e.text}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </aside>
      </main>
    </div>
  );
}

function Header({
  online,
  onToggleNetwork,
  status,
  lang,
  onLangChange,
}: {
  online: boolean;
  onToggleNetwork: () => void;
  status: Level;
  lang: Lang;
  onLangChange: (l: Lang) => void;
}) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/5 bg-black/40 px-4 py-2.5">
      <div className="flex items-center gap-3">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#f2b705] text-sm font-black text-black">V</div>
        <div>
          <div className="text-sm font-semibold text-zinc-100">
            VaaniGuard Saathi <span className="font-normal text-zinc-500">· Helmet simulator</span>
          </div>
          <div className="text-[11px] text-zinc-500">
            Stands in for the helmet hardware. Sends the same events a real helmet would.
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-[11px]">
        <Chip>
          <span className="h-1.5 w-1.5 rounded-full" style={{ background: LEVEL_COLOR[status] }} />
          <span className="font-mono text-zinc-100">{ASSIGNMENT.helmetId}</span>
        </Chip>
        <Chip>
          {ASSIGNMENT.worker} · {ASSIGNMENT.crew}
        </Chip>
        <Chip>{ASSIGNMENT.location}</Chip>
        <Chip>{ASSIGNMENT.supervisor}</Chip>
        <div className="flex items-center gap-1.5">
          <span className="text-zinc-500">Language</span>
          <Segmented
            value={lang}
            options={LANGS.map((l) => ({ value: l.id, label: l.label }))}
            onChange={(v) => onLangChange(v as Lang)}
          />
        </div>
        <button
          type="button"
          onClick={onToggleNetwork}
          className={`flex items-center gap-2 rounded-full border px-3 py-1 font-medium transition-colors ${
            online
              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
              : "border-amber-500/50 bg-amber-500/15 text-amber-300"
          }`}
          aria-pressed={!online}
        >
          <SignalIcon online={online} />
          {online ? "Network: online" : "Network: offline"}
        </button>
      </div>
    </header>
  );
}

function Chip({ children }: { children: React.ReactNode }) {
  return (
    <span className="flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1 text-zinc-400">
      {children}
    </span>
  );
}

function StatusBadge({ status, sos }: { status: Level; sos: boolean }) {
  const color = LEVEL_COLOR[status];
  return (
    <div
      className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 backdrop-blur ${sos ? "animate-pulse" : ""}`}
      style={{ borderColor: `${color}66`, background: `${color}14` }}
    >
      <span className="relative flex h-2.5 w-2.5">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-60" style={{ background: color }} />
        <span className="relative inline-flex h-2.5 w-2.5 rounded-full" style={{ background: color }} />
      </span>
      <div>
        <div className="text-[10px] uppercase tracking-widest text-zinc-400">Helmet status</div>
        <div className="text-sm font-semibold" style={{ color }}>
          {sos ? "SOS active" : LEVEL_LABEL[status]}
        </div>
      </div>
    </div>
  );
}

function Toggle({ on, onClick, label }: { on: boolean; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`rounded-full border px-2.5 py-1 text-[11px] backdrop-blur transition-colors ${
        on ? "border-white/20 bg-white/10 text-zinc-100" : "border-white/10 bg-black/40 text-zinc-500"
      }`}
    >
      {label}
    </button>
  );
}

function VoiceBar({
  caption,
  lang,
  speaking,
  listening,
  onTestSpeaker,
  onMic,
}: {
  caption: Caption;
  lang: Lang;
  speaking: boolean;
  listening: boolean;
  onTestSpeaker: () => void;
  onMic: () => void;
}) {
  const local = caption.local?.[lang];

  return (
    <div className="mx-auto flex max-w-3xl items-center gap-3 rounded-2xl border border-white/10 bg-black/65 py-2 pl-2 pr-2 backdrop-blur-md">
      <button
        type="button"
        onClick={onTestSpeaker}
        aria-label="Test speaker"
        title="Test speaker"
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition-colors ${
          speaking
            ? "border-cyan-400/60 bg-cyan-400/15 text-cyan-300"
            : "border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10"
        }`}
      >
        <SpeakerIcon />
      </button>

      <div className="min-w-0 flex-1">
        {local && (
          <p lang={lang} className="truncate text-base leading-snug text-zinc-50">
            {local}
          </p>
        )}
        <p className={local ? "truncate text-xs text-zinc-400" : "text-sm text-zinc-300"}>{caption.en}</p>
      </div>

      <div className="hidden w-[84px] shrink-0 justify-end text-[10px] uppercase tracking-widest sm:flex">
        {listening ? (
          <Waveform color="#f59e0b" label="Listening" />
        ) : speaking ? (
          <Waveform color="#22d3ee" label="Speaking" />
        ) : null}
      </div>
      <MicButton listening={listening} onClick={onMic} lang={lang} />
    </div>
  );
}

function Waveform({ color, label }: { color: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5" style={{ color }}>
      <span className="flex h-3 items-end gap-[2px]" aria-hidden>
        {[0, 1, 2, 3, 4].map((i) => (
          <span key={i} className="vg-bar w-[3px] rounded-sm" style={{ background: color, animationDelay: `${i * 0.12}s` }} />
        ))}
      </span>
      {label}
    </span>
  );
}

function MicButton({ listening, onClick, lang }: { listening: boolean; onClick: () => void; lang: Lang }) {
  const langName = LANGS.find((l) => l.id === lang)?.name;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={listening}
      aria-label={listening ? "Stop listening" : "Start talking"}
      title={listening ? "Tap to stop" : `Tap to talk (${langName} + English)`}
      className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition-colors ${
        listening
          ? "border-amber-400/60 bg-amber-400/15 text-amber-300"
          : "border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10"
      }`}
    >
      {listening && <span className="absolute inset-0 animate-ping rounded-full bg-amber-400/20" />}
      <MicIcon />
    </button>
  );
}

function CheckinPanel({
  phase,
  remaining,
  waiting,
  interval,
  ask,
  reply,
  onRespond,
  onIntervalChange,
}: {
  phase: CheckinPhase;
  remaining: number;
  waiting: number;
  interval: number;
  ask: string;
  reply: string;
  onRespond: () => void;
  onIntervalChange: (s: number) => void;
}) {
  const asking = phase === "asking";
  const r = 30;
  const c = 2 * Math.PI * r;
  const progress = asking ? 1 : remaining / interval;
  const color = asking ? LEVEL_COLOR.warning : "#22d3ee";

  return (
    <div className="flex items-center gap-4">
      <div className="relative h-[76px] w-[76px] shrink-0">
        <svg viewBox="0 0 76 76" className="h-full w-full -rotate-90">
          <circle cx="38" cy="38" r={r} fill="none" stroke="#27272a" strokeWidth="6" />
          <circle
            cx="38"
            cy="38"
            r={r}
            fill="none"
            stroke={color}
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={c * (1 - progress)}
            className="transition-[stroke-dashoffset] duration-1000 ease-linear"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-mono text-sm font-semibold leading-none tabular-nums" style={{ color: asking ? color : undefined }}>
            {asking ? `${waiting}s` : `${remaining}s`}
          </span>
          <span className="mt-0.5 text-[7px] uppercase tracking-wider text-zinc-500">{asking ? "no reply" : "next"}</span>
        </div>
      </div>
      <div className="min-w-0 flex-1 space-y-2">
        <p className="text-xs text-zinc-400">
          {asking ? (
            <>
              Helmet asked <span className="text-amber-300">“{ask}”</span> and is waiting for a reply.
            </>
          ) : (
            <>
              Helmet asks <span className="text-zinc-200">“{ask}”</span> at each interval. Silence escalates.
            </>
          )}
        </p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onRespond}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              asking ? "animate-pulse bg-amber-400 text-black" : "bg-white/10 text-zinc-200 hover:bg-white/15"
            }`}
          >
            Reply “{reply}”
          </button>
          <Segmented
            value={String(interval)}
            options={CHECKIN_OPTIONS.map((s) => ({ value: String(s), label: `${s}s` }))}
            onChange={(v) => onIntervalChange(Number(v))}
          />
        </div>
      </div>
    </div>
  );
}

function SosPanel({ active, onToggle }: { active: boolean; onToggle: () => void }) {
  return (
    <div className="flex items-center gap-4">
      <button
        type="button"
        onClick={onToggle}
        aria-pressed={active}
        className={`relative flex h-[76px] w-[76px] shrink-0 items-center justify-center rounded-full border-4 text-lg font-black tracking-wider transition-colors ${
          active
            ? "border-red-300 bg-red-600 text-white shadow-[0_0_40px_rgba(239,68,68,0.6)]"
            : "border-red-900 bg-red-700/90 text-red-50 hover:bg-red-600"
        }`}
      >
        {active && <span className="absolute inset-0 animate-ping rounded-full bg-red-500/40" />}
        <span className="relative">SOS</span>
      </button>
      <div className="min-w-0 flex-1 space-y-2">
        {active ? (
          <>
            <p className="text-sm font-semibold text-red-300">SOS active</p>
            <p className="text-xs text-zinc-400">Local alarm sounding. The supervisor link connects in a later step.</p>
            <button
              type="button"
              onClick={onToggle}
              className="rounded-lg bg-white/10 px-3 py-1.5 text-xs text-zinc-200 hover:bg-white/15"
            >
              Cancel SOS
            </button>
          </>
        ) : (
          <p className="text-xs text-zinc-400">
            Press, or say <span className="text-zinc-200">“SOS”</span>. Automatic SOS (danger reading, or a warning plus
            a missed check-in or no movement) comes with the rules step.
          </p>
        )}
      </div>
    </div>
  );
}

function Segmented({
  value,
  options,
  onChange,
}: {
  value: string;
  options: { value: string; label: string }[];
  onChange: (v: string) => void;
}) {
  return (
    <div className="inline-flex rounded-lg border border-white/10 bg-black/40 p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          aria-pressed={o.value === value}
          className={`rounded-md px-2.5 py-1 text-[11px] transition-colors ${
            o.value === value ? "bg-white/15 text-zinc-100" : "text-zinc-500 hover:text-zinc-300"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Card({ title, right, children }: { title: string; right?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-[11px] font-semibold uppercase tracking-widest text-zinc-400">{title}</h2>
        {right}
      </div>
      {children}
    </section>
  );
}

function MicIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="9" y="2" width="6" height="12" rx="3" />
      <path d="M5 10a7 7 0 0 0 14 0" />
      <path d="M12 17v5" />
    </svg>
  );
}

function SpeakerIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M11 5 6 9H2v6h4l5 4V5z" />
      <path d="M15.5 8.5a5 5 0 0 1 0 7" />
      <path d="M19 5a10 10 0 0 1 0 14" />
    </svg>
  );
}

function SignalIcon({ online }: { online: boolean }) {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
      <path d="M4 20v-2" />
      <path d="M9 20v-6" opacity={online ? 1 : 0.3} />
      <path d="M14 20v-10" opacity={online ? 1 : 0.3} />
      <path d="M19 20V6" opacity={online ? 1 : 0.3} />
      {!online && <path d="M3 3l18 18" />}
    </svg>
  );
}
