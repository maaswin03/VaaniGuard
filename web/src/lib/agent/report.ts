import type { Lang } from "../sensors";

// The agent only extracts and classifies; what's missing and what to ask next is decided here, so reporting is predictable.

export interface ReportDraft {
  location: string | null;
  joint: string | null;
  defect: string | null;
  size: string | null;
  leak: boolean | null;
}

export type ReportField = "defect" | "joint" | "size" | "leak";

export const EMPTY_DRAFT: ReportDraft = { location: null, joint: null, defect: null, size: null, leak: null };

const SIZED = /crack|break|hole|damage|split|fracture|உடை|விரிசல்|दरार|टूट/i;

export function mergeDraft(a: ReportDraft, b: Partial<ReportDraft>): ReportDraft {
  const pick = <K extends keyof ReportDraft>(k: K) => (b[k] !== null && b[k] !== undefined && b[k] !== "" ? b[k] : a[k]) as ReportDraft[K];
  return { location: pick("location"), joint: pick("joint"), defect: pick("defect"), size: pick("size"), leak: pick("leak") };
}

export function missingFields(d: ReportDraft, skipped: ReportField[] = []): ReportField[] {
  return requiredMissing(d).filter((f) => !skipped.includes(f));
}

function requiredMissing(d: ReportDraft): ReportField[] {
  const m: ReportField[] = [];
  if (!d.defect) m.push("defect");
  if (!d.joint) m.push("joint");
  if (d.defect && SIZED.test(d.defect) && !d.size) m.push("size");
  if (d.leak === null) m.push("leak");
  return m;
}

const ASK: Record<ReportField, Record<Lang | "en", string>> = {
  defect: { ta: "என்ன பிரச்சனை? crack, leak, blockage?", hi: "क्या समस्या है? crack, leak या blockage?", kn: "ಏನು ಸಮಸ್ಯೆ? crack, leak, blockage?", te: "ఏం సమస్య? crack, leak, blockage?", en: "What's the problem: a crack, leak or blockage?" },
  joint: { ta: "எந்த joint அல்லது எந்த இடம்?", hi: "कौन सा joint या कौन सी जगह?", kn: "ಯಾವ joint ಅಥವಾ ಯಾವ ಜಾಗ?", te: "ఏ joint లేదా ఏ చోటు?", en: "Which joint or spot?" },
  size: { ta: "எவ்வளவு பெரியது? சுமார் எத்தனை cm?", hi: "कितना बड़ा है? लगभग कितने cm?", kn: "ಎಷ್ಟು ದೊಡ್ಡದು? ಸುಮಾರು ಎಷ್ಟು cm?", te: "ఎంత పెద్దది? సుమారు ఎన్ని cm?", en: "How big is it, roughly in cm?" },
  leak: { ta: "தண்ணீர் leak ஆகுதா?", hi: "क्या पानी leak हो रहा है?", kn: "ನೀರು leak ಆಗ್ತಿದೆಯಾ?", te: "నీరు leak అవుతోందా?", en: "Is water leaking?" },
};

export function askFor(field: ReportField) {
  return ASK[field];
}

