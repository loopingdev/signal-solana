"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useWallet } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import {
  Bell,
  Check,
  Clock,
  Cpu,
  Lock,
  Play,
  Save,
  Send,
  ShieldCheck,
  Trash2,
  Wallet,
} from "lucide-react";
import type { UserAlertConfig } from "@/lib/alertsStore";
import { formatUsd, shortAddress } from "@/lib/format";
import { buildTokenPath } from "@/lib/slug";
import { TelegramIcon } from "./BrandIcons";

export function SettingsPage() {
  const { publicKey, connected } = useWallet();
  const { setVisible } = useWalletModal();
  const walletAddress = connected && publicKey ? publicKey.toBase58() : "";
  const isLocked = !walletAddress;

  const [config, setConfig] = useState<UserAlertConfig | null>(null);
  const [hasServerBotToken, setHasServerBotToken] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setNotice(null);

    fetch(`/api/alerts?wallet=${encodeURIComponent(walletAddress)}`)
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        if (data.ok && data.config) {
          setConfig(data.config);
          setHasServerBotToken(Boolean(data.hasServerBotToken));
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [walletAddress]);

  const updateField = <K extends keyof UserAlertConfig>(
    key: K,
    value: UserAlertConfig[K]
  ) => {
    setConfig((prev) => (prev ? { ...prev, [key]: value } : prev));
  };

  const runAction = async (
    action: "save" | "test" | "scan_now" | "clear_history"
  ) => {
    if (!config || isLocked) {
      setNotice({
        type: "err",
        text: "Connect your Solana wallet first to save or test Telegram alert settings.",
      });
      return;
    }
    setNotice(null);
    if (action === "save") setSaving(true);
    if (action === "test") setTesting(true);
    if (action === "scan_now") setScanning(true);

    try {
      const res = await fetch("/api/alerts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          wallet: walletAddress,
          action,
          config,
        }),
      });
      const data = await res.json();
      if (!data.ok) {
        setNotice({ type: "err", text: data.error || "Action failed." });
      } else {
        if (data.config) setConfig(data.config);
        setNotice({
          type: "ok",
          text:
            data.message ||
            (action === "clear_history"
              ? "Duplicate alert history cleared."
              : "Settings saved."),
        });
      }
    } catch (err) {
      setNotice({
        type: "err",
        text: err instanceof Error ? err.message : "Network error",
      });
    } finally {
      setSaving(false);
      setTesting(false);
      setScanning(false);
    }
  };

  if (loading || !config) {
    return (
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-4 px-4 py-6 sm:px-6">
        <div className="h-20 animate-pulse rounded-lg bg-zinc-900" />
        <div className="h-64 animate-pulse rounded-lg bg-zinc-900" />
        <div className="h-64 animate-pulse rounded-lg bg-zinc-900" />
      </main>
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-4 px-4 py-6 sm:px-6">
      {/* Header & Master Toggle */}
      <section className="surface-card flex flex-wrap items-center justify-between gap-4 rounded-lg p-5">
        <div>
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-emerald-400" />
            <h1 className="text-lg font-semibold tracking-tight text-white">
              Telegram AI Alert Settings
            </h1>
          </div>
          <p className="mt-1 text-xs text-zinc-400">
            Receive automated Telegram alerts whenever SIGNAL&apos;s AI scanner evaluates a qualifying Solana opportunity.
          </p>
          <div className="mt-2 font-mono text-[10px] text-zinc-500">
            Active Wallet:{" "}
            <span className="text-zinc-300">
              {isLocked ? "Not Connected (Read-Only)" : shortAddress(walletAddress)}
            </span>
          </div>
        </div>

        <label
          className={`inline-flex items-center gap-2.5 rounded-md border border-zinc-800 bg-[#0C0E13] px-3.5 py-2 ${
            isLocked ? "cursor-not-allowed opacity-50" : "cursor-pointer"
          }`}
        >
          <input
            type="checkbox"
            disabled={isLocked}
            checked={config.enabled}
            onChange={(e) => updateField("enabled", e.target.checked)}
            className="h-4 w-4 accent-emerald-500"
          />
          <span className="font-mono text-xs font-semibold text-zinc-100">
            {config.enabled ? "Alerts Enabled" : "Alerts Paused"}
          </span>
        </label>
      </section>

      {isLocked && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 shrink-0 text-amber-400" />
            <span>
              Connect your Solana wallet to configure, save, and receive private Telegram alerts tied to your wallet.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setVisible(true)}
            className="inline-flex items-center gap-1.5 rounded bg-zinc-100 px-3 py-1.5 font-mono text-[11px] font-semibold text-zinc-950 transition-colors hover:bg-white"
          >
            <Wallet className="h-3.5 w-3.5" />
            Connect Wallet
          </button>
        </div>
      )}

      {notice && (
        <div
          className={`rounded-md border px-4 py-2.5 font-mono text-xs ${
            notice.type === "ok"
              ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-300"
              : "border-rose-500/35 bg-rose-500/10 text-rose-300"
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* 1. Telegram Delivery */}
      <section className="surface-card rounded-lg p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 pb-3">
          <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-200">
            <TelegramIcon className="h-4 w-4 text-sky-400" />
            Telegram Destination
          </h2>
          {hasServerBotToken && (
            <span className="inline-flex items-center gap-1 rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] text-emerald-300">
              <ShieldCheck className="h-3 w-3" />
              Server Bot Active
            </span>
          )}
        </div>

        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label className="block font-mono text-[10px] uppercase tracking-wider text-zinc-400">
              Telegram Chat ID (Required)
            </label>
            <input
              type="text"
              disabled={isLocked}
              value={config.telegramChatId}
              onChange={(e) => updateField("telegramChatId", e.target.value)}
              placeholder="e.g. 123456789 or -1001234567890"
              className="mt-1.5 w-full rounded border border-zinc-800 bg-[#0C0E13] px-3 py-2 font-mono text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-zinc-600 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
            />
            <p className="mt-1 text-[11px] text-zinc-500">
              Message <span className="font-mono text-zinc-300">@userinfobot</span> on Telegram to get your Chat ID, and start the official SIGNAL bot first.
            </p>
          </div>

          <button
            type="button"
            disabled={isLocked || testing || !config.telegramChatId.trim()}
            onClick={() => void runAction("test")}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded border border-zinc-700 bg-[#0C0E13] px-3.5 py-2 font-mono text-[11px] font-medium text-zinc-200 transition-colors hover:border-zinc-500 hover:text-white disabled:cursor-not-allowed disabled:opacity-45 sm:mb-5"
          >
            <Send className="h-3.5 w-3.5 text-sky-400" />
            {testing ? "Sending Test..." : "Send Test Message"}
          </button>
        </div>
      </section>

      {/* 2. AI & Opportunity Filters */}
      <section className="surface-card rounded-lg p-5">
        <div className="border-b border-zinc-800 pb-3">
          <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-200">
            <Cpu className="h-4 w-4 text-emerald-400" />
            AI Evaluation &amp; Opportunity Filters
          </h2>
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {/* Feed Sources */}
          <div>
            <label className="block font-mono text-[10px] uppercase tracking-wider text-zinc-400">
              Scanner Feeds
            </label>
            <select
              value={config.sources}
              onChange={(e) =>
                updateField("sources", e.target.value as UserAlertConfig["sources"])
              }
              className="mt-1.5 w-full rounded border border-zinc-800 bg-[#0C0E13] px-3 py-2 font-mono text-xs text-zinc-100 focus:border-zinc-600 focus:outline-none"
            >
              <option value="both">Both (Smart Momentum + New Pools)</option>
              <option value="trending">Smart Momentum Only</option>
              <option value="new">New Solana Pools Only</option>
            </select>
          </div>

          {/* Min AI Score */}
          <div>
            <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-zinc-400">
              <span>Min AI / Signal Score</span>
              <span className="font-bold text-emerald-400">{config.minAiScore}/100</span>
            </div>
            <input
              type="range"
              min={50}
              max={95}
              step={1}
              value={config.minAiScore}
              onChange={(e) => updateField("minAiScore", Number(e.target.value))}
              className="mt-3 w-full accent-emerald-500"
            />
          </div>

          {/* Min Buy Flow */}
          <div>
            <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-zinc-400">
              <span>Min 24h Buy Flow</span>
              <span className="font-bold text-zinc-100">{config.minBuyRatioPct}%</span>
            </div>
            <input
              type="range"
              min={40}
              max={80}
              step={1}
              value={config.minBuyRatioPct}
              onChange={(e) => updateField("minBuyRatioPct", Number(e.target.value))}
              className="mt-3 w-full accent-emerald-500"
            />
          </div>

          {/* Min Liquidity */}
          <div>
            <label className="block font-mono text-[10px] uppercase tracking-wider text-zinc-400">
              Min Pool Liquidity (USD)
            </label>
            <select
              value={config.minLiquidityUsd}
              onChange={(e) => updateField("minLiquidityUsd", Number(e.target.value))}
              className="mt-1.5 w-full rounded border border-zinc-800 bg-[#0C0E13] px-3 py-2 font-mono text-xs text-zinc-100 focus:border-zinc-600 focus:outline-none"
            >
              <option value={10000}>$10,000+</option>
              <option value={25000}>$25,000+</option>
              <option value={50000}>$50,000+</option>
              <option value={100000}>$100,000+</option>
              <option value={250000}>$250,000+</option>
              <option value={500000}>$500,000+</option>
            </select>
          </div>

          {/* Min 24h Volume */}
          <div>
            <label className="block font-mono text-[10px] uppercase tracking-wider text-zinc-400">
              Min 24h Volume (USD)
            </label>
            <select
              value={config.minVolume24hUsd}
              onChange={(e) => updateField("minVolume24hUsd", Number(e.target.value))}
              className="mt-1.5 w-full rounded border border-zinc-800 bg-[#0C0E13] px-3 py-2 font-mono text-xs text-zinc-100 focus:border-zinc-600 focus:outline-none"
            >
              <option value={25000}>$25,000+</option>
              <option value={50000}>$50,000+</option>
              <option value={100000}>$100,000+</option>
              <option value={250000}>$250,000+</option>
              <option value={500000}>$500,000+</option>
              <option value={1000000}>$1,000,000+</option>
            </select>
          </div>
        </div>
      </section>

      {/* 3. Frequency & Deduplication */}
      <section className="surface-card rounded-lg p-5">
        <div className="border-b border-zinc-800 pb-3">
          <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-200">
            <Clock className="h-4 w-4 text-zinc-400" />
            Frequency &amp; Duplicate Control
          </h2>
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="block font-mono text-[10px] uppercase tracking-wider text-zinc-400">
              Notification Frequency
            </label>
            <select
              value={config.frequencyMinutes}
              onChange={(e) => updateField("frequencyMinutes", Number(e.target.value))}
              className="mt-1.5 w-full rounded border border-zinc-800 bg-[#0C0E13] px-3 py-2 font-mono text-xs text-zinc-100 focus:border-zinc-600 focus:outline-none"
            >
              <option value={5}>Every 5 minutes</option>
              <option value={15}>Every 15 minutes</option>
              <option value={30}>Every 30 minutes</option>
              <option value={60}>Every 1 hour</option>
              <option value={240}>Every 4 hours</option>
            </select>
          </div>

          <div>
            <label className="block font-mono text-[10px] uppercase tracking-wider text-zinc-400">
              Max Coins Per Alert
            </label>
            <select
              value={config.maxAlertsPerRun}
              onChange={(e) => updateField("maxAlertsPerRun", Number(e.target.value))}
              className="mt-1.5 w-full rounded border border-zinc-800 bg-[#0C0E13] px-3 py-2 font-mono text-xs text-zinc-100 focus:border-zinc-600 focus:outline-none"
            >
              <option value={1}>Top 1 opportunity</option>
              <option value={3}>Top 3 opportunities</option>
              <option value={5}>Top 5 opportunities</option>
            </select>
          </div>

          <div>
            <label className="block font-mono text-[10px] uppercase tracking-wider text-zinc-400">
              Exclude Duplicates
            </label>
            <label className="mt-1.5 flex cursor-pointer items-center gap-2 rounded border border-zinc-800 bg-[#0C0E13] px-3 py-2 font-mono text-xs text-zinc-200">
              <input
                type="checkbox"
                checked={config.excludeDuplicates}
                onChange={(e) => updateField("excludeDuplicates", e.target.checked)}
                className="h-3.5 w-3.5 accent-emerald-500"
              />
              <span>{config.excludeDuplicates ? "Enabled" : "Disabled"}</span>
            </label>
          </div>

          <div>
            <label className="block font-mono text-[10px] uppercase tracking-wider text-zinc-400">
              Duplicate Cooldown
            </label>
            <select
              disabled={!config.excludeDuplicates}
              value={config.duplicateWindowHours}
              onChange={(e) =>
                updateField("duplicateWindowHours", Number(e.target.value))
              }
              className="mt-1.5 w-full rounded border border-zinc-800 bg-[#0C0E13] px-3 py-2 font-mono text-xs text-zinc-100 focus:border-zinc-600 focus:outline-none disabled:opacity-45"
            >
              <option value={6}>6 hours</option>
              <option value={12}>12 hours</option>
              <option value={24}>24 hours</option>
              <option value={72}>72 hours</option>
            </select>
          </div>
        </div>

        {/* Save & Scan Actions */}
        <div className="mt-5 flex flex-wrap items-center justify-end gap-2.5 border-t border-zinc-800 pt-4">
          <button
            type="button"
            disabled={isLocked || scanning || !config.telegramChatId.trim()}
            onClick={() => void runAction("scan_now")}
            className="inline-flex items-center gap-1.5 rounded border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 font-mono text-xs font-semibold text-emerald-300 transition-colors hover:bg-emerald-500/20 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Play className="h-3.5 w-3.5" />
            {scanning ? "Scanning..." : "Scan & Notify Now"}
          </button>

          <button
            type="button"
            disabled={isLocked || saving}
            onClick={() => void runAction("save")}
            className="inline-flex items-center gap-1.5 rounded bg-zinc-100 px-4 py-2 font-mono text-xs font-semibold text-zinc-950 transition-colors hover:bg-white disabled:cursor-not-allowed disabled:opacity-45"
          >
            {saving ? (
              <Check className="h-3.5 w-3.5" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            {saving ? "Saving..." : "Save Configuration"}
          </button>
        </div>
      </section>

      {/* 4. Sent Alert History (Anti-Duplicate Log) */}
      <section className="surface-card rounded-lg p-5">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
          <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-zinc-300">
            Sent Alerts History ({config.history.length})
          </h2>
          {config.history.length > 0 && (
            <button
              type="button"
              onClick={() => void runAction("clear_history")}
              className="inline-flex items-center gap-1 rounded border border-zinc-800 bg-[#0C0E13] px-2.5 py-1 font-mono text-[10px] text-zinc-400 transition-colors hover:border-rose-500/40 hover:text-rose-300"
            >
              <Trash2 className="h-3 w-3" />
              Clear Duplicate History
            </button>
          )}
        </div>

        {config.history.length === 0 ? (
          <p className="py-6 text-center font-mono text-xs text-zinc-500">
            No Telegram alerts dispatched yet. Configure your Chat ID and click Scan &amp; Notify Now to test.
          </p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left font-mono text-[11px] tabular">
              <thead className="text-[10px] uppercase tracking-wider text-zinc-500">
                <tr className="border-b border-zinc-800">
                  <th className="pb-2">Token</th>
                  <th className="pb-2 text-right">AI Score</th>
                  <th className="pb-2 text-right">Price at Alert</th>
                  <th className="pb-2 text-right">Sent At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/70">
                {config.history.slice(0, 20).map((entry, idx) => (
                  <tr key={`${entry.tokenAddress}-${idx}`}>
                    <td className="py-2">
                      <Link
                        href={`${buildTokenPath(entry.tokenSymbol, entry.tokenAddress)}?pool=${encodeURIComponent(entry.poolAddress)}`}
                        className="font-semibold text-zinc-100 hover:text-emerald-400 hover:underline"
                      >
                        {entry.tokenSymbol}
                      </Link>
                      <span className="ml-2 text-[10px] text-zinc-500">
                        {shortAddress(entry.tokenAddress)}
                      </span>
                    </td>
                    <td className="py-2 text-right font-semibold text-emerald-400">
                      {entry.score}/100
                    </td>
                    <td className="py-2 text-right text-zinc-300">
                      {formatUsd(entry.priceUsd)}
                    </td>
                    <td className="py-2 text-right text-zinc-500">
                      {new Date(entry.sentAt).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
