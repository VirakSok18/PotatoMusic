"use client";

import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ChevronDown,
  Loader2,
  Pause,
  Play,
  Shuffle,
} from "lucide-react";
import { useState } from "react";
import { ArtistLink } from "@/components/ArtistLink";
import { EqualizerBars } from "@/components/EqualizerBars";
import { usePlayer } from "@/components/PlayerContext";
import { VinylCard } from "@/components/VinylCard";
import type { Track } from "@/lib/types";

function formatDuration(seconds: number): string {
  const s = Math.floor(seconds);
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

function formatRank(num: number): string {
  return num < 10 ? `0${num}` : `${num}`;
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

  const handleTrackClick = (track: Track) => {
    if (currentTrack?.videoId === track.videoId) {
      togglePlay();
    } else {
      playTrack(track, tracks);
    }
  };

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

  const topThree = tracks.slice(0, 3);
  const restTracks = tracks.slice(3);
  const progressPct =
    total > 0 ? Math.min(100, (tracks.length / total) * 100) : 100;

  return (
    <div className="w-full px-5 pb-32 pt-5 sm:px-8 lg:px-10 sm:pt-7">
      {/* Full-Width Header Bar */}
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.08] pb-5">
        <div className="min-w-0">
          <button
            type="button"
            onClick={() => router.back()}
            className="mb-2.5 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-white/50 transition-colors hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back</span>
          </button>
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <h1 className="text-3xl font-black tracking-tight text-white sm:text-5xl">
              {title}
            </h1>
            <span className="text-xs font-bold uppercase tracking-[0.22em] text-[#38bdf8]">
              Live Top {total}
            </span>
          </div>
          <p className="mt-1 text-sm text-white/50">{subtitle}</p>
        </div>

        {tracks.length > 0 && (
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => playAll(tracks, false)}
              className="inline-flex h-10 items-center gap-2 rounded-full bg-white px-5 text-xs font-bold uppercase tracking-[0.12em] text-black transition-transform hover:scale-[1.03] active:scale-[0.98]"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>Play Chart</span>
            </button>
            <button
              type="button"
              onClick={() => playAll(tracks, true)}
              aria-label="Shuffle chart"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/[0.04] text-white/80 transition-colors hover:border-white/35 hover:bg-white/[0.1] hover:text-white"
            >
              <Shuffle className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      {/* Full-Width Top 3 Podium Strip */}
      {topThree.length > 0 && (
        <section className="mb-10 grid grid-cols-1 gap-5 md:grid-cols-3">
          {topThree.map((track, idx) => {
            const rankNum = idx + 1;
            const isActive = currentTrack?.videoId === track.videoId;
            return (
              <div
                key={`${track.videoId}-${rankNum}`}
                role="button"
                tabIndex={0}
                onClick={() => handleTrackClick(track)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    handleTrackClick(track);
                  }
                }}
                className={`group relative flex cursor-pointer items-center gap-4 overflow-hidden rounded-2xl border p-4 transition-all ${
                  isActive
                    ? "border-[#38bdf8]/45 bg-[#38bdf8]/[0.08]"
                    : "border-white/[0.09] bg-white/[0.03] hover:border-white/[0.2] hover:bg-white/[0.05]"
                }`}
              >
                {/* Ambient cover glow */}
                <div
                  className="pointer-events-none absolute -inset-8 opacity-20 blur-2xl transition-opacity duration-500 group-hover:opacity-35"
                  style={{
                    backgroundImage: `url(${track.artwork})`,
                    backgroundSize: "cover",
                    backgroundPosition: "center",
                  }}
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/70 via-black/55 to-black/80" />

                {/* Oversized rank watermark */}
                <span className="pointer-events-none absolute right-3.5 top-1.5 select-none font-mono text-6xl font-black tracking-tighter text-white/[0.07]">
                  {formatRank(rankNum)}
                </span>

                {/* Artwork */}
                <div className="relative z-10 h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-white/[0.06] shadow-xl ring-1 ring-white/15">
                  <img
                    src={track.artwork}
                    alt={track.title}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <div
                    className={`absolute inset-0 flex items-center justify-center bg-black/45 transition-opacity ${
                      isActive
                        ? "opacity-100"
                        : "opacity-0 group-hover:opacity-100"
                    }`}
                  >
                    {isActive && isPlaying ? (
                      <Pause className="h-5 w-5 fill-white text-white" />
                    ) : (
                      <Play className="ml-0.5 h-5 w-5 fill-white text-white" />
                    )}
                  </div>
                </div>

                {/* Info */}
                <div className="relative z-10 min-w-0 flex-1 pr-4">
                  <div className="mb-1 flex items-center gap-2">
                    <span className="font-mono text-xs font-black uppercase tracking-wider text-[#38bdf8]">
                      #{rankNum}
                    </span>
                    {isActive && isPlaying && <EqualizerBars playing={true} />}
                  </div>
                  <p
                    className={`line-clamp-2 text-base font-bold leading-snug ${
                      isActive ? "text-[#38bdf8]" : "text-white"
                    }`}
                  >
                    {track.title}
                  </p>
                  <div
                    className="mt-1 truncate text-xs text-white/65"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <ArtistLink
                      artist={track.artist}
                      artistId={track.artistId}
                      className="hover:text-white hover:underline"
                    />
                  </div>
                  {track.duration > 0 && (
                    <p className="mt-1.5 font-mono text-[11px] text-white/40">
                      {formatDuration(track.duration)}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* Full-Width 5-Column Vinyl Grid (#4–#100) */}
      {restTracks.length > 0 && (
        <section>
          <div className="mb-5 flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-[0.22em] text-white/45">
              Ranked #04 – #{formatRank(tracks.length)}
            </h2>
          </div>

          <div className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {restTracks.map((track, idx) => {
              const rankNum = idx + 4;
              return (
                <div key={`${track.videoId}-${rankNum}`} className="relative">
                  <span className="pointer-events-none absolute left-2 top-2 z-10 rounded-md bg-black/75 px-1.5 py-0.5 font-mono text-[11px] font-bold tabular-nums text-white backdrop-blur-md">
                    #{rankNum}
                  </span>
                  <VinylCard track={track} queue={tracks} />
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Progress & See More Footer */}
      <div className="mt-14 flex flex-col items-center gap-4">
        <div className="flex w-full max-w-xs flex-col items-center gap-2">
          <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-white/40">
            Showing {tracks.length} of {total}
          </span>
          <div className="h-[2px] w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-[#38bdf8] transition-all duration-500"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {hasMore && (
          <button
            type="button"
            onClick={handleLoadMore}
            disabled={loadingMore}
            className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.05] px-7 py-2.5 text-xs font-bold uppercase tracking-[0.16em] text-white transition-all hover:border-white/35 hover:bg-white/[0.12] disabled:opacity-60"
          >
            {loadingMore ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#38bdf8]" />
                <span>Loading next 20...</span>
              </>
            ) : (
              <>
                <span>See More</span>
                <ChevronDown className="h-4 w-4 text-[#38bdf8]" />
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );
}
