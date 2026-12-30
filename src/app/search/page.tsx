"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2, Search, X } from "lucide-react";
import { Suspense, useEffect, useRef, useState } from "react";
import { VinylCard } from "@/components/VinylCard";
import type { AlbumSummary, ArtistSummary, Track } from "@/lib/types";

const searchCache = new Map<
  string,
  { tracks: Track[]; artists: ArtistSummary[]; albums: AlbumSummary[] }
>();

function getHdArtwork(artwork?: string, videoId?: string): string {
  const raw =
    artwork ||
    (videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : "");
  return raw
    .replace(/=w\d+-h\d+[^&]*/i, "=w544-h544-l90-rj")
    .replace(/\/hqdefault\.jpg$/i, "/sddefault.jpg");
}

function SearchContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlQ = searchParams.get("q") || "";
  const urlTab = searchParams.get("tab");
  const validTab =
    urlTab === "songs" || urlTab === "artists" || urlTab === "albums"
      ? urlTab
      : "all";
  const inputRef = useRef<HTMLInputElement | null>(null);

  const [query, setQuery] = useState(urlQ);
  const [tab, setTab] = useState<"all" | "songs" | "artists" | "albums">(
    validTab
  );
  const [tracks, setTracks] = useState<Track[]>([]);
  const [artists, setArtists] = useState<ArtistSummary[]>([]);
  const [albums, setAlbums] = useState<AlbumSummary[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    inputRef.current?.focus();
    const onFocusSearch = () => {
      inputRef.current?.focus();
      inputRef.current?.select();
    };
    window.addEventListener("potato-focus-search", onFocusSearch);
    return () =>
      window.removeEventListener("potato-focus-search", onFocusSearch);
  }, []);

  useEffect(() => {
    setQuery(urlQ);
  }, [urlQ]);

  useEffect(() => {
    setTab(validTab);
  }, [validTab]);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setTracks([]);
      setArtists([]);
      setAlbums([]);
      setSearching(false);
      return;
    }

    const key = trimmed.toLowerCase();
    const cached = searchCache.get(key);
    if (cached) {
      setTracks(cached.tracks);
      setArtists(cached.artists);
      setAlbums(cached.albums);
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
            searchCache.set(key, payload);
            setTracks(payload.tracks);
            setArtists(payload.artists);
            setAlbums(payload.albums);
            setSearching(false);
          }
        )
        .catch(() => {
          if (!controller.signal.aborted) setSearching(false);
        });
    }, 260);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  function handleChange(val: string) {
    setQuery(val);
    const trimmed = val.trim();
    if (!trimmed) {
      router.replace("/search");
    } else {
      const tabSuffix = tab !== "all" ? `&tab=${tab}` : "";
      router.replace(`/search?q=${encodeURIComponent(trimmed)}${tabSuffix}`);
    }
  }

  function handleTabChange(nextTab: "all" | "songs" | "artists" | "albums") {
    setTab(nextTab);
    const trimmed = query.trim();
    if (trimmed) {
      const tabSuffix = nextTab !== "all" ? `&tab=${nextTab}` : "";
      router.replace(`/search?q=${encodeURIComponent(trimmed)}${tabSuffix}`);
    }
  }

  return (
    <div className="w-full px-5 pb-16 pt-6 sm:px-8">
      {/* Search Bar */}
      <div className="mb-8 max-w-2xl">
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-white/45" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => handleChange(e.target.value)}
            placeholder="Search songs, artists, albums..."
            className="h-12 w-full rounded-2xl bg-white/[0.07] pl-12 pr-11 text-base text-white placeholder-white/40 transition-colors focus:bg-white/[0.11] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => handleChange("")}
              aria-label="Clear search"
              className="absolute right-3.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-white/50 hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {!query.trim() ? (
        <div className="py-20 text-center">
          <p className="text-base font-semibold text-white/80">
            Find your next track
          </p>
          <p className="mt-1 text-sm text-white/40">
            Type a song title, artist, or album above to search instantly.
          </p>
        </div>
      ) : (
        <section className="space-y-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {(["all", "songs", "artists", "albums"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => handleTabChange(t)}
                  className={`h-8 rounded-full px-3.5 text-xs font-semibold capitalize transition-colors ${
                    tab === t
                      ? "bg-[#38bdf8] text-[#07131a]"
                      : "bg-white/[0.06] text-white/75 hover:bg-white/[0.12] hover:text-white"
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
          ) : tracks.length === 0 && artists.length === 0 && albums.length === 0 ? (
            <p className="py-12 text-center text-sm text-white/45">
              No results found for &ldquo;{query.trim()}&rdquo;.
            </p>
          ) : (
            <>
              {(tab === "all" || tab === "artists") && artists.length > 0 && (
                <div>
                  <h2 className="mb-4 text-xl font-bold text-white">Artists</h2>
                  <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
                    {artists.map((artist) => (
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
                        <span className="mt-0.5 text-[11px] text-white/45">
                          Artist
                        </span>
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {(tab === "all" || tab === "songs") && tracks.length > 0 && (
                <div>
                  <h2 className="mb-4 text-xl font-bold text-white">Songs</h2>
                  <div className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                    {tracks.map((track) => (
                      <VinylCard
                        key={track.videoId}
                        track={track}
                        queue={tracks}
                      />
                    ))}
                  </div>
                </div>
              )}

              {(tab === "all" || tab === "albums") && albums.length > 0 && (
                <div>
                  <h2 className="mb-4 text-xl font-bold text-white">Albums</h2>
                  <div className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                    {albums.map((alb) => (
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
                        <p className="mt-0.5 truncate text-xs text-white/45">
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
      )}
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={null}>
      <SearchContent />
    </Suspense>
  );
}
