"use client";

import { useEffect, useState } from "react";
import type { Lang } from "@/lib/sensors";
import VoiceOrb, { type OrbMood } from "./VoiceOrb";

type Who = "worker" | "helmet" | "supervisor";

interface Beat {
  ms: number;
  who: Who;
  mood: OrbMood;
  text: Record<Lang, string>;
  en: string;
  // What Site Control shows at this moment, if anything.
  toast?: {
    tone: "info" | "warning" | "danger" | "reply";
    text: (crew: Crew) => string;
  };
}

interface Crew {
  name: string;
  at: string;
  label: string;
}

// One short scene, in Tamil, Hindi, Kannada and Telugu in turn: a voice report, a gas warning, an automatic SOS and the supervisor's reply.
const SCRIPT: Beat[] = [
  {
    ms: 3400,
    who: "worker",
    mood: "listening",
    text: {
      ta: "ஜாயிண்ட் 2-ல crack இருக்கு, leak ஆகுது.",
      hi: "Joint 2 में crack है, पानी रिस रहा है।",
      kn: "ಜಾಯಿಂಟ್ 2-ನಲ್ಲಿ crack ಇದೆ, leak ಆಗ್ತಿದೆ.",
      te: "జాయింట్ 2 దగ్గర crack ఉంది, leak అవుతోంది.",
    },
    en: "There's a crack at joint 2, it's leaking.",
  },
  {
    ms: 2800,
    who: "helmet",
    mood: "speaking",
    text: {
      ta: "எவ்வளவு பெரியது? சுமார் எத்தனை cm?",
      hi: "कितना बड़ा है? लगभग कितने cm?",
      kn: "ಎಷ್ಟು ದೊಡ್ಡದು? ಸುಮಾರು ಎಷ್ಟು cm?",
      te: "ఎంత పెద్దది? సుమారు ఎన్ని cm?",
    },
    en: "How big is it, roughly in cm?",
  },
  {
    ms: 2300,
    who: "worker",
    mood: "listening",
    text: { ta: "பத்து சென்டிமீட்டர்.", hi: "दस सेंटीमीटर।", kn: "ಹತ್ತು ಸೆಂಟಿಮೀಟರ್.", te: "పది సెంటీమీటర్లు." },
    en: "Ten centimetres.",
  },
  {
    ms: 3200,
    who: "helmet",
    mood: "speaking",
    text: {
      ta: "பதிவு செய்தேன். Supervisor-க்கு அனுப்பினேன்.",
      hi: "रिपोर्ट सेव की, supervisor को भेज दी।",
      kn: "ದಾಖಲಿಸಿದ್ದೀನಿ. Supervisor-ಗೆ ಕಳಿಸಿದ್ದೀನಿ.",
      te: "రిపోర్ట్ సేవ్ చేశాను. Supervisor‌కి పంపాను.",
    },
    en: "Report saved and sent to the supervisor.",
    toast: { tone: "info", text: (c) => `New report · ${c.at} · Joint 2` },
  },
  {
    ms: 3400,
    who: "helmet",
    mood: "warning",
    text: {
      ta: "எச்சரிக்கை: H₂S அளவு அதிகரிக்கிறது.",
      hi: "चेतावनी: H₂S का स्तर बढ़ रहा है।",
      kn: "ಎಚ್ಚರಿಕೆ: H₂S ಮಟ್ಟ ಹೆಚ್ಚಾಗ್ತಿದೆ.",
      te: "హెచ్చరిక: H₂S స్థాయి పెరుగుతోంది.",
    },
    en: "Warning: hydrogen sulphide is rising.",
    toast: { tone: "warning", text: (c) => `H₂S warning · ${c.name}` },
  },
  {
    ms: 3600,
    who: "helmet",
    mood: "danger",
    text: {
      ta: "ஆபத்து! SOS தானாக அனுப்பப்பட்டது.",
      hi: "खतरा! SOS अपने आप भेज दिया गया।",
      kn: "ಅಪಾಯ! SOS ತಾನಾಗಿಯೇ ಕಳಿಸಲಾಗಿದೆ.",
      te: "ప్రమాదం! SOS ఆటోమేటిక్‌గా పంపబడింది.",
    },
    en: "Danger! SOS sent automatically.",
    toast: { tone: "danger", text: (c) => `SOS · ${c.name} · automatic` },
  },
  {
    ms: 3800,
    who: "supervisor",
    mood: "speaking",
    text: {
      ta: "உடனே மேலே வாருங்கள். Rescue team வருகிறது.",
      hi: "तुरंत ऊपर आइए। Rescue team आ रही है।",
      kn: "ತಕ್ಷಣ ಮೇಲೆ ಬನ್ನಿ. Rescue team ಬರ್ತಿದೆ.",
      te: "వెంటనే పైకి రండి. Rescue team వస్తోంది.",
    },
    en: "Come up now. The rescue team is on the way.",
    toast: { tone: "reply", text: () => "Supervisor replied by voice" },
  },
];

