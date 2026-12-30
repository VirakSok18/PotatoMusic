"use client";

import { Loader2, Play, Search, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Track } from "@/lib/types";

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

export default function SpotlightPage() {
  const [query, setQuery] = useState("");
  const [tracks, setTracks] = useState<Track[]>([]);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    document.documentElement.style.setProperty(
      "background",
      "transparent",
      "important"
    );
    document.body.style.setProperty("background", "transparent", "important");

    const win = window as unknown as {
      __focusSpotlight?: () => void;
    };
    win.__focusSpotlight = () => {
      setQuery("");
      setTracks([]);
      setTimeout(() => inputRef.current?.focus(), 30);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        invokeTauri("hide_spotlight");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      delete win.__focusSpotlight;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setTracks([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(trimmed)}`, {
        signal: controller.signal,
      })
        .then((r) => r.json())
        .then((data: { tracks?: Track[] }) => {
          if (!controller.signal.aborted) {
            setTracks((data.tracks || []).slice(0, 5));
          }
        })
        .catch(() => {})
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    }, 220);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const handlePlayTrack = (track: Track) => {
    invokeTauri("spotlight_play_track", {
      trackJson: JSON.stringify(track),
    });
    invokeTauri("hide_spotlight");
  };

  return (
    <div className="flex h-screen w-screen flex-col items-center bg-transparent p-2 select-none">
      <div className="w-full max-w-[440px] overflow-hidden rounded-2xl border border-white/15 bg-[#0e0e14]/95 text-white backdrop-blur-2xl">
        {/* Search Input */}
        <div className="flex items-center gap-2.5 border-b border-white/[0.08] px-3.5 py-2.5">
          <Search className="h-4 w-4 shrink-0 text-[#38bdf8]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && tracks.length > 0) {
                e.preventDefault();
                handlePlayTrack(tracks[0]);
              }
            }}
            placeholder="Search songs to play..."
            autoFocus
            className="flex-1 bg-transparent text-sm text-white placeholder-white/40 outline-none"
          />
          {loading ? (
            <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#38bdf8]" />
          ) : query ? (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setTracks([]);
                inputRef.current?.focus();
              }}
              className="text-white/45 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          ) : (
            <span className="rounded bg-white/[0.07] px-1.5 py-0.5 font-mono text-[10px] text-white/40">
              ESC
            </span>
          )}
        </div>

        {/* Results */}
        {tracks.length > 0 && (
          <div className="divide-y divide-white/[0.05] p-1.5">
            {tracks.map((track) => (
              <button
                key={track.videoId}
                type="button"
                onClick={() => handlePlayTrack(track)}
                className="group flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-white/[0.08]"
              >
                <img
                  src={
                    track.artwork ||
                    `https://i.ytimg.com/vi/${track.videoId}/hqdefault.jpg`
                  }
                  alt=""
                  referrerPolicy="no-referrer"
                  className="h-9 w-9 shrink-0 rounded-lg object-cover"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-white group-hover:text-[#38bdf8]">
                    {track.title}
                  </p>
                  <p className="truncate text-[11px] text-white/50">
                    {track.artist}
                  </p>
                </div>
                <Play className="h-3.5 w-3.5 shrink-0 text-white/40 group-hover:text-[#38bdf8]" />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
