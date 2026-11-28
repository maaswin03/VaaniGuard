"use client";

import dynamic from "next/dynamic";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import SensorSlider from "./SensorSlider";
import {
  classify,
  isLowSide,
  LEVEL_COLOR,
  LEVEL_LABEL,
  SENSOR_GROUPS,
  SENSORS,
  sensorsWith,
  worst,
  type Lang,
  type Level,
  type SensorDef,
  type SensorGroup,
  type SensorId,
} from "@/lib/sensors";
import {
  CHECKIN_SHORT,
  LANGS,
  PHRASES,
  warningCaption,
  type Caption,
} from "@/lib/i18n";
import { useHelmetLink, type HelmetLink } from "@/lib/helmetLink";
import {
  detectIntent,
  transcribe,
  useDeviceRecognizer,
  useHelmetVoice,
  useRecorder,
} from "@/lib/voice";
import {
  AUTO_SOS_RULES,
  autoSos,
  MISSED_AFTER_SEC,
  STILL_AFTER_SEC,
} from "@/lib/rules";
import { OFFLINE_SAVED, offlineAnswer } from "@/lib/agent/offline";
import HelmetTag from "./HelmetTag";
import HelmetIntro, { useHelmetIntro } from "./HelmetIntro";
import Select from "@/components/ui/Select";
import { intervalLabel, intervalOptions } from "@/lib/checkin";
import {
  answerFor,
  askFor,
  cleanDraft,
  EMPTY_DRAFT,
  groundDraft,
  isDifferentDefect,
  mergeDraft,
  missingFields,
  NOT_IN_SOP,
  NOT_LINKED,
  readBack,
  type ReportDraft,
  type ReportField,
} from "@/lib/agent/report";
import type { AgentTurn } from "@/app/api/agent/route";

const MAX_FOLLOW_UPS = 3;

type Duty =
  | "on-shift"
  | "standalone"
  | "connecting"
  | "error"
  | "unassigned"
  | "no-helmets"
  | "off-shift";

interface Draft {
  report: ReportDraft;
  asks: number;
  asked: ReportField | null;
  skipped: ReportField[];
  said: { local: string[]; en: string[] };
}

function normaliseLocation(v: string | null) {
  const m = v?.trim().match(/^([A-Za-z]{2,4})[-\s]?(\d{1,4})$/);
  return m ? `${m[1].toUpperCase()}-${m[2]}` : null;
}

// Speech-to-text sometimes hears "joint" as "giant" (and the Tamil spelling likewise). Neither belongs on a sewer site.
function fixSiteWords(t: { transcript: string; english: string }) {
  const fix = (v: string) =>
    v.replace(/\bgiants?\b/gi, "joint").replace(/ஜெயண்ட்|ஜெயின்ட்/g, "ஜாயிண்ட்");
  return { transcript: fix(t.transcript), english: fix(t.english) };
}

// The same text for every language slot (for lines that are already in the worker's language).
function both(text: string): Record<Lang, string> {
  return { ta: text, hi: text, kn: text, te: text };
}

const Helmet3D = dynamic(() => import("./Helmet3D"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center text-sm text-zinc-500">
      Loading helmet…
    </div>
  ),
});

interface LogEntry {
  id: number;
  time: string;
  text: string;
  level: Level;
}

type CheckinPhase = "counting" | "asking";

