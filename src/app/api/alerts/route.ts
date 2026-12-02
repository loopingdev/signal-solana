import { NextRequest, NextResponse } from "next/server";
import {
  getUserAlertConfig,
  saveUserAlertConfig,
} from "@/lib/alertsStore";
import {
  resolveTelegramBotToken,
  runAlertCheckForConfig,
  sendTelegramMessage,
} from "@/lib/telegramAlerts";
import { getSharedPoolSnapshot } from "@/lib/snapshotStore";
import type { SolanaPoolItem } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const wallet = searchParams.get("wallet")?.trim() || "default";

  try {
    const config = await getUserAlertConfig(wallet);
    return NextResponse.json({
      ok: true,
      hasServerBotToken: Boolean(process.env.TELEGRAM_BOT_TOKEN?.trim()),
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
    const wallet = String(body?.wallet || "default").trim() || "default";
    const action = body?.action || "save";

    if (action === "clear_history") {
      const updated = await saveUserAlertConfig(wallet, { history: [] });
      return NextResponse.json({ ok: true, config: updated });
    }

    // Save latest fields first if provided
    const config = body?.config
      ? await saveUserAlertConfig(wallet, body.config)
      : await getUserAlertConfig(wallet);

    if (action === "test") {
      const botToken = resolveTelegramBotToken(config);
      const res = await sendTelegramMessage({
        botToken,
        chatId: config.telegramChatId,
        html: [
          `<b>SIGNAL — Telegram Alerts Connected</b>`,
          `Your Solana AI opportunity scanner is linked.`,
          `Min AI Score: <b>${config.minAiScore}/100</b> | Min Liquidity: <b>$${config.minLiquidityUsd.toLocaleString()}</b>`,
          `Frequency: <b>Every ${config.frequencyMinutes}m</b> | Dedup: <b>${config.excludeDuplicates ? `${config.duplicateWindowHours}h` : "Off"}</b>`,
        ].join("\n"),
      });

      if (!res.ok) {
        return NextResponse.json({ ok: false, error: res.error }, { status: 400 });
      }
      return NextResponse.json({ ok: true, message: "Test alert sent to Telegram!", config });
    }

    if (action === "scan_now") {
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
            ? `Sent ${result.sentCount} qualifying Solana opportunity alert(s) to Telegram.`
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
