import { NextRequest, NextResponse } from "next/server";
import { fetchSolanaWalletPortfolio } from "@/lib/walletPortfolio";

export const dynamic = "force-dynamic";

const SOLANA_PUBKEY_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ address: string }> }
) {
  const { address } = await context.params;
  const clean = decodeURIComponent(address).trim();

  if (!SOLANA_PUBKEY_RE.test(clean)) {
    return NextResponse.json(
      { ok: false, error: "Invalid Solana wallet address." },
      { status: 400 }
    );
  }

  try {
    const portfolio = await fetchSolanaWalletPortfolio(clean);
    return NextResponse.json({ ok: true, portfolio });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : "Failed to load Solana wallet portfolio",
      },
      { status: 502 }
    );
  }
}
