import { NextRequest, NextResponse } from "next/server";
import type { Track } from "@/lib/types";
import { searchTracks } from "@/lib/ytmusic";

const VALID_COUNTRIES = new Set(["us", "kr", "jp", "gb", "fr", "br"]);

const countryCache = new Map<string, { tracks: Track[]; expiresAt: number }>();

interface AppleStreamItem {
  name?: string;
  artistName?: string;
  artworkUrl100?: string;
}

export async function GET(req: NextRequest) {
  const raw = (req.nextUrl.searchParams.get("country") || "us").toLowerCase();
  const country = VALID_COUNTRIES.has(raw) ? raw : "us";

  const cached = countryCache.get(country);
  if (cached && Date.now() < cached.expiresAt) {
    return NextResponse.json({ country, tracks: cached.tracks });
  }

  try {
    const res = await fetch(
      `https://rss.marketingtools.apple.com/api/v2/${country}/music/most-played/20/songs.json`,
      { next: { revalidate: 1800 } }
    );
    if (!res.ok) {
      return NextResponse.json({ country, tracks: [] });
    }
    const json = (await res.json()) as {
      feed?: { results?: AppleStreamItem[] };
    };
    const items = (json.feed?.results || []).slice(0, 20);

    const resolved = await Promise.all(
      items.map(async (item): Promise<Track | null> => {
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
    );

    const seen = new Set<string>();
    const tracks: Track[] = [];
    for (const t of resolved) {
      if (t && !seen.has(t.videoId)) {
        seen.add(t.videoId);
        tracks.push(t);
      }
    }

    if (tracks.length > 0) {
      countryCache.set(country, {
        tracks,
        expiresAt: Date.now() + 1000 * 60 * 30,
      });
    }

    return NextResponse.json({ country, tracks });
  } catch (err) {
    console.error("[/api/explore]", err);
    return NextResponse.json({ country, tracks: [] }, { status: 500 });
  }
}
