"use client";

import QRCode from "qrcode";
import { useEffect, useState } from "react";

// The printed tag on the helmet shell. Scanning it in Site Control (or with a phone camera) opens the helmet,
// ready to assign to a worker at shift start. The same ID is written to the helmet's NFC tag.
export function tagUrl(origin: string, helmetId: string) {
  return `${origin}/supervisor/helmets?scan=${encodeURIComponent(helmetId)}`;
}

export default function HelmetTag({ helmetId }: { helmetId: string }) {
  const [svg, setSvg] = useState("");
  const [url, setUrl] = useState("");

  useEffect(() => {
    let cancelled = false;
    const u = tagUrl(window.location.origin, helmetId);
    void QRCode.toString(u, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#000000", light: "#ffffff" } }).then(
      (s) => {
        if (cancelled) return;
        setSvg(s);
        setUrl(u);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [helmetId]);

  return (
    <div className="flex items-center gap-4">
      <div
        className="h-[104px] w-[104px] shrink-0 overflow-hidden rounded-lg bg-white p-1 [&>svg]:h-full [&>svg]:w-full"
        aria-label={`QR tag for ${helmetId}`}
        role="img"
        // Generated locally by the qrcode library from the helmet ID.
        dangerouslySetInnerHTML={{ __html: svg }}
      />
      <div className="min-w-0 flex-1 space-y-1.5 text-xs text-zinc-400">
        <p>
          <span className="font-mono text-zinc-100">{helmetId}</span> · QR and NFC
        </p>
        <p>
          At shift start, scan this in Site Control (<span className="text-zinc-300">Helmets → Scan helmet tag</span>) to assign the
          helmet to a worker.
        </p>
        {url && (
          <a href={url} target="_blank" rel="noreferrer" className="inline-block text-[11px] text-cyan-300 hover:underline">
            Open the tag link
          </a>
        )}
      </div>
    </div>
  );
}
