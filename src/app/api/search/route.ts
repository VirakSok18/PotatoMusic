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

interface ApplePopularSong {
  trackName?: string;
  artistName?: string;
  collectionName?: string;
  artworkUrl100?: string;
  trackTimeMillis?: number;
  deezerRank?: number;
}

async function fetchDeezerRank(title: string, artist: string): Promise<number> {
  try {
    const res = await fetch(
      `https://api.deezer.com/search/track?q=${encodeURIComponent(`${title} ${artist}`)}&limit=1`,
      { next: { revalidate: 600 } }
    );
    if (!res.ok) return 0;
    const json = (await res.json()) as { data?: Array<{ rank?: number }> };
    return json.data?.[0]?.rank || 0;
  } catch {
    return 0;
  }
}

async function fetchApplePopularMatches(
  query: string
): Promise<ApplePopularSong[]> {
  try {
    const res = await fetch(
      `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&entity=song&limit=6`,
      { next: { revalidate: 300 } }
    );
    if (!res.ok) return [];
    const json = (await res.json()) as { results?: ApplePopularSong[] };
    const items = (json.results || []).filter(
      (r) => r.trackName && r.artistName
    );
    const enriched = await Promise.all(
      items.map(async (item) => ({
        ...item,
        deezerRank: await fetchDeezerRank(
          item.trackName || "",
          item.artistName || ""
        ),
      }))
    );
    return enriched;
  } catch {
    return [];
  }
}

function rankTracks(
  tracks: Track[],
  artists: ArtistSummary[],
  rawQuery: string,
  popularMatches: ApplePopularSong[]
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

      // Base YouTube Music order
      score += Math.max(0, 50 - idx * 4);

      // Strong boost for Apple Music/iTunes live top popular songs matching this query
      // (e.g. "drag" -> "Drag Path - twenty one pilots", "end" -> "End of the World", "End of Beginning")
      for (let pIdx = 0; pIdx < popularMatches.length; pIdx++) {
        const pop = popularMatches[pIdx];
        const popTitle = normalize(pop.trackName || "");
        const popArtist = normalize(pop.artistName || "");
        if (!popTitle || !popArtist) continue;

        const titleMatches =
          titleNorm === popTitle ||
          titleNorm.startsWith(popTitle) ||
          popTitle.startsWith(titleNorm);
        const artistMatches =
          artistNorm === popArtist ||
          artistNorm.includes(popArtist) ||
          popArtist.includes(artistNorm);

        if (titleMatches && artistMatches) {
          // Combine live Apple #1 trending boost + real Deezer global streaming popularity (0-1,000,000)
          // so #1 viral hits (e.g. Drag Path) + mega-streamed songs (One Direction, Rob Zombie)
          // always beat obscure exact-word matches (e.g. Silverada rank=21,000)
          const streamScore = Math.round((pop.deezerRank || 0) / 4500);
          const trendingBoost = pIdx === 0 ? 150 : Math.max(15, 55 - pIdx * 10);
          score += streamScore + trendingBoost;
          break;
        }
      }

      // Light title relevance (never let an obscure exact-word match beat #1 popular hit)
      if (titleNorm === qNorm) {
        score += 10;
      } else if (titleNorm.startsWith(qNorm)) {
        score += 8;
      } else if (titleNorm.includes(qNorm)) {
        score += 4;
      }

      // Boost tracks by the top matching artist(s) & verified album releases
      if (topArtistName && artistNorm === topArtistName) {
        score += 30;
      } else if (matchedArtistNames.has(artistNorm)) {
        score += 15;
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
    const [data, popularMatches] = await Promise.all([
      searchAll(q),
      fetchApplePopularMatches(q),
    ]);

    let mergedTracks = [...(data.tracks || [])];

    // Ensure the top 5 popular Apple Music/iTunes matches are present in the results
    // (e.g. for "drag", includes both #1 "Drag Path - twenty one pilots" and #5 "Drag Me Down - One Direction")
    const topPopular = popularMatches.slice(0, 5);
    const missingPopular = topPopular.filter((pop) => {
      const popTitle = normalize(pop.trackName || "");
      const popArtist = normalize(pop.artistName || "");
      return !mergedTracks.some((t) => {
        const tTitle = normalize(t.title);
        const tArtist = normalize(t.artist);
        return (
          (tTitle === popTitle ||
            tTitle.startsWith(popTitle) ||
            popTitle.startsWith(tTitle)) &&
          (tArtist === popArtist ||
            tArtist.includes(popArtist) ||
            popArtist.includes(tArtist))
        );
      });
    });

    if (missingPopular.length > 0) {
      const resolved = await Promise.all(
        missingPopular.map(async (pop): Promise<Track | null> => {
          try {
            const matches = await searchTracks(
              `${pop.trackName} ${pop.artistName}`,
              2
            );
            const match = matches[0];
            if (!match) return null;
            return {
              ...match,
              title: pop.trackName || match.title,
              artist: pop.artistName || match.artist,
              album: pop.collectionName || match.album,
              artwork:
                pop.artworkUrl100?.replace(/\/\d+x\d+bb\./i, "/600x600bb.") ||
                match.artwork,
              duration: pop.trackTimeMillis
                ? Math.round(pop.trackTimeMillis / 1000)
                : match.duration,
            };
          } catch {
            return null;
          }
        })
      );

      const seenIds = new Set(mergedTracks.map((t) => t.videoId));
      const fresh = resolved.filter(
        (t): t is Track => Boolean(t && !seenIds.has(t.videoId))
      );
      mergedTracks = [...fresh, ...mergedTracks];
    }

    const rankedTracks = rankTracks(
      mergedTracks,
      data.artists || [],
      q,
      popularMatches
    );

    // Surface artists of the top 2 ranked songs in the Artists row (just like Spotify)
    const existingArtists = data.artists || [];
    const existingArtistNames = new Set(
      existingArtists.map((a) => normalize(a.name))
    );
    const topSongArtistsToAdd: ArtistSummary[] = [];
    const addedNames = new Set<string>();

    for (const track of rankedTracks.slice(0, 4)) {
      if (topSongArtistsToAdd.length >= 2) break;
      const artistName = (track.artist || "").trim();
      const normName = normalize(artistName);
      if (
        !artistName ||
        !track.artistId ||
        existingArtistNames.has(normName) ||
        addedNames.has(normName)
      ) {
        continue;
      }
      addedNames.add(normName);
      topSongArtistsToAdd.push({
        artistId: track.artistId,
        name: artistName,
        artwork: track.artwork,
      });
    }

    const mergedArtists = [...topSongArtistsToAdd, ...existingArtists];

    return NextResponse.json({
      ...data,
      artists: mergedArtists,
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
