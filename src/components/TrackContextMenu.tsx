"use client";

import { useRouter } from "next/navigation";
import {
  ChevronRight,
  Disc3,
  Heart,
  ListEnd,
  ListPlus,
  ListStart,
  Play,
  User,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { resolveArtistId } from "@/components/ArtistLink";
import { usePlayer } from "@/components/PlayerContext";
import type { Track } from "@/lib/types";

const EVENT_NAME = "potato-track-context-menu";

export function openTrackContextMenu(
  e: React.MouseEvent,
  track: Track
) {
  e.preventDefault();
  e.stopPropagation();
  window.dispatchEvent(
    new CustomEvent(EVENT_NAME, {
      detail: { x: e.clientX, y: e.clientY, track },
    })
  );
}

export function TrackContextMenu() {
  const router = useRouter();
  const {
    playTrack,
    playNext,
    addToQueue,
    isLiked,
    toggleLike,
    playlists,
    addTrackToPlaylist,
  } = usePlayer();

  const [menu, setMenu] = useState<{
    x: number;
    y: number;
    track: Track;
  } | null>(null);
  const [showPlaylists, setShowPlaylists] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onOpen = (ev: Event) => {
      const detail = (ev as CustomEvent<{ x: number; y: number; track: Track }>)
        .detail;
      if (!detail?.track) return;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const menuW = 224;
      const menuH = 290;
      const x = Math.min(detail.x, Math.max(8, vw - menuW - 8));
      const y = Math.min(detail.y, Math.max(8, vh - menuH - 8));
      setShowPlaylists(false);
      setMenu({ x, y, track: detail.track });
    };

    const onClose = () => setMenu(null);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenu(null);
    };
    const onMouseDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenu(null);
      }
    };

    window.addEventListener(EVENT_NAME, onOpen);
    window.addEventListener("scroll", onClose, true);
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onMouseDown);
    return () => {
      window.removeEventListener(EVENT_NAME, onOpen);
      window.removeEventListener("scroll", onClose, true);
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onMouseDown);
    };
  }, []);

  if (!menu) return null;

  const { track } = menu;
  const liked = isLiked(track.videoId);

  const handleGoToArtist = async () => {
    setMenu(null);
    if (track.artistId) {
      router.push(`/artist/${encodeURIComponent(track.artistId)}`);
      return;
    }
    const id = await resolveArtistId(track.artist);
    if (id) {
      router.push(`/artist/${encodeURIComponent(id)}`);
    } else {
      router.push(`/search?q=${encodeURIComponent(track.artist)}`);
    }
  };

  return (
    <div
      ref={menuRef}
      style={{ left: menu.x, top: menu.y }}
      className="fixed z-[100] w-56 overflow-hidden rounded-xl border border-white/12 bg-[#121217]/95 p-1.5 text-xs text-white shadow-2xl backdrop-blur-2xl"
    >
      {/* Track Mini Header */}
      <div className="mb-1 flex items-center gap-2.5 border-b border-white/[0.08] px-2 pb-2 pt-1">
        <img
          src={
            track.artwork ||
            `https://i.ytimg.com/vi/${track.videoId}/hqdefault.jpg`
          }
          alt=""
          referrerPolicy="no-referrer"
          className="h-8 w-8 shrink-0 rounded-md object-cover"
        />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold text-white">{track.title}</p>
          <p className="truncate text-[11px] text-white/50">{track.artist}</p>
        </div>
      </div>

      <button
        type="button"
        onClick={() => {
          playTrack(track, [track]);
          setMenu(null);
        }}
        className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-white/90 transition-colors hover:bg-white/[0.08] hover:text-white"
      >
        <Play className="h-3.5 w-3.5 text-[#38bdf8]" />
        <span>Play Now</span>
      </button>

      <button
        type="button"
        onClick={() => {
          playNext(track);
          setMenu(null);
        }}
        className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-white/90 transition-colors hover:bg-white/[0.08] hover:text-white"
      >
        <ListStart className="h-3.5 w-3.5 text-white/65" />
        <span>Play Next</span>
      </button>

      <button
        type="button"
        onClick={() => {
          addToQueue(track);
          setMenu(null);
        }}
        className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-white/90 transition-colors hover:bg-white/[0.08] hover:text-white"
      >
        <ListEnd className="h-3.5 w-3.5 text-white/65" />
        <span>Add to Queue</span>
      </button>

      <button
        type="button"
        onClick={() => {
          toggleLike(track);
          setMenu(null);
        }}
        className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-white/90 transition-colors hover:bg-white/[0.08] hover:text-white"
      >
        <Heart
          className={`h-3.5 w-3.5 ${
            liked ? "fill-[#38bdf8] text-[#38bdf8]" : "text-white/65"
          }`}
        />
        <span>{liked ? "Remove from Liked" : "Like Song"}</span>
      </button>

      {playlists.length > 0 && (
        <div>
          <button
            type="button"
            onClick={() => setShowPlaylists((s) => !s)}
            className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-white/90 transition-colors hover:bg-white/[0.08] hover:text-white"
          >
            <span className="flex items-center gap-2.5">
              <ListPlus className="h-3.5 w-3.5 text-white/65" />
              <span>Add to Playlist</span>
            </span>
            <ChevronRight
              className={`h-3.5 w-3.5 text-white/45 transition-transform ${
                showPlaylists ? "rotate-90" : ""
              }`}
            />
          </button>
          {showPlaylists && (
            <div className="mb-1 ml-4 max-h-32 space-y-0.5 overflow-y-auto border-l border-white/10 pl-2">
              {playlists.map((pl) => (
                <button
                  key={pl.id}
                  type="button"
                  onClick={() => {
                    addTrackToPlaylist(pl.id, track);
                    setMenu(null);
                  }}
                  className="block w-full truncate rounded-md px-2 py-1.5 text-left text-[11px] text-white/75 transition-colors hover:bg-white/[0.08] hover:text-white"
                >
                  {pl.name}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="my-1 border-t border-white/[0.08]" />

      <button
        type="button"
        onClick={handleGoToArtist}
        className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-white/90 transition-colors hover:bg-white/[0.08] hover:text-white"
      >
        <User className="h-3.5 w-3.5 text-white/65" />
        <span>Go to Artist</span>
      </button>

      {track.albumId && !track.albumId.startsWith("UC") && (
        <button
          type="button"
          onClick={() => {
            setMenu(null);
            router.push(`/album/${encodeURIComponent(track.albumId!)}`);
          }}
          className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-white/90 transition-colors hover:bg-white/[0.08] hover:text-white"
        >
          <Disc3 className="h-3.5 w-3.5 text-white/65" />
          <span>Go to Album</span>
        </button>
      )}
    </div>
  );
}
