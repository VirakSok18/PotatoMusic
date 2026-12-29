"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Play, Shuffle } from "lucide-react";
import { Suspense, useEffect, useState } from "react";
import { usePlayer } from "@/components/PlayerContext";
import { VinylCard } from "@/components/VinylCard";
import type { AlbumSummary, Track } from "@/lib/types";

const COUNTRIES = [
  { id: "us", label: "United States" },
  { id: "kr", label: "South Korea" },
  { id: "jp", label: "Japan" },
  { id: "gb", label: "United Kingdom" },
  { id: "fr", label: "France" },
  { id: "br", label: "Brazil" },
];

const countryDataCache = new Map<
  string,
  { tracks: Track[]; albums: AlbumSummary[] }
>();

function ExploreContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlCountry = searchParams.get("country") || "us";
  const initialCountry =
    COUNTRIES.find((c) => c.id === urlCountry) || COUNTRIES[0];

  const { playAll } = usePlayer();
  const [activeCountry, setActiveCountry] = useState(initialCountry);
  const [tracks, setTracks] = useState<Track[]>(
    () => countryDataCache.get(initialCountry.id)?.tracks || []
  );
  const [albums, setAlbums] = useState<AlbumSummary[]>(
    () => countryDataCache.get(initialCountry.id)?.albums || []
  );
  const [loading, setLoading] = useState(
    () => !countryDataCache.has(initialCountry.id)
  );

  useEffect(() => {
    const matched = COUNTRIES.find((c) => c.id === urlCountry);
    if (matched && matched.id !== activeCountry.id) {
      setActiveCountry(matched);
    }
  }, [urlCountry, activeCountry.id]);

  function handleCountrySelect(c: (typeof COUNTRIES)[number]) {
    setActiveCountry(c);
    router.replace(`/explore?country=${encodeURIComponent(c.id)}`);
  }

  useEffect(() => {
    const cached = countryDataCache.get(activeCountry.id);
    if (cached) {
      setTracks(cached.tracks);
      setAlbums(cached.albums);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    fetch(`/api/explore?country=${encodeURIComponent(activeCountry.id)}`)
      .then((r) => r.json())
      .then((data: { tracks?: Track[]; albums?: AlbumSummary[] }) => {
        if (cancelled) return;
        const payload = {
          tracks: data.tracks || [],
          albums: data.albums || [],
        };
        countryDataCache.set(activeCountry.id, payload);
        setTracks(payload.tracks);
        setAlbums(payload.albums);
      })
      .catch(() => {
        if (!cancelled) {
          setTracks([]);
          setAlbums([]);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeCountry]);

  return (
    <div className="w-full space-y-12 px-5 pb-32 pt-5 sm:px-8 lg:px-10 sm:pt-7">
      {/* Header + Country Tabs */}
      <header>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Explore
            </h1>
            <p className="mt-1 text-sm text-[#9aa6bc]">
              Live albums &amp; top songs streaming in {activeCountry.label}
            </p>
          </div>

          {tracks.length > 0 && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => playAll(tracks, false)}
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white px-4 text-xs font-bold text-black transition-transform hover:scale-[1.03]"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                <span>Play Top 20</span>
              </button>
              <button
                type="button"
                onClick={() => playAll(tracks, true)}
                aria-label="Shuffle chart"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/[0.05] text-white/80 transition-colors hover:border-white/35 hover:bg-white/[0.12] hover:text-white"
              >
                <Shuffle className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>

        {/* Clean Underline Country Tabs */}
        <div className="mt-6 flex gap-6 overflow-x-auto border-b border-white/[0.08] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {COUNTRIES.map((c) => {
            const isActive = c.id === activeCountry.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => handleCountrySelect(c)}
                className={`relative shrink-0 pb-3 text-sm font-semibold transition-colors ${
                  isActive ? "text-white" : "text-white/45 hover:text-white/80"
                }`}
              >
                {c.label}
                {isActive && (
                  <span className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-[#38bdf8]" />
                )}
              </button>
            );
          })}
        </div>
      </header>

      {/* Section 1: Top Albums Right Now (real album covers — unique to Explore) */}
      {(loading || albums.length > 0) && (
        <section>
          <div className="mb-5">
            <h2 className="text-2xl font-bold tracking-tight text-white">
              Top Albums
            </h2>
            <p className="mt-0.5 hidden text-sm text-[#9aa6bc] sm:block">
              Most-streamed albums in {activeCountry.label} right now
            </p>
          </div>

          {loading ? (
            <div className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 lg:grid-cols-5">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="space-y-3">
                  <div className="aspect-square w-full animate-pulse rounded-lg bg-white/[0.06]" />
                  <div className="h-3.5 w-3/4 animate-pulse rounded bg-white/[0.06]" />
                  <div className="h-3 w-1/2 animate-pulse rounded bg-white/[0.04]" />
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 lg:grid-cols-5">
              {albums.map((alb, idx) => (
                <Link
                  key={alb.albumId}
                  href={`/album/${encodeURIComponent(alb.albumId)}`}
                  className="group flex flex-col"
                >
                  <div className="relative mb-3 aspect-square w-full overflow-hidden rounded-lg bg-white/[0.05]">
                    <span className="pointer-events-none absolute left-2 top-2 z-10 rounded-md bg-black/75 px-1.5 py-0.5 font-mono text-[11px] font-bold tabular-nums text-white backdrop-blur-md">
                      #{idx + 1}
                    </span>
                    {alb.artwork && (
                      <img
                        src={alb.artwork}
                        alt={alb.name}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    )}
                  </div>
                  <p className="truncate text-sm font-semibold text-white group-hover:text-[#38bdf8]">
                    {alb.name}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-[#9aa6bc]">
                    {alb.artist}
                    {alb.year ? ` · ${alb.year}` : ""}
                  </p>
                </Link>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Section 2: Top Songs in Selected Country */}
      <section>
        <div className="mb-5">
          <h2 className="text-2xl font-bold tracking-tight text-white">
            Top Songs
          </h2>
          <p className="mt-0.5 hidden text-sm text-[#9aa6bc] sm:block">
            Live Top 20 streaming chart in {activeCountry.label}
          </p>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {Array.from({ length: 10 }).map((_, i) => (
              <div key={i} className="space-y-3">
                <div className="aspect-square w-full animate-pulse rounded-lg bg-white/[0.06]" />
                <div className="h-3.5 w-3/4 animate-pulse rounded bg-white/[0.06]" />
                <div className="h-3 w-1/2 animate-pulse rounded bg-white/[0.04]" />
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {tracks.map((track, idx) => (
              <div key={`${track.videoId}-${idx}`} className="relative">
                <span className="pointer-events-none absolute left-2 top-2 z-10 rounded-md bg-black/75 px-1.5 py-0.5 font-mono text-[11px] font-bold tabular-nums text-white backdrop-blur-md">
                  #{idx + 1}
                </span>
                <VinylCard track={track} queue={tracks} />
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export default function ExplorePage() {
  return (
    <Suspense fallback={null}>
      <ExploreContent />
    </Suspense>
  );
}
