import { NextRequest, NextResponse } from "next/server";
import { searchAll } from "@/lib/ytmusic";

const quickCache = new Map<
  string,
  { tracks: unknown[]; artists: unknown[]; expiresAt: number }
>();

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q")?.trim() || "";
  if (!q) {
    return NextResponse.json({ tracks: [], artists: [] });
  }

  const key = q.toLowerCase();
  const cached = quickCache.get(key);
  if (cached && Date.now() < cached.expiresAt) {
    return NextResponse.json({
      tracks: cached.tracks,
      artists: cached.artists,
    });
  }

  try {
    const data = await searchAll(q);
    const tracks = (data.tracks || []).slice(0, 5);
    const artists = (data.artists || []).slice(0, 2);

    quickCache.set(key, {
      tracks,
      artists,
      expiresAt: Date.now() + 1000 * 60 * 5,
    });

    return NextResponse.json({ tracks, artists });
  } catch (err) {
    console.error("[/api/quick-search]", err);
    return NextResponse.json({ tracks: [], artists: [] }, { status: 500 });
  }
}
