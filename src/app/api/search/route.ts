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
  /\b(karaoke|instrumental|8d|nightcore|slowed|sped up|cover|tribute|bootleg|mashup|lullaby|music box|8-bit|8 bit|chiptune|piano version|guitar version|acoustic version|metal version|rock version|orchestral|l'orchestra|geek music|anime allstars|tv theme|english ver|english version|amalee|jonathan young|pellek|natewantstobattle|caleb hyles|fonzi m|animenz|samuel kim|ru's piano|studio megaane)\b/i;

interface ApplePopularSong {
  trackName?: string;
  artistName?: string;
  collectionName?: string;
  artworkUrl100?: string;
  trackTimeMillis?: number;
  deezerRank?: number;
}

async function fetchArtistProfilePicture(
  artistName: string
): Promise<string | undefined> {
  try {
    const res = await fetch(
      `https://api.deezer.com/search/artist?q=${encodeURIComponent(artistName)}&limit=1`,
      { next: { revalidate: 3600 } }
    );
    if (!res.ok) return undefined;
    const json = (await res.json()) as {
      data?: Array<{ picture_xl?: string; picture_big?: string }>;
    };
    const match = json.data?.[0];
    return match?.picture_xl || match?.picture_big || undefined;
  } catch {
    return undefined;
  }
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
    const queryWantsSpam = SPAM_RE.test(query);
    const items = (json.results || []).filter((r) => {
      if (!r.trackName || !r.artistName) return false;
      if (
        !queryWantsSpam &&
        (SPAM_RE.test(r.trackName) ||
          SPAM_RE.test(r.artistName) ||
          SPAM_RE.test(r.collectionName || ""))
      ) {
        return false;
      }
      return true;
    });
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

      // Light base YouTube Music order (tie-breaker only)
      score += Math.max(0, 20 - idx * 2);

      // Strong boost for Apple #1 live viral hit + Deezer real global streaming popularity (0-1,000,000)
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
          const streamScore = Math.round((pop.deezerRank || 0) / 2000);
          const trendingBoost = pIdx === 0 ? 200 : 0;
          score += streamScore + trendingBoost;
          break;
        }
      }

      // Minimal title tie-breaker (never lets obscure exact-word matches beat popular songs)
      if (titleNorm === qNorm) {
        score += 2;
      } else if (titleNorm.startsWith(qNorm)) {
        score += 2;
      } else if (titleNorm.includes(qNorm)) {
        score += 1;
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

      // Heavily penalize covers, tributes, and spam unless explicitly searched
      if (
        !queryWantsSpam &&
        (SPAM_RE.test(track.title) ||
          SPAM_RE.test(track.artist) ||
          SPAM_RE.test(track.album || ""))
      ) {
        score -= 180;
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
    // Only use Apple Music/iTunes popularity injection for short song/artist queries (1-2 words like "drag", "end").
    // Descriptive queries like "one piece anime opening" work much better directly on YouTube Music
    // because real anime OPs don't put "anime opening" in their official song titles (only fake/cover albums do).
    const isShortQuery = q.split(/\s+/).length <= 2;
    const [data, popularMatches] = await Promise.all([
      searchAll(q),
      isShortQuery ? fetchApplePopularMatches(q) : Promise.resolve([]),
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

    // Surface artists of the top 2 ranked songs in the Artists row with their real profile photos
    const existingArtists = data.artists || [];
    const existingArtistNames = new Set(
      existingArtists.map((a) => normalize(a.name))
    );
    const candidateArtists: Array<{
      artistId: string;
      name: string;
      fallbackArtwork: string;
    }> = [];
    const addedNames = new Set<string>();

    for (const track of rankedTracks.slice(0, 4)) {
      if (candidateArtists.length >= 2) break;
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
      candidateArtists.push({
        artistId: track.artistId,
        name: artistName,
        fallbackArtwork: track.artwork,
      });
    }

    const topSongArtistsToAdd: ArtistSummary[] = await Promise.all(
      candidateArtists.map(async (c) => ({
        artistId: c.artistId,
        name: c.name,
        artwork:
          (await fetchArtistProfilePicture(c.name)) || c.fallbackArtwork,
      }))
    );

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
