"use client";

import jsQR from "jsqr";
import { useEffect, useRef, useState } from "react";
import { Button, inputCls } from "./ui";

// Reads a helmet ID from the tag's QR (a Site Control link or a bare ID) or from NFC text/URL records.
export function parseTag(raw: string): string | null {
  const text = raw.trim();
  try {
    const scan = new URL(text).searchParams.get("scan");
    if (scan) return parseTag(scan);
  } catch {
    // Not a URL: fall through to a bare ID.
  }
  const m = text.match(/^(?:vaaniguard:helmet:)?([A-Za-z]{2,5}-\d{1,4})$/);
  return m ? m[1].toUpperCase() : null;
}

interface NdefRecord {
  recordType: string;
  encoding?: string;
  data: DataView;
}
interface NdefReader {
  scan(opts?: { signal?: AbortSignal }): Promise<void>;
  onreading: ((e: { message: { records: NdefRecord[] } }) => void) | null;
  onreadingerror: (() => void) | null;
}

function ndefClass(): (new () => NdefReader) | null {
  return (window as unknown as { NDEFReader?: new () => NdefReader }).NDEFReader ?? null;
}

const SCAN_EVERY_MS = 200;

export default function TagScanner({ onFound }: { onFound: (helmetId: string) => void }) {
  const video = useRef<HTMLVideoElement | null>(null);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const [hasCamera] = useState(() => typeof navigator.mediaDevices?.getUserMedia === "function");
  const [camera, setCamera] = useState<"starting" | "on" | "off">(hasCamera ? "starting" : "off");
  const [error, setError] = useState(hasCamera ? "" : "This browser can't open the camera. Type the tag ID instead.");
  const [typed, setTyped] = useState("");
  const [nfc, setNfc] = useState<"idle" | "waiting">("idle");
  const [nfcSupported] = useState(() => ndefClass() !== null);
  const nfcAbort = useRef<AbortController | null>(null);
  const onFoundRef = useRef(onFound);
  useEffect(() => {
    onFoundRef.current = onFound;
  });

  useEffect(() => {
    if (!hasCamera) return;
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let stopped = false;

    function tick() {
      if (stopped) return;
      const v = video.current;
      const c = canvas.current;
      if (v && c && v.readyState >= 2 && v.videoWidth) {
        const scale = Math.min(1, 640 / v.videoWidth);
        c.width = Math.round(v.videoWidth * scale);
        c.height = Math.round(v.videoHeight * scale);
        const ctx = c.getContext("2d", { willReadFrequently: true });
        if (ctx) {
          ctx.drawImage(v, 0, 0, c.width, c.height);
          const img = ctx.getImageData(0, 0, c.width, c.height);
          const code = jsQR(img.data, img.width, img.height, { inversionAttempts: "attemptBoth" });
          if (code?.data) {
            const id = parseTag(code.data);
            if (id) {
              onFoundRef.current(id);
              return;
            }
            setError("That QR code isn't a VaaniGuard helmet tag.");
          }
        }
      }
      timer = setTimeout(tick, SCAN_EVERY_MS);
    }

    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "environment", width: { ideal: 1280 } }, audio: false })
      .then((s) => {
        if (stopped) {
          s.getTracks().forEach((t) => t.stop());
          return;
        }
        stream = s;
        if (video.current) {
          video.current.srcObject = s;
          void video.current.play().catch(() => {});
        }
        setCamera("on");
        tick();
      })
      .catch((e: DOMException) => {
        setCamera("off");
        setError(e.name === "NotAllowedError" ? "Camera access was blocked. Allow it, or type the tag ID." : "No camera found. Type the tag ID instead.");
      });

    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
      nfcAbort.current?.abort();
    };
  }, [hasCamera]);

  async function readNfc() {
    const Cls = ndefClass();
    if (!Cls) return;
    setError("");
    const abort = new AbortController();
    nfcAbort.current = abort;
    try {
      const reader = new Cls();
      reader.onreading = (e) => {
        for (const r of e.message.records) {
          if (r.recordType !== "text" && r.recordType !== "url") continue;
          const id = parseTag(new TextDecoder(r.encoding || "utf-8").decode(r.data));
          if (id) {
            abort.abort();
            setNfc("idle");
            onFoundRef.current(id);
            return;
          }
        }
        setError("That NFC tag doesn't hold a helmet ID.");
      };
      reader.onreadingerror = () => setError("Couldn't read the NFC tag. Hold it still against the phone.");
      await reader.scan({ signal: abort.signal });
      setNfc("waiting");
    } catch (e) {
      setNfc("idle");
      setError((e as DOMException).name === "NotAllowedError" ? "NFC permission was denied." : "NFC isn't available on this device.");
    }
  }

  function submitTyped() {
    const id = parseTag(typed);
    if (id) onFound(id);
    else setError("Enter a helmet ID like HLM-07.");
  }

  return (
    <div className="space-y-3">
      <div className="relative aspect-video overflow-hidden rounded-lg border border-white/[0.08] bg-black">
        <video ref={video} muted playsInline className="h-full w-full object-cover" />
        <canvas ref={canvas} className="hidden" />
        {camera === "on" ? (
          <div className="pointer-events-none absolute inset-[18%] rounded-lg border-2 border-white/60" aria-hidden />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center px-6 text-center text-sm text-zinc-500">
            {camera === "starting" ? "Opening camera…" : "Camera unavailable"}
          </div>
        )}
      </div>
      <p className="text-xs text-zinc-500">Hold the helmet&apos;s QR tag inside the frame. It reads automatically.</p>

      <div className="flex flex-wrap items-center gap-2">
        {nfcSupported ? (
          <Button size="sm" onClick={() => void readNfc()} disabled={nfc === "waiting"}>
            {nfc === "waiting" ? "Tap the helmet's NFC tag…" : "Read NFC tag"}
          </Button>
        ) : (
          <span className="text-xs text-zinc-500">NFC reading works in Chrome on Android.</span>
        )}
      </div>

      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          submitTyped();
        }}
      >
        <input
          className={inputCls}
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          placeholder="Or type the tag ID, e.g. HLM-07"
          aria-label="Helmet tag ID"
        />
        <Button type="submit" size="sm">
          Use
        </Button>
      </form>
      {error && <p className="text-sm text-red-400">{error}</p>}
    </div>
  );
}
