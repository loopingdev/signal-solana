import type {
  OhlcvCandle,
  PoolTrade,
  SolanaMarketToken,
  SolanaPoolItem,
  TokenDetailProfile,
} from "./types";
import { enrichPool } from "./intelligence";

interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

const memoryCache = new Map<string, CacheEntry<unknown>>();
let upstreamRateLimitedUntil = 0;

function getCached<T>(key: string): T | null {
  const entry = memoryCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) return null;
  return entry.data as T;
}

function getStale<T>(key: string): T | null {
  const entry = memoryCache.get(key);
  return entry ? (entry.data as T) : null;
}

function setCached<T>(key: string, data: T, ttlMs: number): void {
  memoryCache.set(key, { data, expiresAt: Date.now() + ttlMs });
}

function getCoinGeckoConfig() {
  const apiKey = process.env.COINGECKO_API_KEY?.trim() || "";
  const plan = (process.env.COINGECKO_API_PLAN?.trim().toLowerCase() || "demo") as
    | "pro"
    | "demo";

  if (apiKey && plan === "pro") {
    return {
      marketBase: "https://pro-api.coingecko.com/api/v3",
      onchainBase: "https://pro-api.coingecko.com/api/v3/onchain",
      headers: {
        Accept: "application/json",
        "x-cg-pro-api-key": apiKey,
      } as Record<string, string>,
      tier: "pro" as const,
    };
  }

  if (apiKey) {
    return {
      marketBase: "https://api.coingecko.com/api/v3",
      onchainBase: "https://api.geckoterminal.com/api/v2",
      headers: {
        Accept: "application/json",
        "x-cg-demo-api-key": apiKey,
      } as Record<string, string>,
      tier: "demo" as const,
    };
  }

  return {
    marketBase: "https://api.coingecko.com/api/v3",
    onchainBase: "https://api.geckoterminal.com/api/v2",
    headers: {
      Accept: "application/json",
    } as Record<string, string>,
    tier: "keyless" as const,
  };
}

async function fetchJsonWithCache<T>(
  cacheKey: string,
  url: string,
  headers: Record<string, string>,
  ttlMs: number
): Promise<{ data: T; cached: boolean; stale?: boolean }> {
  const hit = getCached<T>(cacheKey);
  if (hit) return { data: hit, cached: true };

  // If we recently hit a 429 rate limit, serve stale cache immediately instead of hammering upstream
  if (Date.now() < upstreamRateLimitedUntil) {
    const stale = getStale<T>(cacheKey);
    if (stale) return { data: stale, cached: true, stale: true };
    const waitSec = Math.max(1, Math.ceil((upstreamRateLimitedUntil - Date.now()) / 1000));
    throw new Error(`Rate limit cooldown (${waitSec}s remaining). Add a CoinGecko Pro/Demo key for higher limits.`);
  }

  try {
    const res = await fetch(url, {
      headers,
      next: { revalidate: Math.floor(ttlMs / 1000) },
    });

    if (res.status === 429) {
      const retryAfterSec = Number(res.headers.get("retry-after")) || 45;
      upstreamRateLimitedUntil = Date.now() + Math.min(90, Math.max(20, retryAfterSec)) * 1000;
      const stale = getStale<T>(cacheKey);
      if (stale) return { data: stale, cached: true, stale: true };
      throw new Error(
        `CoinGecko/GeckoTerminal rate limit reached (429). Cooling down for ${retryAfterSec}s.`
      );
    }

    if (!res.ok) {
      const stale = getStale<T>(cacheKey);
      if (stale) return { data: stale, cached: true, stale: true };
      const bodyText = await res.text().catch(() => "");
      throw new Error(`Upstream API ${res.status}: ${bodyText.slice(0, 180)}`);
    }

    const data = (await res.json()) as T;
    setCached(cacheKey, data, ttlMs);
    return { data, cached: false };
  } catch (err) {
    const stale = getStale<T>(cacheKey);
    if (stale) return { data: stale, cached: true, stale: true };
    throw err;
  }
}