function now() {
  return new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function groupLevel(levels: Record<SensorId, Level>, group: SensorGroup) {
  return worst(
    ...SENSORS.filter((s) => s.group === group).map((s) => levels[s.id]),
  );
}

function levelsOf(sensors: SensorDef[], readings: Record<SensorId, number>) {
  return Object.fromEntries(
    sensors.map((s) => [s.id, classify(s, readings[s.id])]),
  ) as Record<SensorId, Level>;
}

export default function HelmetSimulator() {
  const [localLang, setLocalLang] = useState<Lang>("ta");
  const [helmetId, setHelmetId] = useState("HLM-07");
  const [readings, setReadings] = useState<Record<SensorId, number>>(
    () =>
      Object.fromEntries(SENSORS.map((s) => [s.id, s.initial])) as Record<
        SensorId,
        number
      >,
  );
  const [moving, setMoving] = useState(true);
  const [online, setOnline] = useState(true);
  const [processing, setProcessing] = useState(false);
  // A report in progress, with everything the worker said for it (kept on the report in their words and in English).
  // A report in progress: the fields so far, how many follow-ups were asked, which field the helmet is waiting for,
  // and everything the worker said for it (kept on the report in their words and in English).
  const [draft, setDraft] = useState<Draft | null>(null);
  const [headlamp, setHeadlamp] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [autoRotate, setAutoRotate] = useState(true);
  const [sos, setSos] = useState(false);
  const [caption, setCaption] = useState<Caption>(PHRASES.greeting);
  const [checkinInterval, setCheckinInterval] = useState(60);
  const [checkin, setCheckin] = useState<{
    phase: CheckinPhase;
    remaining: number;
    waiting: number;
  }>({
    phase: "counting",
    remaining: 60,
    waiting: 0,
  });
  const [log, setLog] = useState<LogEntry[]>([]);
  const logId = useRef(0);
  const voiceWarned = useRef(false);
  // Whether this server has Sarvam set up (null until known). Without it the helmet listens, answers and speaks on
  // the device, exactly as it does with no network.
  const [cloudVoice, setCloudVoice] = useState<boolean | null>(null);
  const voice = useHelmetVoice();
  const intro = useHelmetIntro();
  const recorder = useRecorder(() => void finishRecording());
  const device = useDeviceRecognizer(() => void finishRecording());
  const speaking = voice.speaking;
  const cloud = online && cloudVoice !== false;
  const listening = recorder.recording || device.listening;
  const stillSince = useRef<number | null>(null);
  // Automatic SOS fires once per episode: after it is cancelled or closed, it waits until no rule applies before arming again.
  const autoArmed = useRef(true);
  const ticks = useRef(0);
  const convo = useRef<{ who: "worker" | "helmet"; text: string }[]>([]);

  useEffect(() => {
    let live = true;
    fetch("/api/health")
      .then((r) => r.json() as Promise<{ voice?: boolean }>)
      .then((h) => {
        if (!live) return;
        const ok = h.voice !== false;
        setCloudVoice(ok);
        if (!ok) {
          addLog(
            "Sarvam isn't set up on this server: the helmet listens, answers and speaks on the device, as it does with no network",
            "warning",
          );
        }
      })
      .catch(() => live && setCloudVoice(null));
    return () => {
      live = false;
    };
  }, []);

  const link = useHelmetLink(
    helmetId,
    online,
    (line) => {
      speak({
        who: "supervisor",
        local: line.local ? both(line.local) : undefined,
        en: line.en,
      });
      addLog(`Supervisor: ${line.en}`);
    },
    () => {
      setSos(false);
      autoArmed.current = false;
      speak(PHRASES.sosClosed);
      addLog("Supervisor closed the SOS incident");
    },
    (label, message) =>
      addLog(`${label} couldn't be sent to Site Control: ${message}`, "danger"),
    (raised) => {
      // SOS raised from Site Control: sound the helmet alarm. The supervisor's spoken instruction follows.
      setSos(true);
      autoArmed.current = false;
      addLog(`SOS raised by Site Control: ${raised.trigger}`, "danger");
    },
  );
  const lang: Lang = link.worker?.lang ?? localLang;
  // Act as a helmet that exists: if the chosen one isn't registered (for example on a new, empty site),
  // switch to the first helmet a worker carries, or else the first in service.
  if (link.helmets.length && !link.helmets.some((h) => h.id === helmetId)) {
    setHelmetId((link.helmets.find((h) => h.holder) ?? link.helmets[0]).id);
  }
  // Adopt the site's check-in interval when the helmet links, and whenever the supervisor changes it.
  const siteInterval = link.settings?.checkin_interval_sec ?? null;
  const [adoptedInterval, setAdoptedInterval] = useState<number | null>(null);
  if (siteInterval !== null && siteInterval !== adoptedInterval) {
    setAdoptedInterval(siteInterval);
    setCheckinInterval(siteInterval);
    if (checkin.phase === "counting")
      setCheckin({ phase: "counting", remaining: siteInterval, waiting: 0 });
  }
  const locationId = link.worker?.location_id ?? "";
  // Whether this helmet is on duty. Check-ins, SOS, voice and alerts run only for a worker on shift
  // (or in standalone mode, when Site Control isn't set up at all).
  const duty: Duty =
    link.status === "off"
      ? "standalone"
      : link.status === "connecting"
        ? "connecting"
        : link.status === "error"
          ? "error"
          : link.status === "unassigned"
            ? link.helmets.length
              ? "unassigned"
              : "no-helmets"
            : link.worker?.location_id
              ? "on-shift"
              : "off-shift";
  const active = duty === "on-shift" || duty === "standalone";
  // Leaving duty (shift ended, helmet returned) ends any SOS on this helmet and resets the check-in.
  if (
    !active &&
    duty !== "connecting" &&
    (sos ||
      checkin.phase !== "counting" ||
      checkin.remaining !== checkinInterval)
  ) {
    if (sos) setSos(false);
    setCheckin({ phase: "counting", remaining: checkinInterval, waiting: 0 });
  }

  // The site's thresholds from Settings in Site Control (demo defaults until the helmet is linked).
  const sensors = sensorsWith(link.settings?.thresholds);
  const levels = levelsOf(sensors, readings);
  const gasLevel = groupLevel(levels, "gas");
  const envLevel = groupLevel(levels, "environment");
  const vitalsLevel = groupLevel(levels, "vitals");
  const checkinLevel: Level = checkin.phase === "asking" ? "warning" : "safe";
  const status: Level = sos
    ? "danger"
    : worst(gasLevel, envLevel, vitalsLevel, checkinLevel);
  const short = CHECKIN_SHORT[lang];

  function addLog(text: string, level: Level = "safe") {
    logId.current += 1;
    const entry = { id: logId.current, time: now(), text, level };
    setLog((l) => [entry, ...l].slice(0, 30));
  }

  // Shows the caption and says it on the helmet speaker (Sarvam voice online, the device voice offline).
  function speak(c: Caption) {
    setCaption(c);
    void voice.say(c.local?.[lang] ?? c.en, lang, cloud).then((source) => {
      if (cloud && source !== "sarvam" && !voiceWarned.current) {
        voiceWarned.current = true;
        addLog(
          `Sarvam voice unavailable, using the device voice. ${voice.lastError}`.trim(),
          "warning",
        );
      }
    });
  }

  function setReading(def: SensorDef, value: number) {
    const before = classify(def, readings[def.id]);
    const after = classify(def, value);
    const next = { ...readings, [def.id]: value };
    setReadings(next);
    if (
      after !== before &&
      after !== "safe" &&
      (before === "safe" || after === "danger")
    ) {
      const c = warningCaption(def, after, value);
      // A danger reading sends SOS at once (that line includes the warning); otherwise just warn.
      const sosNow = active && after === "danger" && !sos && autoArmed.current;
      if (!sosNow) speak(c);
      addLog(
        `${def.label} ${LEVEL_LABEL[after].toLowerCase()}: ${value} ${def.unit}`,
        after,
      );
      if (active)
        link.raiseAlert({
          level: after,
          kind: def.group === "vitals" ? "vitals" : "gas",
          title: `${def.label} ${isLowSide(def, value) ? "below" : "above"} ${after === "danger" ? "danger" : "warning"} level`,
          detail: `${value} ${def.unit}${locationId ? ` at ${locationId}` : ""}. The helmet warned the worker.`,
        });
      if (!sosNow) link.say("helmet", { local: c.local?.[lang], en: c.en });
      link.patchLive({ baseline: next, readings: next });
      if (sosNow) {
        autoArmed.current = false;
        raiseSos(
          `${def.label} at danger level (${value} ${def.unit})`,
          def,
          value,
        );
      }
    } else if (after !== before) {
      if (after === "safe")
        addLog(`${def.label} back to safe: ${value} ${def.unit}`);
      link.patchLive({ baseline: next, readings: next });
    }
  }

  const onTick = useEffectEvent(() => {
    ticks.current += 1;
    if (ticks.current % 2 === 0) link.publish(readings, moving);
    if (ticks.current % 15 === 0 && online) {
      link.patchLive({
        baseline: readings,
        readings,
        moving,
        online: true,
        lastSyncAt: Date.now(),
      });
      link.heartbeat();
    }

    // Off duty: no check-ins and no automatic SOS.
    if (!active) return;

    if (checkin.phase === "counting") {
      if (checkin.remaining <= 1) {
        setCheckin({ phase: "asking", remaining: 0, waiting: 0 });
        speak(PHRASES.checkinAsk);
        addLog(`Check-in asked: ${short.ask}`, "warning");
        link.say("helmet", {
          local: PHRASES.checkinAsk.local[lang],
          en: PHRASES.checkinAsk.en,
        });
      } else {
        setCheckin({ ...checkin, remaining: checkin.remaining - 1 });
      }
    } else {
      const waiting = checkin.waiting + 1;
      setCheckin({ ...checkin, waiting });
      if (waiting === MISSED_AFTER_SEC) {
        addLog(
          `No reply to check-in for ${MISSED_AFTER_SEC}s, asking again`,
          "warning",
        );
        link.raiseAlert({
          level: "warning",
          kind: "checkin",
          title: "Missed check-in",
          detail: `No reply to “${short.ask}” for ${MISSED_AFTER_SEC} s${locationId ? ` at ${locationId}` : ""}. The helmet asked again.`,
        });
        link.patchLive({ checkinMissed: true });
        if (!sos) {
          speak(PHRASES.checkinAskAgain);
          link.say("helmet", {
            local: PHRASES.checkinAskAgain.local[lang],
            en: PHRASES.checkinAskAgain.en,
          });
        }
      }
    }

    // Escalation rules run every second on the helmet, with or without a network.
    const stillFor =
      stillSince.current === null
        ? 0
        : (Date.now() - stillSince.current) / 1000;
    const rule = autoSos({
      levels,
      readings,
      checkinWaiting: checkin.phase === "asking" ? checkin.waiting : 0,
      stillFor,
    });
    if (!rule) autoArmed.current = true;
    else if (!sos && autoArmed.current) {
      autoArmed.current = false;
      raiseSos(
        rule.trigger,
        rule.sensor ? sensors.find((d) => d.id === rule.sensor) : undefined,
      );
    }
  });

  useEffect(() => {
    const id = setInterval(() => onTick(), 1000);
    return () => clearInterval(id);
  }, []);

  function respondCheckin(byVoice = false) {
    const wasAsking = checkin.phase === "asking";
    setCheckin({ phase: "counting", remaining: checkinInterval, waiting: 0 });
    if (wasAsking) {
      addLog(
        `Check-in answered${byVoice ? " by voice" : ""} after ${checkin.waiting}s`,
      );
      if (byVoice) {
        speak(PHRASES.checkinThanks);
      } else {
        setCaption(PHRASES.checkinReply);
        link.say("worker", {
          local: PHRASES.checkinReply.local[lang],
          en: PHRASES.checkinReply.en,
        });
      }
      link.patchLive({ checkinMissed: false, lastCheckinAt: Date.now() });
    }
  }

  // The interval is site-wide: changing it here saves it to Site Control Settings, which every helmet follows.
  function changeInterval(sec: number) {
    setCheckinInterval(sec);
    setAdoptedInterval(sec);
    setCheckin({ phase: "counting", remaining: sec, waiting: 0 });
    const shared = link.setCheckinInterval(sec);
    addLog(
      `Check-in every ${intervalLabel(sec)}${shared ? ", saved for the whole site" : " on this helmet only (not linked to Site Control)"}`,
    );
  }

  async function toggleMic() {
    if (recorder.recording || device.listening) return finishRecording();
    if (processing) return;
    if (!active) {
      setCaption({ who: "system", en: DUTY_TEXT[duty].title });
      return;
    }
    if (!cloud) {
      // No network (or no Sarvam on this server): listen on the helmet and answer from the built-in safety answers.
      if (!device.supported()) {
        speak(PHRASES.offlineMic);
        addLog(
          "No network and no on-device recogniser in this browser",
          "warning",
        );
        return;
      }
      voice.stop();
      try {
        device.start(lang);
        setCaption(online ? PHRASES.deviceListening : PHRASES.offlineListening);
      } catch (e) {
        setCaption({ who: "system", en: (e as Error).message });
      }
      return;
    }
    voice.stop();
    try {
      await recorder.start();
      setCaption(PHRASES.listening);
    } catch (e) {
      const denied = (e as DOMException).name === "NotAllowedError";
      setCaption({
        who: "system",
        en: denied
          ? "Microphone access was blocked. Allow it in the browser to talk to the helmet."
          : "No microphone was found.",
      });
    }
  }

  // Typed instead of spoken: the same path as a voice turn, for demos without a microphone.
  async function submitTyped(raw: string) {
    const text = raw.trim();
    if (!text || processing) return;
    if (!active) {
      setCaption({ who: "system", en: DUTY_TEXT[duty].title });
      return;
    }
    voice.stop();
    if (!cloud) return finishOffline(text, true);
    setCaption({ who: "worker", local: both(text), en: "(typed)" });
    addLog(`Worker typed: ${text}`);
    link.say("worker", { local: text, en: `${text} (typed)` });
    convo.current = [...convo.current, { who: "worker" as const, text }].slice(
      -8,
    );
    const intent = detectIntent({ transcript: text, english: text });
    if (intent === "sos" && !sos) return toggleSos();
    if (intent === "okay" && checkin.phase === "asking")
      return respondCheckin(true);
    setProcessing(true);
    try {
      await runAgent(text, text);
    } finally {
      setProcessing(false);
    }
  }

  async function finishRecording() {
    if (device.listening) return finishOffline(await device.stop());
    const rec = await recorder.stop();
    if (!rec) return;
    if (rec.silent) {
      addLog("Nothing heard: recording was silent", "warning");
      speak(PHRASES.didntCatch);
      return;
    }
    const audio = rec.audio;
    setProcessing(true);
    setCaption({ who: "system", en: "Transcribing…" });
    try {
      const t = fixSiteWords(await transcribe(audio, lang));
      if (!t.transcript) {
        speak(PHRASES.didntCatch);
        return;
      }
      const en = t.english || t.transcript;
      setCaption({
        who: "worker",
        local: both(t.transcript),
        en,
      });
      addLog(`Worker said: ${en}`);
      link.say("worker", { local: t.transcript, en });
      convo.current = [
        ...convo.current,
        { who: "worker" as const, text: t.transcript },
      ].slice(-8);
      // Safety-critical intents are handled on the helmet itself, instantly and without the network.
      const intent = detectIntent(t);
      if (intent === "sos" && !sos) return toggleSos();
      if (intent === "okay" && checkin.phase === "asking")
        return respondCheckin(true);
      await runAgent(t.transcript, en);
    } catch (e) {
      setCaption({ who: "system", en: (e as Error).message });
      addLog(`Voice error: ${(e as Error).message}`, "warning");
    } finally {
      setProcessing(false);
    }
  }

  // Offline turn: SOS and check-in words first, then the helmet's own safety answers, else queue it for the supervisor.
  function finishOffline(text: string, typed = false) {
    if (!text) {
      speak(PHRASES.didntCatch);
      return;
    }
    const how = typed
      ? "typed"
      : online
        ? "heard on the helmet"
        : "heard on the helmet, offline";
    setCaption({ who: "worker", local: both(text), en: `(${how})` });
    addLog(`Worker said (${how}): ${text}`);
    link.say("worker", { local: text, en: `${text} (${how})` });
    const intent = detectIntent({ transcript: text, english: "" });
    if (intent === "sos" && !sos) return toggleSos();
    if (intent === "okay" && checkin.phase === "asking")
      return respondCheckin(true);
    const a = offlineAnswer(text);
    if (!a) {
      addLog(
        "No built-in answer; message queued for the supervisor",
        "warning",
      );
      helmetSays(OFFLINE_SAVED[lang], OFFLINE_SAVED.en);
      return;
    }
    if (a.urgent) {
      link.raiseAlert({
        level: "danger",
        kind: "incident",
        title: "Urgent voice message",
        detail: `${text} (heard offline, topic: ${a.topic})${locationId ? ` at ${locationId}` : ""}`,
      });
      addLog("Urgent message queued for the supervisor", "danger");
    }
    addLog(`Answered offline from the safety document, section ${a.section}`);
    speak({ who: "saathi", local: both(a.text[lang]), en: a.text.en });
    link.say("helmet", {
      local: a.text[lang],
      en: `${a.text.en} (SOP ${a.section}, offline answer)`,
    });
  }

  function helmetSays(local: string, en: string) {
    speak({ who: "saathi", local: both(local), en });
    link.say("helmet", { local, en });
    convo.current = [
      ...convo.current,
      { who: "helmet" as const, text: local },
    ].slice(-8);
  }

  // Saves a report (complete, or as far as it got) and reads it back to the worker.
  function finishReport(d: Draft) {
    const loc = normaliseLocation(d.report.location) || locationId || "unknown";
    setDraft(null);
    if (link.status !== "linked") {
      addLog(
        "Report not sent: this helmet isn't assigned to a worker in Site Control",
        "warning",
      );
      helmetSays(NOT_LINKED[lang], NOT_LINKED.en);
      return;
    }
    const s = link.saveReport({
      location: loc,
      report: d.report,
      saidLocal: d.said.local.join(" · "),
      saidEn: d.said.en.join(" · "),
      lang,
    });
    addLog(`Report saved: ${loc}, ${s}`);
    const rb = readBack(d.report, loc);
    helmetSays(rb[lang], rb.en);
  }

  // Continues a report: asks for the next missing field (up to MAX_FOLLOW_UPS times), or saves it.
  function continueReport(d: Draft) {
    const missing = missingFields(d.report, d.skipped);
    if (missing.length && d.asks < MAX_FOLLOW_UPS) {
      const field = missing[0];
      setDraft({ ...d, asks: d.asks + 1, asked: field });
      const q = askFor(field);
      addLog(`Report in progress, asking for ${field}`);
      helmetSays(q[lang], q.en);
      return;
    }
    finishReport(d);
  }

  function withWords(
    d: Draft | null,
    text: string,
    english: string,
  ): Draft["said"] {
    return {
      local: [...(d?.said.local ?? []), text],
      en: [...(d?.said.en ?? []), english || text],
    };
  }

  async function runAgent(text: string, english: string) {
    // A reply to the helmet's own follow-up question is read on the helmet: fast, free and never lost.
    if (draft?.asked) {
      const answer = answerFor(draft.asked, text, english);
      if (answer === "skip") {
        addLog(`Worker doesn't know the ${draft.asked}; not asking again`);
        continueReport({
          ...draft,
          skipped: [...draft.skipped, draft.asked],
          said: withWords(draft, text, english),
        });
        return;
      }
      if (answer) {
        addLog(`Answer for ${draft.asked}: ${Object.values(answer)[0]}`);
        continueReport({
          ...draft,
          report: cleanDraft(mergeDraft(draft.report, answer)),
          said: withWords(draft, text, english),
        });
        return;
      }
    }

    setCaption({ who: "system", en: "Thinking…" });
    let turn: AgentTurn;
    try {
      const res = await fetch("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text,
          english,
          lang,
          location: locationId,
          pending: draft?.report ?? null,
          asked: draft?.asked ?? null,
          history: convo.current.slice(-6),
        }),
      });
      const body = (await res.json()) as AgentTurn & { error?: string };
      if (!res.ok) throw new Error(body.error ?? "The agent failed.");
      turn = body;
    } catch (e) {
      // Without the agent, the words still reach the supervisor (they're in the conversation), and a report in progress is kept.
      addLog(`Agent unavailable: ${(e as Error).message}`, "warning");
      speak(PHRASES.sentToSupervisor);
      return;
    }

    if (turn.urgent) {
      link.raiseAlert({
        level: "danger",
        kind: "incident",
        title: "Urgent voice message",
        detail: `${english || text}${locationId ? ` (at ${locationId})` : ""}`,
      });
      addLog("Urgent message flagged to the supervisor", "danger");
    }

    if (turn.intent === "report") {
      const heard = cleanDraft(
        groundDraft(
          mergeDraft(EMPTY_DRAFT, turn.report),
          text,
          english,
          draft?.asked ?? null,
        ),
      );
      // Nothing about a defect or a joint, and no report open: not a report (for example a stray "no").
      if (!draft && !heard.defect && !heard.joint) {
        addLog("Heard no defect to report", "warning");
        helmetSays(PHRASES.didntCatch.local[lang], PHRASES.didntCatch.en);
        return;
      }
      // A different joint or location means a new defect: save the one in progress first, then start the new one.
      if (draft && isDifferentDefect(draft.report, heard)) {
        addLog("New defect described: saving the report in progress first");
        finishReport(draft);
        continueReport({
          report: heard,
          asks: 0,
          asked: null,
          skipped: [],
          said: withWords(null, text, english),
        });
        return;
      }
      continueReport({
        report: cleanDraft(mergeDraft(draft?.report ?? EMPTY_DRAFT, heard)),
        asks: draft?.asks ?? 0,
        asked: null,
        skipped: draft?.skipped ?? [],
        said: withWords(draft, text, english),
      });
      return;
    }

    if (turn.intent === "question") {
      // A safety question in the middle of a report is answered, and the report stays open.
      if (!turn.sop_section) {
        addLog(
          "Question not covered by the safety document; passed to supervisor",
          "warning",
        );
        helmetSays(NOT_IN_SOP[lang], NOT_IN_SOP.en);
        return;
      }
      addLog(`Answered from the safety document, section ${turn.sop_section}`);
      speak({
        who: "saathi",
        local: both(turn.reply_local),
        en: turn.reply_en,
      });
      link.say("helmet", {
        local: turn.reply_local,
        en: `${turn.reply_en} (SOP ${turn.sop_section})`,
      });
      convo.current = [
        ...convo.current,
        { who: "helmet" as const, text: turn.reply_local },
      ].slice(-8);
      return;
    }

    // Anything else ends a report in progress: save what was given rather than lose it.
    if (draft) finishReport(draft);
    if (turn.intent === "message") {
      if (!draft)
        helmetSays(
          PHRASES.sentToSupervisor.local[lang],
          PHRASES.sentToSupervisor.en,
        );
      return;
    }
    if (!draft) helmetSays(turn.reply_local, turn.reply_en);
  }

  function toggleSos() {
    if (sos) {
      setSos(false);
      autoArmed.current = false;
      addLog("SOS cancelled by worker");
      setCaption({ who: "system", en: "SOS cancelled." });
      link.setSos(null);
      link.raiseAlert({
        level: "info",
        kind: "sos",
        title: "SOS cancelled by worker",
        detail: "The worker cancelled the SOS from the helmet.",
      });
      return;
    }
    setSos(true);
    addLog("SOS raised by worker", "danger");
    speak(PHRASES.sos);
    link.setSos(
      { at: Date.now(), trigger: "SOS raised by the worker" },
      "worker",
    );
    link.raiseAlert({
      level: "danger",
      kind: "sos",
      title: "SOS raised by worker",
      detail: `The worker raised SOS${locationId ? ` at ${locationId}` : ""}. Helmet alarm is sounding.`,
    });
    link.say("helmet", { local: PHRASES.sos.local[lang], en: PHRASES.sos.en });
  }

  // Automatic SOS from the escalation rules. A danger reading also says which gas, before the SOS line.
  function raiseSos(
    trigger: string,
    dangerSensor?: SensorDef,
    dangerValue?: number,
  ) {
    setSos(true);
    addLog(`Automatic SOS: ${trigger}`, "danger");
    const warn = dangerSensor
      ? warningCaption(
          dangerSensor,
          "danger",
          dangerValue ?? readings[dangerSensor.id],
        )
      : null;
    const c: Caption = {
      who: "saathi",
      local: Object.fromEntries(
        LANGS.map(({ id }) => [
          id,
          [warn?.local?.[id], PHRASES.autoSos.local[id]]
            .filter(Boolean)
            .join(" "),
        ]),
      ) as Record<Lang, string>,
      en: [warn?.en, PHRASES.autoSos.en].filter(Boolean).join(" "),
    };
    speak(c);
    link.setSos(
      { at: Date.now(), trigger: `Automatic: ${trigger}` },
      "automatic",
    );
    link.raiseAlert({
      level: "danger",
      kind: "sos",
      title: "Automatic SOS",
      detail: `${trigger}${locationId ? ` at ${locationId}` : ""}. Helmet alarm is sounding.`,
    });
    link.say("helmet", { local: c.local?.[lang], en: c.en });
  }

  function toggleNetwork() {
    const next = !online;
    setOnline(next);
    addLog(
      next
        ? `Network restored${link.queued ? `, syncing ${link.queued} queued events` : ""}`
        : "Network lost: local safety mode",
      next ? "safe" : "warning",
    );
  }

  function changeLang(next: Lang) {
    if (link.worker) link.setLang(next);
    else setLocalLang(next);
    addLog(`Helmet language set to ${LANGS.find((l) => l.id === next)?.name}`);
  }

  return (
    <div className="flex h-dvh flex-col bg-[#07090c] text-zinc-200">
      {intro.open && <HelmetIntro onClose={intro.close} />}
      <Header
        online={online}
        onToggleNetwork={toggleNetwork}
        status={status}
        lang={lang}
        onLangChange={changeLang}
        link={link}
        helmetId={helmetId}
        onHelmetChange={setHelmetId}
        onAbout={intro.show}
      />

      <main className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_400px]">
        <section className="relative min-h-[520px] overflow-hidden border-white/5 lg:border-r">
          <div className="vg-stage absolute inset-0" />
          <div className="absolute inset-0">
            <Helmet3D
              status={status}
              gasLevel={gasLevel}
              envLevel={envLevel}
              vitalsLevel={vitalsLevel}
              readings={readings}
              levels={levels}
              listening={listening}
              speaking={speaking}
              sos={sos}
              headlamp={headlamp}
              showLabels={showLabels}
              autoRotate={autoRotate}
            />
          </div>

          <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-4">
            {active ? (
              <StatusBadge status={status} sos={sos} />
            ) : (
              <OffDutyBadge duty={duty} />
            )}
            <div className="pointer-events-auto flex flex-wrap justify-end gap-1.5">
              <Toggle
                on={headlamp}
                onClick={() => setHeadlamp((v) => !v)}
                label="Headlamp"
              />
              <Toggle
                on={showLabels}
                onClick={() => setShowLabels((v) => !v)}
                label="Part labels"
              />
              <Toggle
                on={autoRotate}
                onClick={() => setAutoRotate((v) => !v)}
                label="Auto-rotate"
              />
            </div>
          </div>

          {!online && (
            <div className="absolute left-4 top-[88px] max-w-xs rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs text-amber-200 backdrop-blur">
              Offline: warnings, check-ins, automatic SOS and safety answers
              keep running on the helmet. Events queue until the link returns
              {link.queued > 0 && ` (${link.queued} queued)`}.
            </div>
          )}

          <div className="absolute inset-x-0 bottom-0 p-4">
            <VoiceBar
              caption={caption}
              lang={lang}
              speaking={speaking}
              listening={listening}
              processing={processing}
              onTestSpeaker={() => speak(PHRASES.greeting)}
              onMic={() => void toggleMic()}
              onType={(t) => void submitTyped(t)}
            />
          </div>
        </section>

        <aside className="min-h-0 space-y-3 overflow-y-auto p-4">
          {!active && (
            <Card title="Not on duty">
              <DutyPanel
                duty={duty}
                helmetId={helmetId}
                workerId={link.worker?.id}
                workerName={link.worker?.name}
                error={link.error}
              />
            </Card>
          )}
          <Card
            title="Sensors"
            right={
              <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] uppercase tracking-wider text-zinc-400">
                Simulated
              </span>
            }
          >
            <div className="space-y-5">
              {SENSOR_GROUPS.map((g) => {
                const gl = groupLevel(levels, g.id);
                return (
                  <div key={g.id} className="space-y-3">
                    <div className="flex items-center justify-between border-b border-white/5 pb-1.5">
                      <div className="flex items-center gap-2">
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{ background: LEVEL_COLOR[gl] }}
                        />
                        <span className="text-xs font-semibold text-zinc-200">
                          {g.title}
                        </span>
                      </div>
                      <span className="text-[10px] text-zinc-500">
                        {g.source}
                      </span>
                    </div>
                    {sensors
                      .filter((s) => s.group === g.id)
                      .map((def) => (
                        <SensorSlider
                          key={def.id}
                          def={def}
                          value={readings[def.id]}
                          onChange={(v) => setReading(def, v)}
                        />
                      ))}
                    {g.id === "vitals" && (
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="text-sm font-semibold text-zinc-100">
                            Movement
                          </div>
                          <div className="text-[11px] text-zinc-500">
                            Still for {STILL_AFTER_SEC} s counts as no movement
                          </div>
                        </div>
                        <Segmented
                          value={moving ? "moving" : "still"}
                          options={[
                            { value: "moving", label: "Moving" },
                            { value: "still", label: "Still" },
                          ]}
                          onChange={(v) => {
                            setMoving(v === "moving");
                            stillSince.current =
                              v === "moving" ? null : Date.now();
                            link.patchLive({ moving: v === "moving" });
                            addLog(
                              v === "moving"
                                ? "Movement detected"
                                : "No movement",
                              v === "moving" ? "safe" : "warning",
                            );
                          }}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
              <p className="text-[10px] leading-relaxed text-zinc-600">
                Thresholds are demo defaults, not certified limits. Gas
                detection stays with the site&apos;s certified monitor, and
                vitals are for awareness, not diagnosis.
              </p>
            </div>
          </Card>

          {active && (
            <Card title="Check-in">
              <CheckinPanel
                phase={checkin.phase}
                remaining={checkin.remaining}
                waiting={checkin.waiting}
                interval={checkinInterval}
                ask={short.ask}
                reply={short.reply}
                onRespond={() => respondCheckin()}
                onIntervalChange={changeInterval}
              />
            </Card>
          )}

          {active && (
            <Card title="Emergency">
              <SosPanel active={sos} onToggle={toggleSos} />
            </Card>
          )}

          <Card title="Helmet tag">
            <HelmetTag helmetId={helmetId} />
          </Card>

          <Card title="Session log">
            {log.length === 0 ? (
              <p className="text-xs text-zinc-600">
                Events from this helmet will show here.
              </p>
            ) : (
              <ul className="space-y-1.5">
                {log.map((e) => (
                  <li key={e.id} className="flex items-start gap-2 text-xs">
                    <span
                      className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full"
                      style={{ background: LEVEL_COLOR[e.level] }}
                    />
                    <span className="font-mono text-[10px] text-zinc-600">
                      {e.time}
                    </span>
                    <span className="text-zinc-300">{e.text}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </aside>
      </main>
    </div>
  );
}

function Header({
  online,
  onToggleNetwork,
  status,
  lang,
  onLangChange,
  link,
  helmetId,
  onHelmetChange,
  onAbout,
}: {
  online: boolean;
  onToggleNetwork: () => void;
  status: Level;
  lang: Lang;
  onLangChange: (l: Lang) => void;
  link: HelmetLink;
  helmetId: string;
  onHelmetChange: (id: string) => void;
  onAbout: () => void;
}) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/5 bg-black/40 px-4 py-2.5">
      <div className="flex items-center gap-3">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#f2b705] text-sm font-black text-black">
          V
        </div>
        <div>
          <div className="text-sm font-semibold text-zinc-100">
            VaaniGuard Saathi{" "}
            <span className="font-normal text-zinc-500">
              · Helmet simulator
            </span>
          </div>
          <div className="text-[11px] text-zinc-500">
            Stands in for the helmet hardware. Sends the same events a real
            helmet would.
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-[11px]">
        <Chip>
          <span
            className="h-1.5 w-1.5 rounded-full"
            style={{ background: LEVEL_COLOR[status] }}
          />
          {link.helmets.length > 0 ? (
            <Select
              aria-label="Helmet"
              variant="chip"
              value={helmetId}
              onChange={onHelmetChange}
              options={link.helmets.map((h) => ({
                value: h.id,
                label: h.id,
                text: h.holder ? `${h.id} · ${h.holder}` : h.id,
                hint: h.holder ?? "Not assigned to a worker",
              }))}
            />
          ) : (
            <span className="text-zinc-400">
              {link.status === "connecting"
                ? "Connecting…"
                : "No helmet registered in Site Control"}
            </span>
          )}
        </Chip>
        <LinkChip link={link} online={online} />
        <button
          type="button"
          onClick={onAbout}
          className="rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1 text-zinc-400 hover:text-zinc-100"
        >
          About this simulator
        </button>
        <div className="flex items-center gap-1.5">
          <span className="text-zinc-500">Language</span>
          <Segmented
            value={lang}
            options={LANGS.map((l) => ({ value: l.id, label: l.label }))}
            onChange={(v) => onLangChange(v as Lang)}
          />
        </div>
        <button
          type="button"
          onClick={onToggleNetwork}
          className={`flex items-center gap-2 rounded-full border px-3 py-1 font-medium transition-colors ${
            online
              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
              : "border-amber-500/50 bg-amber-500/15 text-amber-300"
          }`}
          aria-pressed={!online}
        >
          <SignalIcon online={online} />
          {online ? "Network: online" : "Network: offline"}
        </button>
      </div>
    </header>
  );
}

function LinkChip({ link, online }: { link: HelmetLink; online: boolean }) {
  const [label, cls] =
    link.status === "off"
      ? ["Site Control: not set up", "text-zinc-500"]
      : link.status === "error"
        ? ["Site Control: error", "text-red-300"]
        : link.status === "linked" && online
          ? ["Live to Site Control", "text-emerald-300"]
          : link.status === "linked"
            ? [`Offline · ${link.queued} queued`, "text-amber-300"]
            : link.status === "unassigned"
              ? ["Not assigned in Site Control", "text-amber-300"]
              : ["Connecting…", "text-zinc-400"];
  return (
    <span
      title={link.error || undefined}
      className={`rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1 ${cls}`}
    >
      {label}
    </span>
  );
}

function Chip({ children }: { children: React.ReactNode }) {
  return (
    <span className="flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1 text-zinc-400">
      {children}
    </span>
  );
}

const DUTY_TEXT: Record<Duty, { badge: string; title: string; text: string }> =
  {
    "on-shift": { badge: "", title: "", text: "" },
    standalone: { badge: "", title: "", text: "" },
    connecting: {
      badge: "Connecting",
      title: "Connecting to Site Control…",
      text: "Finding out who carries this helmet.",
    },
    error: {
      badge: "No connection",
      title: "Can't reach Site Control",
      text: "Check the network and the Supabase settings. Check-ins and SOS start once the helmet knows its worker.",
    },
    "no-helmets": {
      badge: "Not registered",
      title: "No helmet is registered yet",
      text: "Register a helmet in Site Control, give it to a worker and start their shift. This simulator then becomes that helmet.",
    },
    unassigned: {
      badge: "Not assigned",
      title: "This helmet isn't assigned to a worker",
      text: "Give it to a worker in Site Control (scan its tag below, or use Workers → Helmet), then start their shift. Check-ins, SOS and voice start then.",
    },
    "off-shift": {
      badge: "Off shift",
      title: "The worker is off shift",
      text: "Assign them to a location in Site Control to start the shift. Check-ins, SOS and voice reports start then.",
    },
  };

function OffDutyBadge({ duty }: { duty: Duty }) {
  return (
    <div className="flex items-center gap-2.5 rounded-xl border border-white/15 bg-white/[0.04] px-3 py-2 backdrop-blur">
      <span className="h-2.5 w-2.5 rounded-full bg-zinc-500" />
      <div>
        <div className="text-[10px] uppercase tracking-widest text-zinc-400">
          Helmet status
        </div>
        <div className="text-sm font-semibold text-zinc-300">
          {DUTY_TEXT[duty].badge}
        </div>
      </div>
    </div>
  );
}

// Shown instead of the check-in and SOS controls while the helmet isn't on a worker's shift.
function DutyPanel({
  duty,
  helmetId,
  workerId,
  workerName,
  error,
}: {
  duty: Duty;
  helmetId: string;
  workerId?: string;
  workerName?: string;
  error: string;
}) {
  const t = DUTY_TEXT[duty];
  const link =
    duty === "unassigned"
      ? {
          href: `/supervisor/helmets?scan=${encodeURIComponent(helmetId)}`,
          label: `Assign ${helmetId} in Site Control`,
        }
      : duty === "off-shift" && workerId
        ? {
            href: `/supervisor/workers/${workerId}`,
            label: `Start ${workerName ?? "the worker"}'s shift`,
          }
        : duty === "no-helmets"
          ? { href: "/supervisor/helmets", label: "Register a helmet" }
          : null;
  return (
    <div className="space-y-3">
      <div>
        <p className="text-sm font-semibold text-zinc-100">
          {duty === "off-shift" && workerName
            ? `${workerName} is off shift`
            : t.title}
        </p>
        <p className="mt-1 text-xs leading-relaxed text-zinc-400">{t.text}</p>
        {duty === "error" && error && (
          <p className="mt-1 text-xs text-red-400">{error}</p>
        )}
      </div>
      {link && (
        <a
          href={link.href}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#f2b705] px-3 py-1.5 text-xs font-semibold text-black hover:bg-[#ffc81a]"
        >
          {link.label} →
        </a>
      )}
      <p className="text-[11px] text-zinc-600">
        The sensors below still move, but nothing is sent to Site Control until
        the shift starts.
      </p>
    </div>
  );
}

function StatusBadge({ status, sos }: { status: Level; sos: boolean }) {
  const color = LEVEL_COLOR[status];
  return (
    <div
      className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 backdrop-blur ${sos ? "animate-pulse" : ""}`}
      style={{ borderColor: `${color}66`, background: `${color}14` }}
    >
      <span className="relative flex h-2.5 w-2.5">
        <span
          className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-60"
          style={{ background: color }}
        />
        <span
          className="relative inline-flex h-2.5 w-2.5 rounded-full"
          style={{ background: color }}
        />
      </span>
      <div>
        <div className="text-[10px] uppercase tracking-widest text-zinc-400">
          Helmet status
        </div>
        <div className="text-sm font-semibold" style={{ color }}>
          {sos ? "SOS active" : LEVEL_LABEL[status]}
        </div>
      </div>
    </div>
  );
}

function Toggle({
  on,
  onClick,
  label,
}: {
  on: boolean;
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`rounded-full border px-2.5 py-1 text-[11px] backdrop-blur transition-colors ${
        on
          ? "border-white/20 bg-white/10 text-zinc-100"
          : "border-white/10 bg-black/40 text-zinc-500"
      }`}
    >
      {label}
    </button>
  );
}

function VoiceBar({
  caption,
  lang,
  speaking,
  listening,
  processing,
  onTestSpeaker,
  onMic,
  onType,
}: {
  caption: Caption;
  lang: Lang;
  speaking: boolean;
  listening: boolean;
  processing: boolean;
  onTestSpeaker: () => void;
  onMic: () => void;
  onType: (text: string) => void;
}) {
  const local = caption.local?.[lang];
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState("");

  return (
    <div className="mx-auto flex max-w-3xl items-center gap-3 rounded-2xl border border-white/10 bg-black/65 py-2 pl-2 pr-2 backdrop-blur-md">
      <button
        type="button"
        onClick={onTestSpeaker}
        aria-label="Test speaker"
        title="Test speaker"
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition-colors ${
          speaking
            ? "border-cyan-400/60 bg-cyan-400/15 text-cyan-300"
            : "border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10"
        }`}
      >
        <SpeakerIcon />
      </button>

      {typing ? (
        <form
          className="min-w-0 flex-1"
          onSubmit={(e) => {
            e.preventDefault();
            if (!text.trim()) return;
            onType(text);
            setText("");
          }}
        >
          <input
            autoFocus
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && setTyping(false)}
            disabled={processing}
            lang={lang}
            aria-label="Type what the worker says"
            placeholder="Type what the worker says, then Enter. Example: joint 2 crack, leak"
            className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-[#f2b705]/60 focus:outline-none"
          />
        </form>
      ) : (
        <div className="min-w-0 flex-1">
          {local && (
            <p
              lang={lang}
              className="truncate text-base leading-snug text-zinc-50"
            >
              {local}
            </p>
          )}
          <p
            className={
              local ? "truncate text-xs text-zinc-400" : "text-sm text-zinc-300"
            }
          >
            {caption.en}
          </p>
        </div>
      )}

      <button
        type="button"
        onClick={() => setTyping((v) => !v)}
        aria-pressed={typing}
        aria-label={typing ? "Show captions" : "Type instead of speaking"}
        title={typing ? "Show captions" : "Type instead of speaking"}
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border text-xs font-semibold transition-colors ${
          typing
            ? "border-[#f2b705]/60 bg-[#f2b705]/15 text-[#f2b705]"
            : "border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10"
        }`}
      >
        Aa
      </button>

      <div className="hidden w-[84px] shrink-0 justify-end text-[10px] uppercase tracking-widest sm:flex">
        {listening ? (
          <Waveform color="#f59e0b" label="Listening" />
        ) : processing ? (
          <Waveform color="#a1a1aa" label="Working" />
        ) : speaking ? (
          <Waveform color="#22d3ee" label="Speaking" />
        ) : null}
      </div>
      <MicButton
        listening={listening}
        busy={processing}
        onClick={onMic}
        lang={lang}
      />
    </div>
  );
}

function Waveform({ color, label }: { color: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5" style={{ color }}>
      <span className="flex h-3 items-end gap-[2px]" aria-hidden>
        {[0, 1, 2, 3, 4].map((i) => (
          <span
            key={i}
            className="vg-bar w-[3px] rounded-sm"
            style={{ background: color, animationDelay: `${i * 0.12}s` }}
          />
        ))}
      </span>
      {label}
    </span>
  );
}

function MicButton({
  listening,
  busy,
  onClick,
  lang,
}: {
  listening: boolean;
  busy: boolean;
  onClick: () => void;
  lang: Lang;
}) {
  const langName = LANGS.find((l) => l.id === lang)?.name;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      aria-pressed={listening}
      aria-label={listening ? "Stop listening" : "Start talking"}
      title={listening ? "Tap to stop" : `Tap to talk (${langName} + English)`}
      className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition-colors ${
        listening
          ? "border-amber-400/60 bg-amber-400/15 text-amber-300"
          : "border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10"
      }`}
    >
      {listening && (
        <span className="absolute inset-0 animate-ping rounded-full bg-amber-400/20" />
      )}
      <MicIcon />
    </button>
  );
}

function CheckinPanel({
  phase,
  remaining,
  waiting,
  interval,
  ask,
  reply,
  onRespond,
  onIntervalChange,
}: {
  phase: CheckinPhase;
  remaining: number;
  waiting: number;
  interval: number;
  ask: string;
  reply: string;
  onRespond: () => void;
  onIntervalChange: (s: number) => void;
}) {
  const asking = phase === "asking";
  const r = 30;
  const c = 2 * Math.PI * r;
  const progress = asking ? 1 : remaining / interval;
  const color = asking ? LEVEL_COLOR.warning : "#22d3ee";

  return (
    <div className="flex items-center gap-4">
      <div className="relative h-[76px] w-[76px] shrink-0">
        <svg viewBox="0 0 76 76" className="h-full w-full -rotate-90">
          <circle
            cx="38"
            cy="38"
            r={r}
            fill="none"
            stroke="#27272a"
            strokeWidth="6"
          />
          <circle
            cx="38"
            cy="38"
            r={r}
            fill="none"
            stroke={color}
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={c * (1 - progress)}
            className="transition-[stroke-dashoffset] duration-1000 ease-linear"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span
            className="font-mono text-sm font-semibold leading-none tabular-nums"
            style={{ color: asking ? color : undefined }}
          >
            {asking ? `${waiting}s` : `${remaining}s`}
          </span>
          <span className="mt-0.5 text-[7px] uppercase tracking-wider text-zinc-500">
            {asking ? "no reply" : "next"}
          </span>
        </div>
      </div>
      <div className="min-w-0 flex-1 space-y-2">
        <p className="text-xs text-zinc-400">
          {asking ? (
            <>
              Helmet asked <span className="text-amber-300">“{ask}”</span> and
              is waiting for a reply.
            </>
          ) : (
            <>
              Helmet asks <span className="text-zinc-200">“{ask}”</span> at each
              interval. Silence escalates.
            </>
          )}
        </p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onRespond}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              asking
                ? "animate-pulse bg-amber-400 text-black"
                : "bg-white/10 text-zinc-200 hover:bg-white/15"
            }`}
          >
            Reply “{reply}”
          </button>
          <div className="w-32">
            <Select
              aria-label="Check-in interval"
              variant="compact"
              value={String(interval)}
              onChange={(v) => onIntervalChange(Number(v))}
              options={intervalOptions(interval).map((sec) => ({
                value: String(sec),
                label: `Every ${intervalLabel(sec)}`,
              }))}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function SosPanel({
  active,
  onToggle,
}: {
  active: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="flex items-center gap-4">
      <button
        type="button"
        onClick={onToggle}
        aria-pressed={active}
        className={`relative flex h-[76px] w-[76px] shrink-0 items-center justify-center rounded-full border-4 text-lg font-black tracking-wider transition-colors ${
          active
            ? "border-red-300 bg-red-600 text-white shadow-[0_0_40px_rgba(239,68,68,0.6)]"
            : "border-red-900 bg-red-700/90 text-red-50 hover:bg-red-600"
        }`}
      >
        {active && (
          <span className="absolute inset-0 animate-ping rounded-full bg-red-500/40" />
        )}
        <span className="relative">SOS</span>
      </button>
      <div className="min-w-0 flex-1 space-y-2">
        {active ? (
          <>
            <p className="text-sm font-semibold text-red-300">SOS active</p>
            <p className="text-xs text-zinc-400">
              Local alarm sounding. Site Control has the SOS, location, readings
              and recent conversation.
            </p>
            <button
              type="button"
              onClick={onToggle}
              className="rounded-lg bg-white/10 px-3 py-1.5 text-xs text-zinc-200 hover:bg-white/15"
            >
              Cancel SOS
            </button>
          </>
        ) : (
          <div className="space-y-1.5 text-xs text-zinc-400">
            <p>
              Press, or say <span className="text-zinc-200">“SOS”</span>. The
              helmet also sends it on its own when:
            </p>
            <ul className="list-disc space-y-0.5 pl-4 text-[11px] text-zinc-500">
              {AUTO_SOS_RULES.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}

function Segmented({
  value,
  options,
  onChange,
}: {
  value: string;
  options: { value: string; label: string }[];
  onChange: (v: string) => void;
}) {
  return (
    <div className="inline-flex rounded-lg border border-white/10 bg-black/40 p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          aria-pressed={o.value === value}
          className={`whitespace-nowrap rounded-md px-2.5 py-1 text-[11px] transition-colors ${
            o.value === value
              ? "bg-white/15 text-zinc-100"
              : "text-zinc-500 hover:text-zinc-300"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Card({
  title,
  right,
  children,
}: {
  title: string;
  right?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-[11px] font-semibold uppercase tracking-widest text-zinc-400">
          {title}
        </h2>
        {right}
      </div>
      {children}
    </section>
  );
}

function MicIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <rect x="9" y="2" width="6" height="12" rx="3" />
      <path d="M5 10a7 7 0 0 0 14 0" />
      <path d="M12 17v5" />
    </svg>
  );
}

function SpeakerIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M11 5 6 9H2v6h4l5 4V5z" />
      <path d="M15.5 8.5a5 5 0 0 1 0 7" />
      <path d="M19 5a10 10 0 0 1 0 14" />
    </svg>
  );
}

function SignalIcon({ online }: { online: boolean }) {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      aria-hidden
    >
      <path d="M4 20v-2" />
      <path d="M9 20v-6" opacity={online ? 1 : 0.3} />
      <path d="M14 20v-10" opacity={online ? 1 : 0.3} />
      <path d="M19 20V6" opacity={online ? 1 : 0.3} />
      {!online && <path d="M3 3l18 18" />}
    </svg>
  );
}
