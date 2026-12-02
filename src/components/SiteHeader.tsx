"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { SignalMark, SolanaIcon } from "./BrandIcons";
import { TrendingTicker } from "./TrendingTicker";

export function SiteHeader() {
  const router = useRouter();
  const [query, setQuery] = useState("");

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    router.push(`/?q=${encodeURIComponent(trimmed)}`);
  };

  return (
    <header className="sticky top-0 z-40 shrink-0 w-full border-b border-zinc-800 bg-[#090A0D]/95 backdrop-blur-sm">
      <div className="flex w-full flex-wrap items-center justify-between gap-3 px-4 py-2">
        <Link
          href="/"
          className="flex items-center gap-2.5 transition-opacity hover:opacity-90"
        >
          <div className="flex h-7 w-7 items-center justify-center rounded border border-zinc-800 bg-[#111318] text-zinc-100">
            <SignalMark className="h-4 w-4" />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold tracking-wider text-white">SIGNAL</span>
            <span className="inline-flex items-center gap-1 rounded border border-zinc-800 bg-[#111318] px-1.5 py-0.5 font-mono text-[10px] font-medium text-zinc-300">
              <SolanaIcon className="h-3 w-3 text-emerald-400" />
              SOLANA
            </span>
            <span className="hidden text-[11px] text-zinc-500 md:inline">
              Discover Solana before everyone talks about it.
            </span>
          </div>
        </Link>

        {/* Global Search Bar */}
        <form
          onSubmit={handleSearchSubmit}
          className="relative flex w-full max-w-xs items-center sm:w-80"
        >
          <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-zinc-500" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search token, symbol, or address..."
            className="w-full rounded border border-zinc-800 bg-[#111318] py-1.5 pl-8 pr-16 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-zinc-600 focus:outline-none"
          />
          <button
            type="submit"
            className="absolute right-1 rounded bg-zinc-800 px-2.5 py-1 text-[10px] font-semibold text-zinc-200 transition-colors hover:bg-zinc-700 hover:text-white"
          >
            Search
          </button>
        </form>
      </div>
      <TrendingTicker />
    </header>
  );
}
