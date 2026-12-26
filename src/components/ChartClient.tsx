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

  const rankOne = tracks[0] || null;
  const podiumRunners = tracks.slice(1, 3);
  const restTracks = tracks.slice(3);
  const progressPct = total > 0 ? Math.min(100, (tracks.length / total) * 100) : 100;

  return (
    <div className="mx-auto max-w-6xl px-4 pb-32 pt-5 sm:px-8 sm:pt-8">
      {/* Top Editorial Header Bar */}
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.08] pb-6">
        <div className="min-w-0">
          <button
            type="button"
            onClick={() => router.back()}
            className="mb-3 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-white/50 transition-colors hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back</span>
          </button>
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <h1 className="text-4xl font-black tracking-tight text-white sm:text-5xl">
              {title}
            </h1>
            <span className="text-xs font-bold uppercase tracking-[0.22em] text-[#38bdf8]">
              Live Top {total}
            </span>
          </div>
          <p className="mt-1.5 text-sm text-white/50">{subtitle}</p>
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

      {/* Top 3 Editorial Podium Bento */}
      {rankOne && (
        <section className="mb-12 grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* #1 Spotlight Card */}
          {(() => {
            const isActive = currentTrack?.videoId === rankOne.videoId;
            return (
              <div
                role="button"
                tabIndex={0}
                onClick={() => handleTrackClick(rankOne)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    handleTrackClick(rankOne);
                  }
                }}
                className="group relative flex cursor-pointer flex-col justify-between overflow-hidden rounded-3xl border border-white/[0.1] bg-white/[0.03] p-5 transition-colors hover:border-white/[0.2] sm:flex-row sm:items-center sm:gap-7 sm:p-7 lg:col-span-7"
              >
                {/* Ambient blurred cover glow */}
                <div
                  className="pointer-events-none absolute -inset-10 opacity-25 blur-3xl transition-opacity duration-500 group-hover:opacity-40"
                  style={{
                    backgroundImage: `url(${rankOne.artwork})`,
                    backgroundSize: "cover",
                    backgroundPosition: "center",
                  }}
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/75 via-black/55 to-black/80" />

                {/* Oversized #01 watermark */}
                <span className="pointer-events-none absolute right-5 top-3 select-none font-mono text-7xl font-black tracking-tighter text-white/[0.07] sm:text-8xl">
                  01
                </span>

                {/* Artwork + Peek Vinyl */}
                <div className="relative z-10 mb-5 flex shrink-0 items-center sm:mb-0">
                  <div className="relative h-40 w-40 sm:h-44 sm:w-44">
                    {/* Peeking metallic vinyl disc */}
                    <div className="pointer-events-none absolute right-0 top-1/2 h-[88%] w-[88%] -translate-y-1/2 translate-x-5 rounded-full bg-[radial-gradient(circle_at_center,#1b1b20_0%,#0c0c0f_45%,#1d1d24_70%,#0a0a0d_100%)] shadow-2xl ring-1 ring-white/15 transition-transform duration-500 ease-out group-hover:translate-x-9 group-hover:rotate-45">
                      <div className="absolute left-1/2 top-1/2 h-10 w-10 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/20 bg-black/80" />
                    </div>
                    <img
                      src={rankOne.artwork}
                      alt={rankOne.title}
                      referrerPolicy="no-referrer"
                      className="relative z-10 h-full w-full rounded-2xl object-cover shadow-2xl ring-1 ring-white/15"
                    />
                  </div>
                </div>

                {/* Track Info */}
                <div className="relative z-10 flex min-w-0 flex-1 flex-col justify-center">
                  <div className="mb-2 inline-flex items-center gap-2">
                    <span className="text-xs font-black uppercase tracking-[0.2em] text-[#38bdf8]">
                      #1 Right Now
                    </span>
                    {isActive && isPlaying && <EqualizerBars playing={true} />}
                  </div>
                  <h2
                    className={`line-clamp-2 text-2xl font-extrabold leading-tight tracking-tight sm:text-3xl ${
                      isActive ? "text-[#38bdf8]" : "text-white"
                    }`}
                  >
                    {rankOne.title}
                  </h2>
                  <div
                    className="mt-1.5 truncate text-sm font-medium text-white/75"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <ArtistLink
                      artist={rankOne.artist}
                      artistId={rankOne.artistId}
                      className="hover:text-white hover:underline"
                    />
                  </div>
                  {rankOne.album && (
                    <p className="mt-1 truncate text-xs text-white/40">
                      {rankOne.album}
                    </p>
                  )}
                  <div className="mt-5 flex items-center gap-3">
                    <span className="inline-flex h-9 items-center gap-2 rounded-full bg-[#38bdf8] px-4 text-xs font-bold text-[#07131a] shadow-lg transition-transform group-hover:scale-105">
                      {isActive && isPlaying ? (
                        <>
                          <Pause className="h-3.5 w-3.5 fill-current" />
                          <span>Playing</span>
                        </>
                      ) : (
                        <>
                          <Play className="ml-0.5 h-3.5 w-3.5 fill-current" />
                          <span>Play #1</span>
                        </>
                      )}
                    </span>
                    {rankOne.duration > 0 && (
                      <span className="font-mono text-xs text-white/45">
                        {formatDuration(rankOne.duration)}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })()}

          {/* #2 and #3 Stacked Showcase Cards */}
          <div className="flex flex-col gap-4 lg:col-span-5">
            {podiumRunners.map((track, i) => {
              const rankNum = i + 2;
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
                  className={`group relative flex flex-1 cursor-pointer items-center gap-4 overflow-hidden rounded-3xl border p-4 transition-all ${
                    isActive
                      ? "border-[#38bdf8]/40 bg-[#38bdf8]/[0.08]"
                      : "border-white/[0.08] bg-white/[0.025] hover:border-white/[0.18] hover:bg-white/[0.05]"
                  }`}
                >
                  <span className="pointer-events-none absolute right-4 top-2 select-none font-mono text-5xl font-black tracking-tighter text-white/[0.06]">
                    {formatRank(rankNum)}
                  </span>

                  <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl bg-white/[0.06] shadow-lg">
                    <img
                      src={track.artwork}
                      alt={track.title}
                      loading="lazy"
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

                  <div className="relative z-10 min-w-0 flex-1 pr-6">
                    <div className="mb-0.5 flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#38bdf8]">
                        #{rankNum}
                      </span>
                      {isActive && isPlaying && (
                        <EqualizerBars playing={true} />
                      )}
                    </div>
                    <p
                      className={`truncate text-base font-bold ${
                        isActive ? "text-[#38bdf8]" : "text-white"
                      }`}
                    >
                      {track.title}
                    </p>
                    <div
                      className="mt-0.5 truncate text-xs text-white/60"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <ArtistLink
                        artist={track.artist}
                        artistId={track.artistId}
                        className="hover:text-white hover:underline"
                      />
                    </div>
                    {track.duration > 0 && (
                      <p className="mt-1 font-mono text-[11px] text-white/35">
                        {formatDuration(track.duration)}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* #4+ Two-Column Architectural Index */}
      {restTracks.length > 0 && (
        <section>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-[0.22em] text-white/45">
              Chart Index • #04 – #{formatRank(tracks.length)}
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-x-10 lg:grid-cols-2">
            {restTracks.map((track, idx) => {
              const rankNum = idx + 4;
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
                  className={`group relative flex cursor-pointer items-center gap-3.5 border-b border-white/[0.06] py-3 pl-2 pr-2 transition-colors ${
                    isActive
                      ? "bg-white/[0.05]"
                      : "hover:bg-white/[0.03]"
                  }`}
                >
                  {/* Active left bar */}
                  {isActive && (
                    <span className="absolute inset-y-2 left-0 w-[3px] rounded-full bg-[#38bdf8]" />
                  )}

                  {/* Oversized monospace rank */}
                  <div className="flex w-9 shrink-0 items-center justify-center">
                    {isActive && isPlaying ? (
                      <EqualizerBars playing={true} />
                    ) : (
                      <span className="font-mono text-sm font-bold tabular-nums text-white/35 transition-colors group-hover:text-white/75">
                        {formatRank(rankNum)}
                      </span>
                    )}
                  </div>

                  {/* Artwork */}
                  <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-white/[0.06]">
                    <img
                      src={track.artwork}
                      alt={track.title}
                      loading="lazy"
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
                        <Pause className="h-4 w-4 fill-white text-white" />
                      ) : (
                        <Play className="ml-0.5 h-4 w-4 fill-white text-white" />
                      )}
                    </div>
                  </div>

                  {/* Title & Artist */}
                  <div className="min-w-0 flex-1">
                    <p
                      className={`truncate text-sm font-semibold ${
                        isActive ? "text-[#38bdf8]" : "text-white"
                      }`}
                    >
                      {track.title}
                    </p>
                    <div
                      className="truncate text-xs text-white/50"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <ArtistLink
                        artist={track.artist}
                        artistId={track.artistId}
                        className="hover:text-white hover:underline"
                      />
                    </div>
                  </div>

                  {/* Duration */}
                  <span className="shrink-0 font-mono text-xs tabular-nums text-white/35">
                    {track.duration > 0 ? formatDuration(track.duration) : ""}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Progress & See More Footer */}
      <div className="mt-12 flex flex-col items-center gap-4">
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
