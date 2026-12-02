import type { SolanaPoolItem } from "./types";
import {
  readAllAlertConfigs,
  saveUserAlertConfig,
  type AlertLogEntry,
  type UserAlertConfig,
} from "./alertsStore";
import { formatAge, formatPct, formatUsd } from "./format";
import { buildTokenPath } from "./slug";

let cachedBotUsername: string | null = null;

export function resolveTelegramBotToken(): string {
  return process.env.TELEGRAM_BOT_TOKEN?.trim() || "";
}

export async function getTelegramBotUsername(): Promise<string | null> {
  if (cachedBotUsername) return cachedBotUsername;
  const botToken = resolveTelegramBotToken();
  if (!botToken) return null;

  try {
    const res = await fetch(
      `https://api.telegram.org/bot${encodeURIComponent(botToken)}/getMe`
    );
    if (!res.ok) return null;
    const json = (await res.json()) as {
      ok?: boolean;
      result?: { username?: string };
    };
    if (json.ok && json.result?.username) {
      cachedBotUsername = json.result.username;
      return cachedBotUsername;
    }
    return null;
  } catch {
    return null;
  }
}

export async function verifyTelegramUsernameFromUpdates(params: {
  expectedUsername: string;
  code: string;
}): Promise<{ ok: boolean; chatId?: string; matchedUsername?: string; error?: string }> {
  const botToken = resolveTelegramBotToken();
  if (!botToken) {
    return {
      ok: false,
      error: "Official Telegram bot is not configured on the server (missing TELEGRAM_BOT_TOKEN in .env).",
    };
  }

  const targetUser = params.expectedUsername.replace(/^@/, "").trim().toLowerCase();
  const targetCode = params.code.trim().toUpperCase();

  try {
    const res = await fetch(
      `https://api.telegram.org/bot${encodeURIComponent(botToken)}/getUpdates?limit=100`
    );
    const json = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      description?: string;
      result?: Array<{
        message?: {
          text?: string;
          chat?: { id?: number | string };
          from?: { username?: string };
        };
      }>;
    };

    if (!res.ok || !json.ok) {
      return {
        ok: false,
        error: json.description || `Telegram getUpdates failed (HTTP ${res.status})`,
      };
    }

    const updates = json.result ?? [];
    // Search newest first for a message containing the exact secret verification code
    for (let i = updates.length - 1; i >= 0; i--) {
      const msg = updates[i]?.message;
      const text = (msg?.text || "").toUpperCase();
      const fromUser = (msg?.from?.username || "").trim().toLowerCase();
      const chatId = msg?.chat?.id != null ? String(msg.chat.id) : "";

      if (!chatId || !text.includes(targetCode)) continue;

      if (fromUser !== targetUser) {
        return {
          ok: false,
          error: `Verification code was sent by @${fromUser || "unknown"}, which does not match @${targetUser}. Please send the code from your own @${targetUser} account.`,
        };
      }

      return {
        ok: true,
        chatId,
        matchedUsername: msg?.from?.username || targetUser,
      };
    }

    return {
      ok: false,
      error: `Verification message not found yet. Open the official bot in Telegram and send "/start ${targetCode}" from @${targetUser}, then click Confirm Verification.`,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to verify with Telegram API",
    };
  }
}

export async function sendTelegramMessage(params: {
  botToken: string;
  chatId: string;
  html: string;
}): Promise<{ ok: boolean; error?: string }> {
  const { botToken, chatId, html } = params;
  if (!botToken) {
    return {
      ok: false,
      error: "Official Telegram bot is not configured on the server (missing TELEGRAM_BOT_TOKEN in .env).",
    };
  }
  if (!chatId) {
    return { ok: false, error: "Telegram Chat ID is required." };
  }

  try {
    const res = await fetch(
      `https://api.telegram.org/bot${encodeURIComponent(botToken)}/sendMessage`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId.trim(),
          text: html,
          parse_mode: "HTML",
          disable_web_page_preview: true,
        }),
      }
    );

    const json = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      description?: string;
    };

    if (!res.ok || !json.ok) {
      return {
        ok: false,
        error: json.description || `Telegram API HTTP ${res.status}`,
      };
    }

    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to reach Telegram API",
    };
  }
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function formatOpportunityMessage(
  pools: SolanaPoolItem[],
  feedLabel: string
): string {
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(
    /\/$/,
    ""
  );

  const lines: string[] = [
    `<b>SIGNAL — Solana AI Opportunity Alert</b>`,
    `<i>Feed: ${escapeHtml(feedLabel)}</i>`,
    ``,
  ];

  for (const p of pools) {
    const score = p.aiScore ?? p.signalScore;
    const tokenUrl = `${appUrl}${buildTokenPath(
      p.baseTokenName || p.baseTokenSymbol,
      p.baseTokenAddress
    )}?pool=${encodeURIComponent(p.poolAddress)}`;
    const gtUrl = `https://www.geckoterminal.com/solana/pools/${p.poolAddress}`;

    lines.push(
      `<b>${escapeHtml(p.baseTokenSymbol)}/${escapeHtml(p.quoteTokenSymbol)}</b> (${escapeHtml(p.dexName)} • ${formatAge(p.ageHours)})`,
      `Score: <b>${score}/100</b>${p.aiVerdict ? ` (${escapeHtml(p.aiVerdict)})` : ""} | 24h: <b>${formatPct(p.priceChange24h)}</b>`,
      `Price: ${formatUsd(p.priceUsd)} | Liq: ${formatUsd(p.reserveUsd)} (${escapeHtml(p.liquidityHealth)})`,
      `24h Vol: ${formatUsd(p.volume24hUsd)} (${p.volToLiqRatio}x) | Buy Flow: ${p.buyRatioPct}%`
    );
    if (p.aiReason) {
      lines.push(`AI Note: <i>${escapeHtml(p.aiReason)}</i>`);
    }
    lines.push(
      `<a href="${tokenUrl}">Open in SIGNAL</a> | <a href="${gtUrl}">GeckoTerminal</a>`,
      ``
    );
  }

  return lines.join("\n").trim();
}

