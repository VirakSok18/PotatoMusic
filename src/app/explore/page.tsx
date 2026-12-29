"use client";

import Link from "next/link";
import { ChevronDown, ChevronRight, Search, SlidersHorizontal, X } from "lucide-react";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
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

function ExploreShelf({
  cat,
  eager,
}: {
  cat: (typeof EXPLORE_CATEGORIES)[number];
  eager: boolean;
}) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const [shouldFetch, setShouldFetch] = useState(
    eager || categoryTrackCache.has(cat.id)
  );
  const [tracks, setTracks] = useState<Track[]>(
    () => categoryTrackCache.get(cat.id) || []
  );
  const [loading, setLoading] = useState(() => !categoryTrackCache.has(cat.id));

  useEffect(() => {
    if (shouldFetch) return;
    const el = sectionRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShouldFetch(true);
          observer.disconnect();
        }
      },
      { rootMargin: "450px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [shouldFetch]);

  useEffect(() => {
    if (!shouldFetch) return;
    const cached = categoryTrackCache.get(cat.id);
    if (cached) {
      setTracks(cached);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    fetch(`/api/charts/${encodeURIComponent(cat.id)}?offset=0&limit=10`)
      .then((r) => r.json())
      .then((data: { tracks?: Track[] }) => {
        if (cancelled) return;
        const list = data.tracks || [];
        categoryTrackCache.set(cat.id, list);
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
  }, [shouldFetch, cat.id]);

  return (
    <section ref={sectionRef} id={`explore-${cat.id}`} className="scroll-mt-20">
      <div className="mb-5 flex items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-white">
            {cat.title}
          </h2>
          <p className="mt-0.5 hidden text-sm text-[#9aa6bc] sm:block">
            {cat.subtitle}
          </p>
        </div>
        <Link
          href={`/chart/${encodeURIComponent(cat.id)}`}
          className="inline-flex h-8 items-center gap-1 rounded-full bg-white/[0.07] px-3.5 text-xs font-semibold text-white/85 transition-colors hover:bg-white/[0.14] hover:text-white"
        >
          <span>See More</span>
          <ChevronRight className="h-3.5 w-3.5 text-[#38bdf8]" />
        </Link>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {Array.from({ length: 10 }).map((_, i) => (
            <div key={i} className="space-y-3">
              <div className="relative aspect-square w-full overflow-hidden rounded-lg bg-white/[0.06] animate-pulse">
                <div className="absolute left-2 top-2 h-5 w-7 rounded-md bg-white/[0.08]" />
              </div>
              <div className="h-3.5 w-3/4 animate-pulse rounded bg-white/[0.06]" />
              <div className="h-3 w-1/2 animate-pulse rounded bg-white/[0.04]" />
            </div>
          ))}
        </div>
      ) : tracks.length > 0 ? (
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
      ) : null}
    </section>
  );
}

function ExploreContent() {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [genreQuery, setGenreQuery] = useState("");
  const pickerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setPickerOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPickerOpen(false);
    };
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("keydown", onEsc);
    };
  }, []);

  const filteredMenuCategories = useMemo(() => {
    const q = genreQuery.trim().toLowerCase();
    if (!q) return EXPLORE_CATEGORIES;
    return EXPLORE_CATEGORIES.filter((c) => c.title.toLowerCase().includes(q));
  }, [genreQuery]);

  const visibleShelves = useMemo(() => {
    if (!selectedId) return EXPLORE_CATEGORIES;
    return EXPLORE_CATEGORIES.filter((c) => c.id === selectedId);
  }, [selectedId]);

  const selectedCat = selectedId
    ? EXPLORE_CATEGORIES.find((c) => c.id === selectedId) || null
    : null;

  return (
    <div className="w-full space-y-10 px-5 pb-32 pt-5 sm:px-8 lg:px-10 sm:pt-7">
      {/* Clean Header + Searchable Genre Filter Popover */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Explore
          </h1>
          <p className="mt-1 text-sm text-[#9aa6bc]">
            {selectedCat
              ? `Showing ${selectedCat.title} live chart`
              : `Scroll through ${EXPLORE_CATEGORIES.length} live music categories`}
          </p>
        </div>

        <div ref={pickerRef} className="relative flex items-center gap-2">
          {selectedCat && (
            <button
              type="button"
              onClick={() => setSelectedId(null)}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.05] px-3.5 text-xs font-semibold text-white/80 transition-colors hover:bg-white/[0.12] hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
              <span>All Categories</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setPickerOpen((o) => !o);
              setGenreQuery("");
            }}
            className={`inline-flex h-9 items-center gap-2 rounded-full border px-4 text-xs font-semibold transition-colors ${
              pickerOpen || selectedCat
                ? "border-[#38bdf8]/50 bg-[#38bdf8]/15 text-[#38bdf8]"
                : "border-white/[0.12] bg-white/[0.05] text-white/90 hover:border-white/25 hover:bg-white/[0.1]"
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>{selectedCat ? selectedCat.title : "Filter Category"}</span>
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform ${
                pickerOpen ? "rotate-180" : ""
              }`}
            />
          </button>

          {pickerOpen && (
            <div className="absolute right-0 top-11 z-50 w-[300px] overflow-hidden rounded-2xl border border-white/12 bg-[#121217]/95 p-3 shadow-2xl backdrop-blur-2xl sm:w-[420px]">
              <div className="relative mb-3">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-white/40" />
                <input
                  type="text"
                  value={genreQuery}
                  onChange={(e) => setGenreQuery(e.target.value)}
                  placeholder="Find a category..."
                  autoFocus
                  className="h-8 w-full rounded-lg border border-white/10 bg-white/[0.05] pl-8 pr-3 text-xs text-white placeholder-white/40 outline-none focus:border-[#38bdf8]/50"
                />
              </div>

              <div className="grid max-h-64 grid-cols-2 gap-1 overflow-y-auto sm:grid-cols-3">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedId(null);
                    setPickerOpen(false);
                  }}
                  className={`truncate rounded-lg px-2.5 py-2 text-left text-xs font-semibold transition-colors ${
                    !selectedId
                      ? "bg-[#38bdf8]/15 text-[#38bdf8]"
                      : "text-white/75 hover:bg-white/[0.07] hover:text-white"
                  }`}
                >
                  All Categories
                </button>
                {filteredMenuCategories.map((cat) => {
                  const isActive = selectedId === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        setSelectedId(cat.id);
                        setPickerOpen(false);
                      }}
                      className={`truncate rounded-lg px-2.5 py-2 text-left text-xs font-semibold transition-colors ${
                        isActive
                          ? "bg-[#38bdf8]/15 text-[#38bdf8]"
                          : "text-white/75 hover:bg-white/[0.07] hover:text-white"
                      }`}
                    >
                      {cat.title}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </header>

      {/* Scrollable Feed of Live Categories (lazy-loads as you scroll) */}
      <div className="space-y-14">
        {visibleShelves.map((cat, idx) => (
          <ExploreShelf key={cat.id} cat={cat} eager={idx < 3} />
        ))}
      </div>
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
