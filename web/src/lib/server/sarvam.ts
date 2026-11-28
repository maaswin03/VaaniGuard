// Server-side Sarvam AI client. Only imported by route handlers, so the key never reaches the browser.

const BASE = "https://api.sarvam.ai";

export const VOICE_LANGS = { ta: "ta-IN", hi: "hi-IN", kn: "kn-IN", te: "te-IN" } as const;
export type VoiceLang = keyof typeof VOICE_LANGS;

export function isVoiceLang(v: unknown): v is VoiceLang {
  return v === "ta" || v === "hi" || v === "kn" || v === "te";
}

export class SarvamError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

function key() {
  const k = process.env.SARVAM_API_KEY;
  if (!k) throw new SarvamError("Voice is not set up: SARVAM_API_KEY is not set.", 503);
  return k;
}

async function call(path: string, init: RequestInit): Promise<Record<string, unknown>> {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: { ...init.headers, "api-subscription-key": key() },
    signal: AbortSignal.timeout(30_000),
  });
  const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    const detail = (body.error as { message?: string } | undefined)?.message ?? (body.message as string | undefined) ?? res.statusText;
    if (res.status === 429) throw new SarvamError("Voice quota or rate limit reached. Try again shortly.", 429);
    if (res.status === 401 || res.status === 403) throw new SarvamError("Sarvam rejected the API key. Check SARVAM_API_KEY.", 502);
    throw new SarvamError(`Voice service error (${res.status}): ${String(detail).slice(0, 140)}`, 502);
  }
  return body;
}

// Sarvam rejects MIME types with codec parameters (e.g. "audio/webm;codecs=opus"), so send the bare type.
export async function normaliseAudio(audio: Blob) {
  const type = audio.type.split(";")[0].trim() || "audio/webm";
  return new Blob([await audio.arrayBuffer()], { type });
}

// lang "unknown" lets Sarvam detect the spoken language and report it in languageCode.
export async function speechToText(audio: Blob, lang: VoiceLang | "unknown", mode: "codemix" | "translate") {
  const form = new FormData();
  const ext = audio.type.includes("mp4") ? "m4a" : audio.type.includes("wav") ? "wav" : "webm";
  form.append("file", audio, `speech.${ext}`);
  form.append("model", "saaras:v4");
  form.append("mode", mode);
  form.append("language_code", lang === "unknown" ? "unknown" : VOICE_LANGS[lang]);
  const body = await call("/speech-to-text", { method: "POST", body: form });
  return { transcript: String(body.transcript ?? "").trim(), languageCode: (body.language_code as string | null) ?? null };
}

export async function textToSpeech(text: string, lang: VoiceLang): Promise<Buffer> {
  const body = await call("/text-to-speech", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      text,
      language_code: VOICE_LANGS[lang],
      model: "bulbul:v3",
      speaker: process.env.SARVAM_TTS_SPEAKER || "priya",
      pace: 1.0,
      output_audio_codec: "mp3",
      speech_sample_rate: 22050,
    }),
  });
  const audios = body.audios as string[] | undefined;
  if (!audios?.length) throw new SarvamError("Sarvam returned no audio.", 502);
  return Buffer.concat(audios.map((a) => Buffer.from(a, "base64")));
}

// Translates between Indian languages and English, keeping everyday English words as people say them.
export async function translate(text: string, source: string, target: string): Promise<string> {
  const body = await call("/translate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      input: text.slice(0, 1000),
      source_language_code: source,
      target_language_code: target,
      model: "mayura:v1",
      mode: "modern-colloquial",
    }),
  });
  return String(body.translated_text ?? "").trim();
}

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

// Sarvam chat completions with a strict JSON schema; returns the parsed object.
export async function chatJson<T>(messages: ChatMessage[], name: string, schema: object, maxTokens = 600): Promise<T> {
  let lastError = "";
  for (let attempt = 0; attempt < 2; attempt++) {
    const body = await call("/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key()}` },
      body: JSON.stringify({
        model: process.env.SARVAM_CHAT_MODEL || "sarvam-105b-conversations",
        messages,
        max_tokens: maxTokens,
        temperature: 0.2,
        response_format: { type: "json_schema", json_schema: { name, strict: true, schema } },
      }),
    });
    const content = (body.choices as { message?: { content?: string } }[] | undefined)?.[0]?.message?.content ?? "";
    try {
      return JSON.parse(content) as T;
    } catch {
      lastError = content.slice(0, 120);
    }
  }
  throw new SarvamError(`The agent returned an unreadable answer: ${lastError}`, 502);
}
