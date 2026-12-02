import { formatUsd } from "./format";

export interface WalletHolding {
  mint: string;
  symbol: string;
  name: string;
  image: string | null;
  balance: number;
  decimals: number;
  priceUsd: number;
  change24h: number | null;
  valueUsd: number;
  allocationPct: number;
  isNativeSol?: boolean;
}

export interface WalletTxTokenDelta {
  mint: string;
  symbol: string;
  delta: number;
  usdValue: number | null;
}

export interface WalletTransactionItem {
  signature: string;
  blockTime: number | null;
  status: "success" | "failed";
  action: "Swap" | "Receive" | "Send" | "Interaction";
  dexVenue?: string | null;
  feeSol: number;
  solDelta: number;
  tokenDeltas: WalletTxTokenDelta[];
}

export interface WalletPortfolioData {
  address: string;
  totalValueUsd: number;
  highestBalanceUsd: number;
  highestBalanceDeltaPct: number;
  totalSwapVolumeUsd: number;
  swapCount: number;
  change24hUsd: number;
  change24hPct: number;
  solBalance: number;
  solPriceUsd: number;
  holdingsCount: number;
  holdings: WalletHolding[];
  transactions: WalletTransactionItem[];
  updatedAt: string;
}

const SOL_MINT = "So11111111111111111111111111111111111111112";
const TOKEN_PROGRAM_ID = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";
const TOKEN_2022_PROGRAM_ID = "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb";

const SOLANA_DEX_PROGRAMS: Record<string, string> = {
  JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4: "Jupiter",
  JUP4Fb2cqiRUcaTHdrPC8h2gNsA2ETXiPDD33WcGuJB: "Jupiter",
  "675kPX9MHTjS2zt1qfr1NYHuzeLXfQM9H24wFSUt1Mp8": "Raydium",
  CAMMCzo5YL8w4VFF8KVHrK22GGUsp5VTaW7grrKgrWqK: "Raydium",
  CPMMoo8L3F4NbTegBCKVNunggL7H1ZpdTHKxQB5qKP1C: "Raydium",
  whirLbMiicVdio4qvUfM5KAg6Ct8VwpYzGff3uctyCc: "Orca",
  LBUZKhRxPF3XUpBCjp4YzTKgLccjZhTSDM9YuVaPwxo: "Meteora",
  Eo7WjKq67rjJQSZxS6z3YkapzY3eMj6Xy8X5EQVn5UaB: "Meteora",
  pAMMBay6oceH9fJKBRHGP5D4bD4sWpmSwMn52FMfXEA: "PumpSwap",
  "6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P": "Pump.fun",
};

const portfolioCache = new Map<
  string,
  { data: WalletPortfolioData; expiresAt: number }
>();

function getRpcUrl(): string {
  return (
    process.env.NEXT_PUBLIC_SOLANA_RPC_URL?.trim() ||
    "https://api.mainnet-beta.solana.com"
  );
}

