import { NextRequest, NextResponse } from "next/server";
import {
  buildTokenProfileFromPool,
  fetchPoolOhlcv,
  fetchPoolTrades,
  fetchSolanaTokenDetail,
} from "@/lib/coingecko";
import { analyzeTokenWithOpenRouter } from "@/lib/openrouter";
import { findPoolInSnapshots } from "@/lib/snapshotStore";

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
    let token = await fetchSolanaTokenDetail(address, poolParam);

    if (!token) {
      const cachedPool = await findPoolInSnapshots(address, poolParam);
      if (cachedPool) {
        token = buildTokenProfileFromPool(cachedPool, address);
      }
    }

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
