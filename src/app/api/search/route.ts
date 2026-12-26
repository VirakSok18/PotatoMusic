import { NextRequest, NextResponse } from "next/server";
import type { ArtistSummary, Track } from "@/lib/types";
import { searchAll, searchTracks } from "@/lib/ytmusic";

function normalize(str: string): string {
  return str
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

const SPAM_RE =
  /\b(karaoke|instrumental|8d|nightcore|slowed|sped up|guitar cover|piano cover|bootleg|mashup)\b/i;

const NON_MUSIC_SUGGEST_RE =
  /\b(karaoke|remix|lyrics|tutorial|reaction|gameplay|simulator|gaming|movie|trailer|episode|dragon ball|minecraft|roblox|fortnite)\b/i;

async function fetchLiveMusicSuggestions(query: string): Promise<string[]> {
  try {
    const [rawRes, songRes] = await Promise.all([
      fetch(
        `https://suggestqueries.google.com/complete/search?client=firefox&ds=yt&q=${encodeURIComponent(query)}`,
        { next: { revalidate: 300 } }
      ),
      fetch(
        `https://suggestqueries.google.com/complete/search?client=firefox&ds=yt&q=${encodeURIComponent(`${query} song`)}`,
        { next: { revalidate: 300 } }
      ),
    ]);

    const suggestions: string[] = [];
    const seen = new Set<string>();

    const collect = async (res: Response, stripSongSuffix: boolean) => {
      if (!res.ok) return;
      const json = (await res.json()) as [string, string[]];
      for (const s of json[1] || []) {
        let cleaned = s.trim();
        if (stripSongSuffix) {
          cleaned = cleaned.replace(/\s+song$/i, "").trim();
        }
        const norm = normalize(cleaned);
        if (
          !norm ||
          norm === normalize(query) ||
          seen.has(norm) ||
          NON_MUSIC_SUGGEST_RE.test(cleaned)
        ) {
          continue;
        }
        seen.add(norm);
        suggestions.push(cleaned);
      }
    };

    await collect(rawRes, false);
    await collect(songRes, true);
    return suggestions.slice(0, 5);
  } catch {
    return [];
  }
}

function rankTracks(
  tracks: Track[],
  artists: ArtistSummary[],
  rawQuery: string,
  liveSuggestions: string[]
): Track[] {
  const qNorm = normalize(rawQuery);
  const queryWantsSpam = SPAM_RE.test(rawQuery);
  const topArtistName = artists[0]?.name ? normalize(artists[0].name) : "";
  const matchedArtistNames = new Set(
    artists.slice(0, 4).map((a) => normalize(a.name))
  );
  const normSuggestions = liveSuggestions.map(normalize);

  return tracks
    .map((track, idx) => {
      const titleNorm = normalize(track.title);
      const artistNorm = normalize(track.artist);
      let score = 0;

      // Trust YouTube Music's live popularity / trending order strongly
      score += Math.max(0, 60 - idx * 5);

      // Boost tracks matching live trending autocomplete suggestions (e.g. "end" -> "end of the world", "drag" -> "drag path")
      for (let sIdx = 0; sIdx < normSuggestions.length; sIdx++) {
        const sug = normSuggestions[sIdx];
        if (!sug) continue;
        if (
          titleNorm === sug ||
          titleNorm.startsWith(sug) ||
          sug.startsWith(titleNorm)
        ) {
          score += Math.max(22, 48 - sIdx * 8);
          break;
        }
      }

      // Balanced title relevance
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

      // Penalize obvious spam unless explicitly searched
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
    const isShortQuery = q.split(/\s+/).length <= 2;
    const [data, liveSuggestions] = await Promise.all([
      searchAll(q),
      isShortQuery ? fetchLiveMusicSuggestions(q) : Promise.resolve([]),
    ]);

    let mergedTracks = [...(data.tracks || [])];

    // If a short/partial query has a top trending autocomplete suggestion (e.g. "end" -> "end of the world", "drag" -> "drag path"),
    // fetch its top matches and merge them in so the trending song appears at the top without typing the full title.
    if (isShortQuery && liveSuggestions.length > 0) {
      const topSuggestion = liveSuggestions[0];
      const alreadyPresent = mergedTracks
        .slice(0, 3)
        .some((t) => normalize(t.title).includes(normalize(topSuggestion)));

      if (!alreadyPresent) {
        try {
          const suggestedTracks = await searchTracks(topSuggestion, 4);
          const seenIds = new Set(mergedTracks.map((t) => t.videoId));
          const fresh = suggestedTracks.filter((t) => !seenIds.has(t.videoId));
          mergedTracks = [...fresh, ...mergedTracks];
        } catch {
          // ignore suggestion fetch errors
        }
      }
    }

    const rankedTracks = rankTracks(
      mergedTracks,
      data.artists || [],
      q,
      liveSuggestions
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
