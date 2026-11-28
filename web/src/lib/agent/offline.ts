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
      /partner|colleague|co-?worker|friend|unconscious|collapsed?|fainted|not (responding|answering)|பார்ட்னர்|நண்பர்|கூட (இருக்கிறவர்|வேலை)|சக (தொழிலாளி|ஊழியர்)|பதில் (இல்லை|சொல்லல|சொல்லவில்லை)|விழுந்து|पार्टनर|साथी|बेहोश|जवाब नहीं|गिर गया|ಪಾರ್ಟ್ನರ್|ಜೊತೆಗಾರ|ಸ್ನೇಹಿತ|ಉತ್ತರ (ಕೊಡ್ತಿಲ್ಲ|ಕೊಡುತ್ತಿಲ್ಲ|ಇಲ್ಲ)|ಪ್ರಜ್ಞೆ|ಬಿದ್ದ|పార్ట్నర్|తోటి|స్నేహితుడు|జవాబు (ఇవ్వట్లేదు|ఇవ్వడం లేదు|లేదు)|స్పృహ|పడిపోయ/i,
    text: {
      ta: "Section 6: உள்ளே போய் காப்பாற்ற வேண்டாம். உடனே SOS சொல்லுங்கள், standby attendant-ஐ கூப்பிடுங்கள். நீங்கள் உள்ளே இருந்தால் முதலில் வெளியே வாருங்கள்.",
      hi: "Section 6: अंदर जाकर बचाने की कोशिश मत कीजिए। तुरंत SOS बोलिए और standby attendant को आवाज़ दीजिए। आप अंदर हैं तो पहले खुद बाहर निकलिए।",
      kn: "Section 6: ಒಳಗೆ ಹೋಗಿ ರಕ್ಷಿಸಲು ಪ್ರಯತ್ನಿಸಬೇಡಿ. ತಕ್ಷಣ SOS ಹೇಳಿ, standby attendant-ನ ಕರೆಯಿರಿ. ನೀವು ಒಳಗಿದ್ದರೆ ಮೊದಲು ಹೊರಗೆ ಬನ್ನಿ.",
      te: "Section 6: లోపలికి వెళ్ళి కాపాడే ప్రయత్నం చేయకండి. వెంటనే SOS చెప్పండి, standby attendant‌ని పిలవండి. మీరు లోపల ఉంటే ముందు మీరు బయటకు రండి.",
      en: "Section 6: Don't go in to rescue. Say SOS now and shout to the standby attendant. If you are inside, get out first.",
    },
  },
  {
    topic: "Feeling unwell",
    section: "4.4",
    urgent: true,
    match:
      /dizzy|headache|vomit|nausea|breath|sick|faint|தலை ?(சுற்ற|சுத்த)|தலைவலி|மூச்சு|வாந்தி|மயக்க|चक्कर|सिर ?दर्द|सांस|साँस|उल्टी|जी मिचला|ತಲೆ ಸುತ್ತು|ತಲೆನೋವು|ಉಸಿರು|ವಾಂತಿ|ಮೂರ್ಛೆ|తల తిరుగు|కళ్ళు తిరుగు|తలనొప్పి|ఊపిరి|వాంతి/i,
    text: {
      ta: "Section 4.4: தலை சுற்றல், மூச்சுத் திணறல், தலைவலி இருந்தால் உடனே வெளியே வாருங்கள். வெளியே வந்ததும் supervisor-இடம் சொல்லுங்கள்.",
      hi: "Section 4.4: चक्कर, सांस की तकलीफ़ या सिरदर्द हो तो तुरंत बाहर आइए। बाहर आकर supervisor को बताइए।",
      kn: "Section 4.4: ತಲೆ ಸುತ್ತು, ಉಸಿರಾಟದ ತೊಂದರೆ ಅಥವಾ ತಲೆನೋವು ಇದ್ದರೆ ತಕ್ಷಣ ಹೊರಗೆ ಬನ್ನಿ. ಹೊರಗೆ ಬಂದ ಮೇಲೆ supervisor-ಗೆ ಹೇಳಿ.",
      te: "Section 4.4: తల తిరగడం, ఊపిరి ఆడకపోవడం లేదా తలనొప్పి ఉంటే వెంటనే బయటకు రండి. బయటకు వచ్చాక supervisor‌కి చెప్పండి.",
      en: "Section 4.4: If you feel dizzy, short of breath or have a headache, come out at once and report it.",
    },
  },
  {
    topic: "Gas alarm",
    section: "5",
    urgent: false,
    match: /alarm|beep|siren|அலாரம்|சத்தம் (வருது|அடிக்குது)|अलार्म|बीप|ಅಲಾರಾಂ|ಅಲಾರ್ಮ್|ಸದ್ದು|అలారం|శబ్దం/i,
    text: {
      ta: "Section 5: Danger alarm அடித்தால் வேலையை நிறுத்தி, tools எடுக்காமல் அருகிலுள்ள வழியில் உடனே வெளியே வாருங்கள். Shift in-charge சொல்லும் வரை மீண்டும் உள்ளே போகாதீர்கள்.",
      hi: "Section 5: Danger alarm बजे तो काम रोकिए, औज़ार छोड़िए और सबसे पास के रास्ते से तुरंत बाहर निकलिए। Shift in-charge की अनुमति के बिना वापस मत जाइए।",
      kn: "Section 5: Danger alarm ಬಡಿದರೆ ಕೆಲಸ ನಿಲ್ಲಿಸಿ, tools ತೆಗೆದುಕೊಳ್ಳದೆ ಹತ್ತಿರದ ದಾರಿಯಿಂದ ತಕ್ಷಣ ಹೊರಗೆ ಬನ್ನಿ. Shift in-charge ಹೇಳುವವರೆಗೆ ಮತ್ತೆ ಒಳಗೆ ಹೋಗಬೇಡಿ.",
      te: "Section 5: Danger alarm మోగితే పని ఆపి, tools తీసుకోకుండా దగ్గరి దారిలో వెంటనే బయటకు రండి. Shift in-charge చెప్పే వరకు మళ్ళీ లోపలికి వెళ్ళకండి.",
      en: "Section 5: On a danger alarm, leave now by the nearest exit without your tools. Don't go back in until the shift in-charge allows it.",
    },
  },
  {
    topic: "Injury",
    section: "8",
    urgent: false,
    match: /\bcut\b|injur|blood|wound|bleed|first ?aid|காயம்|ரத்தம்|இரத்தம்|வெட்டு|चोट|खून|कट गया|घाव|ಗಾಯ|ರಕ್ತ|ಕತ್ತರಿಸಿ|గాయం|రక్తం|తెగింది/i,
    text: {
      ta: "Section 8: சின்ன காயம் கூட report செய்யுங்கள். சுத்தமான தண்ணீரில் கழுவி மூடுங்கள். First aid kit site office van-ல் இருக்கிறது.",
      hi: "Section 8: छोटी चोट भी report कीजिए। साफ़ पानी से धोकर ढक दीजिए। First aid kit site office की van में है।",
      kn: "Section 8: ಚಿಕ್ಕ ಗಾಯವಾದರೂ report ಮಾಡಿ. ಶುದ್ಧ ನೀರಿನಿಂದ ತೊಳೆದು ಮುಚ್ಚಿ. First aid kit site office van-ನಲ್ಲಿ ಇದೆ.",
      te: "Section 8: చిన్న గాయమైనా report చేయండి. శుభ్రమైన నీటితో కడిగి కప్పండి. First aid kit site office van‌లో ఉంది.",
      en: "Section 8: Report every injury, even small cuts. Wash with clean water and cover it. The first aid kit is in the site office van.",
    },
  },
  {
    topic: "Gas limits",
    section: "3",
    urgent: false,
    match: /gas|oxygen|o2|h2s|methane|carbon|\bco\b|smell|வாயு|ஆக்சிஜன்|ஆக்ஸிஜன்|நாற்றம்|வாசனை|गैस|ऑक्सीजन|बदबू|मीथेन|ಅನಿಲ|ಗ್ಯಾಸ್|ಆಮ್ಲಜನಕ|ವಾಸನೆ|గ్యాస్|వాయువు|ఆక్సిజన్|వాసన/i,
    text: {
      ta: "Section 3: Helmet எச்சரிக்கை சொன்னால் வேலையை நிறுத்தி வெளியே நோக்கி நகருங்கள். H2S 15 ppm, methane 20% LEL, CO 200 ppm அல்லது oxygen 18%-க்கு கீழ் என்றால் உடனே வெளியே வாருங்கள்.",
      hi: "Section 3: Helmet चेतावनी दे तो काम रोककर बाहर की ओर चलिए। H2S 15 ppm, methane 20% LEL, CO 200 ppm या oxygen 18% से कम हो तो तुरंत बाहर निकलिए।",
      kn: "Section 3: Helmet ಎಚ್ಚರಿಕೆ ಕೊಟ್ಟರೆ ಕೆಲಸ ನಿಲ್ಲಿಸಿ ಹೊರಗಿನ ಕಡೆ ಹೋಗಿ. H2S 15 ppm, methane 20% LEL, CO 200 ppm ಅಥವಾ oxygen 18%-ಕ್ಕಿಂತ ಕಡಿಮೆ ಇದ್ದರೆ ತಕ್ಷಣ ಹೊರಗೆ ಬನ್ನಿ.",
      te: "Section 3: Helmet హెచ్చరిస్తే పని ఆపి బయటి వైపు కదలండి. H2S 15 ppm, methane 20% LEL, CO 200 ppm లేదా oxygen 18% కంటే తక్కువ ఉంటే వెంటనే బయటకు రండి.",
      en: "Section 3: On a helmet warning, stop and move towards the exit. Leave at once at H2S 15 ppm, methane 20% LEL, CO 200 ppm or oxygen below 18%.",
    },
  },
  {
    topic: "Time inside",
    section: "4.2",
    urgent: false,
    match: /how long|minutes|break time|take a break|\brest\b|time inside|எவ்வளவு நேரம்|நிமிடம்|ஓய்வு|break எப்ப|कितनी देर|मिनट|आराम|ब्रेक|ಎಷ್ಟು ಹೊತ್ತು|ನಿಮಿಷ|ವಿಶ್ರಾಂತಿ|ఎంత సేపు|నిమిషాలు|విశ్రాంతి/i,
    text: {
      ta: "Section 4.2: உள்ளே தொடர்ந்து அதிகபட்சம் 30 நிமிடம். பிறகு வெளியே 15 நிமிட ஓய்வு.",
      hi: "Section 4.2: अंदर लगातार ज़्यादा से ज़्यादा 30 मिनट। फिर बाहर 15 मिनट आराम।",
      kn: "Section 4.2: ಒಳಗೆ ಒಂದೇ ಸಲ ಹೆಚ್ಚೆಂದರೆ 30 ನಿಮಿಷ. ನಂತರ ಹೊರಗೆ 15 ನಿಮಿಷ ವಿಶ್ರಾಂತಿ.",
      te: "Section 4.2: లోపల ఒకసారి గరిష్ఠంగా 30 నిమిషాలు. తర్వాత బయట 15 నిమిషాలు విశ్రాంతి.",
      en: "Section 4.2: At most 30 minutes inside at a time, then a 15 minute break outside.",
    },
  },
  {
    topic: "Evacuation",
    section: "7",
    urgent: false,
    match: /evacuat|exit|get out|where.*(assemble|go)|வெளியேற|எங்கே போக|बाहर निकल|कहाँ जाना|इकट्ठा|ಹೊರಗೆ ಹೋಗ|ಎಲ್ಲಿಗೆ ಹೋಗ|ಸ್ಥಳಾಂತರ|బయటకు వెళ్ళ|ఎక్కడికి వెళ్ళ|ఖాళీ చేయ/i,
    text: {
      ta: "Section 7: Evacuation அழைப்பு வந்தால் வேலையை நிறுத்தி உடனே மேலே ஏறுங்கள். Site office-ல் கூடி shift in-charge-இடம் சொல்லுங்கள்.",
      hi: "Section 7: Evacuation की आवाज़ आए तो काम रोककर तुरंत ऊपर आइए। Site office पर इकट्ठा होकर shift in-charge को बताइए।",
      kn: "Section 7: Evacuation ಕರೆ ಬಂದರೆ ಕೆಲಸ ನಿಲ್ಲಿಸಿ ತಕ್ಷಣ ಮೇಲೆ ಹತ್ತಿ. Site office-ನಲ್ಲಿ ಸೇರಿ shift in-charge-ಗೆ ಹೇಳಿ.",
      te: "Section 7: Evacuation పిలుపు వస్తే పని ఆపి వెంటనే పైకి ఎక్కండి. Site office దగ్గర చేరి shift in-charge‌కి చెప్పండి.",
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
  kn: "ನೆಟ್‌ವರ್ಕ್ ಇಲ್ಲ. ನಿಮ್ಮ ಸಂದೇಶ ಉಳಿಸಿದ್ದೀನಿ, ನೆಟ್‌ವರ್ಕ್ ಬಂದ ತಕ್ಷಣ supervisor-ಗೆ ಕಳಿಸ್ತೀನಿ. ತುರ್ತು ಇದ್ದರೆ SOS ಹೇಳಿ.",
  te: "నెట్‌వర్క్ లేదు. మీ సందేశం సేవ్ చేశాను, నెట్‌వర్క్ రాగానే supervisor‌కి పంపుతాను. అత్యవసరమైతే SOS చెప్పండి.",
  en: "No network. I saved your message and will send it to the supervisor when the network returns. In an emergency, say SOS.",
};