// Spoken values come back in whatever form the model heard them. Reports store plain English values:
// joint "2", size "10 cm", defect "crack".
const NUMBER_WORDS: [RegExp, number][] = [
  // Checked in order, so "fifteen" words come before "ten" words they contain (Telugu పదిహేను contains పది).
  [/இருபது|बीस|ಇಪ್ಪತ್ತು|ఇరవై|twenty/i, 20],
  [/பதினைந்து|பதினஞ்சு|पंद्रह|ಹದಿನೈದು|పదిహేను|fifteen/i, 15],
  [/பத்து|दस|ಹತ್ತು|పది|\bten\b/i, 10],
  [/ஒன்பது|नौ|ಒಂಬತ್ತು|తొమ్మిది|\bnine\b/i, 9],
  [/எட்டு|आठ|ಎಂಟು|ఎనిమిది|\beight\b/i, 8],
  [/ஏழு|सात|ಏಳು|ఏడు|seven/i, 7],
  [/ஆறு|छह|छः|ಆರು|ఆరు|\bsix\b/i, 6],
  [/ஐந்து|அஞ்சு|पाँच|पांच|ಐದು|ఐదు|\bfive\b/i, 5],
  [/நான்கு|நாலு|चार|ನಾಲ್ಕು|నాలుగు|\bfour\b/i, 4],
  [/மூன்று|மூணு|तीन|ಮೂರು|మూడు|three/i, 3],
  [/இரண்டு|ரெண்டு|दो|ಎರಡು|రెండు|\btwo\b/i, 2],
  [/ஒன்று|ஒண்ணு|ஒரு|एक|ಒಂದು|ఒకటి|\bone\b/i, 1],
];
const UNITS: [RegExp, string][] = [
  [/mm|millimet|மில்லி|मिलीमीटर|ಮಿಲಿಮೀಟರ್|మిల్లీమీటర్/i, "mm"],
  [/cm|centimet|சென்டி|செ\.?மீ|सेंटीमीटर|सेमी|ಸೆಂಟಿಮೀಟರ್|ಸೆಂ\.?ಮೀ|సెంటీమీటర్|సెం\.?మీ/i, "cm"],
  [/inch|இன்ச்|इंच|ಇಂಚು|అంగుళ|ఇంచ్/i, "inch"],
  [/\bm\b|met(er|re)|மீட்டர்|मीटर|ಮೀಟರ್|మీటర్/i, "m"],
];
const DEFECTS: [RegExp, string][] = [
  [/root|வேர்|जड़|ಬೇರು|వేర్లు|వేరు/i, "root intrusion"],
  [/collapse|இடிந்|சரிந்|ढह|धँस|ಕುಸಿ|కూలి/i, "collapse"],
  [/block|choke|அடைப்பு|அடைச்சிருக்கு|ப்ளாக்|ब्लॉक|रुकावट|जाम|ಅಡಚಣೆ|ಬ್ಲಾಕ್|ಕಟ್ಟಿಕೊಂಡ|అడ్డంకి|బ్లాక్|మూసుకుపో/i, "blockage"],
  [/crack|விரிசல்|கிராக்|क्रैक|दरार|ಬಿರುಕು|ಕ್ರ್ಯಾಕ್|పగులు|పగుళ్లు|క్రాక్/i, "crack"],
  [/break|broken|உடைப்பு|உடைஞ்|உடைந்|टूट|ಒಡೆ|ಮುರಿ|విరిగ|పగిలి/i, "break"],
  [/leak|seep|கசிவு|லீக்|रिसाव|लीक|ಸೋರಿಕೆ|ಸೋರು|ಲೀಕ್|లీక్|కారుతో/i, "leak"],
  [/corro|rust|அரிப்பு|துரு|जंग|ತುಕ್ಕು|తుప్పు/i, "corrosion"],
];

function cleanNumber(text: string): number | null {
  const d = text.match(/\d+(?:\.\d+)?/);
  if (d) return Number(d[0]);
  return NUMBER_WORDS.find(([r]) => r.test(text))?.[1] ?? null;
}

export function cleanDraft(d: ReportDraft): ReportDraft {
  const joint = d.joint ? (cleanNumber(d.joint)?.toString() ?? d.joint.trim()) : null;
  let size = d.size?.trim() || null;
  if (size) {
    const n = cleanNumber(size);
    const unit = UNITS.find(([r]) => r.test(size!))?.[1] ?? "cm";
    if (n !== null) size = `${n} ${unit}`;
  }
  let defect = d.defect?.trim() || null;
  if (defect) {
    const named = DEFECTS.find(([r]) => r.test(defect!))?.[1];
    defect = /^[\x00-\x7F]+$/.test(defect) ? defect.toLowerCase() : (named ?? defect);
  }
  return { ...d, joint, size, defect };
}

