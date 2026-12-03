import { promises as fs } from "fs";
import os from "os";
import path from "path";
import type {
  PoolTrade,
  SolanaPoolItem,
  TokenAiAnalysis,
  TokenDetailProfile,
} from "./types";
import { formatAge, formatPct, formatUsd } from "./format";

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
const DEFAULT_MODEL = "google/gemini-2.0-flash-001";
const CACHE_DIR = process.env.VERCEL
  ? path.join(os.tmpdir(), "signal-solana-cache")
  : path.join(process.cwd(), ".cache");

// Cache AI batch scores for 2 minutes so 15s pool refreshes don't burn OpenRouter credits
const BATCH_AI_TTL_MS = 120_000;
const TOKEN_AI_TTL_MS = 300_000; // 5 minutes per token

interface BatchScoreEntry {
  aiScore: number;
  aiVerdict: "Bullish" | "Neutral" | "Caution";
  aiReason: string;
  aiRisk: string;
}

const batchScoreCache = new Map<
  string,
  { scores: Map<string, BatchScoreEntry>; expiresAt: number }
>();

const tokenAnalysisMemoryCache = new Map<
  string,
  { data: TokenAiAnalysis; expiresAt: number }
>();

export function getOpenRouterConfig() {
  const apiKey = process.env.OPENROUTER_API_KEY?.trim() || "";
  const model = process.env.OPENROUTER_MODEL?.trim() || DEFAULT_MODEL;
  return { apiKey, model, enabled: apiKey.length > 0 };
}

function extractJsonObject(raw: string): string {
  const cleaned = raw
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();

  const firstBrace = cleaned.indexOf("{");
  const lastBrace = cleaned.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return cleaned.slice(firstBrace, lastBrace + 1);
  }
  return cleaned;
}

