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

interface PopularCandidate {
  trackName: string;
  artistName: string;
  collectionName?: string;
  artworkUrl?: string;
  duration?: number;
  deezerRank: number;
  isAppleTopOne?: boolean;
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

async function fetchPopularCandidates(
  query: string
): Promise<PopularCandidate[]> {
  const qNorm = normalize(query);
  try {
    const [appleRes, deezerRes] = await Promise.all([
      fetch(
        `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&entity=song&limit=6`,
        { next: { revalidate: 300 } }
      ),
      fetch(
        `https://api.deezer.com/search/track?q=${encodeURIComponent(query)}&order=RANKING&limit=10`,
        { next: { revalidate: 300 } }
      ),
    ]);

    const map = new Map<string, PopularCandidate>();

    // 1. Deezer global streaming popularity (order=RANKING)
    if (deezerRes.ok) {
      const dJson = (await deezerRes.json()) as {
        data?: Array<{
          title?: string;
          duration?: number;
          rank?: number;
          artist?: { name?: string };
          album?: { title?: string; cover_xl?: string; cover_big?: string };
        }>;
      };
      for (const item of dJson.data || []) {
        const title = item.title?.trim();
        const artist = item.artist?.name?.trim();
        if (!title || !artist) continue;
        const titleNorm = normalize(title);
        const artistNorm = normalize(artist);
        if (!titleNorm.includes(qNorm) && !artistNorm.includes(qNorm)) {
          continue;
        }
        const key = `${titleNorm}::${artistNorm}`;
        map.set(key, {
          trackName: title,
          artistName: artist,
          collectionName: item.album?.title,
          artworkUrl: item.album?.cover_xl || item.album?.cover_big,
          duration: item.duration,
          deezerRank: item.rank || 0,
        });
      }
    }

    // 2. Apple Music/iTunes live search — catches brand-new viral #1 hits
    if (appleRes.ok) {
      const aJson = (await appleRes.json()) as {
        results?: Array<{
          trackName?: string;
          artistName?: string;
          collectionName?: string;
          artworkUrl100?: string;
          trackTimeMillis?: number;
        }>;
      };
      const items = (aJson.results || []).filter(
        (r) => r.trackName && r.artistName
      );
      const enriched = await Promise.all(
        items.map(async (item, idx) => ({
          item,
          idx,
          deezerRank: await fetchDeezerRank(
            item.trackName || "",
            item.artistName || ""
          ),
        }))
      );

      for (const { item, idx, deezerRank } of enriched) {
        const title = item.trackName!.trim();
        const artist = item.artistName!.trim();
        const key = `${normalize(title)}::${normalize(artist)}`;
        const existing = map.get(key);
        const candidate: PopularCandidate = {
          trackName: title,
          artistName: artist,
          collectionName: item.collectionName || existing?.collectionName,
          artworkUrl:
            item.artworkUrl100?.replace(/\/\d+x\d+bb\./i, "/600x600bb.") ||
            existing?.artworkUrl,
          duration: item.trackTimeMillis
            ? Math.round(item.trackTimeMillis / 1000)
            : existing?.duration,
          deezerRank: Math.max(deezerRank, existing?.deezerRank || 0),
          isAppleTopOne: idx === 0 || existing?.isAppleTopOne,
        };
        map.set(key, candidate);
      }
    }

    // Sort purely by global streaming popularity + Apple #1 viral boost
    return Array.from(map.values())
      .sort((a, b) => {
        const scoreA = a.deezerRank + (a.isAppleTopOne ? 600000 : 0);
        const scoreB = b.deezerRank + (b.isAppleTopOne ? 600000 : 0);
        return scoreB - scoreA;
      })
      .slice(0, 6);
  } catch {
    return [];
  }
}

function rankTracks(
  tracks: Track[],
  artists: ArtistSummary[],
  rawQuery: string,
  popularMatches: PopularCandidate[]
): Track[] {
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
      score += Math.max(0, 15 - idx);

      // Pure global streaming popularity (Deezer rank 0-1,000,000) + Apple #1 live viral boost
      for (const pop of popularMatches) {
        const popTitle = normalize(pop.trackName);
        const popArtist = normalize(pop.artistName);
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
          const streamScore = Math.round(pop.deezerRank / 1500);
          const viralBoost = pop.isAppleTopOne ? 350 : 0;
          score += streamScore + viralBoost;
          break;
        }
      }

      // Boost tracks by the top matching artist(s) & verified album releases
      if (topArtistName && artistNorm === topArtistName) {
        score += 25;
      } else if (matchedArtistNames.has(artistNorm)) {
        score += 12;
      }
      if (track.albumId && !track.albumId.startsWith("UC")) {
        score += 5;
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
      fetchPopularCandidates(q),
    ]);

    let mergedTracks = [...(data.tracks || [])];

    // Ensure the top 6 most-streamed / viral matches are present in the results
    const topPopular = popularMatches.slice(0, 6);
    const missingPopular = topPopular.filter((pop) => {
      const popTitle = normalize(pop.trackName);
      const popArtist = normalize(pop.artistName);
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
              artwork: pop.artworkUrl || match.artwork,
              duration: pop.duration || match.duration,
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
