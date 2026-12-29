"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Suspense, useEffect, useRef, useState } from "react";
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
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="space-y-3">
              <div className="aspect-square w-full animate-pulse rounded-lg bg-white/[0.06]" />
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
  function jumpToCategory(id: string) {
    const el = document.getElementById(`explore-${id}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  return (
    <div className="w-full space-y-12 px-5 pb-32 pt-5 sm:px-8 lg:px-10 sm:pt-7">
      {/* Quick-Jump Strip */}
      <header className="flex gap-6 overflow-x-auto border-b border-white/[0.08] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {EXPLORE_CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => jumpToCategory(cat.id)}
            className="shrink-0 pb-3 text-sm font-semibold text-white/55 transition-colors hover:text-white"
          >
            {cat.title}
          </button>
        ))}
      </header>

      {/* Scrollable Feed of All 24 Live Categories (lazy-loads as you scroll) */}
      <div className="space-y-14">
        {EXPLORE_CATEGORIES.map((cat, idx) => (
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
