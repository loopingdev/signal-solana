"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import { Check, Copy, LogOut, PieChart, RefreshCw, Wallet } from "lucide-react";
import { shortAddress } from "@/lib/format";

export function WalletButton() {
  const { publicKey, wallet, connected, connecting, disconnect } = useWallet();
  const { setVisible } = useWalletModal();
  const [menuOpen, setMenuOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  if (!connected || !publicKey) {
    return (
      <button
        type="button"
        onClick={() => setVisible(true)}
        disabled={connecting}
        className="inline-flex shrink-0 items-center gap-1.5 rounded bg-zinc-100 px-2.5 py-1.5 font-mono text-[11px] font-semibold text-zinc-950 transition-colors hover:bg-white disabled:opacity-60 sm:px-3"
      >
        <Wallet className="h-3.5 w-3.5" />
        <span className="sm:hidden">{connecting ? "..." : "Connect"}</span>
        <span className="hidden sm:inline">
          {connecting ? "Connecting..." : "Connect Wallet"}
        </span>
      </button>
    );
  }

  const address = publicKey.toBase58();

  const handleCopy = () => {
    navigator.clipboard.writeText(address);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div ref={dropdownRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setMenuOpen((prev) => !prev)}
        className="inline-flex items-center gap-2 rounded border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1.5 font-mono text-[11px] font-semibold text-emerald-300 transition-colors hover:border-emerald-400/60"
      >
        {wallet?.adapter?.icon ? (
          <img
            src={wallet.adapter.icon}
            alt={wallet.adapter.name}
            className="h-3.5 w-3.5 rounded-full object-contain"
          />
        ) : (
          <span className="h-2 w-2 rounded-full bg-emerald-400" />
        )}
        <span>{shortAddress(address)}</span>
      </button>

      {menuOpen && (
        <div className="absolute top-full right-0 z-50 mt-1.5 w-52 overflow-hidden rounded-md border border-zinc-800 bg-[#0C0E13] shadow-2xl">
          <div className="border-b border-zinc-800 bg-[#111318] px-3 py-2">
            <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
              {wallet?.adapter?.name || "Solana Wallet"}
            </div>
            <div className="mt-0.5 truncate font-mono text-[11px] text-zinc-200">
              {shortAddress(address)}
            </div>
          </div>

          <div className="p-1 font-mono text-[11px]">
            <Link
              href="/portfolio"
              onClick={() => setMenuOpen(false)}
              className="flex w-full items-center gap-2 rounded px-2.5 py-1.5 text-left text-zinc-300 transition-colors hover:bg-zinc-900 hover:text-white"
            >
              <PieChart className="h-3.5 w-3.5 text-emerald-400" />
              My Portfolio
            </Link>

            <button
              type="button"
              onClick={handleCopy}
              className="flex w-full items-center gap-2 rounded px-2.5 py-1.5 text-left text-zinc-300 transition-colors hover:bg-zinc-900 hover:text-white"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-zinc-500" />
              )}
              {copied ? "Copied Address" : "Copy Address"}
            </button>

            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                setVisible(true);
              }}
              className="flex w-full items-center gap-2 rounded px-2.5 py-1.5 text-left text-zinc-300 transition-colors hover:bg-zinc-900 hover:text-white"
            >
              <RefreshCw className="h-3.5 w-3.5 text-zinc-500" />
              Change Wallet
            </button>

            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                void disconnect();
              }}
              className="flex w-full items-center gap-2 rounded px-2.5 py-1.5 text-left text-rose-400 transition-colors hover:bg-rose-500/10"
            >
              <LogOut className="h-3.5 w-3.5" />
              Disconnect
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
