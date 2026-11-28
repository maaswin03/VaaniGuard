"use client";

import { useEffect, useRef, useState } from "react";
import type { Lang } from "./sensors";

export const MAX_RECORDING_MS = 25_000;

export interface Transcription {
  transcript: string;
  english: string;
}

export async function transcribe(audio: Blob, lang: Lang): Promise<Transcription> {
  const form = new FormData();
  form.append("audio", audio, audio.type.includes("mp4") ? "speech.m4a" : "speech.webm");
  form.append("lang", lang);
  const res = await fetch("/api/voice/stt", { method: "POST", body: form });
  const body = (await res.json().catch(() => ({}))) as Partial<Transcription> & { error?: string };
  if (!res.ok) throw new Error(body.error ?? "Speech-to-text failed.");
  return { transcript: body.transcript ?? "", english: body.english ?? "" };
}

// Loudest moment below this RMS level counts as silence. Speech-to-text models invent words for silence
// (Sarvam hears "ஆமாம்", "yes"), which must never answer a check-in or reach a worker, so silent clips are dropped.
const SPEECH_RMS = 0.01;

export interface Recording {
  audio: Blob;
  silent: boolean;
}

// Push-to-talk recorder for the helmet mic and the supervisor's voice reply.
export function useRecorder(onAutoStop: () => void) {
  const [recording, setRecording] = useState(false);
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const meter = useRef<{ ctx: AudioContext; poll: ReturnType<typeof setInterval>; peak: number } | null>(null);
  const onAutoStopRef = useRef(onAutoStop);
  useEffect(() => {
    onAutoStopRef.current = onAutoStop;
  });

  async function start() {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });
    const type = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"].find((t) => MediaRecorder.isTypeSupported(t));
    const rec = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
    chunks.current = [];
    rec.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
    rec.start(250);
    recorder.current = rec;
    // Level meter: tracks the loudest moment so silence can be told apart from speech.
    const ctx = new AudioContext();
    const analyser = ctx.createAnalyser();
    ctx.createMediaStreamSource(stream).connect(analyser);
    const buf = new Float32Array(analyser.fftSize);
    const m = { ctx, peak: 0, poll: setInterval(() => {
      analyser.getFloatTimeDomainData(buf);
      let sum = 0;
      for (const x of buf) sum += x * x;
      m.peak = Math.max(m.peak, Math.sqrt(sum / buf.length));
    }, 50) };
    meter.current = m;
    setRecording(true);
    timer.current = setTimeout(() => onAutoStopRef.current(), MAX_RECORDING_MS);
  }

  function stopMeter() {
    const m = meter.current;
    meter.current = null;
    if (!m) return 0;
    clearInterval(m.poll);
    void m.ctx.close();
    return m.peak;
  }

  function stop(): Promise<Recording | null> {
    if (timer.current) clearTimeout(timer.current);
    const rec = recorder.current;
    recorder.current = null;
    setRecording(false);
    const peak = stopMeter();
    if (!rec || rec.state === "inactive") return Promise.resolve(null);
    return new Promise((resolve) => {
      rec.onstop = () => {
        rec.stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks.current, { type: rec.mimeType || "audio/webm" });
        resolve(blob.size > 0 ? { audio: blob, silent: peak < SPEECH_RMS } : null);
      };
      rec.stop();
    });
  }

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
      recorder.current?.stream.getTracks().forEach((t) => t.stop());
      const m = meter.current;
      if (m) {
        clearInterval(m.poll);
        void m.ctx.close();
      }
    },
    [],
  );

  return { recording, start, stop };
}

const LOCALE: Record<Lang, string> = { ta: "ta-IN", hi: "hi-IN", kn: "kn-IN", te: "te-IN" };

interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

function recognitionClass(): (new () => Recognition) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

// Offline recogniser. A real helmet runs a small speech model on the device; the simulator stands in with the
// browser's own recogniser, which is used only while the simulated network is off.
export function useDeviceRecognizer(onAutoStop: () => void) {
  const [listening, setListening] = useState(false);
  const rec = useRef<Recognition | null>(null);
  const text = useRef("");
  const ended = useRef<Promise<void> | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onAutoStopRef = useRef(onAutoStop);
  useEffect(() => {
    onAutoStopRef.current = onAutoStop;
  });

  function supported() {
    return recognitionClass() !== null;
  }

  function start(lang: Lang) {
    const Cls = recognitionClass();
    if (!Cls) throw new Error("This browser has no speech recogniser for offline mode.");
    const r = new Cls();
    r.lang = LOCALE[lang];
    r.continuous = true;
    r.interimResults = false;
    text.current = "";
    r.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) text.current = `${text.current} ${e.results[i][0].transcript}`.trim();
      }
    };
    ended.current = new Promise((resolve) => {
      r.onend = () => resolve();
      r.onerror = () => resolve();
    });
    r.start();
    rec.current = r;
    setListening(true);
    timer.current = setTimeout(() => onAutoStopRef.current(), MAX_RECORDING_MS);
  }

  async function stop(): Promise<string> {
    if (timer.current) clearTimeout(timer.current);
    const r = rec.current;
    rec.current = null;
    setListening(false);
    if (!r) return "";
    r.stop();
    // Some browsers never fire "end" after an error; don't hang the helmet waiting for it.
    await Promise.race([ended.current, new Promise((resolve) => setTimeout(resolve, 3000))]);
    return text.current;
  }

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
      rec.current?.abort();
    },
    [],
  );

  return { listening, supported, start, stop };
}

