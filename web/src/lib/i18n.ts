import { isLowSide, type Lang, type Level, type SensorDef } from "./sensors";

export const LANGS: { id: Lang; label: string; name: string }[] = [
  { id: "ta", label: "தமிழ்", name: "Tamil" },
  { id: "hi", label: "हिन्दी", name: "Hindi" },
];

export interface Caption {
  who: "saathi" | "worker" | "system";
  local?: Record<Lang, string>;
  en: string;
}

export const PHRASES = {
  greeting: {
    who: "saathi",
    local: {
      ta: "வணக்கம்! நான் சாத்தி, உங்கள் பாதுகாப்பு துணை.",
      hi: "नमस्ते! मैं साथी हूँ, आपकी सुरक्षा के लिए।",
    },
    en: "Hello! I'm Saathi, here for your safety.",
  },
  listening: {
    who: "saathi",
    local: { ta: "கேட்கிறேன்…", hi: "सुन रहा हूँ…" },
    en: "Listening…",
  },
  checkinAsk: {
    who: "saathi",
    local: { ta: "ஓகேவா? பதில் சொல்லுங்கள்.", hi: "ठीक हो? जवाब दीजिए।" },
    en: "Are you okay? Please answer.",
  },
  checkinReply: {
    who: "worker",
    local: { ta: "ஓகே.", hi: "ठीक हूँ।" },
    en: "Okay.",
  },
  sos: {
    who: "saathi",
    local: {
      ta: "SOS அனுப்பப்படுகிறது. அமைதியாக இருங்கள், உதவி வருகிறது.",
      hi: "SOS भेजा जा रहा है। शांत रहिए, मदद आ रही है।",
    },
    en: "Sending SOS. Stay calm, help is coming.",
  },
} satisfies Record<string, Caption>;

export const CHECKIN_SHORT: Record<Lang, { ask: string; reply: string }> = {
  ta: { ask: "ஓகேவா?", reply: "ஓகே" },
  hi: { ask: "ठीक हो?", reply: "ठीक हूँ" },
};

export function warningCaption(def: SensorDef, level: Level, value: number): Caption {
  const low = isLowSide(def, value);
  const ta = def.names.ta;
  const hi = def.names.hi;
  if (level === "danger") {
    return {
      who: "saathi",
      local: {
        ta: `ஆபத்து! ${ta} அளவு ${low ? "மிகக் குறைவு" : "மிக அதிகம்"}. உடனே வெளியே வாருங்கள்.`,
        hi: `खतरा! ${hi} का स्तर बहुत ${low ? "कम" : "ज़्यादा"} है। तुरंत बाहर आइए।`,
      },
      en: `Danger! ${def.name} is too ${low ? "low" : "high"}. Come out immediately.`,
    };
  }
  return {
    who: "saathi",
    local: {
      ta: `எச்சரிக்கை: ${ta} அளவு ${low ? "குறைகிறது" : "அதிகரிக்கிறது"}. கவனமாக இருங்கள்.`,
      hi: `चेतावनी: ${hi} का स्तर ${low ? "कम हो रहा" : "बढ़ रहा"} है। सावधान रहिए।`,
    },
    en: `Warning: ${def.name} is ${low ? "dropping" : "rising"}. Be careful.`,
  };
}
