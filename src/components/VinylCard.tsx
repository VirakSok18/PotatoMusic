"use client";

import Link from "next/link";
import { Heart, Pause, Play, Plus } from "lucide-react";
import { ArtistLink } from "@/components/ArtistLink";
import { EqualizerBars } from "@/components/EqualizerBars";
import { usePlayer } from "@/components/PlayerContext";
import { openTrackContextMenu } from "@/components/TrackContextMenu";
import { formatTime } from "@/lib/storage";
import type { Track } from "@/lib/types";

interface VinylCardProps {
  track: Track;
  queue?: Track[];
}

function getHdArtwork(track: Track): string {
  const raw =
    track.artwork || `https://i.ytimg.com/vi/${track.videoId}/hqdefault.jpg`;
  return raw
    .replace(/=w\d+-h\d+[^&]*/i, "=w544-h544-l90-rj")
    .replace(/\/hqdefault\.jpg$/i, "/sddefault.jpg");
}

export function VinylCard({ track, queue }: VinylCardProps) {
  const {
    currentTrack,
    isPlaying,
    playTrack,
    togglePlay,
    addToQueue,
    isLiked,
    toggleLike,
  } = usePlayer();

  const isCurrent = currentTrack?.videoId === track.videoId;
  const liked = isLiked(track.videoId);
  const artworkSrc = getHdArtwork(track);

  function handlePlay() {
    if (isCurrent) {
      togglePlay();
    } else {
      playTrack(track, queue && queue.length > 0 ? queue : [track]);
    }
  }

  return (
    <div
      onContextMenu={(e) => openTrackContextMenu(e, track)}
      className="group flex flex-col select-none"
    >
      {/* Borderless crisp artwork floating directly on the dark canvas */}
      <div
        onClick={handlePlay}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            handlePlay();
          }
        }}
        className="relative mb-3 aspect-square w-full cursor-pointer overflow-hidden rounded-lg bg-white/[0.04]"
      >
        <img
          src={artworkSrc}
          alt={track.title}
          loading="lazy"
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
        />

        {/* Subtle dark vignette on hover */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />

        {/* Live Equalizer badge or subtle duration */}
        {isCurrent ? (
          <span className="absolute left-2.5 top-2.5 inline-flex items-center gap-1.5 rounded-full bg-black/70 px-2.5 py-1">
            <EqualizerBars playing={isPlaying} />
          </span>
        ) : (
          track.duration > 0 && (
            <span className="absolute left-2.5 top-2.5 rounded bg-black/65 px-1.5 py-0.5 text-[10px] font-medium tabular-nums text-white/90 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
              {formatTime(track.duration)}
            </span>
          )
        )}

        {/* Play / Pause button */}
        <span
          className={`absolute bottom-2.5 right-2.5 flex h-10 w-10 items-center justify-center rounded-full bg-[var(--accent)] text-[#07131a] shadow-lg transition-all duration-200 ${
            isCurrent
              ? "translate-y-0 opacity-100"
              : "translate-y-2 opacity-0 group-hover:translate-y-0 group-hover:opacity-100"
          }`}
        >
          {isCurrent && isPlaying ? (
            <Pause className="h-4 w-4 fill-current" />
          ) : (
            <Play className="ml-0.5 h-4 w-4 fill-current" />
          )}
        </span>
      </div>

      {/* Editorial typography directly beneath artwork */}
      <div className="min-w-0">
        <div className="flex items-start justify-between gap-1.5">
          {track.albumId ? (
            <Link
              href={`/album/${encodeURIComponent(track.albumId)}`}
              className={`min-w-0 flex-1 truncate text-[14px] font-medium leading-snug transition-colors hover:text-[var(--accent)] ${
                isCurrent ? "text-[var(--accent)]" : "text-white/95"
              }`}
            >
              {track.title}
            </Link>
          ) : (
            <button
              type="button"
              onClick={handlePlay}
              className={`min-w-0 flex-1 truncate text-left text-[14px] font-medium leading-snug transition-colors hover:text-[var(--accent)] ${
                isCurrent ? "text-[var(--accent)]" : "text-white/95"
              }`}
            >
              {track.title}
            </button>
          )}

          <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
            <button
              type="button"
              onClick={() => toggleLike(track)}
              aria-label="Like track"
              className={`flex h-5 w-5 items-center justify-center rounded-full transition-colors ${
                liked
                  ? "text-[var(--accent)] opacity-100"
                  : "text-white/50 hover:text-white"
              }`}
            >
              <Heart className={`h-3.5 w-3.5 ${liked ? "fill-current" : ""}`} />
            </button>
            <button
              type="button"
              onClick={() => addToQueue(track)}
              aria-label="Add to queue"
              title="Add to queue"
              className="flex h-5 w-5 items-center justify-center rounded-full text-white/50 transition-colors hover:text-white"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <ArtistLink
          artist={track.artist}
          artistId={track.artistId}
          className="mt-0.5 block max-w-full truncate text-xs text-white/45 transition-colors hover:text-white/80 hover:underline"
        />
      </div>
    </div>
  );
}
