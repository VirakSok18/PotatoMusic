"use client";

import { useRouter } from "next/navigation";
import { ArrowLeft, Loader2, Play, Shuffle } from "lucide-react";
import { useState } from "react";
import { usePlayer } from "@/components/PlayerContext";
import { VinylCard } from "@/components/VinylCard";
import type { Track } from "@/lib/types";

interface ChartClientProps {
  id: string;
  title: string;
  subtitle: string;
  initialTracks: Track[];
  total: number;
  initialHasMore: boolean;
}

export function ChartClient({
  id,
  title,
  subtitle,
  initialTracks,
  total,
  initialHasMore,
}: ChartClientProps) {
  const router = useRouter();
  const { playAll } = usePlayer();

  const [tracks, setTracks] = useState<Track[]>(initialTracks);
  const [nextOffset, setNextOffset] = useState<number>(initialTracks.length);
  const [hasMore, setHasMore] = useState<boolean>(initialHasMore);
  const [loadingMore, setLoadingMore] = useState<boolean>(false);

  const handleLoadMore = async () => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    try {
      const res = await fetch(
        `/api/charts/${encodeURIComponent(id)}?offset=${nextOffset}&limit=20`
      );
      if (res.ok) {
        const data = (await res.json()) as {
          tracks?: Track[];
          hasMore?: boolean;
        };
        const incoming = data.tracks || [];
        setTracks((prev) => {
          const seen = new Set(prev.map((t) => t.videoId));
          const merged = [...prev];
          for (const t of incoming) {
            if (!seen.has(t.videoId)) {
              seen.add(t.videoId);
              merged.push(t);
            }
          }
          return merged;
        });
        setNextOffset((prev) => prev + 20);
        setHasMore(Boolean(data.hasMore));
      }
    } catch {
      // ignore
    } finally {
      setLoadingMore(false);
    }
  };

  return (
    <div className="w-full px-5 pb-32 pt-5 sm:px-8 lg:px-10 sm:pt-7">
      {/* Clean Full-Width Header */}
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <button
            type="button"
            onClick={() => router.back()}
            className="mb-2.5 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-white/50 transition-colors hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back</span>
          </button>
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
              {title}
            </h1>
            <span className="text-xs font-semibold uppercase tracking-[0.18em] text-[#38bdf8]">
              Top {total}
            </span>
          </div>
          <p className="mt-1 text-sm text-[#9aa6bc]">{subtitle}</p>
        </div>

        {tracks.length > 0 && (
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => playAll(tracks, false)}
              className="inline-flex h-9 items-center gap-2 rounded-full bg-white px-4 text-xs font-bold text-black transition-transform hover:scale-[1.03] active:scale-[0.98]"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>Play All</span>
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

      {/* Full-Width 5-Column Vinyl Grid (#1–#100) */}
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

      {/* Simple See More Button */}
      {hasMore && (
        <div className="mt-10 flex justify-center">
          <button
            type="button"
            onClick={handleLoadMore}
            disabled={loadingMore}
            className="inline-flex h-10 items-center gap-2 rounded-full bg-white/[0.08] px-6 text-sm font-semibold text-white transition-colors hover:bg-white/[0.15] disabled:opacity-60"
          >
            {loadingMore ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin text-[#38bdf8]" />
                <span>Loading...</span>
              </>
            ) : (
              <span>See More</span>
            )}
          </button>
        </div>
      )}
    </div>
  );
}
