"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Play,
  Shuffle,
} from "lucide-react";
import { Suspense, useEffect, useRef, useState } from "react";
import { usePlayer } from "@/components/PlayerContext";
import { VinylCard } from "@/components/VinylCard";
import type { Track } from "@/lib/types";

const EXPLORE_CATEGORIES = [
  { id: "top-hits", title: "Top Hits", subtitle: "Live global streaming chart" },
  { id: "pop", title: "Pop", subtitle: "Live Pop chart" },
  { id: "kpop", title: "K-Pop", subtitle: "Live K-Pop streaming chart" },
  { id: "hiphop", title: "Hip-Hop", subtitle: "Live Hip-Hop & Rap chart" },
  { id: "rnb", title: "R&B", subtitle: "Live R&B & Soul chart" },
  { id: "anime", title: "Anime OST", subtitle: "Live Anime chart" },
  { id: "indie", title: "Indie", subtitle: "Live Indie & Alternative chart" },
  { id: "edm", title: "Electronic", subtitle: "Live Electronic chart" },
  { id: "rock", title: "Rock", subtitle: "Live Rock chart" },
  { id: "jpop", title: "J-Pop", subtitle: "Live J-Pop chart" },
  { id: "dance", title: "Dance & Club", subtitle: "Live Dance chart" },
  { id: "latin", title: "Latin", subtitle: "Live Latin chart" },
  { id: "country", title: "Country", subtitle: "Live Country chart" },
  { id: "jazz", title: "Jazz", subtitle: "Live Jazz chart" },
  { id: "classical", title: "Classical", subtitle: "Live Classical chart" },
  { id: "soundtrack", title: "Soundtracks", subtitle: "Live Movie & TV OST chart" },
  { id: "metal", title: "Metal", subtitle: "Live Heavy Metal chart" },
  { id: "punk", title: "Punk", subtitle: "Live Punk chart" },
  { id: "blues", title: "Blues", subtitle: "Live Blues chart" },
  { id: "reggae", title: "Reggae", subtitle: "Live Reggae chart" },
  { id: "acoustic", title: "Singer / Songwriter", subtitle: "Live Acoustic chart" },
  { id: "lofi", title: "Lo-Fi & Chill", subtitle: "Live Chill & Downtempo chart" },
  { id: "world", title: "World & Afrobeats", subtitle: "Live World chart" },
  { id: "mandopop", title: "Mandopop", subtitle: "Live Mandopop chart" },
];

const categoryTrackCache = new Map<string, Track[]>();

function ExploreContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlCat = searchParams.get("category") || "pop";
  const initialCat =
    EXPLORE_CATEGORIES.find((c) => c.id === urlCat) || EXPLORE_CATEGORIES[1];

  const { playAll } = usePlayer();
  const [activeCat, setActiveCat] = useState(initialCat);
  const [showAllGenres, setShowAllGenres] = useState(false);
  const [tracks, setTracks] = useState<Track[]>(
    () => categoryTrackCache.get(initialCat.id) || []
  );
  const [loading, setLoading] = useState(
    () => !categoryTrackCache.has(initialCat.id)
  );
  const stripRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const matched = EXPLORE_CATEGORIES.find((c) => c.id === urlCat);
    if (matched && matched.id !== activeCat.id) {
      setActiveCat(matched);
    }
  }, [urlCat, activeCat.id]);

  function handleSelectCategory(cat: (typeof EXPLORE_CATEGORIES)[number]) {
    setActiveCat(cat);
    setShowAllGenres(false);
    router.replace(`/explore?category=${encodeURIComponent(cat.id)}`);
  }

  function scrollStrip(dir: "left" | "right") {
    if (!stripRef.current) return;
    stripRef.current.scrollBy({
      left: dir === "left" ? -320 : 320,
      behavior: "smooth",
    });
  }

  useEffect(() => {
    const cached = categoryTrackCache.get(activeCat.id);
    if (cached) {
      setTracks(cached);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    fetch(
      `/api/charts/${encodeURIComponent(activeCat.id)}?offset=0&limit=10`
    )
      .then((r) => r.json())
      .then((data: { tracks?: Track[] }) => {
        if (cancelled) return;
        const list = data.tracks || [];
        categoryTrackCache.set(activeCat.id, list);
        setTracks(list);
      })
      .catch(() => {
        if (!cancelled) setTracks([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeCat]);

  return (
    <div className="w-full space-y-8 px-5 pb-32 pt-5 sm:px-8 lg:px-10 sm:pt-7">
      {/* Sleek Single-Row Category Strip + Collapsible All-24 Drawer */}
      <header>
        <div className="flex items-center justify-between gap-4 border-b border-white/[0.08]">
          <div className="relative flex min-w-0 flex-1 items-center">
            <div
              ref={stripRef}
              className="flex gap-6 overflow-x-auto scroll-smooth pr-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {EXPLORE_CATEGORIES.map((cat) => {
                const isActive = cat.id === activeCat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => handleSelectCategory(cat)}
                    className={`relative shrink-0 pb-3.5 text-sm font-semibold transition-colors ${
                      isActive
                        ? "text-white"
                        : "text-white/45 hover:text-white/85"
                    }`}
                  >
                    {cat.title}
                    {isActive && (
                      <span className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-[#38bdf8]" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mb-2 flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => scrollStrip("left")}
              aria-label="Scroll categories left"
              className="hidden h-7 w-7 items-center justify-center rounded-full text-white/50 transition-colors hover:bg-white/[0.08] hover:text-white sm:flex"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollStrip("right")}
              aria-label="Scroll categories right"
              className="hidden h-7 w-7 items-center justify-center rounded-full text-white/50 transition-colors hover:bg-white/[0.08] hover:text-white sm:flex"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setShowAllGenres((s) => !s)}
              className={`ml-1 inline-flex h-7 items-center gap-1 rounded-full px-3 text-xs font-semibold transition-colors ${
                showAllGenres
                  ? "bg-[#38bdf8]/20 text-[#38bdf8]"
                  : "bg-white/[0.06] text-white/75 hover:bg-white/[0.12] hover:text-white"
              }`}
            >
              <span>All {EXPLORE_CATEGORIES.length}</span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform ${
                  showAllGenres ? "rotate-180" : ""
                }`}
              />
            </button>
          </div>
        </div>

        {/* Optional Clean Collapsible Genre Index (only open when user clicks All 24) */}
        {showAllGenres && (
          <div className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2 border-b border-white/[0.08] pb-5 sm:grid-cols-4 lg:grid-cols-6">
            {EXPLORE_CATEGORIES.map((cat) => {
              const isActive = cat.id === activeCat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleSelectCategory(cat)}
                  className={`truncate py-1 text-left text-sm transition-colors ${
                    isActive
                      ? "font-bold text-[#38bdf8]"
                      : "font-medium text-white/60 hover:text-white"
                  }`}
                >
                  {cat.title}
                </button>
              );
            })}
          </div>
        )}
      </header>

      {/* Active Category Header + Live Top 10 Grid */}
      <section>
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
              {activeCat.title}
            </h1>
            <p className="mt-1 text-sm text-[#9aa6bc]">
              {activeCat.subtitle}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {tracks.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => playAll(tracks, false)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white px-4 text-xs font-bold text-black transition-transform hover:scale-[1.03]"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  <span>Play</span>
                </button>
                <button
                  type="button"
                  onClick={() => playAll(tracks, true)}
                  aria-label="Shuffle category"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/[0.05] text-white/80 transition-colors hover:border-white/35 hover:bg-white/[0.12] hover:text-white"
                >
                  <Shuffle className="h-4 w-4" />
                </button>
              </>
            )}
            <Link
              href={`/chart/${encodeURIComponent(activeCat.id)}`}
              className="inline-flex h-9 items-center gap-1 rounded-full bg-white/[0.07] px-4 text-xs font-semibold text-white/85 transition-colors hover:bg-white/[0.14] hover:text-white"
            >
              <span>See More</span>
              <ChevronRight className="h-3.5 w-3.5 text-[#38bdf8]" />
            </Link>
          </div>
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
