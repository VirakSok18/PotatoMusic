"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  Disc3,
  ListMusic,
  Loader2,
  Mic2,
  Pause,
  Play,
  Radio,
  Search,
  Shuffle,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { resolveArtistId } from "@/components/ArtistLink";
import { EqualizerBars } from "@/components/EqualizerBars";
import { usePlayer } from "@/components/PlayerContext";
import { VinylCard } from "@/components/VinylCard";
import { getPlayCounts, incrementPlayCount } from "@/lib/storage";
import type {
  AlbumSummary,
  ArtistSummary,
  MusicShelf,
  Track,
} from "@/lib/types";

interface HomeClientProps {
  initialShelves: MusicShelf[];
}

const searchCache = new Map<
  string,
  { tracks: Track[]; artists: ArtistSummary[]; albums: AlbumSummary[] }
>();

function getHdArtwork(artwork?: string, videoId?: string): string {
  const raw =
    artwork ||
    (videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : "");
  return raw
    .replace(/=w\d+-h\d+[^&]*/i, "=w600-h600-l90-rj")
    .replace(/\/hqdefault\.jpg$/i, "/sddefault.jpg");
}

export function HomeClient({ initialShelves }: HomeClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const query = searchParams.get("q") || "";
  const {
    recentTracks,
    likedTracks,
    playlists,
    currentTrack,
    isPlaying,
    playTrack,
    togglePlay,
    playAll,
  } = usePlayer();

  const recentRowRef = useRef<HTMLDivElement | null>(null);
  const mixesRowRef = useRef<HTMLDivElement | null>(null);
  const madeForYouRowRef = useRef<HTMLDivElement | null>(null);
  const [mixClicks, setMixClicks] = useState<Record<string, number>>(() =>
    getPlayCounts()
  );
  const [quickQuery, setQuickQuery] = useState("");
  const [quickOpen, setQuickOpen] = useState(false);
  const [quickLoading, setQuickLoading] = useState(false);
  const [quickTracks, setQuickTracks] = useState<Track[]>([]);
  const [quickArtists, setQuickArtists] = useState<ArtistSummary[]>([]);
  const [artistAvatars, setArtistAvatars] = useState<Record<string, string>>(
    {}
  );
  const quickBoxRef = useRef<HTMLDivElement | null>(null);
  const quickInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onFocusSearch = () => {
      setQuickOpen(true);
      quickInputRef.current?.focus();
      quickInputRef.current?.select();
    };
    window.addEventListener("potato-focus-search", onFocusSearch);
    return () =>
      window.removeEventListener("potato-focus-search", onFocusSearch);
  }, []);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (
        quickBoxRef.current &&
        !quickBoxRef.current.contains(e.target as Node)
      ) {
        setQuickOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setQuickOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, []);

  useEffect(() => {
    const trimmed = quickQuery.trim();
    if (!trimmed) {
      setQuickTracks([]);
      setQuickArtists([]);
      setQuickLoading(false);
      return;
    }

    const key = trimmed.toLowerCase();
    const cached = searchCache.get(key);
    if (cached) {
      setQuickTracks(cached.tracks.slice(0, 5));
      setQuickArtists(cached.artists.slice(0, 2));
      setQuickLoading(false);
      return;
    }

    setQuickLoading(true);
    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(trimmed)}`, {
        signal: controller.signal,
      })
        .then((r) => r.json())
        .then(
          (data: {
            tracks?: Track[];
            artists?: ArtistSummary[];
            albums?: AlbumSummary[];
          }) => {
            if (controller.signal.aborted) return;
            const payload = {
              tracks: data.tracks || [],
              artists: data.artists || [],
              albums: data.albums || [],
            };
            searchCache.set(key, payload);
            setQuickTracks(payload.tracks.slice(0, 5));
            setQuickArtists(payload.artists.slice(0, 2));
          }
        )
        .catch(() => {})
        .finally(() => {
          if (!controller.signal.aborted) setQuickLoading(false);
        });
    }, 260);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [quickQuery]);

  const greetingText = useMemo(() => {
    const h = new Date().getHours();
    if (h < 5) return "Late night";
    if (h < 12) return "Good morning";
    if (h < 18) return "Good afternoon";
    return "Good evening";
  }, []);

  const handleStartRadio = () => {
    const poolMap = new Map<string, Track>();
    for (const t of [...recentTracks, ...likedTracks]) {
      if (!poolMap.has(t.videoId)) poolMap.set(t.videoId, t);
    }
    for (const shelf of initialShelves.slice(0, 3)) {
      for (const t of shelf.tracks.slice(0, 6)) {
        if (!poolMap.has(t.videoId)) poolMap.set(t.videoId, t);
      }
    }
    const pool = Array.from(poolMap.values());
    if (pool.length > 0) {
      playAll(pool, true);
    }
  };

  type QuickCollection = {
    id: string;
    kind: "playlist" | "artist" | "album";
    title: string;
    subtitle: string;
    artwork: string;
    artistId?: string;
    tracks: Track[];
  };

  // Top section = ONLY real user Saved Playlists, Most-Listened Artists, and Most-Listened Albums (no Liked Songs, no fake shelves)
  const quickCollections = useMemo<QuickCollection[]>(() => {
    const playCounts = getPlayCounts();
    const items: Array<QuickCollection & { score: number }> = [];

    // 1. User's Saved Custom Playlists
    for (const pl of playlists) {
      if (pl.tracks.length === 0) continue;
      const plPlays = pl.tracks.reduce(
        (sum, t) => sum + (playCounts[t.videoId] || 0),
        0
      );
      items.push({
        id: `mix:pl:${pl.id}`,
        kind: "playlist",
        title: pl.name,
        subtitle: `${pl.tracks.length} ${pl.tracks.length === 1 ? "song" : "songs"}`,
        artwork: getHdArtwork(pl.tracks[0].artwork, pl.tracks[0].videoId),
        tracks: pl.tracks,
        score: plPlays + (mixClicks[`mix:pl:${pl.id}`] || 0) * 4 + 2,
      });
    }

    // 2. Most-Listened Artists & Albums derived strictly from user's real listening history
    const artistGroups = new Map<
      string,
      { name: string; tracks: Track[]; score: number }
    >();
    const seenPerArtist = new Map<string, Set<string>>();

    const albumGroups = new Map<
      string,
      { name: string; artist: string; tracks: Track[]; score: number }
    >();
    const seenPerAlbum = new Map<string, Set<string>>();

    const likedIds = new Set(likedTracks.map((t) => t.videoId));

    for (const track of [...recentTracks, ...likedTracks]) {
      const plays = playCounts[track.videoId] || 1;
      const likeBoost = likedIds.has(track.videoId) ? 2 : 0;

      const artistName = (track.artist || "").trim();
      if (artistName && !/^\d+:\d+$/.test(artistName)) {
        const key = artistName.toLowerCase();
        if (!artistGroups.has(key)) {
          artistGroups.set(key, { name: artistName, tracks: [], score: 0 });
          seenPerArtist.set(key, new Set());
        }
        const group = artistGroups.get(key)!;
        const seen = seenPerArtist.get(key)!;
        if (!seen.has(track.videoId)) {
          seen.add(track.videoId);
          group.tracks.push(track);
          group.score += plays * 2 + likeBoost;
        }
      }

      const albumName = (track.album || "").trim();
      if (albumName && albumName.toLowerCase() !== track.title.toLowerCase()) {
        const aKey = `${albumName.toLowerCase()}::${artistName.toLowerCase()}`;
        if (!albumGroups.has(aKey)) {
          albumGroups.set(aKey, {
            name: albumName,
            artist: artistName,
            tracks: [],
            score: 0,
          });
          seenPerAlbum.set(aKey, new Set());
        }
        const aGroup = albumGroups.get(aKey)!;
        const aSeen = seenPerAlbum.get(aKey)!;
        if (!aSeen.has(track.videoId)) {
          aSeen.add(track.videoId);
          aGroup.tracks.push(track);
          aGroup.score += plays * 1.5 + likeBoost;
        }
      }
    }

    for (const [key, group] of artistGroups.entries()) {
      const colId = `mix:artist:${key}`;
      items.push({
        id: colId,
        kind: "artist",
        title: group.name,
        subtitle: `${group.tracks.length} ${group.tracks.length === 1 ? "track" : "tracks"}`,
        artwork: getHdArtwork(group.tracks[0].artwork, group.tracks[0].videoId),
        artistId: group.tracks.find((t) => t.artistId)?.artistId,
        tracks: group.tracks,
        score: group.score + (mixClicks[colId] || 0) * 4,
      });
    }

    for (const [key, group] of albumGroups.entries()) {
      const colId = `mix:album:${key}`;
      items.push({
        id: colId,
        kind: "album",
        title: group.name,
        subtitle: group.artist || `${group.tracks.length} tracks`,
        artwork: getHdArtwork(group.tracks[0].artwork, group.tracks[0].videoId),
        tracks: group.tracks,
        score: group.score + (mixClicks[colId] || 0) * 4,
      });
    }

    const sorted = items.sort((a, b) => b.score - a.score);
    const deduped: QuickCollection[] = [];
    const usedArtists = new Set<string>();
    const usedArtistIds = new Set<string>();
    const usedArtwork = new Set<string>();

    for (const item of sorted) {
      if (deduped.length >= 7) break;
      const artistKey =
        item.kind === "artist"
          ? item.title.toLowerCase()
          : item.kind === "album"
            ? item.subtitle.toLowerCase()
            : "";
      const resolvedArt =
        (item.kind === "artist" && artistAvatars[item.title.toLowerCase()]) ||
        item.artwork;
      if (artistKey && usedArtists.has(artistKey)) continue;
      if (item.artistId && usedArtistIds.has(item.artistId)) continue;
      if (resolvedArt && usedArtwork.has(resolvedArt)) continue;
      if (artistKey) usedArtists.add(artistKey);
      if (item.artistId) usedArtistIds.add(item.artistId);
      if (resolvedArt) usedArtwork.add(resolvedArt);
      deduped.push(item);
    }
    return deduped;
  }, [likedTracks, playlists, recentTracks, mixClicks, artistAvatars]);

  const heroCollection = quickCollections[0] || null;
  const sideCollections = quickCollections.slice(1, 7);

  // Fetch real artist profile photos for artist tiles in the top Bento
  useEffect(() => {
    const missingNames = quickCollections
      .filter(
        (c) =>
          c.kind === "artist" && !artistAvatars[c.title.toLowerCase()]
      )
      .map((c) => c.title);

    if (missingNames.length === 0) return;

    let cancelled = false;
    fetch(
      `/api/artist-avatar?names=${encodeURIComponent(missingNames.join("||"))}`
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { avatars?: Record<string, string> } | null) => {
        if (cancelled || !data?.avatars) return;
        setArtistAvatars((prev) => ({ ...prev, ...data.avatars }));
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [quickCollections, artistAvatars]);

  // Personalized "Your Top Mixes" generated from user's top artists + listening history + discovery tracks
  const MIX_PALETTES = [
    "from-sky-500/35 via-indigo-950/80 to-[#0e0e13]",
    "from-rose-500/35 via-fuchsia-950/80 to-[#0e0e13]",
    "from-amber-500/35 via-orange-950/80 to-[#0e0e13]",
    "from-emerald-500/35 via-teal-950/80 to-[#0e0e13]",
    "from-violet-500/35 via-purple-950/80 to-[#0e0e13]",
    "from-cyan-500/35 via-slate-900/80 to-[#0e0e13]",
  ];

  const DAILY_MIXES_KEY = "potatomusic_daily_mixes_v2";
  const MADE_FOR_YOU_KEY = "potatomusic_made_for_you_v1";
  const todayKey = new Date().toISOString().slice(0, 10);

  const DAILY_ACCENTS = [
    { bar: "bg-sky-400", text: "text-sky-300" },
    { bar: "bg-rose-400", text: "text-rose-300" },
    { bar: "bg-amber-400", text: "text-amber-300" },
    { bar: "bg-emerald-400", text: "text-emerald-300" },
    { bar: "bg-violet-400", text: "text-violet-300" },
    { bar: "bg-cyan-400", text: "text-cyan-300" },
    { bar: "bg-fuchsia-400", text: "text-fuchsia-300" },
  ];

  type DailyMixItem = {
    id: string;
    number: string;
    title: string;
    inspiredBy: string;
    leftArt: string;
    centerArt: string;
    rightArt: string;
    palette: string;
    accentBar?: string;
    accentText?: string;
    badgeLabel?: string;
    tracks: Track[];
  };

  const [topMixes, setTopMixes] = useState<DailyMixItem[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const raw = window.localStorage.getItem(DAILY_MIXES_KEY);
      if (raw) {
        const cached = JSON.parse(raw) as {
          date: string;
          mixes: DailyMixItem[];
        };
        if (cached.date === todayKey && cached.mixes?.length > 0) {
          return cached.mixes;
        }
      }
    } catch {
      // ignore
    }
    return [];
  });

  const [madeForYouMixes, setMadeForYouMixes] = useState<DailyMixItem[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const raw = window.localStorage.getItem(MADE_FOR_YOU_KEY);
      if (raw) {
        const cached = JSON.parse(raw) as {
          date: string;
          mixes: DailyMixItem[];
        };
        if (cached.date === todayKey && cached.mixes?.length > 0) {
          return cached.mixes;
        }
      }
    } catch {
      // ignore
    }
    return [];
  });

  // Freeze/cache "Your Top Mixes" once per day (YYYY-MM-DD) so clicking songs doesn't make them jump around
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(DAILY_MIXES_KEY);
      if (raw) {
        const cached = JSON.parse(raw) as {
          date: string;
          mixes: DailyMixItem[];
        };
        if (cached.date === todayKey && cached.mixes?.length > 0) {
          setTopMixes(cached.mixes);
          return;
        }
      }
    } catch {
      // ignore storage errors
    }

    const userPool = [...recentTracks, ...likedTracks];
    if (userPool.length === 0) {
      setTopMixes([]);
      return;
    }

    const playCounts = getPlayCounts();
    const discoveryPool = initialShelves.flatMap((s) => s.tracks);

    const byArtist = new Map<
      string,
      { name: string; tracks: Track[]; score: number }
    >();
    for (const t of userPool) {
      const name = (t.artist || "").trim();
      if (!name) continue;
      const key = name.toLowerCase();
      if (!byArtist.has(key)) {
        byArtist.set(key, { name, tracks: [], score: 0 });
      }
      const entry = byArtist.get(key)!;
      if (!entry.tracks.some((x) => x.videoId === t.videoId)) {
        entry.tracks.push(t);
        entry.score += playCounts[t.videoId] || 1;
      }
    }

    const rankedArtists = Array.from(byArtist.values()).sort(
      (a, b) => b.score - a.score
    );

    const generated: DailyMixItem[] = rankedArtists
      .slice(0, 8)
      .map((seedArtist, idx) => {
        const companions = rankedArtists
          .filter((a) => a.name.toLowerCase() !== seedArtist.name.toLowerCase())
          .slice(
            idx % Math.max(1, rankedArtists.length - 1),
            (idx % Math.max(1, rankedArtists.length - 1)) + 2
          );

        const mixTracks: Track[] = [];
        const seen = new Set<string>();
        const pushUnique = (list: Track[], limit = 30) => {
          for (const t of list) {
            if (mixTracks.length >= limit) break;
            if (!seen.has(t.videoId)) {
              seen.add(t.videoId);
              mixTracks.push(t);
            }
          }
        };

        pushUnique(seedArtist.tracks, 30);
        companions.forEach((c) => pushUnique(c.tracks, 30));
        // Blend in discovery tracks (wrap around so every mix gets ~25-30 songs)
        if (discoveryPool.length > 0) {
          const offset = (idx * 7) % discoveryPool.length;
          const rotated = [
            ...discoveryPool.slice(offset),
            ...discoveryPool.slice(0, offset),
          ];
          pushUnique(rotated, 28);
        }

        const leftArt = companions[0]?.tracks[0]
          ? getHdArtwork(
              companions[0].tracks[0].artwork,
              companions[0].tracks[0].videoId
            )
          : mixTracks[1]
          ? getHdArtwork(mixTracks[1].artwork, mixTracks[1].videoId)
          : getHdArtwork(
              seedArtist.tracks[0].artwork,
              seedArtist.tracks[0].videoId
            );

        const centerArt = getHdArtwork(
          seedArtist.tracks[0].artwork,
          seedArtist.tracks[0].videoId
        );

        const rightArt = companions[1]?.tracks[0]
          ? getHdArtwork(
              companions[1].tracks[0].artwork,
              companions[1].tracks[0].videoId
            )
          : mixTracks[2]
          ? getHdArtwork(mixTracks[2].artwork, mixTracks[2].videoId)
          : centerArt;

        const inspiredNames = [
          seedArtist.name,
          ...companions.map((c) => c.name),
        ].slice(0, 3);

        return {
          id: `mix-${idx + 1}-${seedArtist.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
          number: String(idx + 1).padStart(2, "0"),
          title: `${seedArtist.name} Mix`,
          inspiredBy: `Inspired by ${inspiredNames.join(", ")} and more`,
          leftArt,
          centerArt,
          rightArt,
          palette: MIX_PALETTES[idx % MIX_PALETTES.length],
          tracks: mixTracks,
        };
      });

    // Add extra curated blend mixes so the carousel always has plenty of cards to scroll (< >)
    const EXTRA_BLENDS = [
      { title: "On Repeat Mix", subtitle: "Your most-played tracks & similar vibes" },
      { title: "Discovery Mix", subtitle: "Fresh picks blended with your taste" },
      { title: "Late Night Mix", subtitle: "Smooth rotation for after-hours listening" },
      { title: "Upbeat Blend", subtitle: "High-energy mix from your library & charts" },
    ];

    for (let b = 0; b < EXTRA_BLENDS.length && generated.length < 10; b++) {
      const idx = generated.length;
      const blendTracks: Track[] = [];
      const seen = new Set<string>();
      const source =
        b % 2 === 0
          ? [...userPool, ...discoveryPool.slice(b * 6)]
          : [...discoveryPool.slice(b * 5), ...userPool];
      for (const t of source) {
        if (blendTracks.length >= 28) break;
        if (!seen.has(t.videoId)) {
          seen.add(t.videoId);
          blendTracks.push(t);
        }
      }
      if (blendTracks.length < 3) continue;

      const sampleArtists = Array.from(
        new Set(blendTracks.map((t) => t.artist).filter(Boolean))
      ).slice(0, 3);

      generated.push({
        id: `mix-${idx + 1}-${EXTRA_BLENDS[b].title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
        number: String(idx + 1).padStart(2, "0"),
        title: EXTRA_BLENDS[b].title,
        inspiredBy: `With ${sampleArtists.join(", ")} and more`,
        leftArt: getHdArtwork(blendTracks[1].artwork, blendTracks[1].videoId),
        centerArt: getHdArtwork(blendTracks[0].artwork, blendTracks[0].videoId),
        rightArt: getHdArtwork(blendTracks[2].artwork, blendTracks[2].videoId),
        palette: MIX_PALETTES[idx % MIX_PALETTES.length],
        tracks: blendTracks,
      });
    }

    setTopMixes(generated);
    try {
      window.localStorage.setItem(
        DAILY_MIXES_KEY,
        JSON.stringify({ date: todayKey, mixes: generated })
      );
    } catch {
      // ignore quota errors
    }
  }, [todayKey, recentTracks.length, likedTracks.length, initialShelves]);

  // Freeze/cache "Made For You" (Daily Mix 01–06 + Discover Weekly) once per day
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(MADE_FOR_YOU_KEY);
      if (raw) {
        const cached = JSON.parse(raw) as {
          date: string;
          mixes: DailyMixItem[];
        };
        if (cached.date === todayKey && cached.mixes?.length > 0) {
          setMadeForYouMixes(cached.mixes);
          return;
        }
      }
    } catch {
      // ignore storage errors
    }

    const userPool = [...recentTracks, ...likedTracks];
    const discoveryPool = initialShelves.flatMap((s) => s.tracks);
    if (userPool.length === 0 && discoveryPool.length === 0) {
      setMadeForYouMixes([]);
      return;
    }

    const combinedPool = [...userPool, ...discoveryPool];
    const dailyList: DailyMixItem[] = [];

    // Build Daily Mix 01 through Daily Mix 06
    for (let i = 0; i < 6; i++) {
      const mixTracks: Track[] = [];
      const seen = new Set<string>();
      const offset = (i * 5) % Math.max(1, combinedPool.length);
      const rotated = [
        ...combinedPool.slice(offset),
        ...combinedPool.slice(0, offset),
      ];

      for (const t of rotated) {
        if (mixTracks.length >= 30) break;
        if (!seen.has(t.videoId)) {
          seen.add(t.videoId);
          mixTracks.push(t);
        }
      }
      if (mixTracks.length < 3) continue;

      const artists = Array.from(
        new Set(mixTracks.map((t) => t.artist).filter(Boolean))
      ).slice(0, 3);
      const accent = DAILY_ACCENTS[i % DAILY_ACCENTS.length];
      const num = String(i + 1).padStart(2, "0");

      dailyList.push({
        id: `daily-mix-${i + 1}`,
        number: num,
        title: `Daily Mix ${i + 1}`,
        badgeLabel: "Daily Mix",
        inspiredBy: `${artists.join(", ")} and more`,
        leftArt: getHdArtwork(mixTracks[1].artwork, mixTracks[1].videoId),
        centerArt: getHdArtwork(mixTracks[0].artwork, mixTracks[0].videoId),
        rightArt: getHdArtwork(mixTracks[2].artwork, mixTracks[2].videoId),
        palette: MIX_PALETTES[i % MIX_PALETTES.length],
        accentBar: accent.bar,
        accentText: accent.text,
        tracks: mixTracks,
      });
    }

    // Add Discover Weekly (tracks not in user's recent history)
    const recentIds = new Set(recentTracks.map((t) => t.videoId));
    const freshTracks = discoveryPool
      .filter((t) => !recentIds.has(t.videoId))
      .slice(0, 30);
    if (freshTracks.length >= 3) {
      const accent = DAILY_ACCENTS[6];
      dailyList.push({
        id: "discover-weekly",
        number: "DW",
        title: "Discover Weekly",
        badgeLabel: "Fresh Picks",
        inspiredBy: "New music picked for your taste every week",
        leftArt: getHdArtwork(freshTracks[1].artwork, freshTracks[1].videoId),
        centerArt: getHdArtwork(freshTracks[0].artwork, freshTracks[0].videoId),
        rightArt: getHdArtwork(freshTracks[2].artwork, freshTracks[2].videoId),
        palette: MIX_PALETTES[4],
        accentBar: accent.bar,
        accentText: accent.text,
        tracks: freshTracks,
      });
    }

    setMadeForYouMixes(dailyList);
    try {
      window.localStorage.setItem(
        MADE_FOR_YOU_KEY,
        JSON.stringify({ date: todayKey, mixes: dailyList })
      );
    } catch {
      // ignore quota errors
    }
  }, [todayKey, recentTracks.length, likedTracks.length, initialShelves]);

  function warmCollectionArtist(col: QuickCollection) {
    if (col.kind !== "artist") return;
    if (col.artistId) {
      router.prefetch(`/artist/${encodeURIComponent(col.artistId)}`);
      return;
    }
    resolveArtistId(col.title).then((id) => {
      if (id) router.prefetch(`/artist/${encodeURIComponent(id)}`);
    });
  }

  async function handleCollectionCardClick(col: QuickCollection) {
    if (col.kind === "artist") {
      if (col.artistId) {
        router.push(`/artist/${encodeURIComponent(col.artistId)}`);
        return;
      }
      const resolved = await resolveArtistId(col.title);
      if (resolved) {
        router.push(`/artist/${encodeURIComponent(resolved)}`);
        return;
      }
      router.push(`/search?q=${encodeURIComponent(col.title)}`);
      return;
    }
    handleCollectionPlay(col);
  }

  function handleCollectionPlay(col: QuickCollection) {
    if (col.tracks.length === 0) return;
    const isPlayingThis =
      currentTrack && col.tracks.some((t) => t.videoId === currentTrack.videoId);
    if (isPlayingThis) {
      togglePlay();
      return;
    }
    const updated = incrementPlayCount(col.id);
    setMixClicks(updated);
    playAll(col.tracks, false);
  }

  function scrollRow(
    ref: React.RefObject<HTMLDivElement | null>,
    direction: "left" | "right"
  ) {
    const el = ref.current;
    if (!el) return;
    const amount = Math.max(el.clientWidth * 0.75, 320);
    el.scrollBy({
      left: direction === "right" ? amount : -amount,
      behavior: "smooth",
    });
  }

  const initialKey = query.trim().toLowerCase();
  const initialCached = initialKey ? searchCache.get(initialKey) : undefined;

  const [searchResults, setSearchResults] = useState<Track[]>(
    () => initialCached?.tracks || []
  );
  const [artistResults, setArtistResults] = useState<ArtistSummary[]>(
    () => initialCached?.artists || []
  );
  const [albumResults, setAlbumResults] = useState<AlbumSummary[]>(
    () => initialCached?.albums || []
  );
  const [searchTab, setSearchTab] = useState<
    "all" | "songs" | "artists" | "albums"
  >("all");
  const [searching, setSearching] = useState(
    () => Boolean(initialKey) && !initialCached
  );

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setSearchResults([]);
      setArtistResults([]);
      setAlbumResults([]);
      setSearching(false);
      return;
    }

    const cacheKey = trimmed.toLowerCase();
    const cached = searchCache.get(cacheKey);
    if (cached) {
      setSearchResults(cached.tracks);
      setArtistResults(cached.artists);
      setAlbumResults(cached.albums);
      setSearching(false);
      return;
    }

    setSearching(true);
    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(trimmed)}`, {
        signal: controller.signal,
      })
        .then((r) => r.json())
        .then(
          (data: {
            tracks?: Track[];
            artists?: ArtistSummary[];
            albums?: AlbumSummary[];
          }) => {
            if (controller.signal.aborted) return;
            const payload = {
              tracks: data.tracks || [],
              artists: data.artists || [],
              albums: data.albums || [],
            };
            searchCache.set(cacheKey, payload);
            setSearchResults(payload.tracks);
            setArtistResults(payload.artists);
            setAlbumResults(payload.albums);
            setSearching(false);
          }
        )
        .catch(() => {
          if (!controller.signal.aborted) setSearching(false);
        });
    }, 280);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  return (
    <div className="w-full px-5 pb-16 pt-3 sm:px-8">
      {/* Search Results */}
      {query.trim() ? (
        <section className="space-y-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {(["all", "songs", "artists", "albums"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setSearchTab(t)}
                  className={`h-8 rounded-full px-3.5 text-xs font-semibold capitalize transition-colors ${
                    searchTab === t
                      ? "bg-[#38bdf8] text-[#07131a]"
                      : "bg-white/[0.06] text-[#d5dfee] hover:bg-white/[0.12]"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
            {searching && (
              <Loader2 className="h-5 w-5 animate-spin text-[#38bdf8]" />
            )}
          </div>

          {searching ? (
            <div className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {Array.from({ length: 10 }).map((_, i) => (
                <div key={i} className="animate-pulse">
                  <div className="mb-3 aspect-square w-full rounded-lg bg-white/[0.06]" />
                  <div className="h-3.5 w-3/4 rounded bg-white/[0.08]" />
                  <div className="mt-2 h-3 w-1/2 rounded bg-white/[0.05]" />
                </div>
              ))}
            </div>
          ) : searchResults.length === 0 &&
            artistResults.length === 0 &&
            albumResults.length === 0 ? (
            <p className="py-12 text-center text-sm text-[#9aa6bc]">
              No results found for &ldquo;{query.trim()}&rdquo;.
            </p>
          ) : (
            <>
              {(searchTab === "all" || searchTab === "artists") &&
                artistResults.length > 0 && (
                  <div>
                    <h2 className="mb-4 text-xl font-bold text-white">
                      Artists
                    </h2>
                    <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
                      {artistResults.map((artist) => (
                        <Link
                          key={artist.artistId}
                          href={`/artist/${encodeURIComponent(artist.artistId)}`}
                          className="group flex flex-col items-center text-center"
                        >
                          <div className="mb-3 aspect-square w-full overflow-hidden rounded-full bg-white/[0.05]">
                            {artist.artwork && (
                              <img
                                src={getHdArtwork(artist.artwork)}
                                alt={artist.name}
                                referrerPolicy="no-referrer"
                                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                              />
                            )}
                          </div>
                          <p className="w-full truncate text-sm font-semibold text-white group-hover:text-[#38bdf8]">
                            {artist.name}
                          </p>
                          <span className="mt-0.5 text-[11px] text-[#9aa6bc]">
                            Artist
                          </span>
                        </Link>
                      ))}
                    </div>
                  </div>
                )}

              {(searchTab === "all" || searchTab === "songs") &&
                searchResults.length > 0 && (
                  <div>
                    <h2 className="mb-4 text-xl font-bold text-white">Songs</h2>
                    <div className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                      {searchResults.map((track) => (
                        <VinylCard
                          key={track.videoId}
                          track={track}
                          queue={searchResults}
                        />
                      ))}
                    </div>
                  </div>
                )}

              {(searchTab === "all" || searchTab === "albums") &&
                albumResults.length > 0 && (
                  <div>
                    <h2 className="mb-4 text-xl font-bold text-white">
                      Albums
                    </h2>
                    <div className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                      {albumResults.map((alb) => (
                        <Link
                          key={alb.albumId}
                          href={`/album/${encodeURIComponent(alb.albumId)}`}
                          className="group flex flex-col"
                        >
                          <div className="mb-3 aspect-square w-full overflow-hidden rounded-lg bg-white/[0.05]">
                            {alb.artwork && (
                              <img
                                src={getHdArtwork(alb.artwork)}
                                alt={alb.name}
                                referrerPolicy="no-referrer"
                                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                              />
                            )}
                          </div>
                          <p className="truncate text-sm font-semibold text-white group-hover:text-[#38bdf8]">
                            {alb.name}
                          </p>
                          <p className="mt-0.5 truncate text-xs text-[#9aa6bc]">
                            {alb.artist}
                            {alb.year ? ` · ${alb.year}` : ""}
                          </p>
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
            </>
          )}
        </section>
      ) : (
        <div className="space-y-12">
          <div>
          {/* Top Command & Discovery Header */}
          <header className="mb-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
                {greetingText}
              </h1>
              <p className="mt-0.5 flex items-center gap-2 truncate text-sm text-[#9aa6bc]">
                <Disc3
                  className={`h-3.5 w-3.5 shrink-0 text-[#38bdf8] ${
                    currentTrack && isPlaying
                      ? "animate-[spin_4s_linear_infinite]"
                      : "opacity-50"
                  }`}
                />
                <span className="truncate">
                  {currentTrack ? (
                    <>
                      <span className="font-medium text-white/85">
                        {currentTrack.title}
                      </span>
                      <span className="mx-1.5 text-white/30">·</span>
                      <span>{currentTrack.artist}</span>
                    </>
                  ) : recentTracks.length > 0 ? (
                    `${recentTracks.length} tracks in your rotation`
                  ) : (
                    "Pick a track or start radio"
                  )}
                </span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {/* Live Quick Search with Dropdown */}
              <div
                ref={quickBoxRef}
                className="relative flex-1 sm:w-80 md:w-96"
              >
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const trimmed = quickQuery.trim();
                    setQuickOpen(false);
                    if (trimmed) {
                      router.push(`/search?q=${encodeURIComponent(trimmed)}`);
                    } else {
                      router.push("/search");
                    }
                  }}
                >
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-white/45" />
                  <input
                    ref={quickInputRef}
                    type="text"
                    value={quickQuery}
                    onFocus={() => setQuickOpen(true)}
                    onChange={(e) => {
                      setQuickQuery(e.target.value);
                      setQuickOpen(true);
                    }}
                    placeholder="Quick search songs or artists..."
                    className="h-9 w-full rounded-full border border-white/[0.12] bg-white/[0.05] pl-9 pr-8 text-xs text-white placeholder-white/40 outline-none transition-colors focus:border-[#38bdf8]/50 focus:bg-white/[0.08]"
                  />
                  {quickQuery && (
                    <button
                      type="button"
                      onClick={() => {
                        setQuickQuery("");
                        setQuickTracks([]);
                        setQuickArtists([]);
                      }}
                      aria-label="Clear search"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/45 hover:text-white"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </form>

                {/* Live Search Popover */}
                {quickOpen && quickQuery.trim().length > 0 && (
                  <div className="absolute inset-x-0 top-11 z-50 w-full overflow-hidden rounded-2xl border border-white/[0.12] bg-[#121217]/95 shadow-2xl backdrop-blur-2xl">
                    {quickLoading &&
                    quickTracks.length === 0 &&
                    quickArtists.length === 0 ? (
                      <div className="flex items-center justify-center gap-2 py-6 text-xs text-white/50">
                        <Loader2 className="h-4 w-4 animate-spin text-[#38bdf8]" />
                        <span>Searching...</span>
                      </div>
                    ) : quickTracks.length === 0 &&
                      quickArtists.length === 0 ? (
                      <div className="py-6 text-center text-xs text-white/45">
                        No quick matches found
                      </div>
                    ) : (
                      <div className="divide-y divide-white/[0.06]">
                        {quickArtists.length > 0 && (
                          <div className="p-2">
                            <p className="px-2 pb-1 text-[10px] font-bold uppercase tracking-[0.16em] text-white/40">
                              Artists
                            </p>
                            {quickArtists.map((artist) => (
                              <Link
                                key={artist.artistId}
                                href={`/artist/${encodeURIComponent(artist.artistId)}`}
                                onClick={() => setQuickOpen(false)}
                                className="flex items-center gap-2.5 rounded-xl px-2 py-1.5 transition-colors hover:bg-white/[0.07]"
                              >
                                <div className="h-8 w-8 shrink-0 overflow-hidden rounded-full bg-white/[0.08]">
                                  {artist.artwork && (
                                    <img
                                      src={getHdArtwork(artist.artwork)}
                                      alt={artist.name}
                                      referrerPolicy="no-referrer"
                                      className="h-full w-full object-cover"
                                    />
                                  )}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <p className="truncate text-xs font-semibold text-white">
                                    {artist.name}
                                  </p>
                                  <p className="text-[10px] text-white/45">
                                    Artist
                                  </p>
                                </div>
                              </Link>
                            ))}
                          </div>
                        )}

                        {quickTracks.length > 0 && (
                          <div className="p-2">
                            <p className="px-2 pb-1 text-[10px] font-bold uppercase tracking-[0.16em] text-white/40">
                              Songs
                            </p>
                            {quickTracks.map((track) => {
                              const isActive =
                                currentTrack?.videoId === track.videoId;
                              return (
                                <button
                                  key={track.videoId}
                                  type="button"
                                  onClick={() => {
                                    if (isActive) {
                                      togglePlay();
                                    } else {
                                      playTrack(track, [track]);
                                    }
                                  }}
                                  className="flex w-full items-center gap-2.5 rounded-xl px-2 py-1.5 text-left transition-colors hover:bg-white/[0.07]"
                                >
                                  <img
                                    src={getHdArtwork(
                                      track.artwork,
                                      track.videoId
                                    )}
                                    alt={track.title}
                                    referrerPolicy="no-referrer"
                                    className="h-9 w-9 shrink-0 rounded-lg object-cover"
                                  />
                                  <div className="min-w-0 flex-1">
                                    <p
                                      className={`truncate text-xs font-semibold ${
                                        isActive
                                          ? "text-[#38bdf8]"
                                          : "text-white"
                                      }`}
                                    >
                                      {track.title}
                                    </p>
                                    <p className="truncate text-[11px] text-white/50">
                                      {track.artist}
                                    </p>
                                  </div>
                                  {isActive && isPlaying ? (
                                    <EqualizerBars playing={true} />
                                  ) : (
                                    <Play className="h-3.5 w-3.5 shrink-0 text-white/40" />
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        )}

                        <Link
                          href={`/search?q=${encodeURIComponent(quickQuery.trim())}`}
                          onClick={() => setQuickOpen(false)}
                          className="flex items-center justify-center gap-1.5 bg-white/[0.03] px-4 py-2.5 text-xs font-semibold text-[#38bdf8] transition-colors hover:bg-white/[0.08]"
                        >
                          <span>See more results</span>
                          <ChevronRight className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={handleStartRadio}
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-white/[0.12] bg-white/[0.06] px-3.5 text-xs font-semibold text-white transition-all hover:border-[#38bdf8]/45 hover:bg-[#38bdf8]/15 hover:text-[#38bdf8]"
              >
                <Radio className="h-3.5 w-3.5 text-[#38bdf8]" />
                <span>Play Radio</span>
              </button>
            </div>
          </header>

          {/* Top Quick-Picks Bento: Flush-Left 1:1 Hero + 2x3 Art-Fade Tiles */}
          {heroCollection && (
            <section>
              <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12">
                {/* Left: Flush-Left Uncropped 1:1 Art-Fade Spotlight Card */}
                {(() => {
                  const isHeroCurrent = Boolean(
                    currentTrack &&
                      heroCollection.tracks.some(
                        (t) => t.videoId === currentTrack.videoId
                      )
                  );
                  return (
                    <div
                      role="button"
                      tabIndex={0}
                      onMouseEnter={() => warmCollectionArtist(heroCollection)}
                      onClick={() => handleCollectionCardClick(heroCollection)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          handleCollectionCardClick(heroCollection);
                        }
                      }}
                      className={`group relative flex min-h-[150px] cursor-pointer items-stretch overflow-hidden rounded-2xl text-left transition-all duration-200 lg:col-span-4 lg:h-full lg:min-h-[180px] ${
                        isHeroCurrent
                          ? "bg-white/[0.11]"
                          : "bg-white/[0.045] hover:bg-white/[0.085]"
                      }`}
                    >
                      {/* Flush-left uncropped 1:1 square artwork fading smoothly into the card */}
                      <div className="relative w-[150px] shrink-0 self-stretch overflow-hidden lg:w-[190px]">
                        <img
                          src={
                            (heroCollection.kind === "artist" &&
                              artistAvatars[
                                heroCollection.title.toLowerCase()
                              ]) ||
                            heroCollection.artwork
                          }
                          alt={heroCollection.title}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover object-top transition-transform duration-500 ease-out group-hover:scale-105"
                        />
                        <div className="pointer-events-none absolute inset-y-0 right-0 w-14 bg-gradient-to-l from-[#141418] to-transparent" />
                      </div>

                      {/* Right side info + Play button */}
                      <div className="relative z-10 flex min-w-0 flex-1 flex-col justify-between p-4 lg:p-5">
                        <div className="min-w-0">
                          <span className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.14em] text-white/45">
                            {heroCollection.kind}
                          </span>
                          <p
                            className={`line-clamp-2 text-lg font-bold leading-snug lg:text-xl ${
                              isHeroCurrent ? "text-[#38bdf8]" : "text-white"
                            }`}
                          >
                            {heroCollection.title}
                          </p>
                          <p className="mt-1 truncate text-xs text-white/45">
                            {heroCollection.subtitle}
                          </p>
                        </div>

                        <div className="flex items-center justify-end">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleCollectionPlay(heroCollection);
                            }}
                            aria-label={`Play ${heroCollection.title}`}
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#38bdf8] text-[#07131a] shadow-lg transition-transform duration-200 hover:scale-110"
                          >
                            {isHeroCurrent && isPlaying ? (
                              <Pause className="h-4 w-4 fill-current" />
                            ) : (
                              <Play className="ml-0.5 h-4 w-4 fill-current" />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {/* Right: 2x3 Compact Art-Fade Bento Tiles */}
                <div className="grid grid-cols-2 gap-2.5 lg:col-span-8 lg:grid-cols-2 lg:gap-3.5 xl:grid-cols-3 xl:grid-rows-2">
                  {sideCollections.map((col) => {
                    const isCurrent = Boolean(
                      currentTrack &&
                        col.tracks.some((t) => t.videoId === currentTrack.videoId)
                    );
                    return (
                      <div
                        key={col.id}
                        role="button"
                        tabIndex={0}
                        onMouseEnter={() => warmCollectionArtist(col)}
                        onClick={() => handleCollectionCardClick(col)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            handleCollectionCardClick(col);
                          }
                        }}
                        className={`group relative flex h-full min-h-[60px] cursor-pointer items-center overflow-hidden rounded-xl pr-2 text-left transition-all duration-200 lg:min-h-[83px] lg:rounded-2xl lg:pr-3 ${
                          isCurrent
                            ? "bg-white/[0.11]"
                            : "bg-white/[0.045] hover:bg-white/[0.09]"
                        }`}
                      >
                        {/* Sleek flush-left art-fade cover */}
                        <div className="relative h-full w-14 shrink-0 overflow-hidden lg:w-24">
                          <img
                            src={
                              (col.kind === "artist" &&
                                artistAvatars[col.title.toLowerCase()]) ||
                              col.artwork
                            }
                            alt={col.title}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
                          />
                          <div className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-[#141418] to-transparent" />
                        </div>

                        <div className="min-w-0 flex-1 pl-3 pr-1">
                          <span className="block text-[10px] font-semibold uppercase tracking-[0.12em] text-white/40">
                            {col.kind}
                          </span>
                          <p
                            className={`truncate text-sm font-semibold leading-snug ${
                              isCurrent ? "text-[#38bdf8]" : "text-white"
                            }`}
                          >
                            {col.title}
                          </p>
                        </div>

                        {isCurrent ? (
                          <EqualizerBars
                            playing={isPlaying}
                            className="shrink-0"
                          />
                        ) : (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleCollectionPlay(col);
                            }}
                            aria-label={`Play ${col.title}`}
                            className="flex h-8 w-8 shrink-0 translate-x-1 items-center justify-center rounded-full bg-[#38bdf8] text-[#07131a] opacity-0 shadow-md transition-all duration-200 hover:scale-110 group-hover:translate-x-0 group-hover:opacity-100"
                          >
                            <Play className="ml-0.5 h-3.5 w-3.5 fill-current" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          )}
          </div>

          {/* Recently Played Horizontal Carousel */}
          {recentTracks.length > 0 && (
            <section>
              <div className="mb-4 flex items-end justify-between gap-3">
                <div>
                  <h2 className="text-2xl font-bold tracking-tight text-white">
                    Recently Played
                  </h2>
                  <p className="mt-0.5 hidden text-sm text-[#9aa6bc] sm:block">
                    Pick up right where you left off
                  </p>
                </div>

                <div className="hidden items-center gap-2 sm:flex">
                  <button
                    type="button"
                    onClick={() => scrollRow(recentRowRef, "left")}
                    aria-label="Scroll recently played left"
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/[0.05] text-white/75 transition-colors hover:border-white/35 hover:bg-white/[0.12] hover:text-white"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollRow(recentRowRef, "right")}
                    aria-label="Scroll recently played right"
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/[0.05] text-white/75 transition-colors hover:border-white/35 hover:bg-white/[0.12] hover:text-white"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div
                ref={recentRowRef}
                className="flex gap-5 overflow-x-auto scroll-smooth pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              >
                {recentTracks.map((track) => (
                  <div
                    key={track.videoId}
                    className="w-[170px] shrink-0 sm:w-[190px] lg:w-[205px]"
                  >
                    <VinylCard track={track} queue={recentTracks} />
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Your Top Mixes (Personalized 3-Cover Fanned Collage Mixes) */}
          {topMixes.length > 0 && (
            <section>
              <div className="mb-4 flex items-end justify-between gap-3">
                <div>
                  <h2 className="text-2xl font-bold tracking-tight text-white">
                    Your Top Mixes
                  </h2>
                  <p className="mt-0.5 hidden text-sm text-[#9aa6bc] sm:block">
                    Blended playlists inspired by your listening history
                  </p>
                </div>

                <div className="hidden items-center gap-2 sm:flex">
                  <button
                    type="button"
                    onClick={() => scrollRow(mixesRowRef, "left")}
                    aria-label="Scroll top mixes left"
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/[0.05] text-white/75 transition-colors hover:border-white/35 hover:bg-white/[0.12] hover:text-white"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollRow(mixesRowRef, "right")}
                    aria-label="Scroll top mixes right"
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/[0.05] text-white/75 transition-colors hover:border-white/35 hover:bg-white/[0.12] hover:text-white"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div
                ref={mixesRowRef}
                className="flex gap-5 overflow-x-auto scroll-smooth pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              >
                {topMixes.map((mix) => (
                  <div
                    key={mix.id}
                    role="button"
                    tabIndex={0}
                    onMouseEnter={() =>
                      router.prefetch(`/mix/${encodeURIComponent(mix.id)}`)
                    }
                    onClick={() =>
                      router.push(`/mix/${encodeURIComponent(mix.id)}`)
                    }
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        router.push(`/mix/${encodeURIComponent(mix.id)}`);
                      }
                    }}
                    className="group flex w-[200px] shrink-0 cursor-pointer flex-col text-left sm:w-[215px]"
                  >
                    {/* Unique Dark Gradient Fanned 3-Cover Collage Card */}
                    <div
                      className={`relative mb-3 flex aspect-square w-full flex-col justify-between overflow-hidden rounded-2xl bg-gradient-to-br p-4 ${mix.palette}`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/70">
                          Mix {mix.number}
                        </span>
                        <span className="text-[10px] font-medium text-white/45">
                          {mix.tracks.length} songs
                        </span>
                      </div>

                      {/* Fanned 3-cover collage */}
                      <div className="relative mx-auto my-1 flex h-24 w-full items-center justify-center">
                        <img
                          src={mix.leftArt}
                          alt=""
                          aria-hidden="true"
                          referrerPolicy="no-referrer"
                          className="h-16 w-16 -translate-x-8 -rotate-12 rounded-xl object-cover object-top opacity-80 shadow-lg transition-transform duration-500 group-hover:-translate-x-9 group-hover:-rotate-[15deg]"
                        />
                        <img
                          src={mix.centerArt}
                          alt={mix.title}
                          referrerPolicy="no-referrer"
                          className="absolute z-10 h-22 w-22 rounded-xl object-cover object-top shadow-2xl ring-2 ring-white/20 transition-transform duration-500 group-hover:scale-105"
                        />
                        <img
                          src={mix.rightArt}
                          alt=""
                          aria-hidden="true"
                          referrerPolicy="no-referrer"
                          className="h-16 w-16 translate-x-8 rotate-12 rounded-xl object-cover object-top opacity-80 shadow-lg transition-transform duration-500 group-hover:translate-x-9 group-hover:rotate-[15deg]"
                        />
                      </div>

                      <div className="flex items-end justify-between gap-2">
                        <p className="truncate text-base font-bold tracking-tight text-white">
                          {mix.title}
                        </p>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            playAll(mix.tracks, true);
                          }}
                          aria-label={`Play ${mix.title}`}
                          className="flex h-8 w-8 shrink-0 translate-y-1 items-center justify-center rounded-full bg-[#38bdf8] text-[#07131a] opacity-0 shadow-lg transition-all duration-200 hover:scale-110 group-hover:translate-y-0 group-hover:opacity-100"
                        >
                          <Play className="ml-0.5 h-3.5 w-3.5 fill-current" />
                        </button>
                      </div>
                    </div>

                    {/* Inspired-by caption below */}
                    <p className="line-clamp-2 text-xs leading-relaxed text-white/50">
                      {mix.inspiredBy}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Made For You (Daily Mix 01–06 + Discover Weekly) */}
          {madeForYouMixes.length > 0 && (
            <section>
              <div className="mb-4 flex items-end justify-between gap-3">
                <div>
                  <h2 className="text-2xl font-bold tracking-tight text-white">
                    Made For You
                  </h2>
                  <p className="mt-0.5 hidden text-sm text-[#9aa6bc] sm:block">
                    Daily Mixes &amp; fresh picks tailored to your listening
                  </p>
                </div>

                <div className="hidden items-center gap-2 sm:flex">
                  <button
                    type="button"
                    onClick={() => scrollRow(madeForYouRowRef, "left")}
                    aria-label="Scroll Made For You left"
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/[0.05] text-white/75 transition-colors hover:border-white/35 hover:bg-white/[0.12] hover:text-white"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollRow(madeForYouRowRef, "right")}
                    aria-label="Scroll Made For You right"
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/[0.05] text-white/75 transition-colors hover:border-white/35 hover:bg-white/[0.12] hover:text-white"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div
                ref={madeForYouRowRef}
                className="flex gap-5 overflow-x-auto scroll-smooth pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              >
                {madeForYouMixes.map((mix) => (
                  <div
                    key={mix.id}
                    role="button"
                    tabIndex={0}
                    onMouseEnter={() =>
                      router.prefetch(`/mix/${encodeURIComponent(mix.id)}`)
                    }
                    onClick={() =>
                      router.push(`/mix/${encodeURIComponent(mix.id)}`)
                    }
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        router.push(`/mix/${encodeURIComponent(mix.id)}`);
                      }
                    }}
                    className="group flex w-[200px] shrink-0 cursor-pointer flex-col text-left sm:w-[215px]"
                  >
                    {/* 2x2 Mosaic Cover + Sleek Frosted Footer Strip */}
                    <div className="relative mb-3 aspect-square w-full overflow-hidden rounded-2xl bg-[#0e0e12] shadow-lg">
                      <div className="grid h-full w-full grid-cols-2 grid-rows-2 gap-[2px] bg-[#0a0a0c] transition-transform duration-500 ease-out group-hover:scale-[1.03]">
                        {[0, 1, 2, 3].map((slot) => {
                          const t = mix.tracks[slot] || mix.tracks[0];
                          return (
                            <div
                              key={slot}
                              className="relative h-full w-full overflow-hidden bg-white/[0.04]"
                            >
                              {t && (
                                <img
                                  src={getHdArtwork(t.artwork, t.videoId)}
                                  alt=""
                                  aria-hidden="true"
                                  loading="lazy"
                                  referrerPolicy="no-referrer"
                                  className="h-full w-full object-cover"
                                />
                              )}
                            </div>
                          );
                        })}
                      </div>

                      {/* Sleek bottom frosted strip */}
                      <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 bg-gradient-to-t from-black/95 via-black/75 to-transparent px-3.5 pb-3 pt-8">
                        <div className="flex min-w-0 items-baseline gap-2">
                          <span
                            className={`text-lg font-extrabold tabular-nums tracking-tight ${
                              mix.accentText || "text-[#38bdf8]"
                            }`}
                          >
                            {mix.number}
                          </span>
                          <p className="truncate text-sm font-bold text-white">
                            {mix.title}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            playAll(mix.tracks, false);
                          }}
                          aria-label={`Play ${mix.title}`}
                          className="flex h-8 w-8 shrink-0 translate-y-1 items-center justify-center rounded-full bg-[#38bdf8] text-[#07131a] opacity-0 shadow-lg transition-all duration-200 hover:scale-110 group-hover:translate-y-0 group-hover:opacity-100"
                        >
                          <Play className="ml-0.5 h-3.5 w-3.5 fill-current" />
                        </button>
                      </div>
                    </div>

                    <p className="line-clamp-2 text-xs leading-relaxed text-white/50">
                      {mix.inspiredBy}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Live Ranked Chart Shelves (Top Hits + All Explore Categories) */}
          {initialShelves.map((shelf) => {
            const seeMoreHref = `/chart/${encodeURIComponent(shelf.id)}`;
            return (
              <section key={shelf.id}>
                <div className="mb-5 flex items-end justify-between gap-3">
                  <div>
                    <h2 className="text-2xl font-bold tracking-tight text-white">
                      {shelf.title}
                    </h2>
                    <p className="mt-0.5 hidden text-sm text-[#9aa6bc] sm:block">
                      {shelf.subtitle}
                    </p>
                  </div>
                  <Link
                    href={seeMoreHref}
                    className="inline-flex h-8 items-center gap-1 rounded-full bg-white/[0.07] px-3.5 text-xs font-semibold text-white/85 transition-colors hover:bg-white/[0.14] hover:text-white"
                  >
                    <span>See More</span>
                    <ChevronRight className="h-3.5 w-3.5 text-[#38bdf8]" />
                  </Link>
                </div>
                <div className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                  {shelf.tracks.slice(0, 10).map((track, idx) => (
                    <div key={track.videoId} className="relative">
                      <span className="pointer-events-none absolute left-2 top-2 z-10 rounded-md bg-black/70 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-white backdrop-blur-md">
                        #{idx + 1}
                      </span>
                      <VinylCard track={track} queue={shelf.tracks} />
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
