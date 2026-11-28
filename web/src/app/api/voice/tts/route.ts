import { isVoiceLang, SarvamError, textToSpeech } from "@/lib/server/sarvam";

const MAX_CHARS = 500;
const CACHE_LIMIT = 200;
// Helmet phrases repeat a lot (greeting, check-ins, warnings), so keep recent audio to save quota and latency.
const cache = new Map<string, Buffer>();

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { text?: unknown; lang?: unknown } | null;
  const text = typeof body?.text === "string" ? body.text.trim() : "";
  const lang = body?.lang;
  if (!text) return Response.json({ error: "Nothing to say." }, { status: 400 });
  if (text.length > MAX_CHARS) return Response.json({ error: `Keep spoken text under ${MAX_CHARS} characters.` }, { status: 413 });
  if (!isVoiceLang(lang)) return Response.json({ error: "Language must be ta, hi, kn or te." }, { status: 400 });

  const cacheKey = `${lang}:${text}`;
  try {
    let audio = cache.get(cacheKey);
    if (!audio) {
      audio = await textToSpeech(text, lang);
      if (cache.size >= CACHE_LIMIT) cache.delete(cache.keys().next().value!);
      cache.set(cacheKey, audio);
    }
    return new Response(new Uint8Array(audio), { headers: { "Content-Type": "audio/mpeg", "Cache-Control": "no-store" } });
  } catch (e) {
    const err = e instanceof SarvamError ? e : new SarvamError("Text-to-speech failed.", 502);
    return Response.json({ error: err.message }, { status: err.status });
  }
}
