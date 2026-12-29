"use client";

import Link from "next/link";
import { Play, RefreshCw, Shuffle } from "lucide-react";
import { Suspense, useEffect, useMemo, useState } from "react";
import { usePlayer } from "@/components/PlayerContext";
import { VinylCard } from "@/components/VinylCard";
import type { AlbumSummary, ArtistSummary, Track } from "@/lib/types";

const ERAS = [
  { id: "2020s", label: "2020s" },
  { id: "2010s", label: "2010s" },
  { id: "2000s", label: "2000s" },
  { id: "90s", label: "90s" },
  { id: "80s", label: "80s" },
];

let discoveryMemoryCache: {
  albums: AlbumSummary[];
  artists: ArtistSummary[];
  freshTracks: Track[];
} | null = null;

const eraMemoryCache = new Map<string, Track[]>();
const relatedMemoryCache = new Map<string, Track[]>();

function ExploreContent() {
  const { recentTracks, playAll } = usePlayer();

  const [albums, setAlbums] = useState<AlbumSummary[]>(
    () => discoveryMemoryCache?.albums || []
  );
  const [artists, setArtists] = useState<ArtistSummary[]>(
    () => discoveryMemoryCache?.artists || []
  );
  const [freshTracks, setFreshTracks] = useState<Track[]>(
    () => discoveryMemoryCache?.freshTracks || []
  );
  const [loadingMain, setLoadingMain] = useState(() => !discoveryMemoryCache);

  const [activeEra, setActiveEra] = useState("2020s");
  const [eraTracks, setEraTracks] = useState<Track[]>(
    () => eraMemoryCache.get("2020s") || []
  );
  const [loadingEra, setLoadingEra] = useState(
    () => !eraMemoryCache.has("2020s")
  );

  const [freshOffset, setFreshOffset] = useState(0);

  // Pick user's top recent artist for "Because you listen to {Artist}"
  const seedArtist = useMemo(() => {
    const counts = new Map<string, number>();
    for (const t of recentTracks) {
      const name = (t.artist || "").trim();
      if (!name || /^\d+:\d+$/.test(name)) continue;
      counts.set(name, (counts.get(name) || 0) + 1);
    }
    let best = "";
    let bestCount = 0;
    for (const [name, c] of counts.entries()) {
      if (c > bestCount) {
        best = name;
        bestCount = c;
      }
    }
    return best;
  }, [recentTracks]);

  const [relatedTracks, setRelatedTracks] = useState<Track[]>([]);

  // Fetch main discovery payload (Albums + Artists + Fresh Tracks)
  useEffect(() => {
    if (discoveryMemoryCache) return;
    let cancelled = false;
    setLoadingMain(true);
    fetch("/api/explore")
      .then((r) => r.json())
      .then(
        (data: {
          albums?: AlbumSummary[];
          artists?: ArtistSummary[];
          freshTracks?: Track[];
        }) => {
          if (cancelled) return;
          const payload = {
            albums: data.albums || [],
            artists: data.artists || [],
            freshTracks: data.freshTracks || [],
          };
          discoveryMemoryCache = payload;
          setAlbums(payload.albums);
          setArtists(payload.artists);
          setFreshTracks(payload.freshTracks);
        }
      )
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoadingMain(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Fetch Era tracks when activeEra changes
  useEffect(() => {
    const cached = eraMemoryCache.get(activeEra);
    if (cached) {
      setEraTracks(cached);
      setLoadingEra(false);
      return;
    }
    let cancelled = false;
    setLoadingEra(true);
    fetch(`/api/explore?era=${encodeURIComponent(activeEra)}`)
      .then((r) => r.json())
      .then((data: { tracks?: Track[] }) => {
        if (cancelled) return;
        const list = data.tracks || [];
        eraMemoryCache.set(activeEra, list);
        setEraTracks(list);
      })
      .catch(() => {
        if (!cancelled) setEraTracks([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingEra(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeEra]);

  // Fetch "Because you listen to {seedArtist}" discovery tracks
  useEffect(() => {
    if (!seedArtist) return;
    const cached = relatedMemoryCache.get(seedArtist);
    if (cached) {
      setRelatedTracks(cached);
      return;
    }
    let cancelled = false;
    const recentIds = new Set(recentTracks.map((t) => t.videoId));
    fetch(
      `/api/search?q=${encodeURIComponent(`artists similar to ${seedArtist}`)}`
    )
      .then((r) => r.json())
      .then((data: { tracks?: Track[] }) => {
        if (cancelled) return;
        const list = (data.tracks || [])
          .filter(
            (t) =>
              !recentIds.has(t.videoId) &&
              (t.duration === 0 || t.duration <= 600)
          )
          .slice(0, 10);
        relatedMemoryCache.set(seedArtist, list);
        setRelatedTracks(list);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [seedArtist, recentTracks]);

  // Exclude artists the user already listens to frequently so "Artists to Discover" feels fresh
  const discoverArtists = useMemo(() => {
    const recentArtistNames = new Set(
      recentTracks.slice(0, 10).map((t) => t.artist.toLowerCase().trim())
    );
    const filtered = artists.filter(
      (a) => !recentArtistNames.has(a.name.toLowerCase().trim())
    );
    return (filtered.length >= 4 ? filtered : artists).slice(0, 6);
  }, [artists, recentTracks]);

  // Rotate Fresh Tracks batch when clicking Refresh
  const visibleFreshTracks = useMemo(() => {
    if (freshTracks.length === 0) return [];
    const rotated = [
      ...freshTracks.slice(freshOffset),
      ...freshTracks.slice(0, freshOffset),
    ];
    return rotated.slice(0, 10);
  }, [freshTracks, freshOffset]);

  return (
    <div className="w-full space-y-14 px-5 pb-32 pt-5 sm:px-8 lg:px-10 sm:pt-7">
      {/* Header */}
      <header>
        <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
          Explore
        </h1>
        <p className="mt-1 text-sm text-[#9aa6bc]">
          New albums, rising artists, decades, and fresh tracks to discover
        </p>
      </header>

      {/* 1. New & Trending Albums */}
      {(loadingMain || albums.length > 0) && (
        <section>
          <div className="mb-5">
            <h2 className="text-2xl font-bold tracking-tight text-white">
              New &amp; Trending Albums
            </h2>
            <p className="mt-0.5 hidden text-sm text-[#9aa6bc] sm:block">
              Full albums blowing up right now
            </p>
          </div>

          {loadingMain ? (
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
              {albums.map((alb) => (
                <Link
                  key={alb.albumId}
                  href={`/album/${encodeURIComponent(alb.albumId)}`}
                  className="group flex flex-col"
                >
                  <div className="mb-3 aspect-square w-full overflow-hidden rounded-lg bg-white/[0.05]">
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

      {/* 2. Artists to Discover */}
      {discoverArtists.length > 0 && (
        <section>
          <div className="mb-5">
            <h2 className="text-2xl font-bold tracking-tight text-white">
              Artists to Discover
            </h2>
            <p className="mt-0.5 hidden text-sm text-[#9aa6bc] sm:block">
              Trending voices outside your usual rotation
            </p>
          </div>

          <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 md:grid-cols-6">
            {discoverArtists.map((artist) => (
              <Link
                key={artist.artistId}
                href={`/artist/${encodeURIComponent(artist.artistId)}`}
                className="group flex flex-col items-center text-center"
              >
                <div className="mb-3 aspect-square w-full overflow-hidden rounded-full bg-white/[0.05]">
                  {artist.artwork && (
                    <img
                      src={artist.artwork}
                      alt={artist.name}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
                    />
                  )}
                </div>
                <p className="w-full truncate text-sm font-semibold text-white group-hover:text-[#38bdf8]">
                  {artist.name}
                </p>
                <span className="mt-0.5 text-[11px] text-[#9aa6bc]">
                  Artist
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* 3. Because You Listen To {Top Artist} */}
      {seedArtist && relatedTracks.length > 0 && (
        <section>
          <div className="mb-5 flex items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-white">
                Because you listen to {seedArtist}
              </h2>
              <p className="mt-0.5 hidden text-sm text-[#9aa6bc] sm:block">
                Fresh tracks you haven&apos;t spun yet
              </p>
            </div>
            <button
              type="button"
              onClick={() => playAll(relatedTracks, true)}
              className="inline-flex h-8 items-center gap-1.5 rounded-full bg-white/[0.07] px-3.5 text-xs font-semibold text-white/85 transition-colors hover:bg-white/[0.14] hover:text-white"
            >
              <Shuffle className="h-3.5 w-3.5 text-[#38bdf8]" />
              <span>Shuffle</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {relatedTracks.map((track) => (
              <VinylCard
                key={track.videoId}
                track={track}
                queue={relatedTracks}
              />
            ))}
          </div>
        </section>
      )}

      {/* 4. Explore by Decade */}
      <section>
        <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-white">
              Explore by Decade
            </h2>
            <p className="mt-0.5 hidden text-sm text-[#9aa6bc] sm:block">
              Jump into iconic sounds from any era
            </p>
          </div>

          {eraTracks.length > 0 && (
            <button
              type="button"
              onClick={() => playAll(eraTracks, false)}
              className="inline-flex h-8 items-center gap-1.5 rounded-full bg-white/[0.07] px-3.5 text-xs font-semibold text-white/85 transition-colors hover:bg-white/[0.14] hover:text-white"
            >
              <Play className="h-3.5 w-3.5 fill-current text-[#38bdf8]" />
              <span>Play {activeEra}</span>
            </button>
          )}
        </div>

        {/* Clean Underline Decade Tabs */}
        <div className="mb-7 flex gap-7 overflow-x-auto border-b border-white/[0.08] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {ERAS.map((era) => {
            const isActive = era.id === activeEra;
            return (
              <button
                key={era.id}
                type="button"
                onClick={() => setActiveEra(era.id)}
                className={`relative shrink-0 pb-3 text-sm font-semibold transition-colors ${
                  isActive ? "text-white" : "text-white/45 hover:text-white/80"
                }`}
              >
                {era.label}
                {isActive && (
                  <span className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-[#38bdf8]" />
                )}
              </button>
            );
          })}
        </div>

        {loadingEra ? (
          <div className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="space-y-3">
                <div className="aspect-square w-full animate-pulse rounded-lg bg-white/[0.06]" />
                <div className="h-3.5 w-3/4 animate-pulse rounded bg-white/[0.06]" />
                <div className="h-3 w-1/2 animate-pulse rounded bg-white/[0.04]" />
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {eraTracks.map((track) => (
              <VinylCard key={track.videoId} track={track} queue={eraTracks} />
            ))}
          </div>
        )}
      </section>

      {/* 5. Fresh Tracks to Discover (with Refresh rotation) */}
      {visibleFreshTracks.length > 0 && (
        <section>
          <div className="mb-5 flex items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-white">
                Fresh Tracks
              </h2>
              <p className="mt-0.5 hidden text-sm text-[#9aa6bc] sm:block">
                A rotating mix across Pop, Indie, and R&amp;B
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                setFreshOffset((prev) =>
                  freshTracks.length > 0 ? (prev + 5) % freshTracks.length : 0
                )
              }
              className="inline-flex h-8 items-center gap-1.5 rounded-full bg-white/[0.07] px-3.5 text-xs font-semibold text-white/85 transition-colors hover:bg-white/[0.14] hover:text-white"
            >
              <RefreshCw className="h-3.5 w-3.5 text-[#38bdf8]" />
              <span>Refresh</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {visibleFreshTracks.map((track) => (
              <VinylCard
                key={track.videoId}
                track={track}
                queue={visibleFreshTracks}
              />
            ))}
          </div>
        </section>
      )}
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
