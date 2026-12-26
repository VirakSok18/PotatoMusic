import { NextRequest, NextResponse } from "next/server";
import { getChartSlice } from "@/lib/ytmusic";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const { searchParams } = new URL(req.url);
  const offset = Number.parseInt(searchParams.get("offset") || "0", 10) || 0;
  const limit = Number.parseInt(searchParams.get("limit") || "20", 10) || 20;

  try {
    const result = await getChartSlice(id, offset, limit);
    if (!result) {
      return NextResponse.json({ error: "Chart not found" }, { status: 404 });
    }
    return NextResponse.json(result);
  } catch (err) {
    console.error("Failed to fetch chart slice:", err);
    return NextResponse.json(
      { error: "Failed to load chart" },
      { status: 500 }
    );
  }
}
