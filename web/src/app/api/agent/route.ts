import { SOP_TEXT } from "@/lib/agent/sop";
import { chatJson, isVoiceLang, SarvamError, type ChatMessage } from "@/lib/server/sarvam";
import type { ReportDraft } from "@/lib/agent/report";

export interface AgentTurn {
  intent: "report" | "question" | "message" | "smalltalk";
  urgent: boolean;
  reply_local: string;
  reply_en: string;
  sop_section: string | null;
  report: ReportDraft;
}

const nullable = (type: string) => ({ type: [type, "null"] });

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["intent", "urgent", "reply_local", "reply_en", "sop_section", "report"],
  properties: {
    intent: { type: "string", enum: ["report", "question", "message", "smalltalk"] },
    urgent: { type: "boolean" },
    reply_local: { type: "string" },
    reply_en: { type: "string" },
    sop_section: nullable("string"),
    report: {
      type: "object",
      additionalProperties: false,
      required: ["location", "joint", "defect", "size", "leak"],
      properties: {
        location: nullable("string"),
        joint: nullable("string"),
        defect: nullable("string"),
        size: nullable("string"),
        leak: nullable("boolean"),
      },
    },
  },
};

// Stable prefix (rules + safety document) so the provider can cache it across turns.
const SYSTEM = `You are Saathi, the voice assistant inside a sewer worker's safety helmet. The worker cannot read a screen; everything you write in reply_local is spoken aloud by the helmet.

Classify each worker utterance:
- "report": the worker describes a defect or condition of the sewer or structure (crack, leak, blockage, root intrusion, collapse, damage), or answers a follow-up question about a report in progress.
- "question": the worker asks how to do something or has a safety doubt.
- "message": something meant for the supervisor (a request, a status update, a problem that is not a defect).
- "smalltalk": greetings, thanks, or anything else.
Set urgent to true if the worker says anyone (including a partner) is unresponsive, not answering, collapsed, unconscious, injured, trapped or in danger, or describes gas symptoms (dizziness, breathlessness, headache), even when it is phrased as a question. Otherwise false.

For "report": fill report with what THIS utterance says (null for anything not said). joint is the joint number or spot as said (for example "2"). defect is a short English word or phrase (crack, leak, blockage, root intrusion). size is like "10 cm". leak is true or false only if the worker said so. location is a manhole or section ID only if the worker said one (for example "MH-14"). reply_local can be a short acknowledgement; the helmet decides the follow-up question itself.

For "question": answer ONLY from the SAFETY DOCUMENT below. Put the section numbers you used in sop_section (for example "6.1, 6.2"). If the document does not cover the question, set sop_section to null and say it is not in the safety document and to ask the supervisor. Never invent procedures, numbers or advice that are not in the document.

For "message" and "smalltalk": sop_section is null; reply briefly.

reply_local: one or two short, calm sentences in the worker's language (Tamil, Hindi, Kannada or Telugu, as given), mixing in common English words the way workers speak (for example joint, leak, supervisor, SOS). No lists, no markdown, no section numbers read out. reply_en: the same reply in plain English.

SAFETY DOCUMENT:
${SOP_TEXT}`;

const MAX_TEXT = 600;
const LANGUAGE_NAME = { ta: "Tamil", hi: "Hindi", kn: "Kannada", te: "Telugu" } as const;

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    text?: unknown;
    english?: unknown;
    lang?: unknown;
    location?: unknown;
    pending?: unknown;
    asked?: unknown;
    history?: unknown;
  } | null;
  const text = typeof body?.text === "string" ? body.text.trim().slice(0, MAX_TEXT) : "";
  const english = typeof body?.english === "string" ? body.english.trim().slice(0, MAX_TEXT) : "";
  const lang = body?.lang;
  if (!text) return Response.json({ error: "Nothing to process." }, { status: 400 });
  if (!isVoiceLang(lang)) return Response.json({ error: "Language must be ta, hi, kn or te." }, { status: 400 });
  const location = typeof body?.location === "string" ? body.location.slice(0, 20) : "";
  const asked = ["defect", "joint", "size", "leak"].includes(body?.asked as string) ? (body?.asked as string) : null;
  const pending = body?.pending && typeof body.pending === "object" ? JSON.stringify(body.pending).slice(0, 400) : "none";
  const history = Array.isArray(body?.history)
    ? (body.history as { who?: unknown; text?: unknown }[])
        .slice(-6)
        .map((h) => `${h.who === "worker" ? "Worker" : "Helmet"}: ${String(h.text ?? "").slice(0, 200)}`)
        .join("\n")
    : "";

  const messages: ChatMessage[] = [
    { role: "system", content: SYSTEM },
    {
      role: "user",
      content: [
        `Worker language: ${LANGUAGE_NAME[lang]}. Worker is at: ${location || "unknown"}.`,
        `Report in progress: ${pending}.`,
        asked ? `The helmet just asked the worker for the report's ${asked}; this is probably the answer.` : "",
        history ? `Recent conversation:\n${history}` : "",
        `Worker just said: "${text}"`,
        english ? `(English translation: "${english}")` : "",
      ]
        .filter(Boolean)
        .join("\n"),
    },
  ];

  try {
    const turn = await chatJson<AgentTurn>(messages, "helmet_turn", SCHEMA);
    return Response.json(turn);
  } catch (e) {
    const err = e instanceof SarvamError ? e : new SarvamError("The agent failed.", 502);
    return Response.json({ error: err.message }, { status: err.status });
  }
}
