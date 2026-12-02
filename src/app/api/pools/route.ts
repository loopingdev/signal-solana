import { NextRequest, NextResponse } from "next/server";
import { fetchSolanaTokenDetail, searchSolanaPools } from "@/lib/coingecko";
import { getSharedPoolSnapshot } from "@/lib/snapshotStore";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get("mode") || "trending";
  const query = searchParams.get("q")?.trim() || "";

  try {
    if (mode === "search" && query.length > 0) {
      const pools = await searchSolanaPools(query);
      const topTokenAddress = pools[0]?.baseTokenAddress || null;
      const tokenProfile = topTokenAddress
        ? await fetchSolanaTokenDetail(topTokenAddress).catch(() => null)
        : null;

      return NextResponse.json({
        ok: true,
        mode: "search",
        query,
        updatedAt: new Date().toISOString(),
        pools,
        tokenProfile,
      });
    }

    const feedMode = mode === "new" ? "new" : "trending";
    const snapshot = await getSharedPoolSnapshot(feedMode);

    return NextResponse.json({
      ok: true,
      mode: feedMode,
      cached: true,
      updatedAt: snapshot.updatedAt,
      pools: snapshot.pools,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Failed to fetch Solana DEX pools",
      },
      { status: 502 }
    );
  }
}
