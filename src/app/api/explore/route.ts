import { NextRequest, NextResponse } from "next/server";
import type { AlbumSummary, Track } from "@/lib/types";
import { searchAll, searchTracks } from "@/lib/ytmusic";

const VALID_COUNTRIES = new Set(["us", "kr", "jp", "gb", "fr", "br"]);

const countryCache = new Map<
  string,
  { tracks: Track[]; albums: AlbumSummary[]; expiresAt: number }
>();

interface AppleStreamItem {
  name?: string;
  artistName?: string;
  artworkUrl100?: string;
  releaseDate?: string;
}

export async function GET(req: NextRequest) {
  const raw = (req.nextUrl.searchParams.get("country") || "us").toLowerCase();
  const country = VALID_COUNTRIES.has(raw) ? raw : "us";

  const cached = countryCache.get(country);
  if (cached && Date.now() < cached.expiresAt) {
    return NextResponse.json({
      country,
      tracks: cached.tracks,
      albums: cached.albums,
    });
  }

  try {
    const [songsRes, albumsRes] = await Promise.all([
      fetch(
        `https://rss.marketingtools.apple.com/api/v2/${country}/music/most-played/20/songs.json`,
        { next: { revalidate: 1800 } }
      ),
      fetch(
        `https://rss.marketingtools.apple.com/api/v2/${country}/music/most-played/10/albums.json`,
        { next: { revalidate: 1800 } }
      ),
    ]);

    const songItems: AppleStreamItem[] = songsRes.ok
      ? ((await songsRes.json()) as { feed?: { results?: AppleStreamItem[] } })
          .feed?.results || []
      : [];

    const albumItems: AppleStreamItem[] = albumsRes.ok
      ? ((await albumsRes.json()) as { feed?: { results?: AppleStreamItem[] } })
          .feed?.results || []
      : [];

    const [resolvedTracks, resolvedAlbums] = await Promise.all([
      Promise.all(
        songItems.slice(0, 20).map(async (item): Promise<Track | null> => {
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
    ]);

    const seenTracks = new Set<string>();
    const tracks: Track[] = [];
    for (const t of resolvedTracks) {
      if (t && !seenTracks.has(t.videoId)) {
        seenTracks.add(t.videoId);
        tracks.push(t);
      }
    }

    const seenAlbums = new Set<string>();
    const albums: AlbumSummary[] = [];
    for (const a of resolvedAlbums) {
      if (a && !seenAlbums.has(a.albumId)) {
        seenAlbums.add(a.albumId);
        albums.push(a);
      }
    }

    if (tracks.length > 0 || albums.length > 0) {
      countryCache.set(country, {
        tracks,
        albums,
        expiresAt: Date.now() + 1000 * 60 * 30,
      });
    }

    return NextResponse.json({ country, tracks, albums });
  } catch (err) {
    console.error("[/api/explore]", err);
    return NextResponse.json(
      { country, tracks: [], albums: [] },
      { status: 500 }
    );
  }
}