export async function fetchSolanaEcosystemMarkets(): Promise<{
  tokens: SolanaMarketToken[];
  tier: string;
  cached: boolean;
}> {
  const cfg = getCoinGeckoConfig();
  const url = `${cfg.marketBase}/coins/markets?vs_currency=usd&category=solana-ecosystem&order=market_cap_desc&per_page=60&page=1&sparkline=true&price_change_percentage=24h,7d`;
  const { data, cached } = await fetchJsonWithCache<SolanaMarketToken[]>(
    "cg:solana-ecosystem-markets",
    url,
    cfg.headers,
    90_000
  );
  return { tokens: data, tier: cfg.tier, cached };
}

interface GtIncludedItem {
  id: string;
  type: string;
  attributes?: {
    address?: string;
    name?: string;
    symbol?: string;
    image_url?: string | null;
  };
}

interface GtPoolRaw {
  id: string;
  attributes: {
    address: string;
    name: string;
    base_token_price_usd?: string | null;
    fdv_usd?: string | null;
    market_cap_usd?: string | null;
    reserve_in_usd?: string | null;
    pool_created_at?: string | null;
    volume_usd?: {
      h1?: string | null;
      h24?: string | null;
    };
    price_change_percentage?: {
      m5?: string | null;
      h1?: string | null;
      h6?: string | null;
      h24?: string | null;
    };
    transactions?: {
      h24?: {
        buys?: number;
        sells?: number;
        buyers?: number;
        sellers?: number;
      };
    };
  };
  relationships?: {
    base_token?: { data?: { id: string } };
    quote_token?: { data?: { id: string } };
    dex?: { data?: { id: string } };
  };
}

interface GtPoolsResponse {
  data: GtPoolRaw[];
  included?: GtIncludedItem[];
}

function parseGtPoolsResponse(res: GtPoolsResponse): SolanaPoolItem[] {
  const includedMap = new Map<string, GtIncludedItem>();
  for (const item of res.included ?? []) {
    includedMap.set(item.id, item);
  }

  return (res.data ?? []).map((raw) => {
    const attrs = raw.attributes;
    const baseTokenId = raw.relationships?.base_token?.data?.id ?? "";
    const quoteTokenId = raw.relationships?.quote_token?.data?.id ?? "";
    const dexId = raw.relationships?.dex?.data?.id ?? "";

    const baseMeta = includedMap.get(baseTokenId)?.attributes;
    const quoteMeta = includedMap.get(quoteTokenId)?.attributes;
    const dexMeta = includedMap.get(dexId)?.attributes;

    const [fallbackBase, fallbackQuote] = (attrs.name || "TOKEN / SOL").split(" / ");
    const baseTokenAddress =
      baseMeta?.address || baseTokenId.replace(/^solana_/, "") || attrs.address;

    return enrichPool({
      id: raw.id,
      poolAddress: attrs.address,
      name: attrs.name,
      baseTokenAddress,
      baseTokenSymbol: baseMeta?.symbol || fallbackBase?.trim() || "UNKNOWN",
      baseTokenName: baseMeta?.name || fallbackBase?.trim() || attrs.name,
      baseTokenImage: baseMeta?.image_url ?? null,
      quoteTokenSymbol: quoteMeta?.symbol || fallbackQuote?.trim() || "SOL",
      dexName: dexMeta?.name || dexId || "Solana DEX",
      priceUsd: Number(attrs.base_token_price_usd || 0),
      fdvUsd: attrs.fdv_usd ? Number(attrs.fdv_usd) : null,
      marketCapUsd: attrs.market_cap_usd ? Number(attrs.market_cap_usd) : null,
      reserveUsd: Number(attrs.reserve_in_usd || 0),
      volume24hUsd: Number(attrs.volume_usd?.h24 || 0),
      volume1hUsd: Number(attrs.volume_usd?.h1 || 0),
      priceChange5m: attrs.price_change_percentage?.m5 != null ? Number(attrs.price_change_percentage.m5) : null,
      priceChange1h: attrs.price_change_percentage?.h1 != null ? Number(attrs.price_change_percentage.h1) : null,
      priceChange6h: attrs.price_change_percentage?.h6 != null ? Number(attrs.price_change_percentage.h6) : null,
      priceChange24h: attrs.price_change_percentage?.h24 != null ? Number(attrs.price_change_percentage.h24) : null,
      buys24h: attrs.transactions?.h24?.buys ?? 0,
      sells24h: attrs.transactions?.h24?.sells ?? 0,
      buyers24h: attrs.transactions?.h24?.buyers ?? 0,
      sellers24h: attrs.transactions?.h24?.sellers ?? 0,
      poolCreatedAt: attrs.pool_created_at ?? null,
    });
  });
}

