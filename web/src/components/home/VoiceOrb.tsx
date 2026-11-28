"use client";

import { useEffect, useRef } from "react";

export type OrbMood = "idle" | "listening" | "speaking" | "warning" | "danger";

const COLORS: Record<OrbMood, [number, number, number]> = {
  idle: [242, 183, 5],
  listening: [255, 214, 92],
  speaking: [242, 183, 5],
  warning: [245, 140, 11],
  danger: [239, 68, 68],
};
const ENERGY: Record<OrbMood, number> = {
  idle: 0.25,
  listening: 0.7,
  speaking: 1,
  warning: 0.85,
  danger: 1.15,
};

interface Particle {
  r: number;
  a: number;
  speed: number;
  size: number;
}

// A glowing voice orb drawn on a canvas: soft layered blobs that swell with the voice, a ring of
// level bars around it, and dust orbiting slowly. Colour and energy follow the mood.
export default function VoiceOrb({ mood }: { mood: OrbMood }) {
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const moodRef = useRef(mood);
  useEffect(() => {
    moodRef.current = mood;
  }, [mood]);

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const ctx = el.getContext("2d");
    if (!ctx) return;
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    let w = 0;
    let h = 0;
    let frame = 0;
    let energy = ENERGY[moodRef.current];
    const color = [...COLORS[moodRef.current]];
    const particles: Particle[] = Array.from({ length: 70 }, () => ({
      r: 0.55 + Math.random() * 0.75,
      a: Math.random() * Math.PI * 2,
      speed: (Math.random() * 0.6 + 0.2) * (Math.random() < 0.5 ? -1 : 1),
      size: Math.random() * 1.6 + 0.4,
    }));

    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      w = el.clientWidth;
      h = el.clientHeight;
      el.width = Math.round(w * dpr);
      el.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(el);

    const draw = (ms: number) => {
      const t = ms / 1000;
      const m = moodRef.current;
      // Ease towards the current mood's colour and energy, and add a speech-like flutter.
      const target = COLORS[m];
      for (let i = 0; i < 3; i++) color[i] += (target[i] - color[i]) * 0.05;
      const talk =
        m === "speaking" || m === "listening" || m === "danger"
          ? 0.35 * Math.abs(Math.sin(t * 7.3) * Math.sin(t * 3.1 + 1))
          : 0;
      energy += (ENERGY[m] + talk - energy) * 0.08;
      const [r, g, b] = color.map(Math.round);
      const rgba = (a: number) => `rgba(${r},${g},${b},${a})`;

      const cx = w / 2;
      const cy = h / 2;
      const R = Math.min(w, h) * 0.26;
      ctx.clearRect(0, 0, w, h);

      // Halo
      const halo = ctx.createRadialGradient(cx, cy, R * 0.2, cx, cy, R * 2.1);
      halo.addColorStop(0, rgba(0.28 + energy * 0.1));
      halo.addColorStop(0.45, rgba(0.08));
      halo.addColorStop(1, rgba(0));
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, w, h);

      // Orbiting dust
      for (const p of particles) {
        if (!reduced) p.a += p.speed * 0.004 * (0.6 + energy);
        const pr = R * (1.25 + p.r * 0.9);
        const x = cx + Math.cos(p.a) * pr;
        const y = cy + Math.sin(p.a) * pr * 0.92;
        ctx.fillStyle = rgba(0.15 + 0.35 * (1 - p.r / 1.3));
        ctx.beginPath();
        ctx.arc(x, y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }

      // Level bars around the orb
      const bars = 120;
      ctx.lineCap = "round";
      for (let i = 0; i < bars; i++) {
        const a = (i / bars) * Math.PI * 2;
        const n =
          Math.abs(Math.sin(a * 5 + t * 2.4) * Math.cos(a * 3 - t * 1.7)) *
            0.8 +
          0.2;
        const len = R * 0.04 + R * 0.26 * energy * n;
        const r0 = R * 1.22;
        ctx.strokeStyle = rgba(0.18 + 0.45 * n * Math.min(1, energy));
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
        ctx.lineTo(
          cx + Math.cos(a) * (r0 + len),
          cy + Math.sin(a) * (r0 + len),
        );
        ctx.stroke();
      }

      // Layered blobs
      ctx.globalCompositeOperation = "lighter";
      const layers = [
        { k: [3, 5, 2], s: [0.9, 1.3, 0.7], amp: 0.09, alpha: 0.34, scale: 1 },
        {
          k: [4, 2, 6],
          s: [1.1, 0.8, 1.6],
          amp: 0.11,
          alpha: 0.32,
          scale: 0.94,
        },
        {
          k: [2, 7, 3],
          s: [0.7, 1.7, 1.2],
          amp: 0.07,
          alpha: 0.28,
          scale: 0.88,
        },
      ];
      for (const L of layers) {
        ctx.beginPath();
        const steps = 140;
        for (let i = 0; i <= steps; i++) {
          const a = (i / steps) * Math.PI * 2;
          const wob =
            Math.sin(a * L.k[0] + t * L.s[0]) * 0.5 +
            Math.sin(a * L.k[1] - t * L.s[1]) * 0.3 +
            Math.sin(a * L.k[2] + t * L.s[2] + 2) * 0.2;
          const rr = R * L.scale * (1 + wob * L.amp * (0.4 + energy));
          const x = cx + Math.cos(a) * rr;
          const y = cy + Math.sin(a) * rr;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        const fill = ctx.createRadialGradient(
          cx - R * 0.3,
          cy - R * 0.35,
          R * 0.05,
          cx,
          cy,
          R * 1.15,
        );
        fill.addColorStop(0, `rgba(255,250,230,${L.alpha})`);
        fill.addColorStop(0.4, rgba(L.alpha * 0.85));
        fill.addColorStop(1, rgba(0));
        ctx.fillStyle = fill;
        ctx.fill();
        // A bright liquid edge on each layer gives the orb a glassy outline.
        ctx.strokeStyle = `rgba(255,244,214,${L.alpha * 0.9})`;
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
      ctx.globalCompositeOperation = "source-over";

      // Glassy rim
      ctx.strokeStyle = "rgba(255,255,255,0.10)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, R * 1.12, 0, Math.PI * 2);
      ctx.stroke();

      if (!reduced) frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
    };
  }, []);

  return <canvas ref={canvas} className="h-full w-full" aria-hidden />;
}
