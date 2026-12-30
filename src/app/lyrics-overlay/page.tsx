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
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const lineRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const userScrollingUntilRef = useRef<number>(0);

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

  // Reset scroll to top immediately when switching songs
  useEffect(() => {
    userScrollingUntilRef.current = 0;
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
  }, [state.videoId]);

  // Fetch lyrics from /api/lyrics ({ synced: LyricLine[], plain: string | null })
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
      .then((data: { synced?: SyncedLine[]; plain?: string | null } | null) => {
        if (cancelled || !data) return;
        if (Array.isArray(data.synced) && data.synced.length > 0) {
          setSyncedLines(data.synced);
          setPlainLines([]);
        } else if (data.plain) {
          setSyncedLines([]);
          setPlainLines(
            data.plain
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

  // Smoothly center the active line inside the scroll container (no layout-shift twitching)
  useEffect(() => {
    if (activeIdx < 0) return;
    if (Date.now() < userScrollingUntilRef.current) return;
    const container = scrollContainerRef.current;
    const activeEl = lineRefs.current[activeIdx];
    if (!container || !activeEl) return;

    const targetTop =
      activeEl.offsetTop -
      container.clientHeight / 2 +
      activeEl.clientHeight / 2;
    container.scrollTo({
      top: Math.max(0, targetTop),
      behavior: "smooth",
    });
  }, [activeIdx]);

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
      className="group flex h-screen w-screen cursor-move flex-col items-center justify-center bg-transparent p-1 select-none"
    >
      <div className="relative flex h-full w-full flex-col overflow-hidden rounded-xl border border-transparent px-2.5 py-1 text-center transition-all duration-150 group-hover:border-white/15 group-hover:bg-[#0c0c10]/85">
        {/* Compact hover controls (tiny grip + close) */}
        <div className="pointer-events-none absolute inset-x-2 top-1 z-10 flex items-center justify-between opacity-0 transition-opacity duration-150 group-hover:pointer-events-auto group-hover:opacity-100">
          <GripHorizontal className="h-3 w-3 text-white/45" />
          <button
            type="button"
            onClick={() => invokeTauri("toggle_lyrics_overlay")}
            aria-label="Hide floating lyrics"
            className="flex h-4 w-4 items-center justify-center rounded-full text-white/55 hover:bg-white/15 hover:text-white"
          >
            <X className="h-2.5 w-2.5" />
          </button>
        </div>

        {/* Song title & artist header */}
        {state.title && (
          <p className="mb-1 shrink-0 truncate px-5 pt-0.5 text-[10px] font-semibold tracking-wide text-[#38bdf8]/90 drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]">
            {state.title}
            {state.artist ? ` · ${state.artist}` : ""}
          </p>
        )}

        {/* Butter-smooth VinylPlayer-style centered scrollable lyrics (click any line to seek) */}
        <div
          ref={scrollContainerRef}
          onWheel={() => {
            userScrollingUntilRef.current = Date.now() + 2500;
          }}
          style={{
            WebkitMaskImage:
              "linear-gradient(to bottom, transparent 0%, black 22%, black 78%, transparent 100%)",
            maskImage:
              "linear-gradient(to bottom, transparent 0%, black 22%, black 78%, transparent 100%)",
          }}
          className="relative flex-1 space-y-1.5 overflow-y-auto px-1 py-6 text-center [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {syncedLines.length > 0 ? (
            syncedLines.map((line, idx) => {
              const isActive = idx === activeIdx;
              return (
                <button
                  key={`${line.time}-${idx}`}
                  ref={(el) => {
                    lineRefs.current[idx] = el;
                  }}
                  type="button"
                  onClick={() => {
                    userScrollingUntilRef.current = 0;
                    invokeTauri("hud_action", {
                      action: "seek",
                      value: -line.time,
                    });
                  }}
                  className={`block w-full cursor-pointer whitespace-normal break-words text-center text-[11.5px] leading-snug transition-all duration-300 drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)] ${
                    isActive
                      ? "scale-[1.04] font-bold text-white"
                      : "font-medium text-white/40 hover:text-white/80"
                  }`}
                >
                  {line.text}
                </button>
              );
            })
          ) : plainLines.length > 0 ? (
            plainLines.map((line, idx) => (
              <p
                key={idx}
                className="whitespace-normal break-words text-[11.5px] font-medium leading-snug text-white/70 drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]"
              >
                {line}
              </p>
            ))
          ) : (
            <p className="text-[11px] font-medium text-white/45">
              {state.title ? "No lyrics available" : "Play a song for lyrics"}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
