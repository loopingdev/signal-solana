import Link from "next/link";
import { GeckoTerminalIcon, SignalMark } from "./BrandIcons";
import { CoinGeckoAttribution } from "./CoinGeckoAttribution";

export function SiteFooter() {
  return (
    <footer className="shrink-0 w-full border-t border-zinc-800 bg-[#090A0D]">
      <div className="flex w-full flex-wrap items-center justify-between gap-2 px-4 py-2 text-[11px] text-zinc-500">
        <div className="flex items-center gap-2">
          <SignalMark className="h-3.5 w-3.5 text-zinc-300" />
          <Link href="/" className="font-mono font-semibold text-zinc-300 hover:text-white">
            SIGNAL
          </Link>
          <span className="hidden text-zinc-700 sm:inline">|</span>
          <span className="hidden sm:inline">
            Solana Ecosystem Intelligence — Informational analytics only, not financial advice.
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 font-mono text-[11px] text-zinc-400">
          <CoinGeckoAttribution
            variant="powered"
            className="text-[11px] font-semibold text-zinc-200"
          />
          <span className="text-zinc-700">•</span>
          <a
            href="https://www.geckoterminal.com"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-[11px] text-zinc-400 transition-colors hover:text-emerald-400"
          >
            <GeckoTerminalIcon className="h-3.5 w-3.5" />
            <span>GeckoTerminal</span>
          </a>
        </div>
      </div>
    </footer>
  );
}
