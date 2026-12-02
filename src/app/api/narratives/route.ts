import { NextResponse } from "next/server";
import { fetchSolanaEcosystemMarkets } from "@/lib/coingecko";
import { buildNarrativeRadar } from "@/lib/intelligence";

export async function GET() {
  try {
    const { tokens, tier, cached } = await fetchSolanaEcosystemMarkets();
    const narratives = buildNarrativeRadar(tokens);
    const sol = tokens.find((t) => t.id === "solana" || t.symbol.toLowerCase() === "sol") ?? null;
    const totalMarketCap = tokens.reduce((acc, t) => acc + (t.market_cap || 0), 0);
    const totalVolume24h = tokens.reduce((acc, t) => acc + (t.total_volume || 0), 0);

    return NextResponse.json({
      ok: true,
      tier,
      cached,
      updatedAt: new Date().toISOString(),
      sol,
      ecosystemStats: {
        trackedTokens: tokens.length,
        totalMarketCap,
        totalVolume24h,
      },
      narratives,
      tokens: tokens.slice(0, 24),
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Failed to fetch Solana narratives from CoinGecko",
      },
      { status: 502 }
    );
  }
}
