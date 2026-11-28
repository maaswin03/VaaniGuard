import { isLowSide, type Lang, type Level, type SensorDef } from "./sensors";

export const LANGS: { id: Lang; label: string; name: string }[] = [
  { id: "ta", label: "தமிழ்", name: "Tamil" },
  { id: "hi", label: "हिन्दी", name: "Hindi" },
  { id: "kn", label: "ಕನ್ನಡ", name: "Kannada" },
  { id: "te", label: "తెలుగు", name: "Telugu" },
];

export interface Caption {
  who: "saathi" | "worker" | "system" | "supervisor";
  local?: Record<Lang, string>;
  en: string;
}

export const PHRASES = {
  greeting: {
    who: "saathi",
    local: {
      ta: "வணக்கம்! நான் சாத்தி, உங்கள் பாதுகாப்பு துணை.",
      hi: "नमस्ते! मैं साथी हूँ, आपकी सुरक्षा के लिए।",
      kn: "ನಮಸ್ಕಾರ! ನಾನು ಸಾಥಿ, ನಿಮ್ಮ ಸುರಕ್ಷತೆಯ ಜೊತೆಗಾರ.",
      te: "నమస్కారం! నేను సాథీ, మీ భద్రత కోసం ఉన్నాను.",
    },
    en: "Hello! I'm Saathi, here for your safety.",
  },
  listening: {
    who: "saathi",
    local: {
      ta: "கேட்கிறேன்…",
      hi: "सुन रहा हूँ…",
      kn: "ಕೇಳ್ತಿದ್ದೀನಿ…",
      te: "వింటున్నాను…",
    },
    en: "Listening…",
  },
  checkinAsk: {
    who: "saathi",
    local: {
      ta: "ஓகேவா? பதில் சொல்லுங்கள்.",
      hi: "ठीक हो? जवाब दीजिए।",
      kn: "ಸರಿ ಇದ್ದೀರಾ? ಉತ್ತರ ಕೊಡಿ.",
      te: "బాగున్నారా? జవాబు చెప్పండి.",
    },
    en: "Are you okay? Please answer.",
  },
  checkinReply: {
    who: "worker",
    local: { ta: "ஓகே.", hi: "ठीक हूँ।", kn: "ಸರಿ ಇದ್ದೀನಿ.", te: "బాగున్నాను." },
    en: "Okay.",
  },
  sos: {
    who: "saathi",
    local: {
      ta: "SOS அனுப்பப்படுகிறது. அமைதியாக இருங்கள், உதவி வருகிறது.",
      hi: "SOS भेजा जा रहा है। शांत रहिए, मदद आ रही है।",
      kn: "SOS ಕಳಿಸ್ತಿದ್ದೀನಿ. ಶಾಂತವಾಗಿರಿ, ಸಹಾಯ ಬರ್ತಿದೆ.",
      te: "SOS పంపుతున్నాను. ప్రశాంతంగా ఉండండి, సహాయం వస్తోంది.",
    },
    en: "Sending SOS. Stay calm, help is coming.",
  },
  autoSos: {
    who: "saathi",
    local: {
      ta: "SOS தானாக அனுப்பப்பட்டது. உதவி வருகிறது. முடிந்தால் வெளியே வாருங்கள்.",
      hi: "SOS अपने आप भेज दिया गया है। मदद आ रही है। हो सके तो बाहर आइए।",
      kn: "SOS ತಾನಾಗಿಯೇ ಕಳಿಸಲಾಗಿದೆ. ಸಹಾಯ ಬರ್ತಿದೆ. ಸಾಧ್ಯವಾದರೆ ಹೊರಗೆ ಬನ್ನಿ.",
      te: "SOS ఆటోమేటిక్‌గా పంపబడింది. సహాయం వస్తోంది. వీలైతే బయటకు రండి.",
    },
    en: "SOS sent automatically. Help is coming. Come out if you can.",
  },
  checkinAskAgain: {
    who: "saathi",
    local: {
      ta: "பதில் இல்லை. ஓகேவா? இப்போதே பதில் சொல்லுங்கள்.",
      hi: "जवाब नहीं मिला। ठीक हो? अभी जवाब दीजिए।",
      kn: "ಉತ್ತರ ಬಂದಿಲ್ಲ. ಸರಿ ಇದ್ದೀರಾ? ಈಗಲೇ ಉತ್ತರಿಸಿ.",
      te: "జవాబు రాలేదు. బాగున్నారా? ఇప్పుడే చెప్పండి.",
    },
    en: "No reply. Are you okay? Answer now.",
  },
  offlineListening: {
    who: "saathi",
    local: {
      ta: "நெட்வொர்க் இல்லை, helmet-லேயே கேட்கிறேன்…",
      hi: "नेटवर्क नहीं है, helmet पर ही सुन रहा हूँ…",
      kn: "ನೆಟ್‌ವರ್ಕ್ ಇಲ್ಲ, helmet-ನಲ್ಲೇ ಕೇಳ್ತಿದ್ದೀನಿ…",
      te: "నెట్‌వర్క్ లేదు, helmet‌లోనే వింటున్నాను…",
    },
    en: "No network. Listening on the helmet…",
  },
  deviceListening: {
    who: "saathi",
    local: {
      ta: "helmet-லேயே கேட்கிறேன்…",
      hi: "helmet पर ही सुन रहा हूँ…",
      kn: "helmet-ನಲ್ಲೇ ಕೇಳ್ತಿದ್ದೀನಿ…",
      te: "helmet‌లోనే వింటున్నాను…",
    },
    en: "Listening on the helmet…",
  },
  sosClosed: {
    who: "saathi",
    local: {
      ta: "Supervisor SOS-ஐ முடித்துவிட்டார்.",
      hi: "Supervisor ने SOS बंद कर दिया है।",
      kn: "Supervisor SOS ಮುಗಿಸಿದ್ದಾರೆ.",
      te: "Supervisor SOS ముగించారు.",
    },
    en: "The supervisor closed the SOS.",
  },
  didntCatch: {
    who: "saathi",
    local: {
      ta: "மன்னிக்கவும், கேட்கவில்லை. மீண்டும் சொல்லுங்கள்.",
      hi: "माफ़ कीजिए, सुनाई नहीं दिया। फिर से बोलिए।",
      kn: "ಕ್ಷಮಿಸಿ, ಕೇಳಿಸಲಿಲ್ಲ. ಮತ್ತೆ ಹೇಳಿ.",
      te: "క్షమించండి, వినపడలేదు. మళ్ళీ చెప్పండి.",
    },
    en: "Sorry, I didn't catch that. Please say it again.",
  },
  sentToSupervisor: {
    who: "saathi",
    local: {
      ta: "சரி, மேற்பார்வையாளருக்கு அனுப்பினேன்.",
      hi: "ठीक है, सुपरवाइज़र को भेज दिया।",
      kn: "ಸರಿ, supervisor-ಗೆ ಕಳಿಸಿದ್ದೀನಿ.",
      te: "సరే, supervisor‌కి పంపాను.",
    },
    en: "Okay, I've sent that to your supervisor.",
  },
  offlineMic: {
    who: "saathi",
    local: {
      ta: "நெட்வொர்க் இல்லை. அவசரம் என்றால் SOS பொத்தானை அழுத்துங்கள்.",
      hi: "नेटवर्क नहीं है। आपात स्थिति में SOS बटन दबाइए।",
      kn: "ನೆಟ್‌ವರ್ಕ್ ಇಲ್ಲ. ತುರ್ತು ಪರಿಸ್ಥಿತಿಯಲ್ಲಿ SOS ಬಟನ್ ಒತ್ತಿ.",
      te: "నెట్‌వర్క్ లేదు. అత్యవసరమైతే SOS బటన్ నొక్కండి.",
    },
    en: "No network. In an emergency, press the SOS button.",
  },
  checkinThanks: {
    who: "saathi",
    local: {
      ta: "நன்றி. கவனமாக இருங்கள்.",
      hi: "धन्यवाद। सावधान रहिए।",
      kn: "ಧನ್ಯವಾದ. ಜಾಗರೂಕರಾಗಿರಿ.",
      te: "ధన్యవాదాలు. జాగ్రత్తగా ఉండండి.",
    },
    en: "Thank you. Stay safe.",
  },
} satisfies Record<string, Caption>;

