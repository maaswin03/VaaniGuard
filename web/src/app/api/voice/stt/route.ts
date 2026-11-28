import { isVoiceLang, normaliseAudio, SarvamError, speechToText } from "@/lib/server/sarvam";

const MAX_BYTES = 5 * 1024 * 1024;

// Transcribes a helmet recording in the worker's language (code-mixed with English) and translates it to English.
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
  if (!isVoiceLang(lang)) return Response.json({ error: "Language must be ta, hi, kn or te." }, { status: 400 });

  try {
    const clean = await normaliseAudio(audio);
    const [local, english] = await Promise.all([speechToText(clean, lang, "codemix"), speechToText(clean, lang, "translate")]);
    return Response.json({ transcript: local.transcript, english: english.transcript, languageCode: local.languageCode });
  } catch (e) {
    const err = e instanceof SarvamError ? e : new SarvamError("Speech-to-text failed.", 502);
    return Response.json({ error: err.message }, { status: err.status });
  }
}
