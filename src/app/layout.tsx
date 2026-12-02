import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { SolanaWalletProvider } from "@/components/SolanaWalletProvider";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
});

export const metadata: Metadata = {
  title: "SIGNAL — Solana Ecosystem Intelligence",
  description:
    "Discover Solana before everyone talks about it. Real-time Solana DEX liquidity heatmap, token intelligence explorer, and onchain analytics powered by CoinGecko & GeckoTerminal.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable} dark`}>
      <body className="flex min-h-screen flex-col bg-[#090A0D] text-zinc-100 antialiased selection:bg-emerald-500/25 selection:text-emerald-100">
        <SolanaWalletProvider>
          <SiteHeader />
          <div className="flex flex-1 flex-col">{children}</div>
          <SiteFooter />
        </SolanaWalletProvider>
      </body>
    </html>
  );
}
