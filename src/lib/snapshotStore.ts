import { promises as fs } from "fs";
import os from "os";
import path from "path";
import type { SolanaPoolItem } from "./types";
import { fetchSolanaNewPools, fetchSolanaTrendingPools } from "./coingecko";
import { enrichPoolsWithOpenRouter } from "./openrouter";
import { evaluateAlertsOnSnapshot } from "./telegramAlerts";

export type PoolFeedMode = "trending" | "new";

export interface PoolSnapshot {
  mode: PoolFeedMode;
  updatedAt: string;
  fetchedAtMs: number;
  pools: SolanaPoolItem[];
}

const CACHE_DIR = process.env.VERCEL
  ? path.join(os.tmpdir(), "signal-solana-cache")
  : path.join(process.cwd(), ".cache");
const IS_PRO_PLAN =
  Boolean(process.env.COINGECKO_API_KEY?.trim()) &&
  process.env.COINGECKO_API_PLAN?.trim().toLowerCase() === "pro";

const UPSTREAM_REFRESH_MS = Math.max(
  10_000,
  Number(process.env.POOL_REFRESH_MS || (IS_PRO_PLAN ? 15_000 : 45_000))
);

const ERROR_BACKOFF_MS = 60_000;

const memorySnapshots: Partial<Record<PoolFeedMode, PoolSnapshot>> = {};
const inFlightRefreshes: Partial<Record<PoolFeedMode, Promise<PoolSnapshot>>> = {};
const lastVisitorAtMs: Partial<Record<PoolFeedMode, number>> = {};
const backoffUntilMs: Partial<Record<PoolFeedMode, number>> = {};

// If no visitor has requested a feed within this window, upstream refreshes remain completely paused.
const VISITOR_ACTIVE_WINDOW_MS = 30_000;

export function hasActiveVisitor(mode: PoolFeedMode): boolean {
  const last = lastVisitorAtMs[mode] ?? 0;
  return Date.now() - last <= VISITOR_ACTIVE_WINDOW_MS;
}

function getSnapshotPath(mode: PoolFeedMode): string {
  return path.join(CACHE_DIR, `pools-${mode}.json`);
}

async function readDiskSnapshot(mode: PoolFeedMode): Promise<PoolSnapshot | null> {
  try {
    const raw = await fs.readFile(getSnapshotPath(mode), "utf-8");
    const parsed = JSON.parse(raw) as PoolSnapshot;
    if (Array.isArray(parsed.pools)) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

async function writeDiskSnapshot(snapshot: PoolSnapshot): Promise<void> {
  try {
    await fs.mkdir(CACHE_DIR, { recursive: true });
    const filePath = getSnapshotPath(snapshot.mode);
    const tmpPath = `${filePath}.tmp`;
    await fs.writeFile(tmpPath, JSON.stringify(snapshot), "utf-8");
    await fs.rename(tmpPath, filePath);
  } catch {
    // Disk write failure should not break in-memory serving
  }
}

async function refreshSnapshot(mode: PoolFeedMode): Promise<PoolSnapshot> {
  if (inFlightRefreshes[mode]) {
    return inFlightRefreshes[mode]!;
  }

  const job = (async () => {
    try {
      const result =
        mode === "new"
          ? await fetchSolanaNewPools()
          : await fetchSolanaTrendingPools();

      const enrichedPools = await enrichPoolsWithOpenRouter(mode, result.pools);

      const snapshot: PoolSnapshot = {
        mode,
        updatedAt: new Date().toISOString(),
        fetchedAtMs: Date.now(),
        pools: enrichedPools,
      };

      memorySnapshots[mode] = snapshot;
      await writeDiskSnapshot(snapshot);
      // Dispatch Telegram alerts in the background for enabled subscribers
      void evaluateAlertsOnSnapshot(mode, enrichedPools).catch(() => {});
      return snapshot;
    } finally {
      delete inFlightRefreshes[mode];
    }
  })();

  inFlightRefreshes[mode] = job;
  return job;
}

/**
 * Single-writer / multi-reader demand-driven snapshot reader:
 * - Zero background timers: when there are NO active visitors, ZERO upstream API calls are made
 *   and the last JSON snapshot stays preserved on disk (.cache/pools-*.json).
 * - When 1 or 1,000 active visitors are online, upstream CoinGecko / GeckoTerminal is called
 *   at most once per UPSTREAM_REFRESH_MS window using stale-while-revalidate.
 */
export async function getSharedPoolSnapshot(mode: PoolFeedMode): Promise<PoolSnapshot> {
  const now = Date.now();
  lastVisitorAtMs[mode] = now;

  let current = memorySnapshots[mode] ?? null;

  if (!current) {
    current = await readDiskSnapshot(mode);
    if (current) {
      memorySnapshots[mode] = current;
    }
  }

  // First-ever cold start (no memory or disk snapshot yet): fetch synchronously once
  if (!current) {
    return refreshSnapshot(mode);
  }

  // If OpenRouter is enabled and the current snapshot has no AI insights yet, enrich immediately once
  const missingAi =
    Boolean(process.env.OPENROUTER_API_KEY?.trim()) &&
    current.pools.length > 0 &&
    !current.pools.some((p) => Boolean(p.aiReason));

  // Only trigger a background refresh when a live visitor is active, not in backoff, and snapshot is stale (or missing AI)
  const inBackoff = now < (backoffUntilMs[mode] ?? 0);
  if (
    hasActiveVisitor(mode) &&
    !inBackoff &&
    (missingAi || now - current.fetchedAtMs >= UPSTREAM_REFRESH_MS) &&
    !inFlightRefreshes[mode]
  ) {
    void refreshSnapshot(mode).catch(() => {
      // Back off for 60s on 429/upstream error so we never hammer CoinGecko/GeckoTerminal
      backoffUntilMs[mode] = Date.now() + ERROR_BACKOFF_MS;
    });
  }

  return current;
}

export async function searchPoolsInSnapshots(query: string): Promise<SolanaPoolItem[]> {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const modes: PoolFeedMode[] = ["trending", "new"];
  const seen = new Set<string>();
  const matches: SolanaPoolItem[] = [];

  for (const mode of modes) {
    const snap = memorySnapshots[mode] ?? (await readDiskSnapshot(mode));
    if (!snap) continue;
    for (const p of snap.pools) {
      if (seen.has(p.poolAddress)) continue;
      if (
        p.baseTokenSymbol.toLowerCase().includes(q) ||
        p.baseTokenName.toLowerCase().includes(q) ||
        p.baseTokenAddress.toLowerCase().includes(q) ||
        p.poolAddress.toLowerCase().includes(q)
      ) {
        seen.add(p.poolAddress);
        matches.push(p);
      }
    }
  }
  return matches;
}

export async function findPoolInSnapshots(
  tokenAddress: string,
  poolAddress?: string
): Promise<SolanaPoolItem | null> {
  const modes: PoolFeedMode[] = ["trending", "new"];
  for (const mode of modes) {
    const snap = memorySnapshots[mode] ?? (await readDiskSnapshot(mode));
    if (!snap) continue;
    if (poolAddress) {
      const byPool = snap.pools.find((p) => p.poolAddress === poolAddress);
      if (byPool) return byPool;
    }
    const byToken = snap.pools.find((p) => p.baseTokenAddress === tokenAddress);
    if (byToken) return byToken;
  }
  return null;
}
