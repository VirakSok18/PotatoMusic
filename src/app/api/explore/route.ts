import { NextRequest, NextResponse } from "next/server";
import type { AlbumSummary, ArtistSummary, Track } from "@/lib/types";
import { searchAll, searchTracks } from "@/lib/ytmusic";

interface AppleItem {
  name?: string;
  artistName?: string;
  artworkUrl100?: string;
  releaseDate?: string;
}

const ERA_QUERIES: Record<string, string> = {
  "2020s": "best pop indie hip hop songs 2023 2024 2025",
  "2010s": "iconic 2010s pop rock indie hits",
  "2000s": "2000s iconic rock pop rnb hits",
  "90s": "90s classic rock hip hop rnb hits",
  "80s": "80s synthpop rock classic hits",
};

let cachedDiscovery: {
  albums: AlbumSummary[];
  artists: ArtistSummary[];
  freshTracks: Track[];
  expiresAt: number;
} | null = null;

const eraCache = new Map<string, { tracks: Track[]; expiresAt: number }>();

async function fetchArtistAvatar(name: string): Promise<string | undefined> {
  try {
    const res = await fetch(
      `https://api.deezer.com/search/artist?q=${encodeURIComponent(name)}&limit=3`,
      { next: { revalidate: 86400 } }
    );
    if (!res.ok) return undefined;
    const json = (await res.json()) as {
      data?: Array<{ name?: string; picture_xl?: string; picture_big?: string }>;
    };
    const norm = name.toLowerCase().trim();
    const match = (json.data || []).find(
      (a) => (a.name || "").toLowerCase().trim() === norm
    );
    return match?.picture_xl || match?.picture_big || undefined;
  } catch {
    return undefined;
  }
}