async function callOpenRouterJson<T>(
  systemPrompt: string,
  userPrompt: string
): Promise<{ data: T | null; model: string; error?: string }> {
  const cfg = getOpenRouterConfig();
  if (!cfg.enabled) return { data: null, model: cfg.model, error: "OPENROUTER_API_KEY not set" };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25_000);

  try {
    const res = await fetch(OPENROUTER_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${cfg.apiKey}`,
        "HTTP-Referer": process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
        "X-Title": "SIGNAL - Solana Ecosystem Intelligence",
      },
      body: JSON.stringify({
        model: cfg.model,
        temperature: 0.2,
        messages: [
          {
            role: "system",
            content: `${systemPrompt} Respond with ONLY valid raw JSON, no markdown, no extra text.`,
          },
          { role: "user", content: userPrompt },
        ],
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      const errBody = await res.text().catch(() => "");
      let msg = `OpenRouter HTTP ${res.status}`;
      try {
        const parsedErr = JSON.parse(errBody);
        if (parsedErr?.error?.message) {
          msg = `OpenRouter ${res.status}: ${parsedErr.error.message}`;
        }
      } catch {
        if (errBody) msg = `OpenRouter ${res.status}: ${errBody.slice(0, 140)}`;
      }
      console.error("[OpenRouter]", msg);
      return { data: null, model: cfg.model, error: msg };
    }

    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
      model?: string;
    };
    const rawContent = json?.choices?.[0]?.message?.content?.trim();
    if (!rawContent) {
      return { data: null, model: cfg.model, error: "OpenRouter returned an empty response." };
    }

    const parsed = JSON.parse(extractJsonObject(rawContent)) as T;
    return { data: parsed, model: json.model || cfg.model };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "OpenRouter request failed";
    console.error("[OpenRouter]", msg);
    return { data: null, model: cfg.model, error: msg };
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Batch-scores pools via OpenRouter (at most once per 2 minutes per feed mode)
 * and merges aiScore / aiVerdict / aiReason onto each pool.
 */
export async function enrichPoolsWithOpenRouter(
  mode: "trending" | "new",
  pools: SolanaPoolItem[]
): Promise<SolanaPoolItem[]> {
  const cfg = getOpenRouterConfig();
  if (!cfg.enabled || pools.length === 0) return pools;

  const existing = batchScoreCache.get(mode);
  if (existing && Date.now() < existing.expiresAt) {
    return applyBatchScores(pools, existing.scores);
  }

  // Score all 36 visible pools in 2 parallel batches of 18 so every box gets rich, complete AI analysis
  const topPools = [...pools]
    .sort((a, b) => b.volume24hUsd - a.volume24hUsd)
    .slice(0, 36);

  const chunks: SolanaPoolItem[][] = [];
  for (let i = 0; i < topPools.length; i += 18) {
    chunks.push(topPools.slice(i, i + 18));
  }

  const systemPrompt =
    'You are SIGNAL, a sharp Solana DEX market analyst. For EVERY pool in the input array, write a clear, plain-English analysis grounded strictly in its live metrics (liquidity, 24h volume, Vol/Liq ratio, 1h & 24h price action, buy/sell flow, pool age). Never predict prices. Return JSON: {"scores": [{"i": number (exact input index), "score": integer 1-99, "verdict": "Bullish"|"Neutral"|"Caution", "reason": string (1-2 clear sentences explaining what is happening right now), "risk": string (short key risk to watch, max 12 words)}]}.';

  const chunkResults = await Promise.all(
    chunks.map(async (chunk) => {
      const compactInput = chunk.map((p, idx) => ({
        i: idx,
        pair: `${p.baseTokenSymbol}/${p.quoteTokenSymbol}`,
        dex: p.dexName,
        ageH: p.ageHours ? Number(p.ageHours.toFixed(1)) : null,
        chg1h: p.priceChange1h,
        chg24h: p.priceChange24h,
        liqUsd: Math.round(p.reserveUsd),
        vol24hUsd: Math.round(p.volume24hUsd),
        volLiq: p.volToLiqRatio,
        buyPct: p.buyRatioPct,
        tx24h: p.buys24h + p.sells24h,
      }));
      const res = await callOpenRouterJson<{
        scores?: Array<{
          i?: number;
          id?: string;
          score: number;
          verdict: "Bullish" | "Neutral" | "Caution";
          reason: string;
          risk?: string;
        }>;
      }>(systemPrompt, JSON.stringify(compactInput));
      return { chunk, res };
    })
  );

  const scoreMap = new Map<string, BatchScoreEntry>();
  for (const { chunk, res } of chunkResults) {
    for (const item of res?.data?.scores ?? []) {
      const pool =
        typeof item.i === "number" && chunk[item.i]
          ? chunk[item.i]
          : item.id
          ? chunk.find((p) => p.poolAddress === item.id)
          : undefined;
      if (!pool) continue;

      const score = Math.max(1, Math.min(99, Math.round(Number(item.score) || 50)));
      const verdict =
        item.verdict === "Bullish" || item.verdict === "Caution"
          ? item.verdict
          : "Neutral";
      scoreMap.set(pool.poolAddress, {
        aiScore: score,
        aiVerdict: verdict,
        aiReason: String(item.reason || "").slice(0, 220),
        aiRisk: String(item.risk || "").slice(0, 100),
      });
    }
  }

  if (scoreMap.size === 0) {
    return existing ? applyBatchScores(pools, existing.scores) : pools;
  }

  batchScoreCache.set(mode, {
    scores: scoreMap,
    expiresAt: Date.now() + BATCH_AI_TTL_MS,
  });

  return applyBatchScores(pools, scoreMap);
}

function applyBatchScores(
  pools: SolanaPoolItem[],
  scoreMap: Map<string, BatchScoreEntry>
): SolanaPoolItem[] {
  return pools.map((p) => {
    const ai = scoreMap.get(p.poolAddress);
    if (!ai) return p;
    return {
      ...p,
      signalScore: ai.aiScore,
      aiScore: ai.aiScore,
      aiVerdict: ai.aiVerdict,
      aiReason: ai.aiReason,
      aiRisk: ai.aiRisk,
    };
  });
}

async function readDiskTokenAnalysis(address: string): Promise<TokenAiAnalysis | null> {
  try {
    const filePath = path.join(CACHE_DIR, `ai-token-${address}.json`);
    const raw = await fs.readFile(filePath, "utf-8");
    const parsed = JSON.parse(raw) as { data: TokenAiAnalysis; expiresAt: number };
    if (parsed?.data && Date.now() < parsed.expiresAt) {
      return { ...parsed.data, cached: true };
    }
    return null;
  } catch {
    return null;
  }
}

async function writeDiskTokenAnalysis(
  address: string,
  data: TokenAiAnalysis,
  expiresAt: number
): Promise<void> {
  try {
    await fs.mkdir(CACHE_DIR, { recursive: true });
    const filePath = path.join(CACHE_DIR, `ai-token-${address}.json`);
    await fs.writeFile(filePath, JSON.stringify({ data, expiresAt }), "utf-8");
  } catch {
    // Non-fatal
  }
}

/**
 * Generates an on-demand OpenRouter AI intelligence brief for a specific Solana token,
 * cached for 5 minutes (memory + disk) so multiple visitors share one call.
 */
export async function analyzeTokenWithOpenRouter(params: {
  token: TokenDetailProfile;
  activePool: SolanaPoolItem | null;
  trades: PoolTrade[];
  forceRefresh?: boolean;
}): Promise<{ configured: boolean; analysis: TokenAiAnalysis | null; error?: string }> {
  const cfg = getOpenRouterConfig();
  if (!cfg.enabled) {
    return { configured: false, analysis: null };
  }

  const key = params.token.address.trim();

  if (!params.forceRefresh) {
    const mem = tokenAnalysisMemoryCache.get(key);
    if (mem && Date.now() < mem.expiresAt) {
      return { configured: true, analysis: { ...mem.data, cached: true } };
    }
    const disk = await readDiskTokenAnalysis(key);
    if (disk) {
      tokenAnalysisMemoryCache.set(key, {
        data: disk,
        expiresAt: Date.now() + 60_000,
      });
      return { configured: true, analysis: disk };
    }
  }

  const { token, activePool, trades } = params;
  const recentBuyVol = trades
    .filter((t) => t.kind === "buy")
    .reduce((acc, t) => acc + t.volumeUsd, 0);
  const recentSellVol = trades
    .filter((t) => t.kind === "sell")
    .reduce((acc, t) => acc + t.volumeUsd, 0);

  const facts = [
    `LIVE SOLANA TOKEN DATA (USE ONLY THESE NUMBERS, NEVER INVENT FIGURES):`,
    `- Token: ${token.name} (${token.symbol}), Address: ${token.address}`,
    `- Spot Price: ${formatUsd(token.priceUsd)} | 24h: ${formatPct(token.priceChange24h)} | 7d: ${formatPct(token.priceChange7d)}`,
    `- Market Cap: ${formatUsd(token.marketCapUsd)} | FDV: ${formatUsd(token.fdvUsd)} | Rank: ${token.marketCapRank ?? "Unranked"}`,
    `- Total DEX Liquidity: ${formatUsd(token.totalReserveUsd)} | 24h Volume: ${formatUsd(token.volume24hUsd)} | Holders: ${token.holdersCount ?? "Unknown"}`,
    `- ATH: ${formatUsd(token.athUsd)} (${formatPct(token.athChangePct)} from ATH) | Categories: ${token.categories.join(", ") || "None"}`,
    activePool
      ? `- Primary Pool: ${activePool.baseTokenSymbol}/${activePool.quoteTokenSymbol} on ${activePool.dexName}, Age: ${formatAge(activePool.ageHours)}, Liq: ${formatUsd(activePool.reserveUsd)} (${activePool.liquidityHealth}), 24h Vol: ${formatUsd(activePool.volume24hUsd)} (${activePool.volToLiqRatio}x Vol/Liq), 5m: ${formatPct(activePool.priceChange5m)}, 1h: ${formatPct(activePool.priceChange1h)}, 6h: ${formatPct(activePool.priceChange6h)}, 24h Buys/Sells: ${activePool.buys24h}/${activePool.sells24h} (${activePool.buyRatioPct}% buy), Unique Buyers/Sellers: ${activePool.buyers24h}/${activePool.sellers24h}`
      : `- Primary Pool: unavailable`,
    `- Recent Swap Tape (${trades.length} trades): Buy Vol ${formatUsd(recentBuyVol)} vs Sell Vol ${formatUsd(recentSellVol)}`,
  ].join("\n");

  const systemPrompt =
    'You are SIGNAL, an institutional Solana market intelligence analyst. Analyze the token strictly using ONLY the provided live onchain metrics. Never predict future prices or give financial advice. Return valid JSON with keys: "aiScore" (integer 1-99), "verdict" ("Strong Momentum"|"Accumulation"|"Neutral"|"High Risk"), "summary" (2 concise sentences), "bullishFactors" (array of 2-3 short evidence strings), "riskFactors" (array of 2-3 short risk strings).';

  const result = await callOpenRouterJson<{
    aiScore: number;
    verdict: TokenAiAnalysis["verdict"];
    summary: string;
    bullishFactors: string[];
    riskFactors: string[];
  }>(systemPrompt, facts);

  if (!result.data) {
    return { configured: true, analysis: null, error: result.error };
  }

  const validVerdicts: TokenAiAnalysis["verdict"][] = [
    "Strong Momentum",
    "Accumulation",
    "Neutral",
    "High Risk",
  ];

  const analysis: TokenAiAnalysis = {
    aiScore: Math.max(1, Math.min(99, Math.round(Number(result.data.aiScore) || 50))),
    verdict: validVerdicts.includes(result.data.verdict)
      ? result.data.verdict
      : "Neutral",
    summary: String(result.data.summary || "").trim(),
    bullishFactors: Array.isArray(result.data.bullishFactors)
      ? result.data.bullishFactors.slice(0, 3).map(String)
      : [],
    riskFactors: Array.isArray(result.data.riskFactors)
      ? result.data.riskFactors.slice(0, 3).map(String)
      : [],
    model: result.model,
    analyzedAt: new Date().toISOString(),
    cached: false,
  };

  const expiresAt = Date.now() + TOKEN_AI_TTL_MS;
  tokenAnalysisMemoryCache.set(key, { data: analysis, expiresAt });
  await writeDiskTokenAnalysis(key, analysis, expiresAt);

  return { configured: true, analysis };
}
