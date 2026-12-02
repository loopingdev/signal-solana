import { NextRequest, NextResponse } from "next/server";
import {
  createDefaultAlertConfig,
  getUserAlertConfig,
  saveUserAlertConfig,
} from "@/lib/alertsStore";
import {
  getTelegramBotUsername,
  resolveTelegramBotToken,
  runAlertCheckForConfig,
  sendTelegramMessage,
  verifyTelegramUsernameFromUpdates,
} from "@/lib/telegramAlerts";
import { getSharedPoolSnapshot } from "@/lib/snapshotStore";
import type { SolanaPoolItem } from "@/lib/types";

export const dynamic = "force-dynamic";

const SOLANA_PUBKEY_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

function isValidSolanaWallet(wallet: string): boolean {
  return SOLANA_PUBKEY_RE.test(wallet.trim());
}

function generateVerificationCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "SIG";
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const wallet = searchParams.get("wallet")?.trim() || "";
  const botUsername = await getTelegramBotUsername().catch(() => null);

  if (!isValidSolanaWallet(wallet)) {
    return NextResponse.json({
      ok: true,
      hasServerBotToken: Boolean(process.env.TELEGRAM_BOT_TOKEN?.trim()),
      botUsername,
      walletConnected: false,
      config: createDefaultAlertConfig(""),
    });
  }

  try {
    const config = await getUserAlertConfig(wallet);
    return NextResponse.json({
      ok: true,
      hasServerBotToken: Boolean(process.env.TELEGRAM_BOT_TOKEN?.trim()),
      botUsername,
      walletConnected: true,
      config,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed to load settings" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const wallet = String(body?.wallet || "").trim();
    const action = body?.action || "save";

    if (!isValidSolanaWallet(wallet)) {
      return NextResponse.json(
        {
          ok: false,
          error: "Connect a valid Solana wallet to modify or trigger Telegram alert settings.",
        },
        { status: 401 }
      );
    }

    if (action === "clear_history") {
      const updated = await saveUserAlertConfig(wallet, { history: [] });
      return NextResponse.json({ ok: true, config: updated });
    }

    if (action === "start_verify") {
      const rawUsername = String(body?.username || "").replace(/^@/, "").trim();
      if (!/^[a-zA-Z0-9_]{5,32}$/.test(rawUsername)) {
        return NextResponse.json(
          {
            ok: false,
            error: "Enter a valid Telegram username (5–32 letters, numbers, or underscores).",
          },
          { status: 400 }
        );
      }

      const botUsername = await getTelegramBotUsername();
      if (!botUsername) {
        return NextResponse.json(
          {
            ok: false,
            error: "Official Telegram bot is not configured on the server (missing TELEGRAM_BOT_TOKEN in .env).",
          },
          { status: 400 }
        );
      }

      const code = generateVerificationCode();
      const expiresAt = new Date(Date.now() + 10 * 60_000).toISOString();

      const updated = await saveUserAlertConfig(wallet, {
        telegramUsername: rawUsername,
        telegramVerified: false,
        telegramChatId: "",
        pendingVerificationCode: code,
        pendingVerificationUsername: rawUsername,
        pendingVerificationExpiresAt: expiresAt,
      });

      return NextResponse.json({
        ok: true,
        botUsername,
        verificationCode: code,
        deepLink: `https://t.me/${botUsername}?start=${code}`,
        message: `Open @${botUsername} in Telegram and press Start (sends /start ${code}), then click Confirm Verification.`,
        config: updated,
      });
    }

    if (action === "confirm_verify") {
      const current = await getUserAlertConfig(wallet);
      if (
        !current.pendingVerificationCode ||
        !current.pendingVerificationUsername
      ) {
        return NextResponse.json(
          { ok: false, error: "Start verification first by entering your Telegram @username." },
          { status: 400 }
        );
      }

      if (
        current.pendingVerificationExpiresAt &&
        Date.now() > new Date(current.pendingVerificationExpiresAt).getTime()
      ) {
        return NextResponse.json(
          { ok: false, error: "Verification code expired. Click Verify Username to generate a new code." },
          { status: 400 }
        );
      }

      const check = await verifyTelegramUsernameFromUpdates({
        expectedUsername: current.pendingVerificationUsername,
        code: current.pendingVerificationCode,
      });

      if (!check.ok || !check.chatId) {
        return NextResponse.json({ ok: false, error: check.error }, { status: 400 });
      }

      const updated = await saveUserAlertConfig(wallet, {
        telegramChatId: check.chatId,
        telegramUsername: check.matchedUsername || current.pendingVerificationUsername,
        telegramVerified: true,
        enabled: true,
        pendingVerificationCode: null,
        pendingVerificationUsername: null,
        pendingVerificationExpiresAt: null,
      });

      // Send welcome confirmation directly to their verified Telegram chat
      const botToken = resolveTelegramBotToken();
      await sendTelegramMessage({
        botToken,
        chatId: check.chatId,
        html: [
          `<b>SIGNAL  |  Telegram Connected</b>`,
          `━━━━━━━━━━━━━━━━━━━━`,
          `Your Telegram account is now verified and linked to your Solana wallet.`,
          ``,
          `<b>Account:</b>  <code>@${updated.telegramUsername}</code>`,
          `<b>Wallet:</b>  <code>${wallet.slice(0, 4)}...${wallet.slice(-4)}</code>`,
          `<b>Status:</b>  Alerts Enabled`,
          ``,
          `<i>You will only receive Solana opportunities that match your personal filters in SIGNAL Settings.</i>`,
          `<i>Powered by <a href="https://www.coingecko.com/en/api">CoinGecko API</a></i>`,
        ].join("\n"),
      }).catch(() => {});

      return NextResponse.json({
        ok: true,
        message: `Verified @${updated.telegramUsername} and auto-linked your Telegram Chat ID!`,
        config: updated,
      });
    }

    // Preserve verified chatId & username when saving filter/frequency settings
    const existing = await getUserAlertConfig(wallet);
    const incoming = body?.config || {};
    const config = await saveUserAlertConfig(wallet, {
      ...incoming,
      telegramChatId: existing.telegramChatId,
      telegramUsername: existing.telegramUsername,
      telegramVerified: existing.telegramVerified,
      pendingVerificationCode: existing.pendingVerificationCode,
      pendingVerificationUsername: existing.pendingVerificationUsername,
      pendingVerificationExpiresAt: existing.pendingVerificationExpiresAt,
    });

    if (action === "test") {
      if (!config.telegramVerified || !config.telegramChatId) {
        return NextResponse.json(
          { ok: false, error: "Verify your Telegram @username first before sending a test alert." },
          { status: 400 }
        );
      }

      const botToken = resolveTelegramBotToken();
      const res = await sendTelegramMessage({
        botToken,
        chatId: config.telegramChatId,
        html: [
          `<b>SIGNAL  |  Alert Connection Test</b>`,
          `━━━━━━━━━━━━━━━━━━━━`,
          `Your Telegram alerts are working properly.`,
          ``,
          `<b>Account:</b>  <code>@${config.telegramUsername}</code>`,
          `<b>Wallet:</b>  <code>${wallet.slice(0, 4)}...${wallet.slice(-4)}</code>`,
          ``,
          `<b>Your Active Rules:</b>`,
          `• Minimum AI Rating: <code>${config.minAiScore}/100</code>`,
          `• Minimum Liquidity: <code>$${config.minLiquidityUsd.toLocaleString()}</code>`,
          `• Minimum 24h Volume: <code>$${config.minVolume24hUsd.toLocaleString()}</code>`,
          `• Frequency: <code>Every ${config.frequencyMinutes} min</code>`,
          `• Duplicate Filter: <code>${config.excludeDuplicates ? `Skip repeats for ${config.duplicateWindowHours}h` : "Off"}</code>`,
          ``,
          `<i>You can adjust these filters anytime on the SIGNAL Settings page.</i>`,
          `<i>Powered by <a href="https://www.coingecko.com/en/api">CoinGecko API</a></i>`,
        ].join("\n"),
      });

      if (!res.ok) {
        return NextResponse.json({ ok: false, error: res.error }, { status: 400 });
      }
      return NextResponse.json({ ok: true, message: "Test alert sent to Telegram!", config });
    }

    if (action === "scan_now") {
      if (!config.telegramVerified || !config.telegramChatId) {
        return NextResponse.json(
          { ok: false, error: "Verify your Telegram @username first." },
          { status: 400 }
        );
      }

      const pools: SolanaPoolItem[] = [];
      if (config.sources === "both" || config.sources === "trending") {
        const snap = await getSharedPoolSnapshot("trending").catch(() => null);
        if (snap) pools.push(...snap.pools);
      }
      if (config.sources === "both" || config.sources === "new") {
        const snap = await getSharedPoolSnapshot("new").catch(() => null);
        if (snap) pools.push(...snap.pools);
      }

      const result = await runAlertCheckForConfig({
        config,
        pools,
        feedLabel:
          config.sources === "both"
            ? "Smart Momentum + New Pools"
            : config.sources === "new"
            ? "New Solana Pools"
            : "Smart Momentum",
        ignoreFrequency: true,
      });

      const refreshedConfig = await getUserAlertConfig(wallet);

      if (result.error) {
        return NextResponse.json(
          { ok: false, error: result.error, config: refreshedConfig },
          { status: 400 }
        );
      }

      return NextResponse.json({
        ok: true,
        sentCount: result.sentCount,
        message:
          result.sentCount > 0
            ? `Sent ${result.sentCount} qualifying Solana opportunity alert(s) to @${refreshedConfig.telegramUsername}.`
            : "No new pools matched your current thresholds (or all matches were already sent within your duplicate window).",
        config: refreshedConfig,
      });
    }

    return NextResponse.json({
      ok: true,
      message: "Alert configuration saved.",
      config,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed to save settings" },
      { status: 500 }
    );
  }
}