async function solanaRpc<T>(method: string, params: unknown[]): Promise<T | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8_000);
  try {
    const res = await fetch(getRpcUrl(), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { result?: T };
    return json.result ?? null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

interface TokenMetaInfo {
  symbol: string;
  name: string;
  image: string | null;
  priceUsd: number;
  change24h: number | null;
}

async function fetchSolPriceFromCoinGecko(): Promise<{
  priceUsd: number;
  change24h: number | null;
}> {
  const apiKey = process.env.COINGECKO_API_KEY?.trim() || "";
  const plan = (process.env.COINGECKO_API_PLAN?.trim().toLowerCase() || "demo") as
    | "pro"
    | "demo";
  const base =
    apiKey && plan === "pro"
      ? "https://pro-api.coingecko.com/api/v3"
      : "https://api.coingecko.com/api/v3";
  const headers: Record<string, string> = { Accept: "application/json" };
  if (apiKey) {
    headers[plan === "pro" ? "x-cg-pro-api-key" : "x-cg-demo-api-key"] = apiKey;
  }

  try {
    const res = await fetch(
      `${base}/simple/price?ids=solana&vs_currencies=usd&include_24hr_change=true`,
      { headers }
    );
    if (res.ok) {
      const json = (await res.json()) as {
        solana?: { usd?: number; usd_24h_change?: number };
      };
      if (json.solana?.usd) {
        return {
          priceUsd: json.solana.usd,
          change24h: json.solana.usd_24h_change ?? null,
        };
      }
    }
  } catch {
    // Fallback to GeckoTerminal wrapped SOL below
  }

  return { priceUsd: 0, change24h: null };
}

async function fetchMultiTokenMetadata(
  mints: string[]
): Promise<Map<string, TokenMetaInfo>> {
  const map = new Map<string, TokenMetaInfo>();
  if (mints.length === 0) return map;

  const apiKey = process.env.COINGECKO_API_KEY?.trim() || "";
  const plan = (process.env.COINGECKO_API_PLAN?.trim().toLowerCase() || "demo") as
    | "pro"
    | "demo";
  const isPro = Boolean(apiKey && plan === "pro");
  const base = isPro
    ? "https://pro-api.coingecko.com/api/v3/onchain"
    : "https://api.geckoterminal.com/api/v2";
  const headers: Record<string, string> = isPro
    ? { Accept: "application/json", "x-cg-pro-api-key": apiKey }
    : { Accept: "application/json;version=20230203" };

  // GeckoTerminal /tokens/multi supports up to 30 addresses per request
  const unique = Array.from(new Set(mints)).slice(0, 60);
  const chunks: string[][] = [];
  for (let i = 0; i < unique.length; i += 30) {
    chunks.push(unique.slice(i, i + 30));
  }

  interface GtMultiResponse {
    data?: Array<{
      attributes?: {
        address?: string;
        symbol?: string;
        name?: string;
        image_url?: string | null;
        price_usd?: string | null;
        price_change_percentage?: { h24?: string | null };
      };
    }>;
  }

  await Promise.all(
    chunks.map(async (chunk) => {
      try {
        const joined = chunk.map((a) => encodeURIComponent(a)).join(",");
        const res = await fetch(`${base}/networks/solana/tokens/multi/${joined}`, {
          headers,
        });
        if (!res.ok) return;
        const json = (await res.json()) as GtMultiResponse;
        for (const item of json.data ?? []) {
          const a = item.attributes;
          if (!a?.address) continue;
          map.set(a.address, {
            symbol: (a.symbol || a.address.slice(0, 4)).toUpperCase(),
            name: a.name || a.symbol || a.address.slice(0, 6),
            image: a.image_url ?? null,
            priceUsd: Number(a.price_usd || 0),
            change24h:
              a.price_change_percentage?.h24 != null
                ? Number(a.price_change_percentage.h24)
                : null,
          });
        }
      } catch {
        // Non-fatal
      }
    })
  );

  return map;
}

interface ParsedTokenAccount {
  account?: {
    data?: {
      parsed?: {
        info?: {
          mint?: string;
          tokenAmount?: {
            uiAmount?: number | null;
            decimals?: number;
          };
        };
      };
    };
  };
}

interface RpcSignature {
  signature: string;
  blockTime?: number | null;
  err?: unknown;
}

interface RpcParsedTransaction {
  blockTime?: number | null;
  meta?: {
    err?: unknown;
    fee?: number;
    preBalances?: number[];
    postBalances?: number[];
    preTokenBalances?: Array<{
      mint: string;
      owner?: string;
      uiTokenAmount?: { uiAmount?: number | null };
    }>;
    postTokenBalances?: Array<{
      mint: string;
      owner?: string;
      uiTokenAmount?: { uiAmount?: number | null };
    }>;
  };
  transaction?: {
    message?: {
      accountKeys?: Array<string | { pubkey: string }>;
    };
  };
}

export async function fetchSolanaWalletPortfolio(
  walletAddress: string
): Promise<WalletPortfolioData> {
  const clean = walletAddress.trim();
  const cached = portfolioCache.get(clean);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.data;
  }

  // 1. Fetch native SOL balance, SPL + Token-2022 accounts, recent signatures, and SOL price in parallel
  const [balanceRes, splRes, spl2022Res, sigsRes, solPriceRes] = await Promise.all([
    solanaRpc<{ value: number }>("getBalance", [clean]),
    solanaRpc<{ value: ParsedTokenAccount[] }>("getTokenAccountsByOwner", [
      clean,
      { programId: TOKEN_PROGRAM_ID },
      { encoding: "jsonParsed" },
    ]),
    solanaRpc<{ value: ParsedTokenAccount[] }>("getTokenAccountsByOwner", [
      clean,
      { programId: TOKEN_2022_PROGRAM_ID },
      { encoding: "jsonParsed" },
    ]),
    solanaRpc<RpcSignature[]>("getSignaturesForAddress", [clean, { limit: 25 }]),
    fetchSolPriceFromCoinGecko(),
  ]);

  const solBalance = (balanceRes?.value ?? 0) / 1e9;

  // Aggregate non-zero SPL token balances by mint
  const tokenBalances = new Map<string, { balance: number; decimals: number }>();
  for (const acct of [...(splRes?.value ?? []), ...(spl2022Res?.value ?? [])]) {
    const info = acct?.account?.data?.parsed?.info;
    const mint = info?.mint;
    const amount = info?.tokenAmount?.uiAmount ?? 0;
    const decimals = info?.tokenAmount?.decimals ?? 0;
    if (!mint || !amount || amount <= 0) continue;

    const existing = tokenBalances.get(mint);
    tokenBalances.set(mint, {
      balance: (existing?.balance ?? 0) + amount,
      decimals,
    });
  }

  // 2. Fetch parsed details for up to 20 most recent transactions in 2 gentle batches
  const recentSigs = (sigsRes ?? []).slice(0, 25);
  const firstBatch = await Promise.all(
    recentSigs.slice(0, 10).map((s) =>
      solanaRpc<RpcParsedTransaction>("getTransaction", [
        s.signature,
        { encoding: "jsonParsed", maxSupportedTransactionVersion: 0 },
      ])
    )
  );
  const secondBatch = await Promise.all(
    recentSigs.slice(10, 20).map((s) =>
      solanaRpc<RpcParsedTransaction>("getTransaction", [
        s.signature,
        { encoding: "jsonParsed", maxSupportedTransactionVersion: 0 },
      ])
    )
  );
  const detailedTxs = [...firstBatch, ...secondBatch];

  // Collect all mints (from holdings + recent transactions) for batched CoinGecko/GeckoTerminal lookup
  const allMints = new Set<string>([SOL_MINT, ...tokenBalances.keys()]);
  for (const tx of detailedTxs) {
    for (const tb of [
      ...(tx?.meta?.preTokenBalances ?? []),
      ...(tx?.meta?.postTokenBalances ?? []),
    ]) {
      if (tb.owner === clean && tb.mint) {
        allMints.add(tb.mint);
      }
    }
  }

  const metaMap = await fetchMultiTokenMetadata(Array.from(allMints));
  const wsolMeta = metaMap.get(SOL_MINT);
  const solPriceUsd = solPriceRes.priceUsd || wsolMeta?.priceUsd || 0;
  const solChange24h = solPriceRes.change24h ?? wsolMeta?.change24h ?? null;

  // 3. Build Holdings List
  const rawHoldings: WalletHolding[] = [];

  if (solBalance > 0) {
    rawHoldings.push({
      mint: SOL_MINT,
      symbol: "SOL",
      name: "Solana",
      image:
        wsolMeta?.image ||
        "https://coin-images.coingecko.com/coins/images/4128/small/solana.png",
      balance: solBalance,
      decimals: 9,
      priceUsd: solPriceUsd,
      change24h: solChange24h,
      valueUsd: solBalance * solPriceUsd,
      allocationPct: 0,
      isNativeSol: true,
    });
  }

  for (const [mint, { balance, decimals }] of tokenBalances.entries()) {
    const meta = metaMap.get(mint);
    const priceUsd = meta?.priceUsd ?? 0;
    rawHoldings.push({
      mint,
      symbol: meta?.symbol || `${mint.slice(0, 4)}…`,
      name: meta?.name || `SPL Token (${mint.slice(0, 6)})`,
      image: meta?.image ?? null,
      balance,
      decimals,
      priceUsd,
      change24h: meta?.change24h ?? null,
      valueUsd: balance * priceUsd,
      allocationPct: 0,
    });
  }

  rawHoldings.sort((a, b) => b.valueUsd - a.valueUsd || b.balance - a.balance);

  const totalValueUsd = rawHoldings.reduce((acc, h) => acc + h.valueUsd, 0);
  let change24hUsd = 0;

  const holdings = rawHoldings.map((h) => {
    const allocationPct =
      totalValueUsd > 0 ? Number(((h.valueUsd / totalValueUsd) * 100).toFixed(2)) : 0;
    if (h.change24h !== null && h.valueUsd > 0) {
      const prevVal = h.valueUsd / (1 + h.change24h / 100);
      change24hUsd += h.valueUsd - prevVal;
    }
    return { ...h, allocationPct };
  });

  const prevTotal = totalValueUsd - change24hUsd;
  const change24hPct =
    prevTotal > 0 ? Number(((change24hUsd / prevTotal) * 100).toFixed(2)) : 0;

  // 4. Parse Transaction History
  const transactions: WalletTransactionItem[] = recentSigs.map((sigInfo, idx) => {
    const tx = idx < detailedTxs.length ? detailedTxs[idx] : null;
    const status: "success" | "failed" =
      sigInfo.err || tx?.meta?.err ? "failed" : "success";
    const feeSol = (tx?.meta?.fee ?? 0) / 1e9;

    let solDelta = 0;
    let dexVenue: string | null = null;
    if (tx?.transaction?.message?.accountKeys && tx.meta?.preBalances && tx.meta?.postBalances) {
      const keys = tx.transaction.message.accountKeys.map((k) =>
        typeof k === "string" ? k : k.pubkey
      );
      for (const k of keys) {
        if (SOLANA_DEX_PROGRAMS[k]) {
          dexVenue = SOLANA_DEX_PROGRAMS[k];
          break;
        }
      }
      const walletIdx = keys.indexOf(clean);
      if (walletIdx >= 0) {
        const pre = tx.meta.preBalances[walletIdx] ?? 0;
        const post = tx.meta.postBalances[walletIdx] ?? 0;
        solDelta = (post - pre) / 1e9;
      }
    }

    const preTok = new Map<string, number>();
    const postTok = new Map<string, number>();
    for (const tb of tx?.meta?.preTokenBalances ?? []) {
      if (tb.owner === clean && tb.mint) {
        preTok.set(tb.mint, (preTok.get(tb.mint) ?? 0) + (tb.uiTokenAmount?.uiAmount ?? 0));
      }
    }
    for (const tb of tx?.meta?.postTokenBalances ?? []) {
      if (tb.owner === clean && tb.mint) {
        postTok.set(tb.mint, (postTok.get(tb.mint) ?? 0) + (tb.uiTokenAmount?.uiAmount ?? 0));
      }
    }

    const touchedMints = new Set([...preTok.keys(), ...postTok.keys()]);
    const tokenDeltas: WalletTxTokenDelta[] = [];
    for (const mint of touchedMints) {
      const delta = (postTok.get(mint) ?? 0) - (preTok.get(mint) ?? 0);
      if (Math.abs(delta) < 1e-9) continue;
      const meta = metaMap.get(mint);
      tokenDeltas.push({
        mint,
        symbol: meta?.symbol || `${mint.slice(0, 4)}…`,
        delta,
        usdValue: meta?.priceUsd ? Math.abs(delta) * meta.priceUsd : null,
      });
    }

    let action: WalletTransactionItem["action"] = "Interaction";
    const hasPositiveTok = tokenDeltas.some((d) => d.delta > 0);
    const hasNegativeTok = tokenDeltas.some((d) => d.delta < 0);
    if (
      dexVenue !== null ||
      (hasPositiveTok && hasNegativeTok) ||
      (hasPositiveTok && solDelta < -0.001) ||
      (hasNegativeTok && solDelta > 0.001)
    ) {
      action = "Swap";
    } else if (hasPositiveTok || solDelta > 0.0005) {
      action = "Receive";
    } else if (hasNegativeTok || solDelta < -0.0005) {
      action = "Send";
    }

    return {
      signature: sigInfo.signature,
      blockTime: sigInfo.blockTime ?? tx?.blockTime ?? null,
      status,
      action,
      dexVenue,
      feeSol,
      solDelta,
      tokenDeltas,
    };
  });

  // 5. Compute Total Swap Volume (USD) & Reconstruct Estimated Peak Portfolio Value
  let totalSwapVolumeUsd = 0;
  let swapCount = 0;

  // Walk backwards from current holdings through parsed transactions to estimate peak value
  let runningSol = solBalance;
  const runningTokens = new Map<string, number>();
  for (const [mint, info] of tokenBalances.entries()) {
    runningTokens.set(mint, info.balance);
  }

  let highestBalanceUsd = totalValueUsd;

  for (const tx of transactions) {
    if (tx.status === "success" && tx.action === "Swap") {
      swapCount += 1;
      const solLegUsd = Math.abs(tx.solDelta) * solPriceUsd;
      const inTokensUsd = tx.tokenDeltas
        .filter((d) => d.delta > 0 && d.usdValue)
        .reduce((acc, d) => acc + (d.usdValue ?? 0), 0);
      const outTokensUsd = tx.tokenDeltas
        .filter((d) => d.delta < 0 && d.usdValue)
        .reduce((acc, d) => acc + (d.usdValue ?? 0), 0);
      // Use the larger single side so we don't double-count both legs of a swap
      totalSwapVolumeUsd += Math.max(solLegUsd, inTokensUsd, outTokensUsd);
    }

    // Undo this transaction's deltas to reconstruct the pre-tx wallet balance
    if (tx.status === "success") {
      runningSol = Math.max(0, runningSol - tx.solDelta);
      for (const td of tx.tokenDeltas) {
        const cur = runningTokens.get(td.mint) ?? 0;
        runningTokens.set(td.mint, Math.max(0, cur - td.delta));
      }

      let histVal = runningSol * solPriceUsd;
      for (const [mint, qty] of runningTokens.entries()) {
        if (qty <= 0) continue;
        const p = metaMap.get(mint)?.priceUsd ?? 0;
        histVal += qty * p;
      }
      if (histVal > highestBalanceUsd) {
        highestBalanceUsd = histVal;
      }
    }
  }

  const highestBalanceDeltaPct =
    highestBalanceUsd > 0
      ? Number(
          (((totalValueUsd - highestBalanceUsd) / highestBalanceUsd) * 100).toFixed(2)
        )
      : 0;

  const result: WalletPortfolioData = {
    address: clean,
    totalValueUsd,
    highestBalanceUsd,
    highestBalanceDeltaPct,
    totalSwapVolumeUsd,
    swapCount,
    change24hUsd,
    change24hPct,
    solBalance,
    solPriceUsd,
    holdingsCount: holdings.length,
    holdings,
    transactions,
    updatedAt: new Date().toISOString(),
  };

  portfolioCache.set(clean, { data: result, expiresAt: Date.now() + 30_000 });
  return result;
}

export function formatTokenQty(qty: number): string {
  const abs = Math.abs(qty);
  if (abs >= 1e9) return `${(qty / 1e9).toFixed(2)}B`;
  if (abs >= 1e6) return `${(qty / 1e6).toFixed(2)}M`;
  if (abs >= 1e3) return `${(qty / 1e3).toFixed(2)}K`;
  if (abs >= 1) return qty.toFixed(3).replace(/\.?0+$/, "");
  return qty.toFixed(6).replace(/\.?0+$/, "");
}

export { formatUsd };
