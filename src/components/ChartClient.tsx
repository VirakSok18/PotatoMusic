"use client";

import { useRouter } from "next/navigation";
import { ArrowLeft, ChevronDown, Loader2, Pause, Play } from "lucide-react";
import { useState } from "react";
import { ArtistLink } from "@/components/ArtistLink";
import { EqualizerBars } from "@/components/EqualizerBars";
import { usePlayer } from "@/components/PlayerContext";
import type { Track } from "@/lib/types";

function formatDuration(seconds: number): string {
  const s = Math.floor(seconds);
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

interface ChartClientProps {
  id: string;
  title: string;
  subtitle: string;
  initialTracks: Track[];
  total: number;
  initialHasMore: boolean;
}

export function ChartClient({
  id,
  title,
  subtitle,
  initialTracks,
  total,
  initialHasMore,
}: ChartClientProps) {
  const router = useRouter();
  const { currentTrack, isPlaying, playTrack, togglePlay, playAll } =
    usePlayer();

  const [tracks, setTracks] = useState<Track[]>(initialTracks);
  const [nextOffset, setNextOffset] = useState<number>(initialTracks.length);
  const [hasMore, setHasMore] = useState<boolean>(initialHasMore);
  const [loadingMore, setLoadingMore] = useState<boolean>(false);

  const handleLoadMore = async () => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    try {
      const res = await fetch(
        `/api/charts/${encodeURIComponent(id)}?offset=${nextOffset}&limit=20`
      );
      if (res.ok) {
        const data = (await res.json()) as {
          tracks?: Track[];
          hasMore?: boolean;
        };
        const incoming = data.tracks || [];
        setTracks((prev) => {
          const seen = new Set(prev.map((t) => t.videoId));
          const merged = [...prev];
          for (const t of incoming) {
            if (!seen.has(t.videoId)) {
              seen.add(t.videoId);
              merged.push(t);
            }
          }
          return merged;
        });
        setNextOffset((prev) => prev + 20);
        setHasMore(Boolean(data.hasMore));
      }
    } catch {
      // ignore
    } finally {
      setLoadingMore(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 pb-28 pt-5 sm:px-8 sm:pt-8">
      {/* Top Bar */}
      <div className="mb-6 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => router.back()}
          className="inline-flex items-center gap-2 rounded-full bg-white/[0.07] px-3.5 py-2 text-xs font-semibold text-white/85 transition-colors hover:bg-white/[0.14] hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back</span>
        </button>

        {tracks.length > 0 && (
          <button
            type="button"
            onClick={() => playAll(tracks, false)}
            className="inline-flex items-center gap-2 rounded-full bg-[#38bdf8] px-4 py-2 text-xs font-bold text-[#07131a] shadow-lg transition-transform hover:scale-[1.03] active:scale-[0.98]"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            <span>Play All</span>
          </button>
        )}
      </div>

      {/* Header */}
      <div className="mb-8">
        <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#38bdf8]">
          Live Official Ranking • Top {total}
        </p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
          {title}
        </h1>
        <p className="mt-1.5 text-sm text-[#9aa6bc]">{subtitle}</p>
      </div>

      {/* Ranked Track List */}
      <div className="divide-y divide-white/[0.05] rounded-2xl border border-white/[0.07] bg-white/[0.02]">
        {tracks.map((track, idx) => {
          const isActive = currentTrack?.videoId === track.videoId;
          return (
            <div
              key={`${track.videoId}-${idx}`}
              onClick={() => {
                if (isActive) {
                  togglePlay();
                } else {
                  playTrack(track, tracks);
                }
              }}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  if (isActive) togglePlay();
                  else playTrack(track, tracks);
                }
              }}
              className={`group flex cursor-pointer items-center gap-3.5 px-4 py-3 transition-colors sm:gap-4 sm:px-5 ${
                isActive ? "bg-white/[0.07]" : "hover:bg-white/[0.04]"
              }`}
            >
              {/* Rank Number */}
              <div className="flex w-8 shrink-0 items-center justify-center">
                {isActive && isPlaying ? (
                  <EqualizerBars playing={true} />
                ) : (
                  <span
                    className={`text-sm font-extrabold tabular-nums ${
                      idx < 3 ? "text-[#38bdf8]" : "text-white/45"
                    }`}
                  >
                    #{idx + 1}
                  </span>
                )}
              </div>

              {/* Artwork */}
              <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-white/[0.06]">
                <img
                  src={track.artwork}
                  alt={track.title}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
                <div
                  className={`absolute inset-0 flex items-center justify-center bg-black/45 transition-opacity ${
                    isActive
                      ? "opacity-100"
                      : "opacity-0 group-hover:opacity-100"
                  }`}
                >
                  {isActive && isPlaying ? (
                    <Pause className="h-4 w-4 fill-white text-white" />
                  ) : (
                    <Play className="ml-0.5 h-4 w-4 fill-white text-white" />
                  )}
                </div>
              </div>

              {/* Title + Artist */}
              <div className="min-w-0 flex-1">
                <p
                  className={`truncate text-sm font-semibold ${
                    isActive ? "text-[#38bdf8]" : "text-white"
                  }`}
                >
                  {track.title}
                </p>
                <div
                  className="truncate text-xs text-white/55"
                  onClick={(e) => e.stopPropagation()}
                >
                  <ArtistLink
                    artist={track.artist}
                    artistId={track.artistId}
                    className="hover:text-white hover:underline"
                  />
                </div>
              </div>

              {/* Album (desktop) */}
              <p className="hidden max-w-[200px] truncate text-xs text-white/40 md:block">
                {track.album || ""}
              </p>

              {/* Duration */}
              <span className="w-11 shrink-0 text-right text-xs tabular-nums text-white/45">
                {track.duration > 0 ? formatDuration(track.duration) : ""}
              </span>
            </div>
          );
        })}
      </div>

      {/* See More Button */}
      {hasMore && (
        <div className="mt-8 flex justify-center">
          <button
            type="button"
            onClick={handleLoadMore}
            disabled={loadingMore}
            className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-6 py-2.5 text-sm font-semibold text-white transition-all hover:border-white/30 hover:bg-white/[0.12] disabled:opacity-60"
          >
            {loadingMore ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin text-[#38bdf8]" />
                <span>Loading more songs...</span>
              </>
            ) : (
              <>
                <span>See More</span>
                <ChevronDown className="h-4 w-4 text-[#38bdf8]" />
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
}
