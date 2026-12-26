import { NextRequest, NextResponse } from "next/server";
import type { ArtistSummary, Track } from "@/lib/types";
import { searchAll } from "@/lib/ytmusic";

function normalize(str: string): string {
  return str
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

const SPAM_RE =
  /\b(karaoke|instrumental|8d|nightcore|slowed|sped up|guitar cover|piano cover|bootleg|mashup)\b/i;

function rankTracks(
  tracks: Track[],
  artists: ArtistSummary[],
  rawQuery: string
): Track[] {
  const qNorm = normalize(rawQuery);
  const queryWantsSpam = SPAM_RE.test(rawQuery);
  const topArtistName = artists[0]?.name ? normalize(artists[0].name) : "";
  const matchedArtistNames = new Set(
    artists.slice(0, 4).map((a) => normalize(a.name))
  );

  return tracks
    .map((track, idx) => {
      const titleNorm = normalize(track.title);
      const artistNorm = normalize(track.artist);
      let score = 0;

      // Trust YouTube Music's live popularity / trending order strongly
      score += Math.max(0, 60 - idx * 6);

      // Balanced title relevance (won't let a random cover override a #1 trending hit)
      if (titleNorm === qNorm) {
        score += 28;
      } else if (titleNorm.startsWith(qNorm)) {
        score += 20;
      } else if (titleNorm.includes(qNorm)) {
        score += 12;
      }

      // Boost tracks by the top matching artist(s) & verified album releases
      if (topArtistName && artistNorm === topArtistName) {
        score += 35;
      } else if (matchedArtistNames.has(artistNorm)) {
        score += 18;
      }
      if (track.albumId && !track.albumId.startsWith("UC")) {
        score += 8;
      }

      // Only penalize obvious spam unless explicitly searched
      if (
        !queryWantsSpam &&
        (SPAM_RE.test(track.title) || SPAM_RE.test(track.artist))
      ) {
        score -= 55;
      }

      return { track, score };
    })
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.track);
}

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q")?.trim() || "";
  if (!q) {
    return NextResponse.json({ tracks: [], artists: [], albums: [] });
  }

  try {
    const data = await searchAll(q);
    const rankedTracks = rankTracks(
      data.tracks || [],
      data.artists || [],
      q
    );
    return NextResponse.json({
      ...data,
      tracks: rankedTracks,
    });
  } catch (err) {
    console.error("[/api/search]", err);
    return NextResponse.json(
      { tracks: [], artists: [], albums: [], error: "Search failed" },
      { status: 500 }
    );
  }
}
