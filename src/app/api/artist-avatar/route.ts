import { NextRequest, NextResponse } from "next/server";

const avatarCache = new Map<string, { url: string | null; expiresAt: number }>();

function normalizeName(str: string): string {
  return str
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

async function lookupArtistAvatar(name: string): Promise<string | null> {
  const key = name.trim().toLowerCase();
  if (!key) return null;
  const cached = avatarCache.get(key);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.url;
  }

  try {
    const res = await fetch(
      `https://api.deezer.com/search/artist?q=${encodeURIComponent(name)}&limit=5`,
      { next: { revalidate: 86400 } }
    );
    if (!res.ok) return null;
    const json = (await res.json()) as {
      data?: Array<{ name?: string; picture_xl?: string; picture_big?: string }>;
    };
    const targetNorm = normalizeName(name);
    const isPureNonLatin = !/[a-z]/i.test(targetNorm) && targetNorm.length > 0;
    // Strict match for Latin/mixed names so "Daniel 다니엘" never gets "Daniel Caesar"'s photo;
    // for pure non-Latin names (e.g. "헤이즈"), trust Deezer's top canonical artist ("Heize") so duplicates merge.
    const match =
      (json.data || []).find(
        (a) => normalizeName(a.name || "") === targetNorm
      ) || (isPureNonLatin ? json.data?.[0] : undefined);
    const url = match?.picture_xl || match?.picture_big || null;
    avatarCache.set(key, {
      url,
      expiresAt: Date.now() + 1000 * 60 * 60 * 24,
    });
    return url;
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest) {
  const raw = req.nextUrl.searchParams.get("names") || "";
  const names = raw
    .split("||")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 12);

  if (names.length === 0) {
    return NextResponse.json({ avatars: {} });
  }

  const entries = await Promise.all(
    names.map(async (name) => [name.toLowerCase(), await lookupArtistAvatar(name)] as const)
  );

  const avatars: Record<string, string> = {};
  for (const [k, v] of entries) {
    if (v) avatars[k] = v;
  }

  return NextResponse.json({ avatars });
}
