"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Heart, Pause, Play, Plus, Shuffle } from "lucide-react";
import { useEffect, useState } from "react";
import { ArtistLink } from "@/components/ArtistLink";
import { EqualizerBars } from "@/components/EqualizerBars";
import { usePlayer } from "@/components/PlayerContext";
import { formatTime } from "@/lib/storage";
import type { AlbumDetail, AlbumSummary } from "@/lib/types";

function getHdUrl(url?: string, size = 600): string {
  if (!url) return "";
  return url
    .replace(/=w\d+-h\d+[^&]*/i, `=w${size}-h${size}-l90-rj`)
    .replace(/\/hqdefault\.jpg$/i, "/sddefault.jpg");
}

export function AlbumClient({ album }: { album: AlbumDetail }) {
  const router = useRouter();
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

  const [sleeveHovered, setSleeveHovered] = useState(false);
  const [moreByArtist, setMoreByArtist] = useState<AlbumSummary[]>([]);
  const [similarAlbums, setSimilarAlbums] = useState<AlbumSummary[]>([]);

  useEffect(() => {
    let cancelled = false;

    async function loadRelated() {
      // 1. If we have the exact artistId, fetch their VERIFIED discography directly
      if (album.artistId) {
        try {
          const res = await fetch(
            `/api/artist/${encodeURIComponent(album.artistId)}`
          );
          if (res.ok) {
            const data: {
              albums?: AlbumSummary[];
              singles?: AlbumSummary[];
            } = await res.json();
            if (cancelled) return;
            const verifiedReleases = [
              ...(data.albums || []),
              ...(data.singles || []),
            ].filter((a) => a.albumId !== album.albumId);
            setMoreByArtist(verifiedReleases.slice(0, 5));
            setSimilarAlbums([]);
            return;
          }
        } catch {
          // fall through to exact-name match fallback
        }
      }

      // 2. Fallback: exact normalized artist name match only (never partial substring collisions)
      if (!album.artist) return;
      try {
        const res = await fetch(
          `/api/search?q=${encodeURIComponent(album.artist)}`
        );
        const data: { albums?: AlbumSummary[] } = await res.json();
        if (cancelled) return;
        const target = album.artist.toLowerCase().trim();
        const exactMatches = (data.albums || []).filter(
          (a) =>
            a.albumId !== album.albumId &&
            a.artist.toLowerCase().trim() === target
        );
        setMoreByArtist(exactMatches.slice(0, 5));
        setSimilarAlbums([]);
      } catch {
        if (!cancelled) {
          setMoreByArtist([]);
          setSimilarAlbums([]);
        }
      }
    }

    loadRelated();
    return () => {
      cancelled = true;
    };
  }, [album.albumId, album.artistId, album.artist]);

  const coverArt = getHdUrl(album.artwork, 700);
  const isAlbumPlaying = Boolean(
    isPlaying &&
      currentTrack &&
      album.tracks.some((t) => t.videoId === currentTrack.videoId)
  );

  const totalSeconds = album.tracks.reduce(
    (sum, t) => sum + (t.duration || 0),
    0
  );
  const totalMins = Math.round(totalSeconds / 60);

  return (
    <div className="w-full px-5 pb-20 pt-4 sm:px-8">
      {/* Split-Stage Layout matching Playlist Page */}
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

          {/* Opaque Album Sleeve + Spring Slide-Out Vinyl */}
          <div
            onMouseEnter={() => setSleeveHovered(true)}
            onMouseLeave={() => setSleeveHovered(false)}
            onClick={() => album.tracks.length > 0 && playAll(album.tracks, false)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                if (album.tracks.length > 0) playAll(album.tracks, false);
              }
            }}
            className="relative mx-auto mb-6 flex w-full max-w-[300px] cursor-pointer items-center justify-start overflow-visible lg:mx-0 lg:max-w-none"
          >
            {/* Spring slide-out metallic vinyl disc */}
            <motion.div
              className="pointer-events-none absolute left-4 flex aspect-square w-[74%] items-center justify-center overflow-hidden rounded-full border border-white/20 shadow-[inset_0_0_16px_rgba(255,255,255,0.18),0_18px_40px_rgba(0,0,0,0.65)]"
              style={{
                background:
                  "conic-gradient(from 25deg, #16171a 0deg, #4b4f58 26deg, #0d0e11 60deg, #2d3037 108deg, #5c616c 148deg, #0b0c0e 196deg, #32363e 236deg, #636975 272deg, #121316 318deg, #16171a 360deg)",
              }}
              initial={{ x: "8%", rotate: 0 }}
              animate={{
                x: sleeveHovered || isAlbumPlaying ? "38%" : "8%",
                rotate: sleeveHovered || isAlbumPlaying ? 180 : 0,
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
                {coverArt && (
                  <img
                    src={coverArt}
                    alt=""
                    aria-hidden="true"
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                )}
                <div className="z-10 h-2.5 w-2.5 rounded-full bg-[#0a0a0c] ring-2 ring-white/40" />
              </div>
            </motion.div>

            {/* Opaque Album Cover Sleeve */}
            <motion.div
              className="relative z-10 aspect-square w-[78%] overflow-hidden rounded-3xl bg-[#101016] shadow-[0_24px_60px_rgba(0,0,0,0.7)]"
              initial={{ rotate: 0, x: 0 }}
              animate={{
                rotate: sleeveHovered ? -3 : 0,
                x: sleeveHovered ? -6 : 0,
              }}
              transition={{ type: "spring", stiffness: 150, damping: 20 }}
            >
              {coverArt && (
                <img
                  src={coverArt}
                  alt={album.name}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              )}
            </motion.div>
          </div>

          {/* Album Info */}
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#38bdf8]">
              Album {album.year ? `· ${album.year}` : ""}
            </p>
            <h1 className="mt-1 text-3xl font-bold tracking-tight text-white">
              {album.name}
            </h1>
            <div className="mt-1.5">
              <ArtistLink
                artist={album.artist}
                artistId={album.artistId}
                eagerPrefetch
                className="text-sm font-medium text-white/70 transition-colors hover:text-[#38bdf8] hover:underline"
              />
            </div>
            <p className="mt-2 text-xs font-medium text-white/35">
              {album.tracks.length} tracks
              {totalMins > 0 ? ` · ${totalMins} min` : ""}
            </p>

            {album.tracks.length > 0 && (
              <div className="mt-6 flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => playAll(album.tracks, false)}
                  className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-full bg-[#38bdf8] px-5 text-sm font-semibold text-[#07131a] shadow-lg transition-transform hover:scale-[1.02] active:scale-[0.98]"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>Play Album</span>
                </button>
                <button
                  type="button"
                  onClick={() => playAll(album.tracks, true)}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-white/[0.08] px-5 text-sm font-semibold text-white transition-colors hover:bg-white/[0.14]"
                >
                  <Shuffle className="h-4 w-4 text-[#38bdf8]" />
                  <span>Shuffle</span>
                </button>
              </div>
            )}
          </div>
        </aside>

        {/* Right Column: Clear, Inviting Tracklist */}
        <section>
          <div className="mb-3 flex items-center justify-between px-1">
            <h2 className="text-sm font-semibold uppercase tracking-[0.16em] text-white/45">
              Tracklist
            </h2>
            <span className="text-xs text-white/35">
              {album.tracks.length}{" "}
              {album.tracks.length === 1 ? "song" : "songs"}
            </span>
          </div>

          <div className="space-y-2">
            {album.tracks.map((track, idx) => {
              const isCurrent = currentTrack?.videoId === track.videoId;
              const liked = isLiked(track.videoId);
              return (
                <div
                  key={`${track.videoId}-${idx}`}
                  onClick={() => {
                    if (isCurrent) {
                      togglePlay();
                    } else {
                      playTrack(track, album.tracks);
                    }
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      if (isCurrent) togglePlay();
                      else playTrack(track, album.tracks);
                    }
                  }}
                  className={`group flex cursor-pointer items-center gap-3.5 rounded-2xl px-4 py-3 transition-all duration-200 ${
                    isCurrent
                      ? "bg-white/[0.11]"
                      : "bg-white/[0.04] hover:bg-white/[0.09]"
                  }`}
                >
                  <span className="w-6 shrink-0 text-center text-xs font-semibold tabular-nums text-white/40">
                    {isCurrent ? (
                      <EqualizerBars playing={isPlaying} className="mx-auto" />
                    ) : (
                      String(idx + 1).padStart(2, "0")
                    )}
                  </span>

                  <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-xl bg-white/[0.06] shadow-md">
                    {coverArt && (
                      <img
                        src={getHdUrl(track.artwork || album.artwork, 200)}
                        alt={track.title}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    )}
                    <span
                      className={`absolute inset-0 flex items-center justify-center bg-black/45 transition-opacity ${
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
                  </div>

                  <div className="min-w-0 flex-1 text-left">
                    <p
                      className={`truncate text-[15px] font-semibold leading-snug transition-colors group-hover:text-[#38bdf8] ${
                        isCurrent ? "text-[#38bdf8]" : "text-white"
                      }`}
                    >
                      {track.title}
                    </p>
                    <ArtistLink
                      artist={track.artist}
                      artistId={track.artistId}
                      className="mt-0.5 block max-w-full truncate text-xs text-white/50 transition-colors hover:text-white/90 hover:underline"
                    />
                  </div>

                  {track.duration > 0 && (
                    <span className="shrink-0 text-xs tabular-nums text-white/45">
                      {formatTime(track.duration)}
                    </span>
                  )}

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleLike(track);
                      }}
                      aria-label="Like track"
                      className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors hover:bg-white/10 ${
                        liked
                          ? "text-[#38bdf8]"
                          : "text-white/45 hover:text-white"
                      }`}
                    >
                      <Heart
                        className={`h-4 w-4 ${liked ? "fill-current" : ""}`}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        addToQueue(track);
                      }}
                      aria-label="Add to queue"
                      className="flex h-8 w-8 items-center justify-center rounded-full text-white/45 transition-colors hover:bg-white/10 hover:text-white"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* More by Same Artist */}
      {moreByArtist.length > 0 && (
        <section className="mt-14">
          <h2 className="mb-5 text-2xl font-bold tracking-tight text-white">
            More by {album.artist}
          </h2>
          <div className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 lg:grid-cols-5">
            {moreByArtist.map((alb, idx) => (
              <Link
                key={`${alb.albumId}-${idx}`}
                href={`/album/${encodeURIComponent(alb.albumId)}`}
                onMouseEnter={() =>
                  router.prefetch(`/album/${encodeURIComponent(alb.albumId)}`)
                }
                className="group flex flex-col"
              >
                <div className="mb-2.5 aspect-square w-full overflow-hidden rounded-xl bg-white/[0.05]">
                  {alb.artwork && (
                    <img
                      src={getHdUrl(alb.artwork, 500)}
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
                {alb.year && (
                  <p className="mt-0.5 text-xs text-white/45">{alb.year}</p>
                )}
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Albums People Also Like */}
      {similarAlbums.length > 0 && (
        <section className="mt-12">
          <h2 className="mb-5 text-2xl font-bold tracking-tight text-white">
            Listeners Also Like
          </h2>
          <div className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 lg:grid-cols-5">
            {similarAlbums.map((alb, idx) => (
              <Link
                key={`${alb.albumId}-sim-${idx}`}
                href={`/album/${encodeURIComponent(alb.albumId)}`}
                onMouseEnter={() =>
                  router.prefetch(`/album/${encodeURIComponent(alb.albumId)}`)
                }
                className="group flex flex-col"
              >
                <div className="mb-2.5 aspect-square w-full overflow-hidden rounded-xl bg-white/[0.05]">
                  {alb.artwork && (
                    <img
                      src={getHdUrl(alb.artwork, 500)}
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
