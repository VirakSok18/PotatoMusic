"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Heart,
  Pause,
  Play,
  Plus,
  Shuffle,
} from "lucide-react";
import { useEffect, useRef } from "react";
import { EqualizerBars } from "@/components/EqualizerBars";
import { usePlayer } from "@/components/PlayerContext";
import { formatTime } from "@/lib/storage";
import type { AlbumSummary, ArtistDetail, Track } from "@/lib/types";

function getHdUrl(url?: string, size = 600): string {
  if (!url) return "";
  return url
    .replace(/=w\d+-h\d+[^&]*/i, `=w${size}-h${size}-l90-rj`)
    .replace(/\/hqdefault\.jpg$/i, "/sddefault.jpg");
}

export function ArtistClient({ artist }: { artist: ArtistDetail }) {
  const router = useRouter();
  const releasesRowRef = useRef<HTMLDivElement | null>(null);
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

  const releases = [...artist.albums, ...artist.singles];
  const heroArt = getHdUrl(artist.artwork, 1200);
  const isArtistPlaying = Boolean(
    isPlaying &&
      currentTrack &&
      artist.topSongs.some((t) => t.videoId === currentTrack.videoId)
  );

  const scrollKey = `potatomusic_artist_releases_scroll_${artist.artistId}`;

  useEffect(() => {
    const el = releasesRowRef.current;
    if (!el) return;
    try {
      const saved = window.sessionStorage.getItem(scrollKey);
      if (saved) {
        el.scrollLeft = Number(saved) || 0;
      }
    } catch {
      // ignore
    }
  }, [scrollKey]);

  function saveReleasesScroll() {
    const el = releasesRowRef.current;
    if (!el) return;
    try {
      window.sessionStorage.setItem(scrollKey, String(el.scrollLeft));
    } catch {
      // ignore
    }
  }

  function scrollReleases(direction: "left" | "right") {
    const el = releasesRowRef.current;
    if (!el) return;
    const amount = Math.max(el.clientWidth * 0.75, 320);
    el.scrollBy({
      left: direction === "right" ? amount : -amount,
      behavior: "smooth",
    });
  }

  async function handleReleaseClick(alb: AlbumSummary) {
    const isRealAlbum =
      alb.albumId &&
      !alb.albumId.startsWith("UC") &&
      alb.albumId !== artist.artistId;

    if (isRealAlbum) {
      router.push(`/album/${encodeURIComponent(alb.albumId)}`);
      return;
    }

    // Standalone single with UC... fallback ID: resolve & play the exact artist's song
    try {
      const cleanAlbum = alb.name.trim();
      const artistLower = artist.name.toLowerCase().trim();
      const q = cleanAlbum.toLowerCase().includes(artistLower)
        ? cleanAlbum
        : `${artist.name} ${cleanAlbum}`;
      const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
      const data: { tracks?: Track[]; albums?: AlbumSummary[] } =
        await res.json();

      const tracks = data.tracks || [];
      const matchedTrack =
        tracks.find(
          (t) =>
            t.artistId === artist.artistId ||
            t.artist.toLowerCase().includes(artistLower)
        ) ||
        tracks.find((t) =>
          t.title.toLowerCase().includes(cleanAlbum.toLowerCase())
        );

      if (matchedTrack) {
        playTrack(matchedTrack, [matchedTrack, ...artist.topSongs]);
        return;
      }

      const matchedAlbum = data.albums?.find(
        (a) =>
          a.albumId &&
          !a.albumId.startsWith("UC") &&
          a.artist.toLowerCase().includes(artistLower)
      );
      if (matchedAlbum) {
        router.push(`/album/${encodeURIComponent(matchedAlbum.albumId)}`);
      }
    } catch {
      // ignore
    }
  }

  return (
    <div className="w-full px-5 pb-20 pt-4 sm:px-8">
      {/* Full-Bleed Crisp Cinematic Portrait Hero (Centered & Tall) */}
      <section className="relative h-[380px] w-full overflow-hidden rounded-3xl bg-[#111116] sm:h-[460px] lg:h-[520px]">
        {heroArt && (
          <img
            src={heroArt}
            alt={artist.name}
            referrerPolicy="no-referrer"
            className="absolute inset-0 h-full w-full object-cover object-center"
          />
        )}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0a0a0c] via-[#0a0a0c]/45 to-black/25" />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0a0a0c]/80 via-transparent to-transparent" />

        {/* Top floating bar */}
        <div className="relative z-10 flex items-center justify-between p-5 sm:p-6">
          <button
            type="button"
            onClick={() => router.back()}
            className="inline-flex h-8 items-center gap-1.5 rounded-full bg-black/50 px-3.5 text-xs font-medium text-white/85 backdrop-blur-md transition-colors hover:bg-black/70 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back</span>
          </button>

          {isArtistPlaying && (
            <span className="inline-flex items-center gap-2 rounded-full bg-black/55 px-3 py-1 text-[11px] font-semibold text-[#38bdf8] backdrop-blur-md">
              <EqualizerBars playing />
              <span>Now Playing</span>
            </span>
          )}
        </div>

        {/* Bottom-aligned Name + Actions */}
        <div className="absolute inset-x-0 bottom-0 z-10 flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-end sm:p-7">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#38bdf8]">
              Artist
            </p>
            <h1 className="mt-1 truncate text-4xl font-black tracking-tight text-white sm:text-5xl lg:text-6xl">
              {artist.name}
            </h1>
            <p className="mt-1.5 text-xs font-medium text-white/60">
              {artist.topSongs.length} popular tracks
              {releases.length > 0 ? ` · ${releases.length} releases` : ""}
            </p>
          </div>

          {artist.topSongs.length > 0 && (
            <div className="flex shrink-0 items-center gap-2.5">
              <button
                type="button"
                onClick={() => playAll(artist.topSongs, false)}
                className="inline-flex h-10 items-center gap-2 rounded-full bg-[#38bdf8] px-6 text-sm font-bold text-[#07131a] shadow-lg transition-transform hover:scale-[1.03] active:scale-[0.98]"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>Play</span>
              </button>
              <button
                type="button"
                onClick={() => playAll(artist.topSongs, true)}
                className="inline-flex h-10 items-center gap-2 rounded-full bg-black/50 px-5 text-sm font-semibold text-white backdrop-blur-md transition-colors hover:bg-black/70"
              >
                <Shuffle className="h-4 w-4 text-[#38bdf8]" />
                <span>Shuffle</span>
              </button>
            </div>
          )}
        </div>
      </section>

      <div className="mt-10 space-y-12">
        {/* Popular Tracks — Clean 2-Column Editorial Grid with Song Lengths */}
        {artist.topSongs.length > 0 && (
          <section>
            <h2 className="mb-4 text-2xl font-bold tracking-tight text-white">
              Popular Tracks
            </h2>
            <div className="grid grid-cols-1 gap-2 lg:grid-cols-2 lg:gap-x-6">
              {artist.topSongs.map((track, idx) => {
                const isCurrent = currentTrack?.videoId === track.videoId;
                const liked = isLiked(track.videoId);
                return (
                  <div
                    key={`${track.videoId}-${idx}`}
                    className={`group flex items-center gap-3.5 rounded-2xl px-3 py-2.5 transition-all duration-200 ${
                      isCurrent
                        ? "bg-white/[0.09]"
                        : "hover:bg-white/[0.055]"
                    }`}
                  >
                    <span className="w-6 shrink-0 text-center text-xs font-semibold tabular-nums text-white/35">
                      {isCurrent ? (
                        <EqualizerBars
                          playing={isPlaying}
                          className="mx-auto"
                        />
                      ) : (
                        String(idx + 1).padStart(2, "0")
                      )}
                    </span>

                    <button
                      type="button"
                      onClick={() => {
                        if (isCurrent) {
                          togglePlay();
                        } else {
                          playTrack(track, artist.topSongs);
                        }
                      }}
                      className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-white/[0.06] shadow-md"
                    >
                      {track.artwork && (
                        <img
                          src={getHdUrl(track.artwork, 240)}
                          alt={track.title}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      )}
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

                    <div className="min-w-0 flex-1 text-left">
                      <button
                        type="button"
                        onClick={() => playTrack(track, artist.topSongs)}
                        className={`block w-full truncate text-left text-[15px] font-semibold leading-snug transition-colors hover:text-[#38bdf8] ${
                          isCurrent ? "text-[#38bdf8]" : "text-white/95"
                        }`}
                      >
                        {track.title}
                      </button>
                      {track.album &&
                        (track.albumId ? (
                          <Link
                            href={`/album/${encodeURIComponent(track.albumId)}`}
                            onMouseEnter={() =>
                              router.prefetch(
                                `/album/${encodeURIComponent(track.albumId!)}`
                              )
                            }
                            className="mt-0.5 block truncate text-xs text-white/45 transition-colors hover:text-[#38bdf8] hover:underline"
                          >
                            {track.album}
                          </Link>
                        ) : (
                          <p className="mt-0.5 truncate text-xs text-white/45">
                            {track.album}
                          </p>
                        ))}
                    </div>

                    <span className="shrink-0 text-xs tabular-nums text-white/45">
                      {track.duration > 0 ? formatTime(track.duration) : "—"}
                    </span>

                    <div className="flex shrink-0 items-center gap-1 opacity-70 transition-opacity group-hover:opacity-100">
                      <button
                        type="button"
                        onClick={() => toggleLike(track)}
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
            </div>
          </section>
        )}

        {/* Albums & Singles — Horizontal Scrollable Carousel with < > */}
        {releases.length > 0 && (
          <section>
            <div className="mb-4 flex items-end justify-between gap-3">
              <h2 className="text-2xl font-bold tracking-tight text-white">
                Albums &amp; Singles
              </h2>
              <div className="hidden items-center gap-2 sm:flex">
                <button
                  type="button"
                  onClick={() => scrollReleases("left")}
                  aria-label="Scroll releases left"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/[0.05] text-white/75 transition-colors hover:border-white/35 hover:bg-white/[0.12] hover:text-white"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollReleases("right")}
                  aria-label="Scroll releases right"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/[0.05] text-white/75 transition-colors hover:border-white/35 hover:bg-white/[0.12] hover:text-white"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div
              ref={releasesRowRef}
              onScroll={saveReleasesScroll}
              className="flex gap-5 overflow-x-auto scroll-smooth pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {releases.map((alb, idx) => {
                const isRealAlbum =
                  alb.albumId &&
                  !alb.albumId.startsWith("UC") &&
                  alb.albumId !== artist.artistId;
                return (
                  <button
                    key={`${alb.albumId}-${idx}`}
                    type="button"
                    onMouseEnter={() => {
                      if (isRealAlbum) {
                        router.prefetch(
                          `/album/${encodeURIComponent(alb.albumId)}`
                        );
                      }
                    }}
                    onClick={() => handleReleaseClick(alb)}
                    className="group flex w-[170px] shrink-0 flex-col text-left sm:w-[190px]"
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
                    <p className="w-full truncate text-sm font-semibold text-white transition-colors group-hover:text-[#38bdf8]">
                      {alb.name}
                    </p>
                    {alb.year && (
                      <p className="mt-0.5 text-xs text-white/45">{alb.year}</p>
                    )}
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Similar Artists */}
        {artist.similarArtists.length > 0 && (
          <section>
            <h2 className="mb-5 text-2xl font-bold tracking-tight text-white">
              Fans Also Like
            </h2>
            <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
              {artist.similarArtists.map((sim, idx) => (
                <Link
                  key={`${sim.artistId}-${idx}`}
                  href={`/artist/${encodeURIComponent(sim.artistId)}`}
                  className="group flex flex-col items-center text-center"
                >
                  <div className="mb-3 aspect-square w-full overflow-hidden rounded-full bg-white/[0.05] shadow-lg">
                    {sim.artwork && (
                      <img
                        src={getHdUrl(sim.artwork, 400)}
                        alt={sim.name}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    )}
                  </div>
                  <p className="w-full truncate text-sm font-semibold text-white transition-colors group-hover:text-[#38bdf8]">
                    {sim.name}
                  </p>
                  <span className="mt-0.5 text-[11px] text-white/40">
                    Artist
                  </span>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
