import { isVoiceLang, normaliseAudio, SarvamError, speechToText, translate, VOICE_LANGS } from "@/lib/server/sarvam";

const MAX_BYTES = 5 * 1024 * 1024;

// A supervisor's spoken reply: transcribed in whatever language they spoke, then put into the worker's language
// for the helmet to say aloud, with an English copy for the record.
export async function POST(request: Request) {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return Response.json({ error: "Send the recording as multipart form data." }, { status: 400 });
  }
  const audio = form.get("audio");
  const lang = form.get("lang");
  if (!(audio instanceof Blob) || audio.size === 0) return Response.json({ error: "No audio received." }, { status: 400 });
  if (audio.size > MAX_BYTES) return Response.json({ error: "Recording is too long. Keep it under 25 seconds." }, { status: 413 });
  if (!audio.type.startsWith("audio/") && !audio.type.startsWith("video/")) {
    return Response.json({ error: "Unsupported audio format." }, { status: 415 });
  }
  if (!isVoiceLang(lang)) return Response.json({ error: "Worker language must be ta, hi, kn or te." }, { status: 400 });

  try {
    const clean = await normaliseAudio(audio);
    const [heard, english] = await Promise.all([speechToText(clean, "unknown", "codemix"), speechToText(clean, lang, "translate")]);
    if (!heard.transcript) return Response.json({ error: "Couldn't hear anything in that recording." }, { status: 422 });

    const target = VOICE_LANGS[lang];
    const spoken = heard.languageCode ?? target;
    // Spoken in the worker's language already: use it as heard. Otherwise translate it for them.
    const local = spoken === target ? heard.transcript : await translate(heard.transcript, spoken, target);
    const en = spoken === "en-IN" ? heard.transcript : english.transcript || heard.transcript;
    return Response.json({ local, en, spoken });
  } catch (e) {
    const err = e instanceof SarvamError ? e : new SarvamError("Couldn't process the voice reply.", 502);
    return Response.json({ error: err.message }, { status: err.status });
  }
}
