"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

const resolvedArtistCache = new Map<string, string>();
const inFlightResolutions = new Map<string, Promise<string | null>>();

export function resolveArtistId(artistName: string): Promise<string | null> {
  const cleanName = artistName.trim();
  if (!cleanName) return Promise.resolve(null);

  const cacheKey = cleanName.toLowerCase();
  const cached = resolvedArtistCache.get(cacheKey);
  if (cached) return Promise.resolve(cached);

  const existing = inFlightResolutions.get(cacheKey);
  if (existing) return existing;

  const promise = fetch(`/api/search?q=${encodeURIComponent(cleanName)}`)
    .then((res) => res.json())
    .then((data: { artists?: Array<{ artistId: string; name: string }> }) => {
      const match =
        data.artists?.find((a) => a.name.toLowerCase() === cacheKey) ||
        data.artists?.[0];
      if (match?.artistId) {
        resolvedArtistCache.set(cacheKey, match.artistId);
        return match.artistId;
      }
      return null;
    })
    .catch(() => null)
    .finally(() => {
      inFlightResolutions.delete(cacheKey);
    });

  inFlightResolutions.set(cacheKey, promise);
  return promise;
}

interface ArtistLinkProps {
  artist: string;
  artistId?: string;
  className?: string;
  onNavigate?: () => void;
  eagerPrefetch?: boolean;
}

export function ArtistLink({
  artist,
  artistId,
  className = "",
  onNavigate,
  eagerPrefetch = false,
}: ArtistLinkProps) {
  const router = useRouter();

  // Warm the artistId + Next.js route on hover (or eagerly for Now Playing)
  function warmArtistRoute() {
    if (artistId) {
      router.prefetch(`/artist/${encodeURIComponent(artistId)}`);
      return;
    }
    const cleanName = artist.trim();
    if (!cleanName) return;
    const cached = resolvedArtistCache.get(cleanName.toLowerCase());
    if (cached) {
      router.prefetch(`/artist/${encodeURIComponent(cached)}`);
      return;
    }
    resolveArtistId(cleanName).then((id) => {
      if (id) router.prefetch(`/artist/${encodeURIComponent(id)}`);
    });
  }

  useEffect(() => {
    if (eagerPrefetch) {
      warmArtistRoute();
    }
  }, [eagerPrefetch, artist, artistId]);

  async function handleClick(e: React.MouseEvent) {
    e.stopPropagation();
    const cleanName = artist.trim();
    if (!cleanName) return;

    if (artistId) {
      onNavigate?.();
      router.push(`/artist/${encodeURIComponent(artistId)}`);
      return;
    }

    const cacheKey = cleanName.toLowerCase();
    const cached = resolvedArtistCache.get(cacheKey);
    if (cached) {
      onNavigate?.();
      router.push(`/artist/${encodeURIComponent(cached)}`);
      return;
    }

    const resolved = await resolveArtistId(cleanName);
    onNavigate?.();
    if (resolved) {
      router.push(`/artist/${encodeURIComponent(resolved)}`);
    } else {
      router.push(`/search?q=${encodeURIComponent(cleanName)}`);
    }
  }

  return (
    <button
      type="button"
      onMouseEnter={warmArtistRoute}
      onFocus={warmArtistRoute}
      onClick={handleClick}
      className={`text-left ${className}`}
    >
      {artist}
    </button>
  );
}
