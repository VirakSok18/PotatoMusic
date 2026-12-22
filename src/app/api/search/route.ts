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

const UNOFFICIAL_RE =
  /\b(cover|remix|slowed|reverb|sped up|nightcore|techno|overlapped|karaoke|instrumental|8d|mashup|guitar cover|piano cover|lofi|bootleg|edit)\b/i;

function rankTracks(
  tracks: Track[],
  artists: ArtistSummary[],
  rawQuery: string
): Track[] {
  const qNorm = normalize(rawQuery);
  const queryWantsUnofficial = UNOFFICIAL_RE.test(rawQuery);
  const topArtistName = artists[0]?.name ? normalize(artists[0].name) : "";
  const matchedArtistNames = new Set(
    artists.slice(0, 4).map((a) => normalize(a.name))
  );

  return tracks
    .map((track, idx) => {
      const titleNorm = normalize(track.title);
      const artistNorm = normalize(track.artist);
      let score = 0;

      // Title relevance
      if (titleNorm === qNorm) {
        score += 100;
      } else if (titleNorm.startsWith(qNorm)) {
        score += 65;
      } else if (titleNorm.includes(qNorm)) {
        score += 35;
      }

      // Boost tracks by the top matching artist(s) (e.g. Arctic Monkeys for "Do I wanna know")
      if (topArtistName && artistNorm === topArtistName) {
        score += 55;
      } else if (matchedArtistNames.has(artistNorm)) {
        score += 25;
      }

      // Penalize covers, remixes, slowed, techno, etc. unless explicitly searched
      if (
        !queryWantsUnofficial &&
        (UNOFFICIAL_RE.test(track.title) || UNOFFICIAL_RE.test(track.artist))
      ) {
        score -= 50;
      }

      // Gentle tiebreaker preserving YouTube Music's own popularity order
      score -= idx * 0.5;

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
