"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArtistLink } from "@/components/ArtistLink";
import {
  ChevronDown,
  GripVertical,
  Heart,
  ListMusic,
  Loader2,
  Mic2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePlayer } from "@/components/PlayerContext";
import { WaveformSeekBar } from "@/components/WaveformSeekBar";
import DiscCascadeCarousel, {
  type DiscCascadeItem,
} from "@/components/ui/disc-cascade-carousel";
import { formatTime } from "@/lib/storage";
import type { LyricLine } from "@/lib/types";

export function VinylPlayer() {
  const {
    currentTrack,
    queue,
    currentIndex,
    isPlaying,
    isBuffering,
    currentTime,
    duration,
    volume,
    shuffle,
    repeat,
    isExpanded,
    setIsExpanded,
    playTrack,
    removeFromQueue,
    reorderQueue,
    clearQueue,
    togglePlay,
    seekTo,
    nextTrack,
    prevTrack,
    setVolume,
    toggleShuffle,
    cycleRepeat,
    isLiked,
    toggleLike,
  } = usePlayer();

  const [panelTab, setPanelTab] = useState<"lyrics" | "queue">("lyrics");
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);
  const [showDrawer, setShowDrawer] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [isCompact, setIsCompact] = useState(false);

  useEffect(() => {
    const update = () => {
      setIsMobile(window.innerWidth <= 640);
      setIsCompact(window.innerWidth < 1360 || window.innerHeight < 860);
    };
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);
  const [syncedLyrics, setSyncedLyrics] = useState<LyricLine[]>([]);
  const [plainLyrics, setPlainLyrics] = useState<string | null>(null);
  const [lyricsLoading, setLyricsLoading] = useState(false);

  const activeLineRef = useRef<HTMLButtonElement | null>(null);
  const centerActiveLineRef = useRef<HTMLButtonElement | null>(null);
  const userScrollingLyricsRef = useRef(false);
  const scrollResumeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!currentTrack) return;
    let cancelled = false;
    setLyricsLoading(true);
    setSyncedLyrics([]);
    setPlainLyrics(null);

    const params = new URLSearchParams({
      title: currentTrack.title,
      artist: currentTrack.artist,
      duration: String(currentTrack.duration || 0),
    });

    fetch(`/api/lyrics?${params.toString()}`)
      .then((r) => r.json())
      .then((data: { synced?: LyricLine[]; plain?: string | null }) => {
        if (cancelled) return;
        setSyncedLyrics(data.synced || []);
        setPlainLyrics(data.plain || null);
      })
      .catch(() => {
        if (!cancelled) {
          setSyncedLyrics([]);
          setPlainLyrics(null);
        }
      })
      .finally(() => {
        if (!cancelled) setLyricsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [currentTrack?.videoId]);

  const activeLyricIndex = syncedLyrics.reduce((acc, line, idx) => {
    if (line.time <= currentTime + 0.3) return idx;
    return acc;
  }, -1);

  useEffect(() => {
    if (!isExpanded) return;
    const prevBody = document.body.style.overflow;
    const prevHtml = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevBody;
      document.documentElement.style.overflow = prevHtml;
    };
  }, [isExpanded]);

  useEffect(() => {
    if (!isExpanded) return;
    if (showDrawer) {
      activeLineRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }
    if (!userScrollingLyricsRef.current) {
      centerActiveLineRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }
  }, [activeLyricIndex, isExpanded, showDrawer]);

  const discItems: DiscCascadeItem[] = useMemo(
    () =>
      queue.map((t) => ({
        title: t.title,
        src: t.artwork
          ? t.artwork
              .replace(/=w\d+-h\d+[^&]*/i, "=w720-h720-l90-rj")
              .replace(/\/hqdefault\.jpg$/i, "/sddefault.jpg")
          : `https://i.ytimg.com/vi/${t.videoId}/sddefault.jpg`,
        alt: `${t.title} by ${t.artist}`,
        label: "",
        fine: `${t.artist}${t.album ? ` · ${t.album}` : ""}`,
        credits: [
          { label: "Artist", value: t.artist },
          ...(t.album ? [{ label: "Album", value: t.album }] : []),
          ...(t.duration > 0
            ? [{ label: "Length", value: formatTime(t.duration) }]
            : []),
        ],
      })),
    [queue]
  );

  const router = useRouter();
  const handleDiscIndexChange = useCallback(
    (idx: number) => {
      const target = queue[idx];
      if (target && target.videoId !== currentTrack?.videoId) {
        playTrack(target, queue);
      }
    },
    [queue, currentTrack?.videoId, playTrack]
  );

  const handleDiscCaptionClick = useCallback(
    (_item: DiscCascadeItem, idx: number) => {
      const target = queue[idx];
      if (!target) return;
      setIsExpanded(false);
      if (target.albumId) {
        router.push(`/album/${encodeURIComponent(target.albumId)}`);
      } else {
        router.push(`/?q=${encodeURIComponent(`${target.title} ${target.artist}`)}`);
      }
    },
    [queue, router, setIsExpanded]
  );

  if (!isExpanded || !currentTrack) return null;

  const liked = isLiked(currentTrack.videoId);
  const effectiveDuration = duration || currentTrack.duration || 1;

  return (
    <div className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-[#0a0a0c] text-[#f4f7fb]">
      {/* Moving Aurora Background matching Home */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
        style={{
          backgroundColor: "rgba(var(--accent-rgb), 0.025)",
          transition: "background-color 600ms ease",
        }}
      >
        <div
          className="ambient-blob-1 absolute -top-[25vmax] left-[5vw] h-[65vmax] w-[65vmax] rounded-full will-change-transform"
          style={{
            background:
              "radial-gradient(circle, rgba(var(--accent-rgb), 0.22) 0%, rgba(var(--accent-rgb), 0.08) 40%, transparent 72%)",
            filter: "blur(70px)",
          }}
        />
        <div
          className="ambient-blob-2 absolute -right-[20vmax] top-[10vh] h-[60vmax] w-[60vmax] rounded-full will-change-transform"
          style={{
            background:
              "radial-gradient(circle, rgba(var(--accent-rgb), 0.16) 0%, rgba(var(--accent-rgb), 0.06) 40%, transparent 72%)",
            filter: "blur(80px)",
          }}
        />
        <div
          className="ambient-blob-3 absolute -bottom-[25vmax] -left-[15vmax] h-[58vmax] w-[58vmax] rounded-full will-change-transform"
          style={{
            background:
              "radial-gradient(circle, rgba(var(--accent-rgb), 0.14) 0%, rgba(var(--accent-rgb), 0.05) 40%, transparent 72%)",
            filter: "blur(75px)",
          }}
        />
      </div>

      {/* Top bar */}
      <div className="relative z-20 grid grid-cols-[1fr_auto_1fr] items-center px-4 pb-3 pt-[calc(0.75rem+env(safe-area-inset-top))] sm:px-8 sm:py-4">
        <div className="flex items-center">
          <button
            type="button"
            onClick={() => setIsExpanded(false)}
            aria-label="Close player"
            className="glass-pill flex h-9 w-9 items-center justify-center rounded-full text-white transition-colors hover:bg-white/[0.14]"
          >
            <ChevronDown className="h-5 w-5" />
          </button>
        </div>

        <div className="text-center">
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#38bdf8]">
            Now Playing
          </p>
          <p className="max-w-[200px] truncate text-xs text-[#9aa6bc] sm:max-w-xs">
            {currentTrack.album || "PotatoMusic"}
          </p>
        </div>

        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => setShowDrawer((v) => !v)}
            className={`glass-pill flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-colors ${
              showDrawer
                ? "border-[#38bdf8]/50 bg-[#38bdf8]/20 text-[#38bdf8]"
                : "text-[#c5d0e0] hover:text-white"
            }`}
          >
            <Mic2 className="h-3.5 w-3.5" />
            <span className="sm:hidden">Lyrics</span>
            <span className="hidden sm:inline">Lyrics & Queue</span>
          </button>
        </div>
      </div>

      {/* Main Stage: Full 3D Disc Cascade Carousel + Lyrics/Queue side drawer */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        <div className="relative min-w-0 flex-1">
          <div className={`h-full w-full ${isCompact && !isMobile ? "pb-28" : ""}`}>
            <DiscCascadeCarousel
              items={discItems}
              index={Math.max(0, currentIndex)}
              onIndexChange={handleDiscIndexChange}
              onSelect={togglePlay}
              onCaptionClick={handleDiscCaptionClick}
              height="100%"
              discSize={
                isMobile
                  ? "164px"
                  : isCompact
                  ? "clamp(150px, min(26vh, 21vw), 205px)"
                  : "clamp(220px, min(48vmin, 34vw), 350px)"
              }
              spacing={isMobile ? 1.32 : 1.55}
              rise={0}
              depth={-0.88}
              yaw={0}
              fan={0}
              tilt={0}
              loop={queue.length > 2}
              spin={18}
              paused={!isPlaying}
              sheen={isMobile ? 0 : 0.55}
              details
              controls={false}
              frame={false}
              hint=""
              background="transparent"
              color="#f4f7fb"
            />
          </div>

          {/* Smooth scrollable faded live lyrics below the disc & title */}
          {syncedLyrics.length > 0 && (
            <div
              className={`pointer-events-none absolute inset-x-0 z-10 flex justify-center px-5 sm:px-6 ${
                isCompact && !isMobile ? "bottom-10" : "bottom-6 sm:bottom-11"
              }`}
            >
              <div
                onWheel={() => {
                  userScrollingLyricsRef.current = true;
                  if (scrollResumeTimerRef.current)
                    clearTimeout(scrollResumeTimerRef.current);
                  scrollResumeTimerRef.current = setTimeout(() => {
                    userScrollingLyricsRef.current = false;
                  }, 2500);
                }}
                onTouchMove={() => {
                  userScrollingLyricsRef.current = true;
                  if (scrollResumeTimerRef.current)
                    clearTimeout(scrollResumeTimerRef.current);
                  scrollResumeTimerRef.current = setTimeout(() => {
                    userScrollingLyricsRef.current = false;
                  }, 2500);
                }}
                className={`pointer-events-auto w-full max-w-3xl overflow-y-auto overscroll-contain text-center [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${
                  isCompact && !isMobile
                    ? "h-[148px]"
                    : "h-[126px] sm:h-[168px]"
                }`}
                style={{
                  maskImage:
                    "linear-gradient(to bottom, transparent 0%, black 12%, black 88%, transparent 100%)",
                  WebkitMaskImage:
                    "linear-gradient(to bottom, transparent 0%, black 12%, black 88%, transparent 100%)",
                }}
              >
                <div className="flex flex-col items-center gap-2 py-16">
                  {syncedLyrics.map((line, idx) => {
                    const isActive = idx === activeLyricIndex;
                    const dist = Math.abs(idx - (activeLyricIndex >= 0 ? activeLyricIndex : 0));
                    const styleClass = isActive
                      ? "text-base font-bold text-white sm:text-lg"
                      : dist === 1
                      ? "text-sm font-medium text-white/55"
                      : "text-xs font-medium text-white/30";
                    return (
                      <button
                        key={`${line.time}-${idx}`}
                        ref={isActive ? centerActiveLineRef : null}
                        type="button"
                        onClick={() => {
                          userScrollingLyricsRef.current = false;
                          seekTo(line.time);
                        }}
                        className={`max-w-full truncate whitespace-nowrap px-2 leading-snug transition-all duration-300 hover:text-[#38bdf8] ${styleClass}`}
                      >
                        {line.text}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Floating Lyrics & Queue Panel (smoked dark glass so bright discs stay readable) */}
        {showDrawer && (
          <aside className="absolute inset-y-3 right-3 z-30 flex w-[calc(100%-24px)] max-w-sm flex-col overflow-hidden rounded-3xl border border-white/15 bg-[#0a0a0c]/92 shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_20px_50px_rgba(0,0,0,0.65)] backdrop-blur-2xl sm:right-6 sm:w-96">
            <div className="flex items-center gap-2 border-b border-white/10 p-3">
              <button
                type="button"
                onClick={() => setPanelTab("lyrics")}
                className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-2xl py-2 text-xs font-semibold transition-colors ${
                  panelTab === "lyrics"
                    ? "bg-white/15 text-white"
                    : "text-[#8f9bb0] hover:text-white"
                }`}
              >
                <Mic2 className="h-3.5 w-3.5" />
                <span>Lyrics</span>
              </button>
              <button
                type="button"
                onClick={() => setPanelTab("queue")}
                className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-2xl py-2 text-xs font-semibold transition-colors ${
                  panelTab === "queue"
                    ? "bg-white/15 text-white"
                    : "text-[#8f9bb0] hover:text-white"
                }`}
              >
                <ListMusic className="h-3.5 w-3.5" />
                <span>Queue ({queue.length})</span>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain p-5">
              {panelTab === "lyrics" ? (
                lyricsLoading ? (
                  <div className="flex h-full items-center justify-center gap-2 text-sm text-[#8f9bb0]">
                    <Loader2 className="h-4 w-4 animate-spin text-[#38bdf8]" />
                    <span>Loading lyrics...</span>
                  </div>
                ) : syncedLyrics.length > 0 ? (
                  <div className="space-y-4 py-6">
                    {syncedLyrics.map((line, idx) => {
                      const isActive = idx === activeLyricIndex;
                      return (
                        <button
                          key={`${line.time}-${idx}`}
                          ref={isActive ? activeLineRef : null}
                          type="button"
                          onClick={() => seekTo(line.time)}
                          className={`block w-full text-left text-base font-semibold leading-snug transition-all ${
                            isActive
                              ? "scale-[1.02] text-[#38bdf8]"
                              : idx < activeLyricIndex
                              ? "text-white/40 hover:text-white/75"
                              : "text-white/70 hover:text-white"
                          }`}
                        >
                          {line.text}
                        </button>
                      );
                    })}
                  </div>
                ) : plainLyrics ? (
                  <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-[#c5d0e0]">
                    {plainLyrics}
                  </pre>
                ) : (
                  <div className="flex h-full items-center justify-center text-center text-sm text-[#8f9bb0]">
                    No lyrics found for this track.
                  </div>
                )
              ) : (
                <div className="space-y-1.5">
                  {queue.length > 1 && (
                    <div className="mb-2 flex justify-end">
                      <button
                        type="button"
                        onClick={clearQueue}
                        className="inline-flex items-center gap-1 rounded-full bg-white/[0.06] px-3 py-1 text-[11px] font-medium text-[#9aa6bc] hover:bg-white/[0.12] hover:text-white"
                      >
                        <Trash2 className="h-3 w-3" />
                        <span>Clear upcoming</span>
                      </button>
                    </div>
                  )}
                  {queue.map((item, idx) => {
                    const isCurrent = idx === currentIndex;
                    const isDragging = dragIdx === idx;
                    const isDragOver = dragOverIdx === idx && dragIdx !== idx;
                    return (
                      <div
                        key={`${item.videoId}-${idx}`}
                        draggable
                        onDragStart={() => setDragIdx(idx)}
                        onDragOver={(e) => {
                          e.preventDefault();
                          if (dragOverIdx !== idx) setDragOverIdx(idx);
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          if (dragIdx !== null && dragIdx !== idx) {
                            reorderQueue(dragIdx, idx);
                          }
                          setDragIdx(null);
                          setDragOverIdx(null);
                        }}
                        onDragEnd={() => {
                          setDragIdx(null);
                          setDragOverIdx(null);
                        }}
                        className={`group flex w-full items-center gap-2 rounded-xl p-2 transition-all ${
                          isDragging
                            ? "opacity-40 scale-[0.98]"
                            : isCurrent
                              ? "bg-[#38bdf8]/15 text-white"
                              : "hover:bg-white/[0.06]"
                        } ${
                          isDragOver
                            ? "border-t-2 border-[#38bdf8]"
                            : "border-t-2 border-transparent"
                        }`}
                      >
                        <div
                          className="flex shrink-0 cursor-grab items-center text-white/25 transition-colors hover:text-white/70 active:cursor-grabbing"
                          title="Drag to reorder"
                        >
                          <GripVertical className="h-4 w-4" />
                        </div>
                        <button
                          type="button"
                          onClick={() => playTrack(item, queue)}
                          className="flex min-w-0 flex-1 items-center gap-3 text-left"
                        >
                          <img
                            src={
                              item.artwork ||
                              `https://i.ytimg.com/vi/${item.videoId}/hqdefault.jpg`
                            }
                            alt={item.title}
                            referrerPolicy="no-referrer"
                            className="h-10 w-10 shrink-0 rounded-lg object-cover"
                          />
                          <div className="min-w-0 flex-1">
                            <p
                              className={`truncate text-sm font-medium ${
                                isCurrent ? "text-[#38bdf8]" : "text-white"
                              }`}
                            >
                              {item.title}
                            </p>
                            <p className="truncate text-xs text-[#8f9bb0]">
                              {item.artist}
                            </p>
                          </div>
                          <span className="text-[11px] tabular-nums text-[#6f7a8f]">
                            {formatTime(item.duration)}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => removeFromQueue(idx)}
                          aria-label="Remove from queue"
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#7c889e] opacity-70 transition-colors hover:bg-white/10 hover:text-white group-hover:opacity-100"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </aside>
        )}
      </div>

      {/* Floating Bottom Transport Dock — transparent over aurora */}
      <div className="relative z-20 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-1 sm:px-6 sm:pb-4">
        <div className="relative mx-auto w-full max-w-4xl px-5">

          {/* Desktop: Exact 1-row MiniPlayer layout */}
          <div className="relative z-10 hidden h-20 w-full grid-cols-[minmax(0,1fr)_minmax(0,440px)_minmax(0,1fr)] items-center gap-4 sm:grid">
            {/* Left: Spinning mini vinyl + Track info + Heart */}
            <div className="flex min-w-0 items-center gap-3">
              <div
                className="vinyl-spin-fast vinyl-grooves relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-white/15"
                style={{
                  animationPlayState: isPlaying ? "running" : "paused",
                }}
              >
                {currentTrack.artwork && (
                  <img
                    src={currentTrack.artwork}
                    alt={currentTrack.title}
                    referrerPolicy="no-referrer"
                    className="h-7 w-7 rounded-full object-cover"
                  />
                )}
                <div className="absolute h-1.5 w-1.5 rounded-full bg-black" />
              </div>

              <div className="min-w-0 text-left">
                <div className="flex items-center gap-2">
                  {currentTrack.albumId ? (
                    <Link
                      href={`/album/${encodeURIComponent(currentTrack.albumId)}`}
                      onClick={() => setIsExpanded(false)}
                      className="block truncate text-sm font-medium text-white hover:text-[#38bdf8] hover:underline"
                    >
                      {currentTrack.title}
                    </Link>
                  ) : (
                    <p className="truncate text-sm font-medium text-white">
                      {currentTrack.title}
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={() => toggleLike(currentTrack)}
                    aria-label={liked ? "Unlike" : "Like"}
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full transition-colors ${
                      liked ? "text-[#38bdf8]" : "text-[#a7a7a7] hover:text-white"
                    }`}
                  >
                    <Heart
                      className={`h-3.5 w-3.5 ${liked ? "fill-current" : ""}`}
                    />
                  </button>
                </div>
                <ArtistLink
                  artist={currentTrack.artist}
                  artistId={currentTrack.artistId}
                  onNavigate={() => setIsExpanded(false)}
                  className="block max-w-full truncate text-xs text-[#a7a7a7] hover:text-[#38bdf8] hover:underline"
                />
              </div>
            </div>

            {/* Center: Controls stacked above compact waveform */}
            <div className="flex flex-col items-center gap-1.5">
              <div className="flex items-center justify-center gap-4">
                <button
                  type="button"
                  onClick={toggleShuffle}
                  aria-label="Shuffle"
                  className={
                    shuffle
                      ? "text-[#38bdf8]"
                      : "text-[#8f9bb0] hover:text-white"
                  }
                >
                  <Shuffle className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={prevTrack}
                  aria-label="Previous"
                  className="flex h-8 w-8 items-center justify-center rounded-full text-white hover:bg-white/[0.08]"
                >
                  <SkipBack className="h-4 w-4 fill-current" />
                </button>
                <button
                  type="button"
                  onClick={togglePlay}
                  aria-label={isPlaying ? "Pause" : "Play"}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-black transition-transform hover:scale-105 active:scale-95"
                >
                  {isBuffering ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : isPlaying ? (
                    <Pause className="h-4 w-4 fill-current" />
                  ) : (
                    <Play className="ml-0.5 h-4 w-4 fill-current" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={nextTrack}
                  aria-label="Next"
                  className="flex h-8 w-8 items-center justify-center rounded-full text-white hover:bg-white/[0.08]"
                >
                  <SkipForward className="h-4 w-4 fill-current" />
                </button>
                <button
                  type="button"
                  onClick={cycleRepeat}
                  aria-label="Repeat"
                  className={
                    repeat !== "off"
                      ? "text-[#38bdf8]"
                      : "text-[#8f9bb0] hover:text-white"
                  }
                >
                  {repeat === "one" ? (
                    <Repeat1 className="h-4 w-4" />
                  ) : (
                    <Repeat className="h-4 w-4" />
                  )}
                </button>
              </div>

              <div className="flex w-full items-center gap-2">
                <span className="w-8 text-right text-[11px] tabular-nums text-[#9aa6bc]">
                  {formatTime(currentTime)}
                </span>
                <WaveformSeekBar
                  seed={currentTrack.videoId}
                  currentTime={currentTime}
                  duration={effectiveDuration}
                  onSeek={seekTo}
                  bars={44}
                  heightClass="h-4"
                />
                <span className="w-8 text-[11px] tabular-nums text-[#9aa6bc]">
                  {formatTime(effectiveDuration)}
                </span>
              </div>
            </div>

            {/* Right: Volume + Collapse button */}
            <div
              className="flex items-center justify-end gap-2.5"
              title="Scroll wheel or drag for 1% precision"
              onWheel={(e) => {
                e.preventDefault();
                setVolume(volume + (e.deltaY < 0 ? 1 : -1));
              }}
            >
              <button
                type="button"
                onClick={() => setVolume(volume > 0 ? 0 : 85)}
                aria-label="Mute"
                className="text-[#8f9bb0] hover:text-white"
              >
                {volume === 0 ? (
                  <VolumeX className="h-4 w-4" />
                ) : (
                  <Volume2 className="h-4 w-4" />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={volume}
                onChange={(e) => setVolume(Number(e.target.value))}
                aria-label="Volume"
                className="h-1 w-28 cursor-pointer appearance-none rounded-full bg-white/15 accent-white"
              />
              <span className="w-8 shrink-0 text-right text-[11px] font-medium tabular-nums text-white/60">
                {volume}%
              </span>
              <button
                type="button"
                onClick={() => setIsExpanded(false)}
                aria-label="Minimize player"
                className="ml-1 flex h-8 w-8 items-center justify-center rounded-full text-[#a7a7a7] transition-colors hover:bg-white/[0.08] hover:text-white"
              >
                <ChevronDown className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Mobile: Compact stacked layout */}
          <div className="relative z-10 flex flex-col gap-3 py-3 sm:hidden">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-white">
                  {currentTrack.title}
                </p>
                <ArtistLink
                  artist={currentTrack.artist}
                  artistId={currentTrack.artistId}
                  onNavigate={() => setIsExpanded(false)}
                  className="block max-w-full truncate text-xs text-[#9aa6bc]"
                />
              </div>
              <button
                type="button"
                onClick={() => toggleLike(currentTrack)}
                aria-label={liked ? "Unlike" : "Like"}
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                  liked ? "text-[#38bdf8]" : "text-[#9aa6bc] hover:text-white"
                }`}
              >
                <Heart className={`h-5 w-5 ${liked ? "fill-current" : ""}`} />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <span className="w-8 text-right text-[11px] tabular-nums text-[#9aa6bc]">
                {formatTime(currentTime)}
              </span>
              <WaveformSeekBar
                seed={currentTrack.videoId}
                currentTime={currentTime}
                duration={effectiveDuration}
                onSeek={seekTo}
                bars={36}
                heightClass="h-5"
              />
              <span className="w-8 text-[11px] tabular-nums text-[#9aa6bc]">
                {formatTime(effectiveDuration)}
              </span>
            </div>

            <div className="flex items-center justify-center gap-5">
              <button
                type="button"
                onClick={toggleShuffle}
                aria-label="Shuffle"
                className={shuffle ? "text-[#38bdf8]" : "text-[#8f9bb0]"}
              >
                <Shuffle className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={prevTrack}
                aria-label="Previous"
                className="flex h-9 w-9 items-center justify-center rounded-full text-white"
              >
                <SkipBack className="h-5 w-5 fill-current" />
              </button>
              <button
                type="button"
                onClick={togglePlay}
                aria-label={isPlaying ? "Pause" : "Play"}
                className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-black"
              >
                {isBuffering ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : isPlaying ? (
                  <Pause className="h-5 w-5 fill-current" />
                ) : (
                  <Play className="ml-0.5 h-5 w-5 fill-current" />
                )}
              </button>
              <button
                type="button"
                onClick={nextTrack}
                aria-label="Next"
                className="flex h-9 w-9 items-center justify-center rounded-full text-white"
              >
                <SkipForward className="h-5 w-5 fill-current" />
              </button>
              <button
                type="button"
                onClick={cycleRepeat}
                aria-label="Repeat"
                className={repeat !== "off" ? "text-[#38bdf8]" : "text-[#8f9bb0]"}
              >
                {repeat === "one" ? (
                  <Repeat1 className="h-4 w-4" />
                ) : (
                  <Repeat className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