function getOnchainHeaders(cfg: ReturnType<typeof getCoinGeckoConfig>): Record<string, string> {
  if (cfg.tier === "pro") {
    return cfg.headers;
  }
  return {
    Accept: "application/json;version=20230203",
  };
}

function dedupePools(pools: SolanaPoolItem[]): SolanaPoolItem[] {
  const seen = new Set<string>();
  const out: SolanaPoolItem[] = [];
  for (const p of pools) {
    if (seen.has(p.poolAddress)) continue;
    seen.add(p.poolAddress);
    out.push(p);
  }
  return out;
}

export async function fetchSolanaTrendingPools(): Promise<{
  pools: SolanaPoolItem[];
  cached: boolean;
}> {
  const cfg = getCoinGeckoConfig();
  const headers = getOnchainHeaders(cfg);
  const ttlP1 = cfg.tier === "pro" ? 15_000 : 45_000;
  const ttlP2 = cfg.tier === "pro" ? 30_000 : 120_000;
  const [p1, p2] = await Promise.all([
    fetchJsonWithCache<GtPoolsResponse>(
      "gt:solana-trending-pools:p1",
      `${cfg.onchainBase}/networks/solana/trending_pools?include=base_token,quote_token,dex&page=1`,
      headers,
      ttlP1
    ),
    fetchJsonWithCache<GtPoolsResponse>(
      "gt:solana-trending-pools:p2",
      `${cfg.onchainBase}/networks/solana/trending_pools?include=base_token,quote_token,dex&page=2`,
      headers,
      ttlP2
    ).catch(() => null),
  ]);

  const combined = dedupePools([
    ...parseGtPoolsResponse(p1.data),
    ...(p2 ? parseGtPoolsResponse(p2.data) : []),
  ]);
  return { pools: combined, cached: p1.cached };
}

export async function fetchSolanaNewPools(): Promise<{
  pools: SolanaPoolItem[];
  cached: boolean;
}> {
  const cfg = getCoinGeckoConfig();
  const headers = getOnchainHeaders(cfg);
  const ttlP1 = cfg.tier === "pro" ? 15_000 : 45_000;
  const ttlP2 = cfg.tier === "pro" ? 30_000 : 120_000;
  const [p1, p2] = await Promise.all([
    fetchJsonWithCache<GtPoolsResponse>(
      "gt:solana-new-pools:p1",
      `${cfg.onchainBase}/networks/solana/new_pools?include=base_token,quote_token,dex&page=1`,
      headers,
      ttlP1
    ),
    fetchJsonWithCache<GtPoolsResponse>(
      "gt:solana-new-pools:p2",
      `${cfg.onchainBase}/networks/solana/new_pools?include=base_token,quote_token,dex&page=2`,
      headers,
      ttlP2
    ).catch(() => null),
  ]);

  const combined = dedupePools([
    ...parseGtPoolsResponse(p1.data),
    ...(p2 ? parseGtPoolsResponse(p2.data) : []),
  ]);
  return { pools: combined, cached: p1.cached };
}