export function filterQualifyingPools(
  config: UserAlertConfig,
  pools: SolanaPoolItem[]
): SolanaPoolItem[] {
  const now = Date.now();
  const dedupWindowMs = config.duplicateWindowHours * 3_600_000;

  const recentMints = new Set(
    (config.history ?? [])
      .filter((entry) => now - new Date(entry.sentAt).getTime() < dedupWindowMs)
      .map((entry) => entry.tokenAddress)
  );

  const candidates = pools.filter((p) => {
    const score = p.aiScore ?? p.signalScore;
    if (score < config.minAiScore) return false;
    if (p.reserveUsd < config.minLiquidityUsd) return false;
    if (p.volume24hUsd < config.minVolume24hUsd) return false;
    if (p.buyRatioPct < config.minBuyRatioPct) return false;
    if (config.excludeDuplicates && recentMints.has(p.baseTokenAddress)) {
      return false;
    }
    return true;
  });

  // Deduplicate by token mint within this batch, keeping highest score
  const uniqueByMint = new Map<string, SolanaPoolItem>();
  for (const p of candidates) {
    const prev = uniqueByMint.get(p.baseTokenAddress);
    if (!prev || (p.aiScore ?? p.signalScore) > (prev.aiScore ?? prev.signalScore)) {
      uniqueByMint.set(p.baseTokenAddress, p);
    }
  }

  return Array.from(uniqueByMint.values())
    .sort((a, b) => (b.aiScore ?? b.signalScore) - (a.aiScore ?? a.signalScore))
    .slice(0, config.maxAlertsPerRun);
}

/**
 * Evaluates a single user's alert config against provided pools and dispatches Telegram if matched.
 */
export async function runAlertCheckForConfig(params: {
  config: UserAlertConfig;
  pools: SolanaPoolItem[];
  feedLabel: string;
  ignoreFrequency?: boolean;
}): Promise<{ sentCount: number; matched: SolanaPoolItem[]; error?: string }> {
  const { config, pools, feedLabel, ignoreFrequency = false } = params;

  if (!config.telegramChatId.trim()) {
    return { sentCount: 0, matched: [], error: "No Telegram Chat ID configured." };
  }

  const now = Date.now();
  if (!ignoreFrequency && config.lastNotifiedAt) {
    const elapsedMs = now - new Date(config.lastNotifiedAt).getTime();
    if (elapsedMs < config.frequencyMinutes * 60_000) {
      return { sentCount: 0, matched: [] };
    }
  }

  const matched = filterQualifyingPools(config, pools);
  if (matched.length === 0) {
    return { sentCount: 0, matched: [] };
  }

  const botToken = resolveTelegramBotToken();
  const html = formatOpportunityMessage(matched, feedLabel);
  const sendRes = await sendTelegramMessage({
    botToken,
    chatId: config.telegramChatId,
    html,
  });

  if (!sendRes.ok) {
    return { sentCount: 0, matched, error: sendRes.error };
  }

  const sentAt = new Date().toISOString();
  const newEntries: AlertLogEntry[] = matched.map((p) => ({
    tokenAddress: p.baseTokenAddress,
    tokenSymbol: p.baseTokenSymbol,
    poolAddress: p.poolAddress,
    score: p.aiScore ?? p.signalScore,
    priceUsd: p.priceUsd,
    sentAt,
  }));

  await saveUserAlertConfig(config.id, {
    lastNotifiedAt: sentAt,
    history: [...newEntries, ...(config.history ?? [])].slice(0, 100),
  });

  return { sentCount: matched.length, matched };
}

/**
 * Called automatically when a shared pool snapshot refreshes.
 * Evaluates all enabled user configs that subscribe to this feed.
 */
export async function evaluateAlertsOnSnapshot(
  mode: "trending" | "new",
  pools: SolanaPoolItem[]
): Promise<void> {
  if (pools.length === 0) return;

  const all = await readAllAlertConfigs();
  const configs = Object.values(all).filter(
    (c) =>
      c.enabled &&
      c.telegramChatId.trim().length > 0 &&
      (c.sources === "both" || c.sources === mode)
  );

  if (configs.length === 0) return;

  const feedLabel = mode === "new" ? "New Solana Pools" : "Smart Momentum";

  await Promise.allSettled(
    configs.map((config) =>
      runAlertCheckForConfig({
        config,
        pools,
        feedLabel,
        ignoreFrequency: false,
      })
    )
  );
}
