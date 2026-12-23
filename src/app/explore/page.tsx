"use client";

import { motion } from "framer-motion";
import { useRouter, useSearchParams } from "next/navigation";
import { Play, Shuffle } from "lucide-react";
import { Suspense, useEffect, useState } from "react";
import { usePlayer } from "@/components/PlayerContext";
import { VinylCard } from "@/components/VinylCard";
import type { Track } from "@/lib/types";

const MOODS = [
  {
    id: "pop",
    label: "Pop",
    tagline: "Chart-topping anthems",
    query: "top pop songs 2025",
  },
  {
    id: "kpop",
    label: "K-Pop",
    tagline: "Seoul's freshest drops",
    query: "kpop hits 2025",
  },
  {
    id: "hiphop",
    label: "Hip-Hop",
    tagline: "Heavy beats & bars",
    query: "top hip hop rap songs 2025",
  },
  {
    id: "anime",
    label: "Anime OST",
    tagline: "Openings & soundtracks",
    query: "best anime opening songs",
  },
  {
    id: "rnb",
    label: "R&B",
    tagline: "Smooth vocals & grooves",
    query: "smooth rnb songs",
  },
  {
    id: "lofi",
    label: "Lo-Fi & Chill",
    tagline: "Late night study vibes",
    query: "lofi chill beats study",
  },
  {
    id: "indie",
    label: "Indie",
    tagline: "Alt-pop & bedroom rock",
    query: "indie pop rock favorites",
  },
  {
    id: "edm",
    label: "Electronic",
    tagline: "Club & synth energy",
    query: "electronic dance hits",
  },
];

const moodCache = new Map<string, Track[]>();

function ExploreContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlMoodId = searchParams.get("mood");
  const initialMood =
    MOODS.find((m) => m.id === urlMoodId) || MOODS[0];

  const { playAll } = usePlayer();
  const [activeMood, setActiveMood] = useState(initialMood);
  const [tracks, setTracks] = useState<Track[]>(
    () => moodCache.get(initialMood.id) || []
  );
  const [loading, setLoading] = useState(() => !moodCache.has(initialMood.id));

  useEffect(() => {
    const matched = MOODS.find((m) => m.id === urlMoodId);
    if (matched && matched.id !== activeMood.id) {
      setActiveMood(matched);
    }
  }, [urlMoodId]);

  function handleMoodSelect(mood: (typeof MOODS)[number]) {
    setActiveMood(mood);
    router.replace(`/explore?mood=${encodeURIComponent(mood.id)}`);
  }

  useEffect(() => {
    const cached = moodCache.get(activeMood.id);
    if (cached) {
      setTracks(cached);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    fetch(`/api/search?q=${encodeURIComponent(activeMood.query)}`)
      .then((r) => r.json())
      .then((data: { tracks?: Track[] }) => {
        if (cancelled) return;
        const clean = (data.tracks || []).filter(
          (t) => t.duration === 0 || t.duration <= 600
        );
        moodCache.set(activeMood.id, clean);
        setTracks(clean);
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
  }, [activeMood]);

  return (
    <div className="w-full px-5 pb-20 pt-4 sm:px-8">
      {/* Header */}
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-white">
            Explore
          </h1>
          <p className="mt-1 text-sm text-white/45">{activeMood.tagline}</p>
        </div>

        {!loading && tracks.length > 0 && (
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => playAll(tracks, false)}
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#38bdf8] px-4 text-xs font-semibold text-[#07131a]"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>Play All</span>
            </button>
            <button
              type="button"
              onClick={() => playAll(tracks, true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white/[0.07] px-4 text-xs font-semibold text-white transition-colors hover:bg-white/[0.14]"
            >
              <Shuffle className="h-3.5 w-3.5 text-[#38bdf8]" />
              <span>Shuffle</span>
            </button>
          </div>
        )}
      </div>

      {/* Clean Underline Category Tabs (No Pills, No Boxes) */}
      <div className="mb-8 flex items-center gap-7 overflow-x-auto border-b border-white/[0.08] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {MOODS.map((mood) => {
          const isActive = mood.id === activeMood.id;
          return (
            <button
              key={mood.id}
              type="button"
              onClick={() => handleMoodSelect(mood)}
              className={`relative shrink-0 pb-3 text-sm font-semibold transition-colors ${
                isActive ? "text-white" : "text-white/40 hover:text-white/80"
              }`}
            >
              {mood.label}
              {isActive && (
                <motion.span
                  layoutId="explore-tab-underline"
                  transition={{ type: "spring", stiffness: 420, damping: 34 }}
                  className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-[#38bdf8]"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Borderless HD Artwork Grid */}
      {loading ? (
        <div className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {Array.from({ length: 10 }).map((_, i) => (
            <div key={i} className="animate-pulse">
              <div className="mb-3 aspect-square w-full rounded-xl bg-white/[0.06]" />
              <div className="h-3.5 w-3/4 rounded bg-white/[0.08]" />
              <div className="mt-2 h-3 w-1/2 rounded bg-white/[0.05]" />
            </div>
          ))}
        </div>
      ) : tracks.length === 0 ? (
        <div className="py-20 text-center text-sm text-white/45">
          No tracks found for {activeMood.label}.
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {tracks.map((track) => (
            <VinylCard key={track.videoId} track={track} queue={tracks} />
          ))}
        </div>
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
