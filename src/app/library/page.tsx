"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Play, Shuffle } from "lucide-react";
import { Suspense, useEffect, useState } from "react";
import { usePlayer } from "@/components/PlayerContext";
import { VinylCard } from "@/components/VinylCard";
import type { Track } from "@/lib/types";

function LibraryContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlTab = searchParams.get("tab");

  const { playAll, likedTracks, recentTracks } = usePlayer();
  const [tab, setTab] = useState<"recent" | "liked">("recent");

  useEffect(() => {
    setTab(urlTab === "liked" ? "liked" : "recent");
  }, [urlTab]);

  const activeTracks = tab === "recent" ? recentTracks : likedTracks;

  return (
    <div className="w-full px-5 pb-16 pt-3 sm:px-8">
      {/* Header + Tabs */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.08] pb-5">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-white">
            Your Library
          </h1>
          <p className="mt-1 text-sm text-[#9aa6bc]">
            Recent plays and liked songs saved on this device
          </p>
        </div>

        <div className="flex items-center gap-2">
          {(
            [
              { value: "recent", label: "Recent", count: recentTracks.length },
              { value: "liked", label: "Liked", count: likedTracks.length },
            ] as const
          ).map((item) => {
            const isActive = tab === item.value;
            return (
              <button
                key={item.value}
                type="button"
                onClick={() => {
                  setTab(item.value);
                  router.replace(`/library?tab=${item.value}`);
                }}
                className={`h-8 rounded-full px-4 text-xs font-semibold transition-colors ${
                  isActive
                    ? "bg-[#38bdf8] text-[#07131a]"
                    : "bg-white/[0.07] text-white/75 hover:bg-white/[0.14] hover:text-white"
                }`}
              >
                {item.label}{" "}
                <span className="ml-1 tabular-nums opacity-70">
                  {item.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Action Bar */}
      {activeTracks.length > 0 && (
        <div className="mb-6 mt-6 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => playAll(activeTracks, false)}
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#38bdf8] px-4 text-xs font-semibold text-[#07131a]"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            <span>Play All</span>
          </button>
          <button
            type="button"
            onClick={() => playAll(activeTracks, true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white/[0.07] px-4 text-xs font-semibold text-white hover:bg-white/[0.14]"
          >
            <Shuffle className="h-3.5 w-3.5 text-[#38bdf8]" />
            <span>Shuffle</span>
          </button>
        </div>
      )}

      {/* Grid */}
      {activeTracks.length === 0 ? (
        <div className="py-20 text-center text-sm text-white/45">
          {tab === "recent"
            ? "Nothing played yet. Play a track from Home or Explore to see it here."
            : "No liked songs yet. Tap the heart on any track to save it here."}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {activeTracks.map((track: Track) => (
            <VinylCard
              key={track.videoId}
              track={track}
              queue={activeTracks}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default function LibraryPage() {
  return (
    <Suspense fallback={null}>
      <LibraryContent />
    </Suspense>
  );
}
