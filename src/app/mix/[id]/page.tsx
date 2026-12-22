"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Heart, Pause, Play, Plus, Shuffle } from "lucide-react";
import { useEffect, useState } from "react";
import { ArtistLink } from "@/components/ArtistLink";
import { EqualizerBars } from "@/components/EqualizerBars";
import { usePlayer } from "@/components/PlayerContext";
import { formatTime } from "@/lib/storage";
import type { AlbumSummary, Track } from "@/lib/types";

interface DailyMix {
  id: string;
  number: string;
  title: string;
  inspiredBy: string;
  leftArt: string;
  centerArt: string;
  rightArt: string;
  palette: string;
  tracks: Track[];
}

const DAILY_MIXES_KEY = "potatomusic_daily_mixes_v2";
const MADE_FOR_YOU_KEY = "potatomusic_made_for_you_v1";

function getHdArtwork(artwork?: string, videoId?: string): string {
  const raw =
    artwork ||
    (videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : "");
  return raw
    .replace(/=w\d+-h\d+[^&]*/i, "=w300-h300-l90-rj")
    .replace(/\/hqdefault\.jpg$/i, "/sddefault.jpg");
}

export default function MixDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const mixId = decodeURIComponent(params.id || "");

  const {
    currentTrack,
    isPlaying,
    playTrack,
    playAll,
    togglePlay,
    addToQueue,
    isLiked,
    toggleLike,
  } = usePlayer();

  const [mix, setMix] = useState<DailyMix | null>(null);
  const [otherMixes, setOtherMixes] = useState<DailyMix[]>([]);
  const [relatedAlbums, setRelatedAlbums] = useState<AlbumSummary[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [sleeveHovered, setSleeveHovered] = useState(false);

  useEffect(() => {
    try {
      let found: DailyMix | null = null;
      const allMixes: DailyMix[] = [];
      for (const key of [DAILY_MIXES_KEY, MADE_FOR_YOU_KEY]) {
        const raw = window.localStorage.getItem(key);
        if (!raw) continue;
        const parsed = JSON.parse(raw) as { date: string; mixes: DailyMix[] };
        if (parsed.mixes) allMixes.push(...parsed.mixes);
        const match = parsed.mixes?.find((m) => m.id === mixId);
        if (match && !found) {
          found = match;
        }
      }
      setMix(found);
      setOtherMixes(
        allMixes.filter((m) => m.id !== mixId).slice(0, 5)
      );
    } catch {
      setMix(null);
    } finally {
      setLoaded(true);
    }
  }, [mixId]);

  // Load related albums by the lead artist of this mix
  useEffect(() => {
    const leadArtist = mix?.tracks?.[0]?.artist;
    if (!leadArtist) {
      setRelatedAlbums([]);
      return;
    }
    let cancelled = false;
    fetch(`/api/search?q=${encodeURIComponent(leadArtist)}`)
      .then((r) => r.json())
      .then((data: { albums?: AlbumSummary[] }) => {
        if (!cancelled) {
          setRelatedAlbums((data.albums || []).slice(0, 5));
        }
      })
      .catch(() => {
        if (!cancelled) setRelatedAlbums([]);
      });
    return () => {
      cancelled = true;
    };
  }, [mix?.id]);

  if (!loaded) {
    return (
      <div className="w-full animate-pulse px-5 pb-20 pt-4 sm:px-8">
        <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-[310px_minmax(0,1fr)] xl:grid-cols-[340px_minmax(0,1fr)]">
          <aside>
            <div className="mb-5 h-7 w-16 rounded-full bg-white/[0.06]" />
            <div className="mb-6 aspect-square w-[78%] max-w-[260px] rounded-3xl bg-white/[0.07]" />
            <div className="h-3 w-24 rounded bg-white/[0.06]" />
            <div className="mt-2 h-8 w-56 rounded-lg bg-white/[0.09]" />
            <div className="mt-6 flex gap-2.5">
              <div className="h-11 flex-1 rounded-full bg-white/[0.08]" />
              <div className="h-11 w-28 rounded-full bg-white/[0.06]" />
            </div>
          </aside>
          <section className="space-y-2">
            {Array.from({ length: 8 }).map((_, i) => (
              <div
                key={i}
                className="flex items-center gap-3.5 rounded-2xl px-3.5 py-2.5"
              >
                <div className="h-12 w-12 rounded-xl bg-white/[0.07]" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-48 rounded bg-white/[0.08]" />
                  <div className="h-3 w-28 rounded bg-white/[0.05]" />
                </div>
              </div>
            ))}
          </section>
        </div>
      </div>
    );
  }

  if (!mix) {
    return (
      <div className="w-full px-5 pb-16 pt-12 text-center sm:px-8">
        <p className="text-base font-semibold text-white">Mix not found</p>
        <p className="mt-1 text-sm text-white/45">
          This daily mix may have refreshed. Head back to Home to see today&apos;s
          mixes.
        </p>
        <button
          type="button"
          onClick={() => router.push("/")}
          className="mt-5 inline-flex h-9 items-center gap-2 rounded-full bg-[#38bdf8] px-5 text-xs font-semibold text-[#07131a]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Home</span>
        </button>
      </div>
    );
  }

  const isMixPlaying = Boolean(
    isPlaying &&
      currentTrack &&
      mix.tracks.some((t) => t.videoId === currentTrack.videoId)
  );

  const totalSeconds = mix.tracks.reduce((sum, t) => sum + (t.duration || 0), 0);
  const totalMins = Math.round(totalSeconds / 60);

  return (
    <div className="w-full px-5 pb-20 pt-4 sm:px-8">
      {/* Split-Stage Layout: Sticky Vinyl Showcase + Back Button Left + Floating Tracklist Right */}
      <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-[310px_minmax(0,1fr)] xl:grid-cols-[340px_minmax(0,1fr)]">
        {/* Left Sticky Stage */}
        <aside className="lg:sticky lg:top-6">
          <button
            type="button"
            onClick={() => router.back()}
            className="mb-5 inline-flex items-center gap-1.5 rounded-full bg-white/[0.05] px-3 py-1.5 text-xs font-medium text-white/65 transition-colors hover:bg-white/[0.1] hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back</span>
          </button>
          {/* Dramatic Record-Sleeve + Spring Slide-Out Vinyl */}
          <div
            onMouseEnter={() => setSleeveHovered(true)}
            onMouseLeave={() => setSleeveHovered(false)}
            onClick={() => playAll(mix.tracks, false)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                playAll(mix.tracks, false);
              }
            }}
            className="relative mx-auto mb-6 flex w-full max-w-[300px] cursor-pointer items-center justify-start overflow-visible lg:mx-0 lg:max-w-none"
          >
            {/* Spring slide-out shiny dark metallic vinyl disc */}
            <motion.div
              className="pointer-events-none absolute left-4 flex aspect-square w-[74%] items-center justify-center overflow-hidden rounded-full border border-white/20 shadow-[inset_0_0_16px_rgba(255,255,255,0.18),0_18px_40px_rgba(0,0,0,0.65)]"
              style={{
                background:
                  "conic-gradient(from 25deg, #16171a 0deg, #4b4f58 26deg, #0d0e11 60deg, #2d3037 108deg, #5c616c 148deg, #0b0c0e 196deg, #32363e 236deg, #636975 272deg, #121316 318deg, #16171a 360deg)",
              }}
              initial={{ x: "8%", rotate: 0 }}
              animate={{
                x: sleeveHovered || isMixPlaying ? "38%" : "8%",
                rotate: sleeveHovered || isMixPlaying ? 180 : 0,
              }}
              transition={{ type: "spring", stiffness: 80, damping: 15, mass: 1 }}
            >
              <div
                className="pointer-events-none absolute inset-0 rounded-full opacity-45"
                style={{
                  background:
                    "radial-gradient(circle at 30% 25%, rgba(255,255,255,0.28), transparent 52%)",
                }}
              />
              <div className="relative z-10 flex h-[40%] w-[40%] items-center justify-center overflow-hidden rounded-full border-2 border-white/25 bg-[#0a0a0c]">
                <img
                  src={mix.centerArt}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 h-full w-full object-cover"
                />
                <div className="z-10 h-2.5 w-2.5 rounded-full bg-[#0a0a0c] ring-2 ring-white/40" />
              </div>
            </motion.div>

            {/* Opaque Main Fanned Mix Sleeve (tilts slightly on hover) */}
            <motion.div
              className="relative z-10 aspect-square w-[78%] overflow-hidden rounded-3xl bg-[#101016] shadow-[0_24px_60px_rgba(0,0,0,0.7)]"
              initial={{ rotate: 0, x: 0 }}
              animate={{
                rotate: sleeveHovered ? -3 : 0,
                x: sleeveHovered ? -6 : 0,
              }}
              transition={{ type: "spring", stiffness: 150, damping: 20 }}
            >
              <div
                className={`flex h-full w-full flex-col justify-between bg-gradient-to-br p-5 ${mix.palette}`}
              >
                <div className="flex items-center justify-between">
                  <span className="rounded-full bg-black/45 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.2em] text-white/85 backdrop-blur-md">
                    Mix {mix.number}
                  </span>
                  {isMixPlaying && <EqualizerBars playing />}
                </div>

                <div className="relative mx-auto flex h-28 w-full items-center justify-center">
                  <img
                    src={mix.leftArt}
                    alt=""
                    aria-hidden="true"
                    referrerPolicy="no-referrer"
                    className="h-20 w-20 -translate-x-9 -rotate-12 rounded-xl object-cover opacity-85 shadow-xl"
                  />
                  <img
                    src={mix.centerArt}
                    alt={mix.title}
                    referrerPolicy="no-referrer"
                    className="absolute z-10 h-28 w-28 rounded-2xl object-cover shadow-2xl ring-2 ring-white/25"
                  />
                  <img
                    src={mix.rightArt}
                    alt=""
                    aria-hidden="true"
                    referrerPolicy="no-referrer"
                    className="h-20 w-20 translate-x-9 rotate-12 rounded-xl object-cover opacity-85 shadow-xl"
                  />
                </div>

                <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-white/55">
                  Refreshes Daily
                </span>
              </div>
            </motion.div>
          </div>

          {/* Mix Info */}
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#38bdf8]">
              Curated Mix {mix.number}
            </p>
            <h1 className="mt-1 text-3xl font-bold tracking-tight text-white">
              {mix.title}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-white/55">
              {mix.inspiredBy}
            </p>
            <p className="mt-2 text-xs font-medium text-white/35">
              {mix.tracks.length} songs
              {totalMins > 0 ? ` · about ${totalMins} min` : ""}
            </p>

            {/* Overlapping Cover Stack */}
            <div className="mt-4 flex items-center -space-x-2">
              {mix.tracks.slice(0, 5).map((t, i) => (
                <img
                  key={`${t.videoId}-av-${i}`}
                  src={getHdArtwork(t.artwork, t.videoId)}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  className="h-7 w-7 rounded-full object-cover ring-2 ring-[#0a0a0c]"
                />
              ))}
              {mix.tracks.length > 5 && (
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/[0.1] text-[10px] font-semibold text-white/75 ring-2 ring-[#0a0a0c]">
                  +{mix.tracks.length - 5}
                </span>
              )}
            </div>

            {/* Action Buttons */}
            <div className="mt-6 flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => playAll(mix.tracks, false)}
                className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-full bg-[#38bdf8] px-5 text-sm font-semibold text-[#07131a] shadow-lg transition-transform hover:scale-[1.02] active:scale-[0.98]"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>Play Mix</span>
              </button>
              <button
                type="button"
                onClick={() => playAll(mix.tracks, true)}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-white/[0.08] px-5 text-sm font-semibold text-white transition-colors hover:bg-white/[0.14]"
              >
                <Shuffle className="h-4 w-4 text-[#38bdf8]" />
                <span>Shuffle</span>
              </button>
            </div>
          </div>
        </aside>

        {/* Right Column: Floating Borderless Track Cards (No Spreadsheet Box) */}
        <section className="space-y-1.5">
          {mix.tracks.map((track, idx) => {
            const isCurrent = currentTrack?.videoId === track.videoId;
            const liked = isLiked(track.videoId);
            return (
              <div
                key={`${track.videoId}-${idx}`}
                className={`group flex items-center gap-3.5 rounded-2xl px-3.5 py-2.5 transition-all duration-200 ${
                  isCurrent
                    ? "bg-white/[0.09]"
                    : "hover:bg-white/[0.055]"
                }`}
              >
                {/* Track number / Equalizer */}
                <span className="w-6 shrink-0 text-center text-xs font-semibold tabular-nums text-white/35">
                  {isCurrent ? (
                    <EqualizerBars playing={isPlaying} className="mx-auto" />
                  ) : (
                    String(idx + 1).padStart(2, "0")
                  )}
                </span>

                {/* Crisp 48x48 Cover with hover Play overlay */}
                <button
                  type="button"
                  onClick={() => {
                    if (isCurrent) {
                      togglePlay();
                    } else {
                      playTrack(track, mix.tracks);
                    }
                  }}
                  className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-white/[0.05] shadow-md"
                >
                  <img
                    src={getHdArtwork(track.artwork, track.videoId)}
                    alt={track.title}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <span
                    className={`absolute inset-0 flex items-center justify-center bg-black/50 transition-opacity ${
                      isCurrent
                        ? "opacity-100"
                        : "opacity-0 group-hover:opacity-100"
                    }`}
                  >
                    {isCurrent && isPlaying ? (
                      <Pause className="h-4 w-4 fill-white text-white" />
                    ) : (
                      <Play className="ml-0.5 h-4 w-4 fill-white text-white" />
                    )}
                  </span>
                </button>

                {/* Title + Clickable Artist */}
                <div className="min-w-0 flex-1 text-left">
                  <button
                    type="button"
                    onClick={() => playTrack(track, mix.tracks)}
                    className={`block w-full truncate text-left text-[15px] font-semibold leading-snug transition-colors hover:text-[#38bdf8] ${
                      isCurrent ? "text-[#38bdf8]" : "text-white/95"
                    }`}
                  >
                    {track.title}
                  </button>
                  <ArtistLink
                    artist={track.artist}
                    artistId={track.artistId}
                    className="mt-0.5 block max-w-full truncate text-xs text-white/45 transition-colors hover:text-white/85 hover:underline"
                  />
                </div>

                {/* Duration */}
                {track.duration > 0 && (
                  <span className="hidden text-xs tabular-nums text-white/35 sm:inline">
                    {formatTime(track.duration)}
                  </span>
                )}

                {/* Actions */}
                <div className="flex shrink-0 items-center gap-1 opacity-70 transition-opacity group-hover:opacity-100">
                  <button
                    type="button"
                    onClick={() => toggleLike(track)}
                    aria-label="Like track"
                    className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors hover:bg-white/10 ${
                      liked ? "text-[#38bdf8]" : "text-white/45 hover:text-white"
                    }`}
                  >
                    <Heart
                      className={`h-4 w-4 ${liked ? "fill-current" : ""}`}
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => addToQueue(track)}
                    aria-label="Add to queue"
                    className="flex h-8 w-8 items-center justify-center rounded-full text-white/45 transition-colors hover:bg-white/10 hover:text-white"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </section>
      </div>

      {/* Similar Mixes You Might Like */}
      {otherMixes.length > 0 && (
        <section className="mt-14">
          <h2 className="mb-5 text-2xl font-bold tracking-tight text-white">
            More Mixes For You
          </h2>
          <div className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 lg:grid-cols-5">
            {otherMixes.map((other) => (
              <Link
                key={other.id}
                href={`/mix/${encodeURIComponent(other.id)}`}
                className="group flex flex-col"
              >
                <div
                  className={`relative mb-3 flex aspect-square w-full flex-col justify-between overflow-hidden rounded-2xl bg-gradient-to-br p-3.5 ${other.palette}`}
                >
                  <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-white/70">
                    Mix {other.number}
                  </span>
                  <div className="relative mx-auto flex h-20 w-full items-center justify-center">
                    <img
                      src={other.leftArt}
                      alt=""
                      aria-hidden="true"
                      referrerPolicy="no-referrer"
                      className="h-14 w-14 -translate-x-7 -rotate-12 rounded-lg object-cover opacity-80"
                    />
                    <img
                      src={other.centerArt}
                      alt={other.title}
                      referrerPolicy="no-referrer"
                      className="absolute z-10 h-18 w-18 rounded-xl object-cover shadow-xl ring-2 ring-white/20 transition-transform duration-300 group-hover:scale-105"
                    />
                    <img
                      src={other.rightArt}
                      alt=""
                      aria-hidden="true"
                      referrerPolicy="no-referrer"
                      className="h-14 w-14 translate-x-7 rotate-12 rounded-lg object-cover opacity-80"
                    />
                  </div>
                  <p className="truncate text-sm font-bold text-white">
                    {other.title}
                  </p>
                </div>
                <p className="line-clamp-2 text-xs text-white/45">
                  {other.inspiredBy}
                </p>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Albums You Might Also Like */}
      {relatedAlbums.length > 0 && (
        <section className="mt-12">
          <h2 className="mb-5 text-2xl font-bold tracking-tight text-white">
            Albums You Might Also Like
          </h2>
          <div className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 lg:grid-cols-5">
            {relatedAlbums.map((alb, idx) => (
              <Link
                key={`${alb.albumId}-${idx}`}
                href={`/album/${encodeURIComponent(alb.albumId)}`}
                className="group flex flex-col"
              >
                <div className="mb-2.5 aspect-square w-full overflow-hidden rounded-xl bg-white/[0.05]">
                  {alb.artwork && (
                    <img
                      src={getHdArtwork(alb.artwork)}
                      alt={alb.name}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  )}
                </div>
                <p className="truncate text-sm font-semibold text-white transition-colors group-hover:text-[#38bdf8]">
                  {alb.name}
                </p>
                <p className="mt-0.5 truncate text-xs text-white/45">
                  {alb.artist}
                  {alb.year ? ` · ${alb.year}` : ""}
                </p>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