export const CHECKIN_SHORT: Record<Lang, { ask: string; reply: string }> = {
  ta: { ask: "ஓகேவா?", reply: "ஓகே" },
  hi: { ask: "ठीक हो?", reply: "ठीक हूँ" },
  kn: { ask: "ಸರಿ ಇದ್ದೀರಾ?", reply: "ಸರಿ ಇದ್ದೀನಿ" },
  te: { ask: "బాగున్నారా?", reply: "బాగున్నాను" },
};

export function warningCaption(
  def: SensorDef,
  level: Level,
  value: number,
): Caption {
  const low = isLowSide(def, value);
  const ta = def.names.ta;
  const hi = def.names.hi;
  const kn = def.names.kn;
  const te = def.names.te;
  if (level === "danger") {
    return {
      who: "saathi",
      local: {
        ta: `ஆபத்து! ${ta} அளவு ${low ? "மிகக் குறைவு" : "மிக அதிகம்"}. உடனே வெளியே வாருங்கள்.`,
        hi: `खतरा! ${hi} का स्तर बहुत ${low ? "कम" : "ज़्यादा"} है। तुरंत बाहर आइए।`,
        kn: `ಅಪಾಯ! ${kn} ಮಟ್ಟ ${low ? "ತುಂಬಾ ಕಡಿಮೆ" : "ತುಂಬಾ ಹೆಚ್ಚು"} ಇದೆ. ತಕ್ಷಣ ಹೊರಗೆ ಬನ್ನಿ.`,
        te: `ప్రమాదం! ${te} స్థాయి ${low ? "చాలా తక్కువగా" : "చాలా ఎక్కువగా"} ఉంది. వెంటనే బయటకు రండి.`,
      },
      en: `Danger! ${def.name} is too ${low ? "low" : "high"}. Come out immediately.`,
    };
  }
  return {
    who: "saathi",
    local: {
      ta: `எச்சரிக்கை: ${ta} அளவு ${low ? "குறைகிறது" : "அதிகரிக்கிறது"}. கவனமாக இருங்கள்.`,
      hi: `चेतावनी: ${hi} का स्तर ${low ? "कम हो रहा" : "बढ़ रहा"} है। सावधान रहिए।`,
      kn: `ಎಚ್ಚರಿಕೆ: ${kn} ಮಟ್ಟ ${low ? "ಕಡಿಮೆಯಾಗ್ತಿದೆ" : "ಹೆಚ್ಚಾಗ್ತಿದೆ"}. ಜಾಗರೂಕರಾಗಿರಿ.`,
      te: `హెచ్చరిక: ${te} స్థాయి ${low ? "తగ్గుతోంది" : "పెరుగుతోంది"}. జాగ్రత్తగా ఉండండి.`,
    },
    en: `Warning: ${def.name} is ${low ? "dropping" : "rising"}. Be careful.`,
  };
}
