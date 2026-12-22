"use client";

import { useEffect, useState } from "react";
import { usePlayer } from "@/components/PlayerContext";

const DEFAULT_RGB = "56, 189, 248";

function extractDominantRgb(img: HTMLImageElement): string {
  const canvas = document.createElement("canvas");
  const size = 24;
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return DEFAULT_RGB;

  ctx.drawImage(img, 0, 0, size, size);
  const { data } = ctx.getImageData(0, 0, size, size);

  let rSum = 0;
  let gSum = 0;
  let bSum = 0;
  let weightSum = 0;

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const a = data[i + 3];
    if (a < 128) continue;

    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const lum = (max + min) / 2;
    const sat = max === 0 ? 0 : (max - min) / max;

    // Skip near-black and near-white pixels
    if (lum < 22 || lum > 240) continue;

    // Prefer vibrant colors
    const weight = 0.25 + sat * sat * 2.5;
    rSum += r * weight;
    gSum += g * weight;
    bSum += b * weight;
    weightSum += weight;
  }

  if (weightSum === 0) return DEFAULT_RGB;

  let r = rSum / weightSum;
  let g = gSum / weightSum;
  let b = bSum / weightSum;

  // Gently lift brightness if too dark for dark-mode accent
  const brightness = 0.299 * r + 0.587 * g + 0.114 * b;
  if (brightness < 110) {
    const boost = 110 / Math.max(brightness, 25);
    r = Math.min(255, r * boost);
    g = Math.min(255, g * boost);
    b = Math.min(255, b * boost);
  }

  return `${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}`;
}

export function DynamicAccent() {
  const { currentTrack } = usePlayer();
  const [accentRgb, setAccentRgb] = useState(DEFAULT_RGB);

  useEffect(() => {
    const root = document.documentElement;
    if (!currentTrack) {
      setAccentRgb(DEFAULT_RGB);
      root.style.setProperty("--accent-rgb", DEFAULT_RGB);
      return;
    }

    const rawArtwork =
      currentTrack.artwork ||
      `https://i.ytimg.com/vi/${currentTrack.videoId}/hqdefault.jpg`;

    let cancelled = false;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      if (cancelled) return;
      try {
        const rgb = extractDominantRgb(img);
        setAccentRgb(rgb);
        root.style.setProperty("--accent-rgb", rgb);
      } catch {
        // Fallback to default if canvas read fails
      }
    };
    img.src = `/api/artwork-proxy?url=${encodeURIComponent(rawArtwork)}`;

    return () => {
      cancelled = true;
    };
  }, [currentTrack?.videoId, currentTrack?.artwork]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      style={{
        backgroundColor: `rgba(${accentRgb}, 0.025)`,
        transition: "background-color 600ms ease",
      }}
    >
      <div
        className="ambient-blob-1 absolute -top-[25vmax] left-[5vw] h-[65vmax] w-[65vmax] rounded-full will-change-transform"
        style={{
          background: `radial-gradient(circle, rgba(${accentRgb}, 0.22) 0%, rgba(${accentRgb}, 0.08) 40%, transparent 72%)`,
          filter: "blur(70px)",
        }}
      />
      <div
        className="ambient-blob-2 absolute -right-[20vmax] top-[10vh] h-[60vmax] w-[60vmax] rounded-full will-change-transform"
        style={{
          background: `radial-gradient(circle, rgba(${accentRgb}, 0.16) 0%, rgba(${accentRgb}, 0.06) 40%, transparent 72%)`,
          filter: "blur(80px)",
        }}
      />
      <div
        className="ambient-blob-3 absolute -bottom-[25vmax] -left-[15vmax] h-[58vmax] w-[58vmax] rounded-full will-change-transform"
        style={{
          background: `radial-gradient(circle, rgba(${accentRgb}, 0.14) 0%, rgba(${accentRgb}, 0.05) 40%, transparent 72%)`,
          filter: "blur(75px)",
        }}
      />
    </div>
  );
}