export function jointLabel(joint: string | null) {
  if (!joint) return null;
  const n = joint.match(/\d+/)?.[0];
  return n ? `J${n}` : joint.trim();
}

export function summary(d: ReportDraft, fallbackLocation: string) {
  const parts = [
    d.location || fallbackLocation,
    d.joint ? `joint ${jointLabel(d.joint)?.replace(/^J/, "")}` : null,
    d.defect,
    d.size,
    d.leak ? "leaking" : d.leak === false ? "not leaking" : null,
  ].filter(Boolean);
  return parts.join(", ");
}

export function readBack(d: ReportDraft, fallbackLocation: string): Record<Lang | "en", string> {
  const s = summary(d, fallbackLocation);
  return {
    ta: `பதிவு செய்தேன்: ${s}.`,
    hi: `रिपोर्ट सेव की: ${s}.`,
    kn: `ದಾಖಲಿಸಿದ್ದೀನಿ: ${s}.`,
    te: `రిపోర్ట్ సేవ్ చేశాను: ${s}.`,
    en: `Report saved: ${s}.`,
  };
}

export const NOT_IN_SOP: Record<Lang | "en", string> = {
  ta: "இது safety document-ல இல்லை. உங்கள் supervisor-இடம் கேளுங்கள். உங்கள் கேள்வியை அனுப்பினேன்.",
  hi: "यह safety document में नहीं है। अपने supervisor से पूछिए। मैंने आपका सवाल भेज दिया है।",
  kn: "ಇದು safety document-ನಲ್ಲಿ ಇಲ್ಲ. ನಿಮ್ಮ supervisor-ಅನ್ನು ಕೇಳಿ. ನಿಮ್ಮ ಪ್ರಶ್ನೆಯನ್ನು ಕಳಿಸಿದ್ದೀನಿ.",
  te: "ఇది safety document‌లో లేదు. మీ supervisor‌ని అడగండి. మీ ప్రశ్నను పంపాను.",
  en: "That isn't covered in the safety document. Please ask your supervisor; I've sent them your question.",
};

// Answers to a follow-up question, read on the helmet without the AI: the helmet knows which field it asked for,
// so a short answer ("பத்து சென்டிமீட்டர்", "இல்ல", "हाँ", "joint 3") can be taken directly. Returns null if unclear.
const NO = /\b(no|not|nope|none)\b|இல்ல|இல்லை|கசியல|नहीं|नही|ना\b|ಇಲ್ಲ|ಇಲ್ಲಾ|లేదు|కాదు/i;
const YES = /\b(yes|yeah|leaking|leak)\b|ஆமா|ஆம்|ஆகுது|கசியுது|हाँ|हां|रिस रहा|लीक|ಹೌದು|ಸೋರುತ್ತ|ಆಗ್ತಿದೆ|అవును|కారుతో|అవుతోంది/i;

const DONT_KNOW =
  /don'?t know|not sure|no idea|can'?t (see|tell)|தெரியல|தெரியாது|சொல்ல முடியல|पता नहीं|मालूम नहीं|नहीं पता|ಗೊತ್ತಿಲ್ಲ|ಗೊತ್ತಾಗ್ತಿಲ್ಲ|తెలియదు|తెలీదు/i;

// "skip" when the worker says they don't know: stop asking for that field.
export function answerFor(field: ReportField, text: string, english: string): Partial<ReportDraft> | "skip" | null {
  const both = `${text} ${english}`;
  // A sentence naming a joint, a location or a defect isn't a short answer: it may be a new defect, so let the agent read it.
  if (field !== "joint" && (JOINT_WORDS.test(both) || LOCATION_ID.test(both))) return null;
  if (field !== "defect" && DEFECTS.some(([r, name]) => name !== "leak" && r.test(both))) return null;
  if (DONT_KNOW.test(both)) return "skip";
  if (field === "leak") {
    if (NO.test(both)) return { leak: false };
    if (YES.test(both)) return { leak: true };
    return null;
  }
  if (field === "size" || field === "joint") {
    const n = cleanNumber(text) ?? cleanNumber(english);
    if (n === null) return null;
    if (field === "joint") return { joint: String(n) };
    const unit = UNITS.find(([r]) => r.test(both))?.[1] ?? "cm";
    return { size: `${n} ${unit}` };
  }
  const named = DEFECTS.find(([r]) => r.test(both))?.[1];
  return named ? { defect: named } : null;
}

