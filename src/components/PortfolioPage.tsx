"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useWallet } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Check,
  Copy,
  History,
  PieChart,
  RefreshCw,
  Search,
  Wallet,
} from "lucide-react";
import type { WalletPortfolioData } from "@/lib/walletPortfolio";
import { formatPct, formatUsd, shortAddress } from "@/lib/format";
import { buildTokenPath } from "@/lib/slug";
import { CoinGeckoAttribution } from "./CoinGeckoAttribution";
import { SolscanIcon } from "./BrandIcons";

const ALLOCATION_COLORS = [
  "#10B981",
  "#38BDF8",
  "#818CF8",
  "#F59E0B",
  "#EC4899",
  "#71717A",
];

function formatQty(qty: number): string {
  const abs = Math.abs(qty);
  if (abs >= 1e9) return `${(qty / 1e9).toFixed(2)}B`;
  if (abs >= 1e6) return `${(qty / 1e6).toFixed(2)}M`;
  if (abs >= 1e3) return `${(qty / 1e3).toFixed(2)}K`;
  if (abs >= 1) return qty.toFixed(3).replace(/\.?0+$/, "");
  return qty.toFixed(6).replace(/\.?0+$/, "");
}

function formatBlockTimeAgo(blockTime: number | null): string {
  if (!blockTime) return "—";
  const diffSec = Math.max(0, Math.floor(Date.now() / 1000 - blockTime));
  if (diffSec < 60) return `${diffSec}s ago`;
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export function PortfolioPage() {
  const { publicKey, connected } = useWallet();
  const { setVisible } = useWalletModal();

  const connectedAddr = connected && publicKey ? publicKey.toBase58() : "";
  const [activeAddress, setActiveAddress] = useState("");
  const [addressInput, setAddressInput] = useState("");
  const [portfolio, setPortfolio] = useState<WalletPortfolioData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"holdings" | "history">("holdings");
  const [holdingsPage, setHoldingsPage] = useState(1);
  const [txPage, setTxPage] = useState(1);
  const [copied, setCopied] = useState(false);

  const loadPortfolio = useCallback(async (addr: string) => {
    const clean = addr.trim();
    if (!clean) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/wallet/${encodeURIComponent(clean)}`);
      const data = await res.json();
      if (!data.ok) {
        setError(data.error || "Failed to load wallet portfolio");
        setPortfolio(null);
        return;
      }
      setPortfolio(data.portfolio);
      setHoldingsPage(1);
      setTxPage(1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error");
      setPortfolio(null);
    } finally {
      setLoading(false);
    }
  }, []);

  // Automatically load connected wallet when connected
  useEffect(() => {
    if (connectedAddr && !activeAddress) {
      setActiveAddress(connectedAddr);
      setAddressInput(connectedAddr);
      void loadPortfolio(connectedAddr);
    }
  }, [connectedAddr, activeAddress, loadPortfolio]);

  const handleInspectSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = addressInput.trim();
    if (!clean) return;
    setActiveAddress(clean);
    void loadPortfolio(clean);
  };

  const handleCopy = () => {
    if (!activeAddress) return;
    navigator.clipboard.writeText(activeAddress);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const PAGE_SIZE = 10;
  const holdings = portfolio?.holdings ?? [];
  const transactions = portfolio?.transactions ?? [];
  const totalHoldingsPages = Math.max(1, Math.ceil(holdings.length / PAGE_SIZE));
  const pagedHoldings = holdings.slice(
    (holdingsPage - 1) * PAGE_SIZE,
    holdingsPage * PAGE_SIZE
  );
  const totalTxPages = Math.max(1, Math.ceil(transactions.length / PAGE_SIZE));
  const pagedTxs = transactions.slice((txPage - 1) * PAGE_SIZE, txPage * PAGE_SIZE);

  return (
    <main className="flex w-full flex-1 flex-col gap-3.5 px-3 py-3.5 sm:px-5 sm:py-4">
      {/* Top Bar: Wallet Lookup + Connected Switch */}
      <section className="surface-card rounded-lg p-4 sm:p-5">
        <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
          <div>
            <div className="flex items-center gap-2">
              <PieChart className="h-4 w-4 text-emerald-400" />
              <h1 className="text-lg font-semibold tracking-tight text-white">
                Solana Wallet Portfolio &amp; History
              </h1>
            </div>
            <p className="mt-1 text-xs text-zinc-400">
              Live SPL &amp; Token-2022 holdings, USD net worth, 24h P&amp;L, and onchain transaction history enriched with CoinGecko pricing.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {connectedAddr && activeAddress !== connectedAddr && (
              <button
                type="button"
                onClick={() => {
                  setActiveAddress(connectedAddr);
                  setAddressInput(connectedAddr);
                  void loadPortfolio(connectedAddr);
                }}
                className="inline-flex items-center gap-1.5 rounded border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 font-mono text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/20"
              >
                <Wallet className="h-3.5 w-3.5" />
                My Wallet
              </button>
            )}
            {!connectedAddr && (
              <button
                type="button"
                onClick={() => setVisible(true)}
                className="inline-flex items-center gap-1.5 rounded bg-zinc-100 px-3 py-1.5 font-mono text-[11px] font-semibold text-zinc-950 hover:bg-white"
              >
                <Wallet className="h-3.5 w-3.5" />
                Connect Wallet
              </button>
            )}
          </div>
        </div>

        {/* Inspect Any Solana Wallet Address */}
        <form
          onSubmit={handleInspectSubmit}
          className="mt-4 flex flex-col gap-2 sm:flex-row"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              value={addressInput}
              onChange={(e) => setAddressInput(e.target.value)}
              placeholder="Paste any Solana wallet address to inspect holdings & history..."
              className="w-full rounded border border-zinc-800 bg-[#0C0E13] py-2 pr-3 pl-9 font-mono text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-zinc-600 focus:outline-none"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={loading || !addressInput.trim()}
              className="flex-1 rounded bg-zinc-100 px-4 py-2 font-mono text-xs font-semibold text-zinc-950 transition-colors hover:bg-white disabled:opacity-45 sm:flex-none"
            >
              {loading ? "Loading..." : "Inspect Wallet"}
            </button>
            {activeAddress && (
              <button
                type="button"
                disabled={loading}
                onClick={() => void loadPortfolio(activeAddress)}
                title="Refresh wallet portfolio"
                className="inline-flex items-center justify-center rounded border border-zinc-800 bg-[#0C0E13] px-3 py-2 text-zinc-300 transition-colors hover:border-zinc-600 hover:text-white disabled:opacity-45"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              </button>
            )}
          </div>
        </form>
      </section>

      {error && (
        <div className="rounded-md border border-rose-500/35 bg-rose-500/10 px-4 py-3 font-mono text-xs text-rose-300">
          {error}
        </div>
      )}

      {/* Empty State */}
      {!activeAddress && !loading && (
        <section className="surface-card flex flex-col items-center justify-center rounded-lg px-6 py-14 text-center">
          <Wallet className="h-8 w-8 text-zinc-500" />
          <h2 className="mt-3 text-base font-semibold text-white">
            Connect Your Wallet or Paste Any Solana Address
          </h2>
          <p className="mt-1.5 max-w-md text-xs text-zinc-400">
            View real-time SOL &amp; SPL token valuations powered by CoinGecko API, portfolio allocation, and parsed onchain swap/transfer history.
          </p>
          <button
            type="button"
            onClick={() => setVisible(true)}
            className="mt-4 inline-flex items-center gap-1.5 rounded bg-zinc-100 px-4 py-2 font-mono text-xs font-semibold text-zinc-950 hover:bg-white"
          >
            <Wallet className="h-3.5 w-3.5" />
            Connect Solana Wallet
          </button>
        </section>
      )}

      {/* Loading Skeleton */}
      {loading && !portfolio && (
        <div className="space-y-3">
          <div className="h-32 animate-pulse rounded-lg bg-zinc-900" />
          <div className="h-72 animate-pulse rounded-lg bg-zinc-900" />
        </div>
      )}

      {/* Portfolio Summary & Allocation */}
      {portfolio && (
        <>
          <section className="surface-card rounded-lg p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 pb-3">
              <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 rounded border border-zinc-800 bg-[#0C0E13] px-2.5 py-1 text-zinc-200 hover:border-zinc-600"
                >
                  <span>{shortAddress(portfolio.address)}</span>
                  {copied ? (
                    <Check className="h-3 w-3 text-emerald-400" />
                  ) : (
                    <Copy className="h-3 w-3 text-zinc-500" />
                  )}
                </button>
                <a
                  href={`https://solscan.io/account/${portfolio.address}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded border border-zinc-800 bg-[#0C0E13] px-2.5 py-1 text-zinc-300 hover:border-zinc-600 hover:text-white"
                >
                  <SolscanIcon className="h-3.5 w-3.5" />
                  Solscan
                </a>
              </div>
              <CoinGeckoAttribution variant="price" />
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
              <div className="rounded border border-zinc-800 bg-[#0C0E13] p-3">
                <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                  Total Portfolio
                </div>
                <div className="mt-1 font-mono text-lg font-bold tabular text-white sm:text-xl">
                  {formatUsd(portfolio.totalValueUsd)}
                </div>
                <div className="font-mono text-[10px] text-zinc-500">
                  Live USD value
                </div>
              </div>

              <div className="rounded border border-zinc-800 bg-[#0C0E13] p-3">
                <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                  Highest Balance
                </div>
                <div className="mt-1 font-mono text-lg font-bold tabular text-emerald-300 sm:text-xl">
                  {formatUsd(portfolio.highestBalanceUsd)}
                </div>
                <div
                  className={`font-mono text-[10px] tabular ${
                    portfolio.highestBalanceDeltaPct >= -0.5
                      ? "text-emerald-400"
                      : "text-amber-400"
                  }`}
                >
                  {portfolio.highestBalanceDeltaPct >= -0.5
                    ? "At Highest"
                    : `${formatPct(portfolio.highestBalanceDeltaPct)} from high`}
                </div>
              </div>

              <div className="rounded border border-zinc-800 bg-[#0C0E13] p-3">
                <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                  Est. 24h P&amp;L
                </div>
                <div
                  className={`mt-1 font-mono text-lg font-bold tabular sm:text-xl ${
                    portfolio.change24hUsd >= 0 ? "text-emerald-400" : "text-rose-400"
                  }`}
                >
                  {portfolio.change24hUsd >= 0 ? "+" : ""}
                  {formatUsd(portfolio.change24hUsd)}
                </div>
                <div
                  className={`font-mono text-[10px] tabular ${
                    portfolio.change24hPct >= 0 ? "text-emerald-400" : "text-rose-400"
                  }`}
                >
                  {formatPct(portfolio.change24hPct)}
                </div>
              </div>

              <div className="rounded border border-zinc-800 bg-[#0C0E13] p-3">
                <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                  Swap Volume
                </div>
                <div className="mt-1 font-mono text-lg font-bold tabular text-white sm:text-xl">
                  {formatUsd(portfolio.totalSwapVolumeUsd)}
                </div>
                <div className="font-mono text-[10px] tabular text-zinc-400">
                  {portfolio.swapCount}{" "}
                  {portfolio.swapSource === "coingecko" ? "all-time" : "recent"}{" "}
                  {portfolio.swapCount === 1 ? "swap" : "swaps"}
                </div>
              </div>

              <div className="rounded border border-zinc-800 bg-[#0C0E13] p-3">
                <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                  Native SOL
                </div>
                <div className="mt-1 font-mono text-lg font-semibold tabular text-white">
                  {formatQty(portfolio.solBalance)} SOL
                </div>
                <div className="font-mono text-[10px] tabular text-zinc-400">
                  {formatUsd(portfolio.solBalance * portfolio.solPriceUsd)}
                </div>
              </div>

              <div className="rounded border border-zinc-800 bg-[#0C0E13] p-3">
                <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                  Assets &amp; Txs
                </div>
                <div className="mt-1 font-mono text-lg font-semibold tabular text-white">
                  {portfolio.holdingsCount} Tokens
                </div>
                <div className="font-mono text-[10px] tabular text-zinc-400">
                  {portfolio.transactions.length} Recent Txs
                </div>
              </div>
            </div>

            {/* Portfolio Allocation Bar */}
            {holdings.length > 0 && portfolio.totalValueUsd > 0 && (
              <div className="mt-4">
                <div className="mb-1.5 flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                  <span>Top Holdings Allocation</span>
                </div>
                <div className="flex h-2.5 w-full overflow-hidden rounded-xs bg-zinc-800">
                  {holdings.slice(0, 6).map((h, i) => (
                    <div
                      key={h.mint}
                      title={`${h.symbol}: ${h.allocationPct}%`}
                      style={{
                        width: `${Math.max(1, h.allocationPct)}%`,
                        backgroundColor: ALLOCATION_COLORS[i % ALLOCATION_COLORS.length],
                      }}
                    />
                  ))}
                </div>
                <div className="mt-2 flex flex-wrap gap-3 font-mono text-[10px] text-zinc-300">
                  {holdings.slice(0, 6).map((h, i) => (
                    <span key={h.mint} className="inline-flex items-center gap-1.5">
                      <span
                        className="h-2 w-2 rounded-xs"
                        style={{
                          backgroundColor: ALLOCATION_COLORS[i % ALLOCATION_COLORS.length],
                        }}
                      />
                      <span>{h.symbol}</span>
                      <span className="text-zinc-500">{h.allocationPct}%</span>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Tabbed Holdings & Transaction History */}
          <section className="surface-card rounded-lg">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 px-4 py-2.5">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setActiveTab("holdings")}
                  className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 font-mono text-[11px] font-semibold transition-colors ${
                    activeTab === "holdings"
                      ? "bg-zinc-100 text-zinc-950"
                      : "text-zinc-400 hover:bg-zinc-900 hover:text-white"
                  }`}
                >
                  <PieChart className="h-3.5 w-3.5" />
                  Holdings ({holdings.length})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("history")}
                  className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 font-mono text-[11px] font-semibold transition-colors ${
                    activeTab === "history"
                      ? "bg-zinc-100 text-zinc-950"
                      : "text-zinc-400 hover:bg-zinc-900 hover:text-white"
                  }`}
                >
                  <History className="h-3.5 w-3.5" />
                  Transaction History ({transactions.length})
                </button>
              </div>
              <CoinGeckoAttribution variant="data" />
            </div>

            <div className="p-3 sm:p-4">
              {activeTab === "holdings" ? (
                holdings.length === 0 ? (
                  <p className="py-8 text-center font-mono text-xs text-zinc-500">
                    No SOL or SPL token balances found in this wallet.
                  </p>
                ) : (
                  <>
                    {/* Mobile Holdings Cards */}
                    <div className="divide-y divide-zinc-800/70 sm:hidden">
                      {pagedHoldings.map((h) => (
                        <Link
                          key={h.mint}
                          href={buildTokenPath(h.name || h.symbol, h.mint)}
                          className="flex items-center justify-between gap-3 py-3"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            {h.image ? (
                              <img
                                src={h.image}
                                alt={h.symbol}
                                className="h-8 w-8 shrink-0 rounded-full border border-zinc-800 bg-zinc-950 object-cover"
                              />
                            ) : (
                              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-zinc-800 bg-zinc-950 font-mono text-[10px] font-bold text-zinc-300">
                                {h.symbol.slice(0, 3)}
                              </span>
                            )}
                            <div className="min-w-0">
                              <div className="truncate font-mono text-xs font-semibold text-white">
                                {h.symbol}
                                <span className="ml-1.5 text-[10px] font-normal text-zinc-500">
                                  {h.allocationPct}%
                                </span>
                              </div>
                              <div className="truncate font-mono text-[10px] text-zinc-400">
                                {formatQty(h.balance)} @ {formatUsd(h.priceUsd)}
                              </div>
                            </div>
                          </div>
                          <div className="shrink-0 text-right font-mono tabular">
                            <div className="text-xs font-semibold text-white">
                              {formatUsd(h.valueUsd)}
                            </div>
                            <div
                              className={`text-[10px] ${
                                (h.change24h ?? 0) >= 0
                                  ? "text-emerald-400"
                                  : "text-rose-400"
                              }`}
                            >
                              {formatPct(h.change24h)}
                            </div>
                          </div>
                        </Link>
                      ))}
                    </div>

                    {/* Desktop Holdings Table */}
                    <div className="hidden overflow-x-auto sm:block">
                      <table className="w-full text-left font-mono text-[11px] tabular">
                        <thead className="text-[10px] uppercase tracking-wider text-zinc-500">
                          <tr className="border-b border-zinc-800">
                            <th className="pb-2">Token</th>
                            <th className="pb-2 text-right">Balance</th>
                            <th className="pb-2 text-right">Price</th>
                            <th className="pb-2 text-right">24h</th>
                            <th className="pb-2 text-right">Value (USD)</th>
                            <th className="pb-2 text-right">Allocation</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-800/70">
                          {pagedHoldings.map((h) => (
                            <tr key={h.mint} className="hover:bg-zinc-900/50">
                              <td className="py-2.5">
                                <Link
                                  href={buildTokenPath(h.name || h.symbol, h.mint)}
                                  className="flex items-center gap-2.5 hover:text-emerald-400"
                                >
                                  {h.image ? (
                                    <img
                                      src={h.image}
                                      alt={h.symbol}
                                      className="h-6 w-6 rounded-full border border-zinc-800 bg-zinc-950 object-cover"
                                    />
                                  ) : (
                                    <span className="flex h-6 w-6 items-center justify-center rounded-full border border-zinc-800 bg-zinc-950 text-[9px] font-bold text-zinc-300">
                                      {h.symbol.slice(0, 3)}
                                    </span>
                                  )}
                                  <div>
                                    <div className="font-semibold text-zinc-100">
                                      {h.symbol}
                                    </div>
                                    <div className="text-[10px] text-zinc-500">
                                      {h.name}
                                    </div>
                                  </div>
                                </Link>
                              </td>
                              <td className="py-2.5 text-right text-zinc-200">
                                {formatQty(h.balance)}
                              </td>
                              <td className="py-2.5 text-right text-zinc-300">
                                {formatUsd(h.priceUsd)}
                              </td>
                              <td
                                className={`py-2.5 text-right font-semibold ${
                                  (h.change24h ?? 0) >= 0
                                    ? "text-emerald-400"
                                    : "text-rose-400"
                                }`}
                              >
                                {formatPct(h.change24h)}
                              </td>
                              <td className="py-2.5 text-right font-semibold text-white">
                                {formatUsd(h.valueUsd)}
                              </td>
                              <td className="py-2.5 text-right text-zinc-400">
                                {h.allocationPct}%
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {holdings.length > PAGE_SIZE && (
                      <Pager
                        page={holdingsPage}
                        totalPages={totalHoldingsPages}
                        total={holdings.length}
                        pageSize={PAGE_SIZE}
                        onChange={setHoldingsPage}
                      />
                    )}
                  </>
                )
              ) : transactions.length === 0 ? (
                <p className="py-8 text-center font-mono text-xs text-zinc-500">
                  No recent transactions found on Solana mainnet for this wallet.
                </p>
              ) : (
                <>
                  <div className="divide-y divide-zinc-800/70">
                    {pagedTxs.map((tx) => (
                      <div
                        key={tx.signature}
                        className="flex flex-col justify-between gap-2 py-3 sm:flex-row sm:items-center"
                      >
                        <div className="flex items-start gap-2.5">
                          <span
                            className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded border ${
                              tx.action === "Swap"
                                ? "border-sky-500/35 bg-sky-500/10 text-sky-400"
                                : tx.action === "Receive"
                                ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-400"
                                : tx.action === "Send"
                                ? "border-rose-500/35 bg-rose-500/10 text-rose-400"
                                : "border-zinc-700 bg-zinc-900 text-zinc-400"
                            }`}
                          >
                            {tx.action === "Swap" ? (
                              <ArrowLeftRight className="h-3.5 w-3.5" />
                            ) : tx.action === "Receive" ? (
                              <ArrowDownLeft className="h-3.5 w-3.5" />
                            ) : (
                              <ArrowUpRight className="h-3.5 w-3.5" />
                            )}
                          </span>

                          <div className="min-w-0 font-mono">
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <span className="font-semibold text-zinc-100">
                                {tx.action}
                              </span>
                              {tx.dexVenue && (
                                <span className="rounded border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 text-[9px] font-medium text-zinc-300">
                                  {tx.dexVenue}
                                </span>
                              )}
                              <span
                                className={`rounded px-1.5 py-0.5 text-[9px] font-semibold uppercase ${
                                  tx.status === "success"
                                    ? "bg-emerald-500/15 text-emerald-400"
                                    : "bg-rose-500/15 text-rose-400"
                                }`}
                              >
                                {tx.status}
                              </span>
                              <span className="text-[10px] text-zinc-500">
                                {formatBlockTimeAgo(tx.blockTime)}
                              </span>
                            </div>

                            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[10px] text-zinc-500">
                              <a
                                href={`https://solscan.io/tx/${tx.signature}`}
                                target="_blank"
                                rel="noreferrer"
                                className="text-zinc-300 hover:text-white hover:underline"
                              >
                                Tx {shortAddress(tx.signature)}
                              </a>
                              {tx.feeSol > 0 && (
                                <span>Fee {tx.feeSol.toFixed(6)} SOL</span>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Balance Changes */}
                        <div className="flex flex-wrap items-center gap-1.5 pl-9 font-mono text-[11px] tabular sm:justify-end sm:pl-0">
                          {Math.abs(tx.solDelta) >= 0.0001 && (
                            <span
                              className={`rounded border px-2 py-0.5 ${
                                tx.solDelta > 0
                                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                                  : "border-rose-500/30 bg-rose-500/10 text-rose-300"
                              }`}
                            >
                              {tx.solDelta > 0 ? "+" : ""}
                              {formatQty(tx.solDelta)} SOL
                            </span>
                          )}
                          {tx.tokenDeltas.map((td, idx) => (
                            <span
                              key={`${td.mint}-${idx}`}
                              className={`rounded border px-2 py-0.5 ${
                                td.delta > 0
                                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                                  : "border-rose-500/30 bg-rose-500/10 text-rose-300"
                              }`}
                            >
                              {td.delta > 0 ? "+" : ""}
                              {formatQty(td.delta)} {td.symbol}
                              {td.usdValue != null && td.usdValue >= 0.01 && (
                                <span className="ml-1 text-[9px] opacity-75">
                                  ({formatUsd(td.usdValue)})
                                </span>
                              )}
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>

                  {transactions.length > PAGE_SIZE && (
                    <Pager
                      page={txPage}
                      totalPages={totalTxPages}
                      total={transactions.length}
                      pageSize={PAGE_SIZE}
                      onChange={setTxPage}
                    />
                  )}
                </>
              )}
            </div>
          </section>
        </>
      )}
    </main>
  );
}

function Pager({
  page,
  totalPages,
  total,
  pageSize,
  onChange,
}: {
  page: number;
  totalPages: number;
  total: number;
  pageSize: number;
  onChange: (next: number) => void;
}) {
  const start = (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, total);
  return (
    <div className="mt-3 flex items-center justify-between border-t border-zinc-800 pt-3 font-mono text-[11px] tabular">
      <span className="text-zinc-500">
        {start}–{end} of {total}
      </span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onChange(page - 1)}
          className="rounded border border-zinc-800 bg-[#0C0E13] px-2.5 py-1 text-zinc-300 hover:border-zinc-600 hover:text-white disabled:opacity-40"
        >
          Prev
        </button>
        <span className="px-1.5 text-zinc-400">
          {page} / {totalPages}
        </span>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onChange(page + 1)}
          className="rounded border border-zinc-800 bg-[#0C0E13] px-2.5 py-1 text-zinc-300 hover:border-zinc-600 hover:text-white disabled:opacity-40"
        >
          Next
        </button>
      </div>
    </div>
  );
}
