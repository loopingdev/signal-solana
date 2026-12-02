import { NextRequest, NextResponse } from "next/server";
import {
  fetchPoolOhlcv,
  fetchPoolTrades,
  fetchSolanaTokenDetail,
} from "@/lib/coingecko";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ address: string }> }
) {
  const { address } = await context.params;
  const { searchParams } = new URL(request.url);
  const tfParam = searchParams.get("timeframe");
  const poolParam = searchParams.get("pool")?.trim() || "";
  const timeframe: "minute" | "hour" | "day" =
    tfParam === "minute" || tfParam === "day" ? tfParam : "hour";

  try {
    const token = await fetchSolanaTokenDetail(address);
    if (!token) {
      return NextResponse.json(
        { ok: false, error: "Solana token not found on GeckoTerminal / CoinGecko" },
        { status: 404 }
      );
    }

    const activePool =
      token.topPools.find((p) => p.poolAddress === poolParam) ||
      token.topPools[0] ||
      null;

    const [ohlcv, trades] = activePool
      ? await Promise.all([
          fetchPoolOhlcv(activePool.poolAddress, timeframe).catch(() => []),
          fetchPoolTrades(activePool.poolAddress).catch(() => []),
        ])
      : [[], []];

    return NextResponse.json({
      ok: true,
      token,
      activePool,
      ohlcv,
      trades,
      timeframe,
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error:
          err instanceof Error ? err.message : "Failed to load Solana token details",
      },
      { status: 502 }
    );
  }
}