// True when the worker has moved on to a different defect: another joint, or another location.
export function isDifferentDefect(pending: ReportDraft, heard: ReportDraft) {
  if (!pending.defect && !pending.joint) return false;
  const loc = (v: string | null) => v?.replace(/[\s-]/g, "").toUpperCase() ?? null;
  const joint = (v: string | null) => v?.replace(/^J/i, "") ?? null;
  if (pending.joint && heard.joint && joint(pending.joint) !== joint(heard.joint)) return true;
  if (pending.location && heard.location && loc(pending.location) !== loc(heard.location)) return true;
  return false;
}

export const NOT_LINKED: Record<Lang | "en", string> = {
  ta: "இந்த helmet எந்த worker-க்கும் assign ஆகவில்லை. Report அனுப்ப முடியவில்லை. Supervisor-இடம் சொல்லுங்கள்.",
  hi: "यह helmet किसी worker को assign नहीं है। Report नहीं भेजी जा सकी। Supervisor को बताइए।",
  kn: "ಈ helmet ಯಾವ worker-ಗೂ assign ಆಗಿಲ್ಲ. Report ಕಳಿಸಲು ಆಗಲಿಲ್ಲ. Supervisor-ಗೆ ಹೇಳಿ.",
  te: "ఈ helmet ఏ worker‌కీ assign కాలేదు. Report పంపలేకపోయాను. Supervisor‌కి చెప్పండి.",
  en: "This helmet isn't assigned to a worker, so the report couldn't be sent. Tell your supervisor.",
};

// The model sometimes fills fields the worker never mentioned (it may guess "not leaking", or repeat the report in
// progress). Keep only fields this utterance actually supports; the report in progress is merged in separately.
const LEAK_WORDS = /leak|seep|water|dry|drip|கசி|லீக்|தண்ணி|தண்ணீர்|ஒழுகு|रिस|लीक|पानी|सूखा|टपक|ಸೋರ|ಲೀಕ್|ನೀರು|లీక్|కారు|నీరు|నీళ్ళు/i;
const JOINT_WORDS = /joint|ஜாயிண்ட்|ஜாயின்ட்|ஜாய்ண்ட்|जॉइंट|जोड़|ज्वाइंट|ಜಾಯಿಂಟ್|ಜಾಯಿಂಟ|జాయింట్/i;
const LOCATION_ID = /\b[A-Za-z]{2,4}[-\s]?\d{1,4}\b/;

export function groundDraft(heard: ReportDraft, text: string, english: string, asked: ReportField | null): ReportDraft {
  const said = `${text} ${english}`;
  const defectWord = heard.defect?.split(/\s+/)[0]?.toLowerCase() ?? "";
  return {
    location: heard.location && LOCATION_ID.test(said) ? heard.location : null,
    joint: heard.joint && (asked === "joint" || JOINT_WORDS.test(said)) ? heard.joint : null,
    defect:
      heard.defect && (asked === "defect" || DEFECTS.some(([r]) => r.test(said)) || (defectWord && said.toLowerCase().includes(defectWord)))
        ? heard.defect
        : null,
    size: heard.size && (asked === "size" || UNITS.some(([r]) => r.test(said))) ? heard.size : null,
    leak: heard.leak !== null && (asked === "leak" || LEAK_WORDS.test(said)) ? heard.leak : null,
  };
}
