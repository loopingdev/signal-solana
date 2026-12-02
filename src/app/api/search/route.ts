import { NextRequest, NextResponse } from "next/server";
import { searchSolanaPools } from "@/lib/coingecko";
import { searchPoolsInSnapshots } from "@/lib/snapshotStore";
import type { SolanaPoolItem } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim() || "";

  if (q.length < 2) {
    return NextResponse.json({ ok: true, suggestions: [] });
  }

  const [localMatches, remoteMatches] = await Promise.all([
    searchPoolsInSnapshots(q).catch(() => []),
    searchSolanaPools(q).catch(() => []),
  ]);

  const combined = [...remoteMatches, ...localMatches];

  // Deduplicate by base token address, keeping the highest-liquidity pool per token
  const byToken = new Map<string, SolanaPoolItem>();
  for (const pool of combined) {
    const key = pool.baseTokenAddress || pool.id;
    const existing = byToken.get(key);
    if (!existing || pool.reserveUsd > existing.reserveUsd) {
      byToken.set(key, pool);
    }
  }

  const suggestions = Array.from(byToken.values())
    .sort((a, b) => b.volume24hUsd - a.volume24hUsd)
    .slice(0, 8);

  return NextResponse.json({
    ok: true,
    query: q,
    suggestions,
  });
}
