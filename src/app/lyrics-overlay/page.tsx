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

  const activeLineRef = useRef<HTMLParagraphElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const [userScrolling, setUserScrolling] = useState(false);
  const scrollTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Immediately reset scroll position to top when switching to a new song
  useEffect(() => {
    setUserScrolling(false);
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
  }, [state.videoId]);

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

  useEffect(() => {
    if (userScrolling) return;
    activeLineRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  }, [activeIdx, userScrolling]);

  const allLines = useMemo(() => {
    if (syncedLines.length > 0) return syncedLines.map((l) => l.text);
    if (plainLines.length > 0) return plainLines;
    return [
      state.title
        ? `${state.title} · ${state.artist}`
        : "Play a song for lyrics",
    ];
  }, [syncedLines, plainLines, state.title, state.artist]);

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
          <p className="mb-1.5 shrink-0 truncate px-5 pt-0.5 text-[10px] font-semibold tracking-wide text-[#38bdf8]/90 drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]">
            {state.title}
            {state.artist ? ` · ${state.artist}` : ""}
          </p>
        )}

        {/* Centered 3-row Scrollable Synced Lyrics (strictly 3 visible lines unless user scrolls) */}
        <div
          ref={scrollContainerRef}
          onWheel={() => {
            setUserScrolling(true);
            if (scrollTimeoutRef.current) clearTimeout(scrollTimeoutRef.current);
            scrollTimeoutRef.current = setTimeout(() => {
              setUserScrolling(false);
            }, 2500);
          }}
          className="flex-1 space-y-1 overflow-y-auto px-1 py-2 text-center [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {allLines.map((line, idx) => {
            const centerIdx = syncedLines.length > 0 ? Math.max(0, activeIdx) : 0;
            const isActive = idx === centerIdx;
            const isNeighbor = Math.abs(idx - centerIdx) <= 1;
            const visibleLine = userScrolling || isNeighbor;
            return (
              <p
                key={idx}
                ref={isActive ? activeLineRef : null}
                className={`whitespace-normal break-words leading-snug transition-all duration-200 drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)] ${
                  !visibleLine
                    ? "opacity-0"
                    : isActive
                      ? "text-[12px] font-bold text-white opacity-100"
                      : "text-[10px] font-medium text-white/45 opacity-100"
                }`}
              >
                {line}
              </p>
            );
          })}
        </div>
      </div>
    </div>
  );
}
