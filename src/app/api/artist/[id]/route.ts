import { NextRequest, NextResponse } from "next/server";
import { getArtistDetail } from "@/lib/ytmusic";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: "Missing artist id" }, { status: 400 });
  }

  try {
    const artist = await getArtistDetail(decodeURIComponent(id));
    if (!artist) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    return NextResponse.json({
      albums: artist.albums,
      singles: artist.singles,
      similarArtists: artist.similarArtists,
    });
  } catch {
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