export async function GET(req: NextRequest) {
  const era = req.nextUrl.searchParams.get("era");

  // Era / Decade explorer endpoint
  if (era && ERA_QUERIES[era]) {
    const cached = eraCache.get(era);
    if (cached && Date.now() < cached.expiresAt) {
      return NextResponse.json({ era, tracks: cached.tracks });
    }
    try {
      const raw = await searchTracks(ERA_QUERIES[era], 15);
      const tracks = raw
        .filter((t) => t.duration === 0 || t.duration <= 600)
        .slice(0, 10);
      if (tracks.length > 0) {
        eraCache.set(era, {
          tracks,
          expiresAt: Date.now() + 1000 * 60 * 60,
        });
      }
      return NextResponse.json({ era, tracks });
    } catch {
      return NextResponse.json({ era, tracks: [] });
    }
  }

  // Main Discovery Hub payload: New/Trending Albums + Artists to Discover + Fresh Tracks
  if (cachedDiscovery && Date.now() < cachedDiscovery.expiresAt) {
    return NextResponse.json(cachedDiscovery);
  }

  try {
    const [albumsRes, popRes, indieRes, rnbRes] = await Promise.all([
      fetch(
        "https://rss.marketingtools.apple.com/api/v2/us/music/most-played/10/albums.json",
        { next: { revalidate: 1800 } }
      ),
      fetch(
        "https://itunes.apple.com/us/rss/topsongs/limit=10/genre=14/json",
        { next: { revalidate: 1800 } }
      ),
      fetch(
        "https://itunes.apple.com/us/rss/topsongs/limit=10/genre=20/json",
        { next: { revalidate: 1800 } }
      ),
      fetch(
        "https://itunes.apple.com/us/rss/topsongs/limit=10/genre=15/json",
        { next: { revalidate: 1800 } }
      ),
    ]);

    const albumItems: AppleItem[] = albumsRes.ok
      ? ((await albumsRes.json()) as { feed?: { results?: AppleItem[] } }).feed
          ?.results || []
      : [];

    type RssEntry = {
      "im:name"?: { label?: string };
      "im:artist"?: { label?: string };
      "im:image"?: Array<{ label?: string }>;
    };

    const parseRss = async (res: Response): Promise<AppleItem[]> => {
      if (!res.ok) return [];
      const j = (await res.json()) as { feed?: { entry?: RssEntry[] } };
      return (j.feed?.entry || []).map((e) => ({
        name: e["im:name"]?.label,
        artistName: e["im:artist"]?.label,
        artworkUrl100: e["im:image"]?.[e["im:image"].length - 1]?.label,
      }));
    };

    const [popItems, indieItems, rnbItems] = await Promise.all([
      parseRss(popRes),
      parseRss(indieRes),
      parseRss(rnbRes),
    ]);

    // Interleave Pop, Indie, and R&B for a diverse Fresh Tracks discovery pool
    const mixedItems: AppleItem[] = [];
    for (let i = 0; i < 8; i++) {
      if (popItems[i]) mixedItems.push(popItems[i]);
      if (indieItems[i]) mixedItems.push(indieItems[i]);
      if (rnbItems[i]) mixedItems.push(rnbItems[i]);
    }

    const [resolvedAlbums, resolvedTracks] = await Promise.all([
      Promise.all(
        albumItems.slice(0, 10).map(async (item): Promise<AlbumSummary | null> => {
          const name = item.name?.trim();
          const artist = item.artistName?.trim();
          if (!name || !artist) return null;
          try {
            const data = await searchAll(`${name} ${artist}`);
            const match = (data.albums || []).find(
              (a) => a.albumId && !a.albumId.startsWith("UC")
            );
            if (!match) return null;
            return {
              albumId: match.albumId,
              name,
              artist,
              year:
                (item.releaseDate
                  ? Number.parseInt(item.releaseDate.slice(0, 4), 10) ||
                    undefined
                  : undefined) || match.year,
              artwork:
                item.artworkUrl100?.replace(/\/\d+x\d+bb\./i, "/600x600bb.") ||
                match.artwork,
            };
          } catch {
            return null;
          }
        })
      ),
      Promise.all(
        mixedItems.slice(0, 20).map(async (item): Promise<Track | null> => {
          const title = item.name?.trim();
          const artist = item.artistName?.trim();
          if (!title || !artist) return null;
          try {
            const matches = await searchTracks(`${title} ${artist}`, 2);
            const match = matches[0];
            if (!match) return null;
            return {
              ...match,
              title,
              artist,
              artwork:
                item.artworkUrl100?.replace(/\/\d+x\d+bb\./i, "/600x600bb.") ||
                match.artwork,
            };
          } catch {
            return null;
          }
        })
      ),
    ]);

    const seenAlbumIds = new Set<string>();
    const albums: AlbumSummary[] = [];
    for (const a of resolvedAlbums) {
      if (a && !seenAlbumIds.has(a.albumId)) {
        seenAlbumIds.add(a.albumId);
        albums.push(a);
      }
    }

    const seenTrackIds = new Set<string>();
    const freshTracks: Track[] = [];
    for (const t of resolvedTracks) {
      if (t && !seenTrackIds.has(t.videoId)) {
        seenTrackIds.add(t.videoId);
        freshTracks.push(t);
      }
    }

    // Build "Artists to Discover" from unique resolved artists with real HD profile photos
    const artistCandidates: Array<{
      artistId: string;
      name: string;
      fallbackArt: string;
    }> = [];
    const seenArtistNames = new Set<string>();
    for (const t of freshTracks) {
      if (artistCandidates.length >= 10) break;
      const key = t.artist.toLowerCase().trim();
      if (!t.artistId || !key || seenArtistNames.has(key)) continue;
      seenArtistNames.add(key);
      artistCandidates.push({
        artistId: t.artistId,
        name: t.artist,
        fallbackArt: t.artwork,
      });
    }

    const artists: ArtistSummary[] = await Promise.all(
      artistCandidates.map(async (c) => ({
        artistId: c.artistId,
        name: c.name,
        artwork: (await fetchArtistAvatar(c.name)) || c.fallbackArt,
      }))
    );

    cachedDiscovery = {
      albums,
      artists,
      freshTracks,
      expiresAt: Date.now() + 1000 * 60 * 30,
    };

    return NextResponse.json(cachedDiscovery);
  } catch (err) {
    console.error("[/api/explore]", err);
    return NextResponse.json(
      { albums: [], artists: [], freshTracks: [] },
      { status: 500 }
    );
  }
}
