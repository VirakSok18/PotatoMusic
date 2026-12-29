"use client";

import { useRouter, useSearchParams } from "next/navigation";
import {
  CloudRain,
  Flame,
  Gamepad2,
  Globe2,
  Headphones,
  Loader2,
  Moon,
  Play,
  Shuffle,
  Sparkles,
} from "lucide-react";
import { Suspense, useEffect, useState } from "react";
import { usePlayer } from "@/components/PlayerContext";
import { VinylCard } from "@/components/VinylCard";
import type { Track } from "@/lib/types";

const COUNTRIES = [
  { id: "us", label: "United States", tagline: "Live US streaming chart" },
  { id: "kr", label: "South Korea", tagline: "Live Seoul streaming chart" },
  { id: "jp", label: "Japan", tagline: "Live Tokyo streaming chart" },
  { id: "gb", label: "United Kingdom", tagline: "Live UK streaming chart" },
  { id: "fr", label: "France", tagline: "Live Paris streaming chart" },
  { id: "br", label: "Brazil", tagline: "Live Brazil streaming chart" },
];

const VIBE_STATIONS = [
  {
    id: "gaming",
    title: "Gaming Focus",
    subtitle: "High-energy beats & electronic",
    query: "electronic gaming phonk synthwave",
    accent: "from-sky-500/25 via-indigo-950/60 to-[#111116]",
    icon: Gamepad2,
    iconColor: "text-sky-400",
  },
  {
    id: "latenight",
    title: "Late Night Drive",
    subtitle: "Moody indie & dream pop",
    query: "wave to earth arctic monkeys cigarettes after sex",
    accent: "from-violet-500/25 via-purple-950/60 to-[#111116]",
    icon: Moon,
    iconColor: "text-violet-400",
  },
  {
    id: "rainy",
    title: "Rainy Day Indie",
    subtitle: "Soft guitars & warm vocals",
    query: "indie acoustic melancholic chill",
    accent: "from-cyan-500/20 via-slate-900/65 to-[#111116]",
    icon: CloudRain,
    iconColor: "text-cyan-400",
  },
  {
    id: "workout",
    title: "Workout Hype",
    subtitle: "Heavy bass & adrenaline",
    query: "hip hop trap workout gym hype",
    accent: "from-rose-500/25 via-red-950/60 to-[#111116]",
    icon: Flame,
    iconColor: "text-rose-400",
  },
  {
    id: "study",
    title: "Chill Study",
    subtitle: "Lo-fi beats & mellow grooves",
    query: "lofi chillhop study instrumental",
    accent: "from-emerald-500/20 via-teal-950/60 to-[#111116]",
    icon: Headphones,
    iconColor: "text-emerald-400",
  },
  {
    id: "throwback",
    title: "2000s Throwbacks",
    subtitle: "Nostalgic pop & rock classics",
    query: "2000s pop rock nostalgic hits",
    accent: "from-amber-500/25 via-orange-950/60 to-[#111116]",
    icon: Sparkles,
    iconColor: "text-amber-400",
  },
];

const countryTrackCache = new Map<string, Track[]>();
const vibeTrackCache = new Map<string, Track[]>();

function ExploreContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlCountry = searchParams.get("country") || "us";
  const initialCountry =
    COUNTRIES.find((c) => c.id === urlCountry) || COUNTRIES[0];

  const { playAll, showToast } = usePlayer();
  const [activeCountry, setActiveCountry] = useState(initialCountry);
  const [tracks, setTracks] = useState<Track[]>(
    () => countryTrackCache.get(initialCountry.id) || []
  );
  const [loading, setLoading] = useState(
    () => !countryTrackCache.has(initialCountry.id)
  );
  const [loadingVibeId, setLoadingVibeId] = useState<string | null>(null);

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
    const cached = countryTrackCache.get(activeCountry.id);
    if (cached) {
      setTracks(cached);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    fetch(`/api/explore?country=${encodeURIComponent(activeCountry.id)}`)
      .then((r) => r.json())
      .then((data: { tracks?: Track[] }) => {
        if (cancelled) return;
        const list = data.tracks || [];
        countryTrackCache.set(activeCountry.id, list);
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
  }, [activeCountry]);

  async function handleStartVibe(vibe: (typeof VIBE_STATIONS)[number]) {
    const cached = vibeTrackCache.get(vibe.id);
    if (cached && cached.length > 0) {
      playAll(cached, true);
      showToast(`Spinning ${vibe.title}`);
      return;
    }

    setLoadingVibeId(vibe.id);
    try {
      const res = await fetch(
        `/api/search?q=${encodeURIComponent(vibe.query)}`
      );
      if (res.ok) {
        const data = (await res.json()) as { tracks?: Track[] };
        const clean = (data.tracks || []).filter(
          (t) => t.duration === 0 || t.duration <= 600
        );
        if (clean.length > 0) {
          vibeTrackCache.set(vibe.id, clean);
          playAll(clean, true);
          showToast(`Spinning ${vibe.title}`);
        }
      }
    } catch {
      // ignore
    } finally {
      setLoadingVibeId(null);
    }
  }

  return (
    <div className="w-full space-y-12 px-5 pb-32 pt-5 sm:px-8 lg:px-10 sm:pt-7">
      {/* Page Header */}
      <header>
        <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
          Explore
        </h1>
        <p className="mt-1 text-sm text-[#9aa6bc]">
          Instant vibe stations & live streaming charts around the world
        </p>
      </header>

      {/* Section 1: 1-Click Vibe & Activity Stations */}
      <section>
        <div className="mb-4">
          <h2 className="text-xl font-bold tracking-tight text-white">
            Vibe Stations
          </h2>
          <p className="mt-0.5 text-xs text-[#9aa6bc]">
            1-click shuffled mixes built for what you&apos;re doing right now
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-6">
          {VIBE_STATIONS.map((vibe) => {
            const Icon = vibe.icon;
            const isBusy = loadingVibeId === vibe.id;
            return (
              <button
                key={vibe.id}
                type="button"
                onClick={() => handleStartVibe(vibe)}
                disabled={isBusy}
                className={`group relative flex min-h-[124px] flex-col justify-between overflow-hidden rounded-2xl border border-white/[0.08] bg-gradient-to-br ${vibe.accent} p-4 text-left transition-all duration-200 hover:border-white/[0.2] hover:scale-[1.02] active:scale-[0.98]`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-black/35 ring-1 ring-white/10">
                    {isBusy ? (
                      <Loader2 className="h-4 w-4 animate-spin text-[#38bdf8]" />
                    ) : (
                      <Icon className={`h-4 w-4 ${vibe.iconColor}`} />
                    )}
                  </div>
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#38bdf8] text-[#07131a] opacity-0 shadow-md transition-all duration-200 group-hover:opacity-100">
                    <Play className="ml-0.5 h-3 w-3 fill-current" />
                  </span>
                </div>

                <div className="mt-4">
                  <p className="text-sm font-bold text-white">{vibe.title}</p>
                  <p className="mt-0.5 line-clamp-1 text-[11px] text-white/55">
                    {vibe.subtitle}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Section 2: World Live Streaming Charts */}
      <section>
        <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Globe2 className="h-5 w-5 text-[#38bdf8]" />
              <h2 className="text-xl font-bold tracking-tight text-white">
                World Live Charts
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-[#9aa6bc]">
              {activeCountry.tagline}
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
                aria-label="Shuffle country chart"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/[0.05] text-white/80 transition-colors hover:border-white/35 hover:bg-white/[0.12] hover:text-white"
              >
                <Shuffle className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>

        {/* Clean Underline Country Tabs (no pills) */}
        <div className="mb-7 flex gap-6 overflow-x-auto border-b border-white/[0.08] pb-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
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
