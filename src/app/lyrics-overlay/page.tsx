"use client";

import { GripHorizontal, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

interface SyncedLine {
  time: number;
  text: string;
}

interface LyricsSyncPayload {
  videoId: string;
  title: string;
  artist: string;
  currentTime: number;
  isPlaying: boolean;
}

function parseLrc(lrc: string): SyncedLine[] {
  const lines: SyncedLine[] = [];
  for (const raw of lrc.split("\n")) {
    const match = raw.match(/\[(\d+):(\d+(?:\.\d+)?)\]\s*(.*)/);
    if (!match) continue;
    const mins = Number.parseInt(match[1], 10);
    const secs = Number.parseFloat(match[2]);
    const text = match[3].trim();
    if (text) lines.push({ time: mins * 60 + secs, text });
  }
  return lines.sort((a, b) => a.time - b.time);
}

function invokeTauri(cmd: string, args?: Record<string, unknown>) {
  const fn = (
    window as unknown as {
      __TAURI__?: {
        core?: {
          invoke?: (c: string, a?: Record<string, unknown>) => Promise<unknown>;
        };
      };
    }
  ).__TAURI__?.core?.invoke;
  if (fn) fn(cmd, args).catch(() => {});
}

export default function LyricsOverlayPage() {
  const [state, setState] = useState<LyricsSyncPayload>({
    videoId: "",
    title: "",
    artist: "",
    currentTime: 0,
    isPlaying: false,
  });
  const [syncedLines, setSyncedLines] = useState<SyncedLine[]>([]);
  const [plainLines, setPlainLines] = useState<string[]>([]);
  const fetchedForRef = useRef<string>("");

  useEffect(() => {
    document.documentElement.style.setProperty(
      "background",
      "transparent",
      "important"
    );
    document.body.style.setProperty("background", "transparent", "important");

    const win = window as unknown as {
      __syncLyrics?: (payload: LyricsSyncPayload) => void;
    };
    win.__syncLyrics = (payload: LyricsSyncPayload) => {
      setState(payload);
    };
    return () => {
      delete win.__syncLyrics;
    };
  }, []);

  // Fetch lyrics whenever the song changes
  useEffect(() => {
    if (!state.videoId || !state.title) return;
    if (fetchedForRef.current === state.videoId) return;
    fetchedForRef.current = state.videoId;

    let cancelled = false;
    const params = new URLSearchParams({
      title: state.title,
      artist: state.artist,
    });
    fetch(`/api/lyrics?${params.toString()}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { syncedLyrics?: string; plainLyrics?: string } | null) => {
        if (cancelled || !data) return;
        if (data.syncedLyrics) {
          setSyncedLines(parseLrc(data.syncedLyrics));
          setPlainLines([]);
        } else if (data.plainLyrics) {
          setSyncedLines([]);
          setPlainLines(
            data.plainLyrics
              .split("\n")
              .map((l) => l.trim())
              .filter(Boolean)
          );
        } else {
          setSyncedLines([]);
          setPlainLines([]);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setSyncedLines([]);
          setPlainLines([]);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [state.videoId, state.title, state.artist]);

  const activeIdx = useMemo(() => {
    if (syncedLines.length === 0) return -1;
    let idx = -1;
    for (let i = 0; i < syncedLines.length; i++) {
      if (state.currentTime >= syncedLines[i].time - 0.15) {
        idx = i;
      } else {
        break;
      }
    }
    return idx;
  }, [syncedLines, state.currentTime]);

  const currentLine =
    activeIdx >= 0
      ? syncedLines[activeIdx]?.text
      : plainLines[0] || (state.title ? `${state.title} · ${state.artist}` : "Play a song for lyrics");
  const nextLine =
    activeIdx >= 0
      ? syncedLines[activeIdx + 1]?.text || ""
      : plainLines[1] || "";

  const handleDragStart = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest("button")) return;
    const win = (
      window as unknown as {
        __TAURI__?: {
          window?: { getCurrentWindow?: () => { startDragging: () => void } };
        };
      }
    ).__TAURI__?.window?.getCurrentWindow?.();
    if (win) win.startDragging();
  };

  return (
    <div
      onMouseDown={handleDragStart}
      className="group flex h-screen w-screen cursor-move flex-col items-end justify-center bg-transparent px-3 py-2 select-none"
    >
      <div className="relative w-full rounded-2xl border border-transparent px-3.5 py-2.5 text-right transition-all duration-200 group-hover:border-white/15 group-hover:bg-[#0c0c10]/85">
        {/* Subtle drag + close bar on hover */}
        <div className="mb-1 flex items-center justify-between opacity-0 transition-opacity duration-150 group-hover:opacity-100">
          <div className="flex items-center gap-1 text-[10px] font-medium text-white/45">
            <GripHorizontal className="h-3.5 w-3.5" />
            <span>Drag</span>
          </div>
          <button
            type="button"
            onClick={() => invokeTauri("toggle_lyrics_overlay")}
            aria-label="Hide floating lyrics"
            className="flex h-5 w-5 items-center justify-center rounded-full text-white/50 hover:bg-white/15 hover:text-white"
          >
            <X className="h-3 w-3" />
          </button>
        </div>

        {/* Floating Synced Lyric Text */}
        <p className="line-clamp-2 text-[15px] font-bold leading-snug text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)]">
          {currentLine}
        </p>
        {nextLine && (
          <p className="mt-1 truncate text-[12px] font-medium text-white/55 drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]">
            {nextLine}
          </p>
        )}
      </div>
    </div>
  );
}