export type VoiceSource = "sarvam" | "device" | "none";

// The helmet speaker: Sarvam voices when online, the browser's built-in voice when offline or if Sarvam fails.
export function useHelmetVoice() {
  const [speaking, setSpeaking] = useState(false);
  const [lastError, setLastError] = useState("");
  const audio = useRef<HTMLAudioElement | null>(null);
  const cache = useRef(new Map<string, string>());
  const turn = useRef(0);

  function stop() {
    turn.current += 1;
    audio.current?.pause();
    audio.current = null;
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    setSpeaking(false);
  }

  function speakOnDevice(text: string, lang: Lang, myTurn: number): Promise<VoiceSource> {
    if (!("speechSynthesis" in window)) return Promise.resolve("none");
    const voice = window.speechSynthesis.getVoices().find((v) => v.lang.replace("_", "-").startsWith(LOCALE[lang]));
    return new Promise((resolve) => {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = LOCALE[lang];
      if (voice) u.voice = voice;
      u.onend = () => {
        if (turn.current === myTurn) setSpeaking(false);
        resolve(voice ? "device" : "none");
      };
      u.onerror = u.onend;
      window.speechSynthesis.speak(u);
    });
  }

  async function say(text: string, lang: Lang, online: boolean): Promise<VoiceSource> {
    stop();
    const myTurn = turn.current;
    setSpeaking(true);
    if (!online) return speakOnDevice(text, lang, myTurn);
    try {
      const key = `${lang}:${text}`;
      let url = cache.current.get(key);
      if (!url) {
        const res = await fetch("/api/voice/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text, lang }),
        });
        if (!res.ok) throw new Error(((await res.json().catch(() => ({}))) as { error?: string }).error ?? "Text-to-speech failed.");
        url = URL.createObjectURL(await res.blob());
        cache.current.set(key, url);
      }
      if (turn.current !== myTurn) return "sarvam";
      const el = new Audio(url);
      audio.current = el;
      await new Promise<void>((resolve, reject) => {
        el.onended = () => resolve();
        el.onerror = () => reject(new Error("The browser couldn't play the audio."));
        el.play().catch(reject);
      });
      if (turn.current === myTurn) setSpeaking(false);
      setLastError("");
      return "sarvam";
    } catch (e) {
      setLastError((e as Error).message);
      if (turn.current !== myTurn) return "none";
      return speakOnDevice(text, lang, myTurn);
    }
  }

  useEffect(() => {
    const urls = cache.current;
    return () => {
      audio.current?.pause();
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  return { speaking, lastError, say, stop };
}

const SOS_WORDS = [/\bsos\b/i, /\bhelp\b/i, /\bemergency\b/i, /save me/i, /எஸ்\s?ஓ\s?எஸ்/, /காப்பா(த்|ற்)து/, /உதவி/, /एस\s?ओ\s?एस/, /बचाओ/, /मदद/, /ಎಸ್\s?ಓ\s?ಎಸ್/, /ಕಾಪಾಡಿ/, /ಸಹಾಯ/, /ಉಳಿಸಿ/, /ఎస్\s?ఓ\s?ఎస్/, /కాపాడండి/, /సహాయం/, /రక్షించండి/];
const OK_WORDS = [/\bok(ay)?\b/i, /\bfine\b/i, /\byes\b/i, /\ball good\b/i, /ஓகே/, /சரி/, /நல்லா/, /ஆமா/, /ठीक/, /हाँ|हां/, /ओके/, /ಸರಿ/, /ಚೆನ್ನಾಗಿ/, /ಹೌದು/, /ಓಕೆ/, /బాగున్నా|బాగానే/, /సరే/, /అవును/, /ఓకే/];

// Rule-based intents the helmet handles itself; everything else goes to the supervisor (and later the agent).
export function detectIntent(t: Transcription): "sos" | "okay" | null {
  const text = `${t.transcript} ${t.english}`;
  if (SOS_WORDS.some((r) => r.test(text))) return "sos";
  if (OK_WORDS.some((r) => r.test(text))) return "okay";
  return null;
}
