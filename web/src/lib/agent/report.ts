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

export function missingFields(d: ReportDraft): ReportField[] {
  const m: ReportField[] = [];
  if (!d.defect) m.push("defect");
  if (!d.joint) m.push("joint");
  if (d.defect && SIZED.test(d.defect) && !d.size) m.push("size");
  if (d.leak === null) m.push("leak");
  return m;
}

const ASK: Record<ReportField, Record<Lang | "en", string>> = {
  defect: { ta: "என்ன பிரச்சனை? crack, leak, blockage?", hi: "क्या समस्या है? crack, leak या blockage?", en: "What's the problem: a crack, leak or blockage?" },
  joint: { ta: "எந்த joint அல்லது எந்த இடம்?", hi: "कौन सा joint या कौन सी जगह?", en: "Which joint or spot?" },
  size: { ta: "எவ்வளவு பெரியது? சுமார் எத்தனை cm?", hi: "कितना बड़ा है? लगभग कितने cm?", en: "How big is it, roughly in cm?" },
  leak: { ta: "தண்ணீர் leak ஆகுதா?", hi: "क्या पानी leak हो रहा है?", en: "Is water leaking?" },
};

export function askFor(field: ReportField) {
  return ASK[field];
}

// Spoken values come back in whatever form the model heard them. Reports store plain English values:
// joint "2", size "10 cm", defect "crack".
const NUMBER_WORDS: [RegExp, number][] = [
  [/இருபது|बीस|twenty/i, 20],
  [/பதினைந்து|பதினஞ்சு|पंद्रह|fifteen/i, 15],
  [/பத்து|दस|\bten\b/i, 10],
  [/ஒன்பது|नौ|\bnine\b/i, 9],
  [/எட்டு|आठ|\beight\b/i, 8],
  [/ஏழு|सात|seven/i, 7],
  [/ஆறு|छह|छः|\bsix\b/i, 6],
  [/ஐந்து|அஞ்சு|पाँच|पांच|\bfive\b/i, 5],
  [/நான்கு|நாலு|चार|\bfour\b/i, 4],
  [/மூன்று|மூணு|तीन|three/i, 3],
  [/இரண்டு|ரெண்டு|दो|\btwo\b/i, 2],
  [/ஒன்று|ஒண்ணு|ஒரு|एक|\bone\b/i, 1],
];
const UNITS: [RegExp, string][] = [
  [/mm|millimet|மில்லி|मिलीमीटर/i, "mm"],
  [/cm|centimet|சென்டி|செ\.?மீ|सेंटीमीटर|सेमी/i, "cm"],
  [/inch|இன்ச்|इंच/i, "inch"],
  [/\bm\b|met(er|re)|மீட்டர்|मीटर/i, "m"],
];
const DEFECTS: [RegExp, string][] = [
  [/root|வேர்|जड़/i, "root intrusion"],
  [/collapse|இடிந்|சரிந்|ढह|धँस/i, "collapse"],
  [/block|choke|அடைப்பு|அடைச்சிருக்கு|ப்ளாக்|ब्लॉक|रुकावट|जाम/i, "blockage"],
  [/crack|விரிசல்|கிராக்|क्रैक|दरार/i, "crack"],
  [/break|broken|உடைப்பு|உடைஞ்|உடைந்|टूट/i, "break"],
  [/leak|seep|கசிவு|லீக்|रिसाव|लीक/i, "leak"],
  [/corro|rust|அரிப்பு|துரு|जंग/i, "corrosion"],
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
  return { ta: `பதிவு செய்தேன்: ${s}.`, hi: `रिपोर्ट सेव की: ${s}.`, en: `Report saved: ${s}.` };
}

export const NOT_IN_SOP: Record<Lang | "en", string> = {
  ta: "இது safety document-ல இல்லை. உங்கள் supervisor-இடம் கேளுங்கள். உங்கள் கேள்வியை அனுப்பினேன்.",
  hi: "यह safety document में नहीं है। अपने supervisor से पूछिए। मैंने आपका सवाल भेज दिया है।",
  en: "That isn't covered in the safety document. Please ask your supervisor; I've sent them your question.",
};