const CREW: Record<Lang, Crew> = {
  ta: { name: "Murugan K.", at: "MH-14", label: "தமிழ்" },
  hi: { name: "Ramesh Yadav", at: "MH-15", label: "हिन्दी" },
  kn: { name: "Manjunath S.", at: "MH-21", label: "ಕನ್ನಡ" },
  te: { name: "Srinivas R.", at: "MH-31", label: "తెలుగు" },
};

const ORDER: Lang[] = ["ta", "hi", "kn", "te"];
const TOTAL = SCRIPT.reduce((t, b) => t + b.ms, 0);
const TONE = {
  info: { dot: "#a1a1aa", text: "text-zinc-200" },
  warning: { dot: "#f59e0b", text: "text-amber-200" },
  danger: { dot: "#ef4444", text: "text-red-200" },
  reply: { dot: "#22d3ee", text: "text-cyan-100" },
};
const PILL: Record<OrbMood, { label: string; color: string }> = {
  idle: { label: "Ready", color: "#a1a1aa" },
  listening: { label: "Listening", color: "#f2b705" },
  speaking: { label: "Speaking", color: "#22d3ee" },
  warning: { label: "Warning", color: "#f59e0b" },
  danger: { label: "SOS", color: "#ef4444" },
};

function beatAt(elapsed: number) {
  let t = elapsed;
  for (let i = 0; i < SCRIPT.length; i++) {
    if (t < SCRIPT[i].ms) return i;
    t -= SCRIPT[i].ms;
  }
  return SCRIPT.length - 1;
}

export default function HeroVoice() {
  const [clock, setClock] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setClock((c) => c + 200), 200);
    return () => clearInterval(id);
  }, []);

  const loop = Math.floor(clock / TOTAL);
  // One language per loop: Tamil, Hindi, Kannada, Telugu.
  const lang: Lang = ORDER[loop % ORDER.length];
  const crew = CREW[lang];
  const index = beatAt(clock % TOTAL);
  const beat = SCRIPT[index];
  const toastBeat = SCRIPT.slice(0, index + 1).findLast((b) => b.toast);
  const pill = PILL[beat.mood];

  return (
    <div className="relative mx-auto aspect-square w-full max-w-[620px]">
      <VoiceOrb mood={beat.mood} />

      {/* Who and what the helmet is doing */}
      <div className="absolute left-1/2 top-[7%] flex -translate-x-1/2 items-center gap-2 rounded-full border border-white/10 bg-black/50 py-1 pl-1 pr-3 text-xs backdrop-blur-md">
        <span
          className="rounded-full px-2.5 py-0.5 font-semibold text-black transition-colors duration-500"
          style={{ background: pill.color }}
        >
          {pill.label}
        </span>
        <span className="text-zinc-300">
          {crew.name} · {crew.at}
        </span>
      </div>

      {/* Site Control, receiving it */}
      {toastBeat?.toast && (
        <div
          key={`${loop}-${toastBeat.en}`}
          className="vg-pop absolute right-0 top-[22%] hidden items-center gap-2.5 rounded-2xl border border-white/10 bg-black/60 px-3.5 py-2.5 text-xs shadow-2xl backdrop-blur-md sm:flex lg:-right-6"
        >
          <span className="relative flex h-2 w-2">
            <span
              className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-70"
              style={{ background: TONE[toastBeat.toast.tone].dot }}
            />
            <span
              className="relative inline-flex h-2 w-2 rounded-full"
              style={{ background: TONE[toastBeat.toast.tone].dot }}
            />
          </span>
          <span>
            <span className="block text-[10px] uppercase tracking-[0.16em] text-zinc-500">
              Site Control
            </span>
            <span className={TONE[toastBeat.toast.tone].text}>
              {toastBeat.toast.text(crew)}
            </span>
          </span>
        </div>
      )}

      {/* What's being said */}
      <div className="absolute inset-x-[6%] bottom-[5%]">
        <div
          key={`${loop}-${index}`}
          className="vg-pop rounded-2xl border border-white/10 bg-black/55 px-5 py-4 text-center shadow-2xl shadow-black/60 backdrop-blur-xl"
        >
          <div
            className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.2em]"
            style={{
              color:
                beat.who === "worker"
                  ? "#f2b705"
                  : beat.who === "supervisor"
                    ? "#22d3ee"
                    : "#e4e4e7",
            }}
          >
            {beat.who === "worker"
              ? crew.name
              : beat.who === "helmet"
                ? "Helmet"
                : "Supervisor, through the helmet"}
            <span className="ml-2 font-normal normal-case tracking-normal text-zinc-500">
              {crew.label}
            </span>
          </div>
          <p lang={lang} className="text-lg leading-snug text-zinc-50">
            {beat.text[lang]}
          </p>
          <p className="mt-1 text-xs text-zinc-500">{beat.en}</p>
        </div>
      </div>
    </div>
  );
}
