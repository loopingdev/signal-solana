import { NextRequest, NextResponse } from "next/server";
import {
  fetchPoolOhlcv,
  fetchPoolTrades,
  fetchSolanaTokenDetail,
} from "@/lib/coingecko";
import { analyzeTokenWithOpenRouter } from "@/lib/openrouter";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ address: string }> }
) {
  const { address } = await context.params;
  const { searchParams } = new URL(request.url);
  const poolParam = searchParams.get("pool")?.trim() || "";
  const forceRefresh = searchParams.get("refresh") === "1";

  try {
    const token = await fetchSolanaTokenDetail(address);
    if (!token) {
      return NextResponse.json(
        { ok: false, error: "Token not found" },
        { status: 404 }
      );
    }

    const activePool =
      token.topPools.find((p) => p.poolAddress === poolParam) ||
      token.topPools[0] ||
      null;

    const trades = activePool
      ? await fetchPoolTrades(activePool.poolAddress).catch(() => [])
      : [];

    // Ensure OHLCV stays warmed if needed (non-blocking)
    if (activePool) {
      void fetchPoolOhlcv(activePool.poolAddress, "hour").catch(() => []);
    }

    const { configured, analysis, error } = await analyzeTokenWithOpenRouter({
      token,
      activePool,
      trades,
      forceRefresh,
    });

    return NextResponse.json({
      ok: true,
      configured,
      analysis,
      error: error || null,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Failed to run AI analysis",
      },
      { status: 500 }
    );
  }
}