export async function searchSolanaPools(query: string): Promise<SolanaPoolItem[]> {
  const cfg = getCoinGeckoConfig();
  const q = encodeURIComponent(query.trim());
  const url = `${cfg.onchainBase}/search/pools?query=${q}&network=solana&include=base_token,quote_token,dex&page=1`;
  const { data } = await fetchJsonWithCache<GtPoolsResponse>(
    `gt:search:${q.toLowerCase()}`,
    url,
    getOnchainHeaders(cfg),
    45_000
  );
  return parseGtPoolsResponse(data);
}

export async function fetchPoolByAddress(poolAddress: string): Promise<SolanaPoolItem | null> {
  const cfg = getCoinGeckoConfig();
  const clean = encodeURIComponent(poolAddress.trim());
  const url = `${cfg.onchainBase}/networks/solana/pools/${clean}?include=base_token,quote_token,dex`;
  const { data } = await fetchJsonWithCache<{ data: GtPoolRaw; included?: GtIncludedItem[] }>(
    `gt:pool:${clean}`,
    url,
    getOnchainHeaders(cfg),
    45_000
  );
  if (!data?.data) return null;
  const parsed = parseGtPoolsResponse({ data: [data.data], included: data.included });
  return parsed[0] ?? null;
}

export async function fetchPoolOhlcv(
  poolAddress: string,
  timeframe: "minute" | "hour" | "day" = "hour"
): Promise<OhlcvCandle[]> {
  const cfg = getCoinGeckoConfig();
  const clean = encodeURIComponent(poolAddress.trim());
  const aggregate = timeframe === "minute" ? "15" : "1";
  const limit = timeframe === "day" ? "60" : "96";
  const url = `${cfg.onchainBase}/networks/solana/pools/${clean}/ohlcv/${timeframe}?aggregate=${aggregate}&limit=${limit}`;

  interface GtOhlcvResponse {
    data?: {
      attributes?: {
        ohlcv_list?: [number, number, number, number, number, number][];
      };
    };
  }

  const { data } = await fetchJsonWithCache<GtOhlcvResponse>(
    `gt:ohlcv:${clean}:${timeframe}`,
    url,
    getOnchainHeaders(cfg),
    60_000
  );

  const list = data?.data?.attributes?.ohlcv_list ?? [];
  // GeckoTerminal returns newest first; Lightweight Charts requires ascending time
  const dedup = new Map<number, OhlcvCandle>();
  for (const [ts, open, high, low, close, volume] of list) {
    dedup.set(ts, { time: ts, open, high, low, close, volume });
  }
  return Array.from(dedup.values()).sort((a, b) => a.time - b.time);
}

export async function fetchPoolTrades(poolAddress: string): Promise<PoolTrade[]> {
  const cfg = getCoinGeckoConfig();
  const clean = encodeURIComponent(poolAddress.trim());
  const url = `${cfg.onchainBase}/networks/solana/pools/${clean}/trades`;

  interface GtTradesResponse {
    data?: Array<{
      attributes?: {
        tx_hash?: string;
        tx_from_address?: string | null;
        kind?: "buy" | "sell";
        volume_in_usd?: string;
        price_to_in_usd?: string;
        price_from_in_usd?: string;
        block_timestamp?: string;
        from_token_amount?: string;
        to_token_amount?: string;
      };
    }>;
  }

  const { data } = await fetchJsonWithCache<GtTradesResponse>(
    `gt:trades:${clean}`,
    url,
    getOnchainHeaders(cfg),
    30_000
  );

  return (data?.data ?? []).slice(0, 50).map((t) => {
    const a = t.attributes ?? {};
    return {
      txHash: a.tx_hash || "",
      kind: a.kind === "sell" ? "sell" : "buy",
      volumeUsd: Number(a.volume_in_usd || 0),
      priceUsd: Number(a.kind === "buy" ? a.price_to_in_usd || 0 : a.price_from_in_usd || 0),
      timestamp: a.block_timestamp || new Date().toISOString(),
      fromTokenAmount: a.from_token_amount || "0",
      toTokenAmount: a.to_token_amount || "0",
      txFromAddress: a.tx_from_address || null,
      isDev: false,
    };
  });
}

