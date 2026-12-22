"use client";

import { Loader2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ArtistLink } from "@/components/ArtistLink";
import { EqualizerBars } from "@/components/EqualizerBars";
import { usePlayer } from "@/components/PlayerContext";
import { formatTime } from "@/lib/storage";
import type { LyricLine } from "@/lib/types";

export function HomeQueuePanel() {
  const {
    queue,
    currentIndex,
    isPlaying,
    playTrack,
    removeFromQueue,
    clearQueue,
  } = usePlayer();

  return (
    <aside className="fixed bottom-0 left-0 top-0 z-20 hidden w-72 flex-col overflow-hidden bg-transparent 2xl:flex">
      {/* Header */}
      <div className="flex items-center justify-between px-5 pb-4 pt-8">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold tracking-tight text-white/95">
            Queue
          </h3>
          {queue.length > 0 && (
            <span className="rounded-full bg-white/[0.08] px-2 py-0.5 text-[10px] font-semibold tabular-nums text-white/55">
              {currentIndex >= 0 ? `${currentIndex + 1} / ${queue.length}` : queue.length}
            </span>
          )}
        </div>

        {queue.length > 0 && (
          <button
            type="button"
            onClick={clearQueue}
            className="text-[11px] font-medium text-white/40 transition-colors hover:text-white/85"
          >
            Clear
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto px-3 pb-8">
        {queue.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center px-4 text-center">
            <p className="text-xs font-medium text-white/50">
              Your queue is empty
            </p>
            <p className="mt-1 text-[11px] text-white/30">
              Play any song to build your Up Next list.
            </p>
          </div>
        ) : (
          <div className="space-y-1">
            {queue.map((item, idx) => {
              const isCurrent = idx === currentIndex;
              const isPast = currentIndex >= 0 && idx < currentIndex;
              return (
                <div
                  key={`${item.videoId}-${idx}`}
                  className={`group relative flex items-center gap-2.5 rounded-xl px-2.5 py-2 transition-all ${
                    isCurrent
                      ? "bg-white/[0.09]"
                      : isPast
                      ? "opacity-55 hover:bg-white/[0.05] hover:opacity-100"
                      : "hover:bg-white/[0.06]"
                  }`}
                >
                  {isCurrent && (
                    <span className="absolute bottom-2.5 left-0 top-2.5 w-0.5 rounded-full bg-[#38bdf8]" />
                  )}

                  <button
                    type="button"
                    onClick={() => playTrack(item, queue)}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-white/[0.05]">
                      <img
                        src={
                          (
                            item.artwork ||
                            `https://i.ytimg.com/vi/${item.videoId}/hqdefault.jpg`
                          ).replace(/=w\d+-h\d+[^&]*/i, "=w200-h200-l90-rj")
                        }
                        alt={item.title}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p
                        className={`truncate text-[13px] leading-snug ${
                          isCurrent
                            ? "font-semibold text-[#38bdf8]"
                            : "font-medium text-white/90 group-hover:text-white"
                        }`}
                      >
                        {item.title}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-white/45">
                        {item.artist}
                      </p>
                    </div>
                  </button>

                  {isCurrent ? (
                    <EqualizerBars
                      playing={isPlaying}
                      className="mr-1 shrink-0"
                    />
                  ) : (
                    <span className="text-[11px] tabular-nums text-white/30 group-hover:hidden">
                      {formatTime(item.duration)}
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => removeFromQueue(idx)}
                    aria-label="Remove from queue"
                    className="hidden h-6 w-6 shrink-0 items-center justify-center rounded-full text-white/45 transition-colors hover:bg-white/10 hover:text-white group-hover:flex"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </aside>
  );
}

export function HomeLyricsPanel() {
  const { currentTrack, currentTime, seekTo } = usePlayer();
  const [synced, setSynced] = useState<LyricLine[]>([]);
  const [plain, setPlain] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const activeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!currentTrack) {
      setSynced([]);
      setPlain(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setSynced([]);
    setPlain(null);

    const params = new URLSearchParams({
      title: currentTrack.title,
      artist: currentTrack.artist,
      duration: String(currentTrack.duration || 0),
    });

    fetch(`/api/lyrics?${params.toString()}`)
      .then((r) => r.json())
      .then((data: { synced?: LyricLine[]; plain?: string | null }) => {
        if (cancelled) return;
        setSynced(data.synced || []);
        setPlain(data.plain || null);
      })
      .catch(() => {
        if (!cancelled) {
          setSynced([]);
          setPlain(null);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [currentTrack?.videoId]);

  const activeIdx = synced.reduce((acc, line, idx) => {
    if (line.time <= currentTime + 0.3) return idx;
    return acc;
  }, -1);

  useEffect(() => {
    activeRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  }, [activeIdx]);

  const rawArtwork = currentTrack
    ? currentTrack.artwork ||
      `https://i.ytimg.com/vi/${currentTrack.videoId}/hqdefault.jpg`
    : null;

  const artworkSrc = rawArtwork
    ? rawArtwork
        .replace(/=w\d+-h\d+[^&]*/i, "=w600-h600-l90-rj")
        .replace(/\/hqdefault\.jpg$/i, "/sddefault.jpg")
    : null;

  return (
    <aside className="fixed bottom-0 right-0 top-0 z-20 hidden w-72 flex-col overflow-hidden bg-transparent 2xl:flex">
      <div className="px-5 pb-3 pt-8">
        <h3 className="text-sm font-semibold tracking-tight text-white/95">
          Now Playing <span className="mx-1 text-white/40">&bull;</span> Lyrics
        </h3>
      </div>

      {currentTrack && artworkSrc ? (
        <div className="px-5 pb-4">
          <div className="relative mx-auto w-full">
            <div className="relative aspect-square w-full overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04] shadow-2xl">
              <img
                src={artworkSrc}
                alt={currentTrack.title}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
          </div>

          <div className="mt-4 text-center">
            <p className="line-clamp-2 text-[15px] font-bold leading-snug text-white">
              {currentTrack.title}
            </p>
            <ArtistLink
              artist={currentTrack.artist}
              artistId={currentTrack.artistId}
              eagerPrefetch
              className="mx-auto mt-1 block max-w-full truncate text-center text-xs font-medium text-white/50 transition-colors hover:text-[#38bdf8] hover:underline"
            />
          </div>

          <div className="mt-4 border-t border-white/[0.08]" />
        </div>
      ) : null}

      <div className="flex-1 overflow-y-auto px-5 pb-6 pt-1">
        {!currentTrack ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <div className="mb-4 flex aspect-square w-full items-center justify-center rounded-2xl border border-white/[0.08] bg-white/[0.03] text-xs text-white/30">
              No track playing
            </div>
            <p className="text-xs text-[#7c889e]">
              Play a track to see artwork &amp; live synced lyrics here.
            </p>
          </div>
        ) : loading ? (
          <div className="flex h-full items-center justify-center gap-2 text-xs text-[#9aa6bc]">
            <Loader2 className="h-4 w-4 animate-spin text-[var(--accent)]" />
            <span>Loading lyrics...</span>
          </div>
        ) : synced.length > 0 ? (
          <div className="space-y-4 py-2">
            {synced.map((line, idx) => {
              const isActive = idx === activeIdx;
              const distance = activeIdx >= 0 ? idx - activeIdx : idx;
              const colorClass = isActive
                ? "text-[var(--accent)]"
                : distance < 0
                ? "text-white/30 hover:text-white/65"
                : distance <= 2
                ? "text-white/80 hover:text-white"
                : "text-white/35 hover:text-white/75";

              return (
                <button
                  key={`${line.time}-${idx}`}
                  ref={isActive ? activeRef : null}
                  type="button"
                  onClick={() => seekTo(line.time)}
                  className={`block w-full text-left text-[15px] font-semibold leading-snug transition-colors duration-200 ${colorClass}`}
                >
                  {line.text}
                </button>
              );
            })}
          </div>
        ) : plain ? (
          <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-white/75">
            {plain}
          </pre>
        ) : (
          <div className="flex h-full items-center justify-center text-center text-xs text-[#7c889e]">
            No lyrics found for this track.
          </div>
        )}
      </div>
    </aside>
  );
}
