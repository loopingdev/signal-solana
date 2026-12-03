import { promises as fs } from "fs";
import os from "os";
import path from "path";

export interface AlertLogEntry {
  tokenAddress: string;
  tokenSymbol: string;
  poolAddress: string;
  score: number;
  priceUsd: number;
  sentAt: string;
}

export interface UserAlertConfig {
  id: string; // Solana wallet address
  enabled: boolean;
  telegramChatId: string;
  telegramUsername: string;
  telegramVerified: boolean;
  pendingVerificationCode?: string | null;
  pendingVerificationUsername?: string | null;
  pendingVerificationExpiresAt?: string | null;
  sources: "both" | "trending" | "new";
  minAiScore: number;
  minLiquidityUsd: number;
  minVolume24hUsd: number;
  minBuyRatioPct: number;
  frequencyMinutes: number;
  maxAlertsPerRun: number;
  excludeDuplicates: boolean;
  duplicateWindowHours: number;
  lastNotifiedAt: string | null;
  history: AlertLogEntry[];
  updatedAt: string;
}

const CACHE_DIR = process.env.VERCEL
  ? path.join(os.tmpdir(), "signal-solana-cache")
  : path.join(process.cwd(), ".cache");
const ALERTS_FILE = path.join(CACHE_DIR, "alert-configs.json");

export function createDefaultAlertConfig(id: string): UserAlertConfig {
  return {
    id,
    enabled: false,
    telegramChatId: "",
    telegramUsername: "",
    telegramVerified: false,
    pendingVerificationCode: null,
    pendingVerificationUsername: null,
    pendingVerificationExpiresAt: null,
    sources: "both",
    minAiScore: 75,
    minLiquidityUsd: 50_000,
    minVolume24hUsd: 100_000,
    minBuyRatioPct: 52,
    frequencyMinutes: 15,
    maxAlertsPerRun: 3,
    excludeDuplicates: true,
    duplicateWindowHours: 24,
    lastNotifiedAt: null,
    history: [],
    updatedAt: new Date().toISOString(),
  };
}

export async function readAllAlertConfigs(): Promise<Record<string, UserAlertConfig>> {
  try {
    const raw = await fs.readFile(ALERTS_FILE, "utf-8");
    const parsed = JSON.parse(raw) as Record<string, UserAlertConfig>;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

async function writeAllAlertConfigs(
  configs: Record<string, UserAlertConfig>
): Promise<void> {
  await fs.mkdir(CACHE_DIR, { recursive: true });
  const tmp = `${ALERTS_FILE}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(configs, null, 2), "utf-8");
  await fs.rename(tmp, ALERTS_FILE);
}

export async function getUserAlertConfig(id: string): Promise<UserAlertConfig> {
  const key = id.trim() || "default";
  const all = await readAllAlertConfigs();
  return all[key] ? { ...createDefaultAlertConfig(key), ...all[key] } : createDefaultAlertConfig(key);
}

export async function saveUserAlertConfig(
  id: string,
  patch: Partial<UserAlertConfig>
): Promise<UserAlertConfig> {
  const key = id.trim() || "default";
  const all = await readAllAlertConfigs();
  const current = all[key]
    ? { ...createDefaultAlertConfig(key), ...all[key] }
    : createDefaultAlertConfig(key);

  const next: UserAlertConfig = {
    ...current,
    ...patch,
    id: key,
    minAiScore: Math.max(10, Math.min(99, Number(patch.minAiScore ?? current.minAiScore) || 75)),
    minLiquidityUsd: Math.max(0, Number(patch.minLiquidityUsd ?? current.minLiquidityUsd) || 0),
    minVolume24hUsd: Math.max(0, Number(patch.minVolume24hUsd ?? current.minVolume24hUsd) || 0),
    minBuyRatioPct: Math.max(0, Math.min(100, Number(patch.minBuyRatioPct ?? current.minBuyRatioPct) || 50)),
    frequencyMinutes: Math.max(1, Number(patch.frequencyMinutes ?? current.frequencyMinutes) || 15),
    maxAlertsPerRun: Math.max(1, Math.min(10, Number(patch.maxAlertsPerRun ?? current.maxAlertsPerRun) || 3)),
    duplicateWindowHours: Math.max(1, Number(patch.duplicateWindowHours ?? current.duplicateWindowHours) || 24),
    updatedAt: new Date().toISOString(),
  };

  all[key] = next;
  await writeAllAlertConfigs(all);
  return next;
}