/**
 * Resolves the Solana token dev / mint authority wallet via Solana RPC.
 * Checks mintAuthority / freezeAuthority first, falling back to earliest mint tx feePayer.
 */
export async function fetchSolanaDevWallet(mintAddress: string): Promise<string | null> {
  const clean = mintAddress.trim();
  if (!clean) return null;

  const cacheKey = `sol:dev-wallet:${clean}`;
  const hit = getCached<string | null>(cacheKey);
  if (hit !== null) return hit;

  const rpcUrl =
    process.env.NEXT_PUBLIC_SOLANA_RPC_URL?.trim() ||
    "https://api.mainnet-beta.solana.com";

  const rpcCall = async <T,>(method: string, params: unknown[]): Promise<T | null> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    try {
      const res = await fetch(rpcUrl, {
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
      clearTimeout(timer);
    }
  };

  // 1. Check parsed mint account info for mintAuthority / freezeAuthority
  interface MintAccountResult {
    value?: {
      data?: {
        parsed?: {
          info?: {
            mintAuthority?: string | null;
            freezeAuthority?: string | null;
          };
        };
      };
    };
  }

  const acct = await rpcCall<MintAccountResult>("getAccountInfo", [
    clean,
    { encoding: "jsonParsed" },
  ]);
  const info = acct?.value?.data?.parsed?.info;
  const authority = info?.mintAuthority || info?.freezeAuthority || null;
  if (authority) {
    setCached(cacheKey, authority, 600_000);
    return authority;
  }

  // 2. If mint authority is renounced, inspect the earliest available signature's feePayer
  interface SigInfo {
    signature: string;
  }
  const sigs = await rpcCall<SigInfo[]>("getSignaturesForAddress", [
    clean,
    { limit: 25 },
  ]);
  const oldestSig = sigs && sigs.length > 0 ? sigs[sigs.length - 1]?.signature : null;
  if (oldestSig) {
    interface TxResult {
      transaction?: {
        message?: {
          accountKeys?: Array<string | { pubkey: string; signer?: boolean }>;
        };
      };
    }
    const tx = await rpcCall<TxResult>("getTransaction", [
      oldestSig,
      { encoding: "jsonParsed", maxSupportedTransactionVersion: 0 },
    ]);
    const firstKey = tx?.transaction?.message?.accountKeys?.[0];
    const deployer =
      typeof firstKey === "string" ? firstKey : firstKey?.pubkey || null;
    if (deployer) {
      setCached(cacheKey, deployer, 600_000);
      return deployer;
    }
  }

  setCached(cacheKey, null, 180_000);
  return null;
}

export function buildTokenProfileFromPool(
  pool: SolanaPoolItem,
  contractAddress: string
): TokenDetailProfile {
  return {
    address: pool.baseTokenAddress || contractAddress,
    name: pool.baseTokenName || pool.baseTokenSymbol,
    symbol: pool.baseTokenSymbol.toUpperCase(),
    image: pool.baseTokenImage ?? null,
    coingeckoCoinId: null,
    priceUsd: pool.priceUsd,
    fdvUsd: pool.fdvUsd,
    marketCapUsd: pool.marketCapUsd,
    totalReserveUsd: pool.reserveUsd,
    volume24hUsd: pool.volume24hUsd,
    totalSupply: null,
    circulatingSupply: null,
    maxSupply: null,
    decimals: null,
    description: null,
    categories: [],
    marketCapRank: null,
    athUsd: null,
    athChangePct: null,
    atlUsd: null,
    priceChange24h: pool.priceChange24h,
    priceChange7d: null,
    priceChange30d: null,
    websites: [],
    twitterHandle: null,
    telegramHandle: null,
    discordUrl: null,
    gtScore: null,
    holdersCount: null,
    topPools: [pool],
  };
}

export async function fetchSolanaTokenDetail(
  contractAddress: string,
  fallbackPoolAddress?: string
): Promise<TokenDetailProfile | null> {
  const cfg = getCoinGeckoConfig();
  const clean = encodeURIComponent(contractAddress.trim());
  const onchainHeaders = getOnchainHeaders(cfg);

  interface GtTokenDetailResponse {
    data?: {
      id: string;
      attributes?: {
        address?: string;
        name?: string;
        symbol?: string;
        image_url?: string | null;
        coingecko_coin_id?: string | null;
        decimals?: number | null;
        total_supply?: string | null;
        price_usd?: string | null;
        fdv_usd?: string | null;
        market_cap_usd?: string | null;
        total_reserve_in_usd?: string | null;
        volume_usd?: { h24?: string | null };
      };
    };
    included?: GtPoolRaw[];
  }

  interface GtTokenInfoResponse {
    data?: {
      attributes?: {
        description?: string | null;
        websites?: string[] | null;
        twitter_handle?: string | null;
        telegram_handle?: string | null;
        discord_url?: string | null;
        gt_score?: number | null;
        holders?: { count?: number | null } | null;
        image_url?: string | null;
      };
    };
  }

  interface CgCoinResponse {
    description?: { en?: string };
    categories?: string[];
    market_cap_rank?: number | null;
    image?: { large?: string; small?: string };
    links?: {
      homepage?: string[];
      twitter_screen_name?: string | null;
      telegram_channel_identifier?: string | null;
    };
    market_data?: {
      current_price?: { usd?: number };
      market_cap?: { usd?: number };
      fully_diluted_valuation?: { usd?: number };
      total_volume?: { usd?: number };
      circulating_supply?: number | null;
      max_supply?: number | null;
      ath?: { usd?: number };
      ath_change_percentage?: { usd?: number };
      atl?: { usd?: number };
      price_change_percentage_24h?: number | null;
      price_change_percentage_7d?: number | null;
      price_change_percentage_30d?: number | null;
    };
  }

  const [tokenRes, infoRes] = await Promise.all([
    fetchJsonWithCache<GtTokenDetailResponse>(
      `gt:token:${clean}`,
      `${cfg.onchainBase}/networks/solana/tokens/${clean}?include=top_pools`,
      onchainHeaders,
      60_000
    ).catch(() => null),
    fetchJsonWithCache<GtTokenInfoResponse>(
      `gt:token-info:${clean}`,
      `${cfg.onchainBase}/networks/solana/tokens/${clean}/info`,
      onchainHeaders,
      120_000
    ).catch(() => null),
  ]);

  const attrs = tokenRes?.data?.data?.attributes;
  if (!attrs) {
    // Fallback for freshly launched pools not yet indexed on /tokens/{address}
    if (fallbackPoolAddress) {
      const pool = await fetchPoolByAddress(fallbackPoolAddress).catch(() => null);
      if (pool) return buildTokenProfileFromPool(pool, contractAddress);
    }
    const searched = await searchSolanaPools(contractAddress).catch(() => []);
    if (searched.length > 0) {
      const profile = buildTokenProfileFromPool(searched[0], contractAddress);
      profile.topPools = searched.slice(0, 10);
      return profile;
    }
    return null;
  }

  const infoAttrs = infoRes?.data?.data?.attributes;
  const coingeckoId = attrs.coingecko_coin_id || null;

  let cgData: CgCoinResponse | null = null;
  if (coingeckoId) {
    const cgRes = await fetchJsonWithCache<CgCoinResponse>(
      `cg:coin:${coingeckoId}`,
      `${cfg.marketBase}/coins/${encodeURIComponent(coingeckoId)}?localization=false&tickers=false&community_data=false&developer_data=false&sparkline=false`,
      cfg.headers,
      180_000
    ).catch(() => null);
    cgData = cgRes?.data ?? null;
  }

  // Parse included top pools if present
  const rawTopPools = (tokenRes?.data?.included ?? []).filter(
    (item) => (item as { type?: string }).type === "pool"
  );
  const topPools = parseGtPoolsResponse({
    data: rawTopPools,
    included: [
      {
        id: `solana_${attrs.address || contractAddress}`,
        type: "token",
        attributes: {
          address: attrs.address || contractAddress,
          name: attrs.name,
          symbol: attrs.symbol,
          image_url: attrs.image_url || infoAttrs?.image_url || cgData?.image?.small || null,
        },
      },
    ],
  });

  // Clean HTML tags out of CoinGecko description if needed
  const rawDesc = infoAttrs?.description || cgData?.description?.en || null;
  const cleanDescription = rawDesc
    ? rawDesc.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim()
    : null;

  const websites = [
    ...(infoAttrs?.websites ?? []),
    ...(cgData?.links?.homepage ?? []),
  ]
    .map((u) => (u || "").trim())
    .filter((u, idx, arr) => u.startsWith("http") && arr.indexOf(u) === idx)
    .slice(0, 3);

  const primaryPool = topPools[0];

  return {
    address: attrs.address || contractAddress,
    name: attrs.name || attrs.symbol || "Unknown Token",
    symbol: (attrs.symbol || "TOKEN").toUpperCase(),
    image:
      attrs.image_url ||
      infoAttrs?.image_url ||
      cgData?.image?.large ||
      cgData?.image?.small ||
      null,
    coingeckoCoinId: coingeckoId,
    priceUsd:
      Number(attrs.price_usd || 0) ||
      cgData?.market_data?.current_price?.usd ||
      primaryPool?.priceUsd ||
      0,
    fdvUsd:
      attrs.fdv_usd != null
        ? Number(attrs.fdv_usd)
        : cgData?.market_data?.fully_diluted_valuation?.usd ?? null,
    marketCapUsd:
      attrs.market_cap_usd != null
        ? Number(attrs.market_cap_usd)
        : cgData?.market_data?.market_cap?.usd ?? null,
    totalReserveUsd:
      attrs.total_reserve_in_usd != null ? Number(attrs.total_reserve_in_usd) : null,
    volume24hUsd:
      attrs.volume_usd?.h24 != null
        ? Number(attrs.volume_usd.h24)
        : cgData?.market_data?.total_volume?.usd ?? null,
    totalSupply: attrs.total_supply ?? null,
    circulatingSupply: cgData?.market_data?.circulating_supply ?? null,
    maxSupply: cgData?.market_data?.max_supply ?? null,
    decimals: attrs.decimals ?? null,
    description: cleanDescription,
    categories: (cgData?.categories ?? []).filter(Boolean).slice(0, 6),
    marketCapRank: cgData?.market_cap_rank ?? null,
    athUsd: cgData?.market_data?.ath?.usd ?? null,
    athChangePct: cgData?.market_data?.ath_change_percentage?.usd ?? null,
    atlUsd: cgData?.market_data?.atl?.usd ?? null,
    priceChange24h:
      cgData?.market_data?.price_change_percentage_24h ??
      primaryPool?.priceChange24h ??
      null,
    priceChange7d: cgData?.market_data?.price_change_percentage_7d ?? null,
    priceChange30d: cgData?.market_data?.price_change_percentage_30d ?? null,
    websites,
    twitterHandle:
      infoAttrs?.twitter_handle || cgData?.links?.twitter_screen_name || null,
    telegramHandle:
      infoAttrs?.telegram_handle || cgData?.links?.telegram_channel_identifier || null,
    discordUrl: infoAttrs?.discord_url || null,
    gtScore: infoAttrs?.gt_score ?? null,
    holdersCount: infoAttrs?.holders?.count ?? null,
    topPools,
  };
}
