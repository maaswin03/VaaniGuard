import type { Lang } from "../sensors";

// Answers that live on the helmet, for when there is no network to reach the agent.
// Each is a short paraphrase of the sample SOP (sop.ts) and names its section. Keep them in step with it.

export interface OfflineAnswer {
  topic: string;
  section: string;
  urgent: boolean;
  text: Record<Lang | "en", string>;
}

interface Topic extends OfflineAnswer {
  match: RegExp;
}

// Checked in order: the first topic whose words appear wins.
const TOPICS: Topic[] = [
  {
    topic: "Partner unresponsive",
    section: "6",
    urgent: true,
    match:
      /partner|colleague|co-?worker|friend|unconscious|collapsed?|fainted|not (responding|answering)|பார்ட்னர்|நண்பர்|கூட (இருக்கிறவர்|வேலை)|சக (தொழிலாளி|ஊழியர்)|பதில் (இல்லை|சொல்லல|சொல்லவில்லை)|விழுந்து|पार्टनर|साथी|बेहोश|जवाब नहीं|गिर गया/i,
    text: {
      ta: "Section 6: உள்ளே போய் காப்பாற்ற வேண்டாம். உடனே SOS சொல்லுங்கள், standby attendant-ஐ கூப்பிடுங்கள். நீங்கள் உள்ளே இருந்தால் முதலில் வெளியே வாருங்கள்.",
      hi: "Section 6: अंदर जाकर बचाने की कोशिश मत कीजिए। तुरंत SOS बोलिए और standby attendant को आवाज़ दीजिए। आप अंदर हैं तो पहले खुद बाहर निकलिए।",
      en: "Section 6: Don't go in to rescue. Say SOS now and shout to the standby attendant. If you are inside, get out first.",
    },
  },
  {
    topic: "Feeling unwell",
    section: "4.4",
    urgent: true,
    match:
      /dizzy|headache|vomit|nausea|breath|sick|faint|தலை ?(சுற்ற|சுத்த)|தலைவலி|மூச்சு|வாந்தி|மயக்க|चक्कर|सिर ?दर्द|सांस|साँस|उल्टी|जी मिचला/i,
    text: {
      ta: "Section 4.4: தலை சுற்றல், மூச்சுத் திணறல், தலைவலி இருந்தால் உடனே வெளியே வாருங்கள். வெளியே வந்ததும் supervisor-இடம் சொல்லுங்கள்.",
      hi: "Section 4.4: चक्कर, सांस की तकलीफ़ या सिरदर्द हो तो तुरंत बाहर आइए। बाहर आकर supervisor को बताइए।",
      en: "Section 4.4: If you feel dizzy, short of breath or have a headache, come out at once and report it.",
    },
  },
  {
    topic: "Gas alarm",
    section: "5",
    urgent: false,
    match: /alarm|beep|siren|அலாரம்|சத்தம் (வருது|அடிக்குது)|अलार्म|बीप/i,
    text: {
      ta: "Section 5: Danger alarm அடித்தால் வேலையை நிறுத்தி, tools எடுக்காமல் அருகிலுள்ள வழியில் உடனே வெளியே வாருங்கள். Shift in-charge சொல்லும் வரை மீண்டும் உள்ளே போகாதீர்கள்.",
      hi: "Section 5: Danger alarm बजे तो काम रोकिए, औज़ार छोड़िए और सबसे पास के रास्ते से तुरंत बाहर निकलिए। Shift in-charge की अनुमति के बिना वापस मत जाइए।",
      en: "Section 5: On a danger alarm, leave now by the nearest exit without your tools. Don't go back in until the shift in-charge allows it.",
    },
  },
  {
    topic: "Injury",
    section: "8",
    urgent: false,
    match: /\bcut\b|injur|blood|wound|bleed|first ?aid|காயம்|ரத்தம்|இரத்தம்|வெட்டு|चोट|खून|कट गया|घाव/i,
    text: {
      ta: "Section 8: சின்ன காயம் கூட report செய்யுங்கள். சுத்தமான தண்ணீரில் கழுவி மூடுங்கள். First aid kit site office van-ல் இருக்கிறது.",
      hi: "Section 8: छोटी चोट भी report कीजिए। साफ़ पानी से धोकर ढक दीजिए। First aid kit site office की van में है।",
      en: "Section 8: Report every injury, even small cuts. Wash with clean water and cover it. The first aid kit is in the site office van.",
    },
  },
  {
    topic: "Gas limits",
    section: "3",
    urgent: false,
    match: /gas|oxygen|o2|h2s|methane|carbon|\bco\b|smell|வாயு|ஆக்சிஜன்|ஆக்ஸிஜன்|நாற்றம்|வாசனை|गैस|ऑक्सीजन|बदबू|मीथेन/i,
    text: {
      ta: "Section 3: Helmet எச்சரிக்கை சொன்னால் வேலையை நிறுத்தி வெளியே நோக்கி நகருங்கள். H2S 15 ppm, methane 20% LEL, CO 200 ppm அல்லது oxygen 18%-க்கு கீழ் என்றால் உடனே வெளியே வாருங்கள்.",
      hi: "Section 3: Helmet चेतावनी दे तो काम रोककर बाहर की ओर चलिए। H2S 15 ppm, methane 20% LEL, CO 200 ppm या oxygen 18% से कम हो तो तुरंत बाहर निकलिए।",
      en: "Section 3: On a helmet warning, stop and move towards the exit. Leave at once at H2S 15 ppm, methane 20% LEL, CO 200 ppm or oxygen below 18%.",
    },
  },
  {
    topic: "Time inside",
    section: "4.2",
    urgent: false,
    match: /how long|minutes|break time|take a break|\brest\b|time inside|எவ்வளவு நேரம்|நிமிடம்|ஓய்வு|break எப்ப|कितनी देर|मिनट|आराम|ब्रेक/i,
    text: {
      ta: "Section 4.2: உள்ளே தொடர்ந்து அதிகபட்சம் 30 நிமிடம். பிறகு வெளியே 15 நிமிட ஓய்வு.",
      hi: "Section 4.2: अंदर लगातार ज़्यादा से ज़्यादा 30 मिनट। फिर बाहर 15 मिनट आराम।",
      en: "Section 4.2: At most 30 minutes inside at a time, then a 15 minute break outside.",
    },
  },
  {
    topic: "Evacuation",
    section: "7",
    urgent: false,
    match: /evacuat|exit|get out|where.*(assemble|go)|வெளியேற|எங்கே போக|बाहर निकल|कहाँ जाना|इकट्ठा/i,
    text: {
      ta: "Section 7: Evacuation அழைப்பு வந்தால் வேலையை நிறுத்தி உடனே மேலே ஏறுங்கள். Site office-ல் கூடி shift in-charge-இடம் சொல்லுங்கள்.",
      hi: "Section 7: Evacuation की आवाज़ आए तो काम रोककर तुरंत ऊपर आइए। Site office पर इकट्ठा होकर shift in-charge को बताइए।",
      en: "Section 7: On an evacuation call, stop and climb out at once. Assemble at the site office and report to the shift in-charge.",
    },
  },
];

export function offlineAnswer(text: string): OfflineAnswer | null {
  const t = text.trim();
  if (!t) return null;
  const hit = TOPICS.find((x) => x.match.test(t));
  if (!hit) return null;
  return { topic: hit.topic, section: hit.section, urgent: hit.urgent, text: hit.text };
}

export const OFFLINE_SAVED: Record<Lang | "en", string> = {
  ta: "நெட்வொர்க் இல்லை. உங்கள் செய்தியை சேமித்தேன், நெட்வொர்க் வந்ததும் supervisor-க்கு அனுப்புவேன். அவசரம் என்றால் SOS சொல்லுங்கள்.",
  hi: "नेटवर्क नहीं है। आपका संदेश सेव कर लिया है, नेटवर्क आते ही supervisor को भेज दूँगा। आपात स्थिति में SOS बोलिए।",
  en: "No network. I saved your message and will send it to the supervisor when the network returns. In an emergency, say SOS.",
};
