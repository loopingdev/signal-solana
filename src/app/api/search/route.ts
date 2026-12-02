import { NextRequest, NextResponse } from "next/server";
import { searchSolanaPools } from "@/lib/coingecko";
import type { SolanaPoolItem } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim() || "";

  if (q.length < 2) {
    return NextResponse.json({ ok: true, suggestions: [] });
  }

  try {
    const pools = await searchSolanaPools(q);

    // Deduplicate by base token address, keeping the highest-liquidity pool per token
    const byToken = new Map<string, SolanaPoolItem>();
    for (const pool of pools) {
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
  } catch {
    return NextResponse.json({ ok: true, query: q, suggestions: [] });
  }
}
