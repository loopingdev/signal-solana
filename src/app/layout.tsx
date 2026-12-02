import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { MobileBottomNav } from "@/components/MobileBottomNav";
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

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

export const viewport: Viewport = {
  themeColor: "#090A0D",
  colorScheme: "dark",
};

export const metadata: Metadata = {
  metadataBase: new URL(APP_URL),
  applicationName: "SIGNAL",
  authors: [{ name: "loopingdev", url: "https://github.com/loopingdev" }],
  creator: "loopingdev",
  publisher: "loopingdev",
  title: {
    default: "SIGNAL — Solana Ecosystem Intelligence",
    template: "%s | SIGNAL — Solana Ecosystem Intelligence",
  },
  description:
    "Discover Solana before everyone talks about it. Real-time Solana DEX liquidity heatmap, AI-scored opportunities, onchain token intelligence, and verified Telegram alerts powered by CoinGecko API.",
  keywords: [
    "Solana",
    "Solana DEX",
    "CoinGecko API",
    "GeckoTerminal",
    "Solana token scanner",
    "crypto market intelligence",
    "Solana liquidity heatmap",
    "SIGNAL",
  ],
  icons: {
    icon: [
      { url: "/logo.svg", type: "image/svg+xml" },
      { url: "/logo.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/logo.png", sizes: "512x512", type: "image/png" }],
    shortcut: ["/logo.svg"],
  },
  openGraph: {
    type: "website",
    siteName: "SIGNAL",
    title: "SIGNAL — Solana Ecosystem Intelligence",
    description:
      "Discover Solana before everyone talks about it. Real-time Solana DEX liquidity heatmap, AI-scored opportunities, and Telegram alerts powered by CoinGecko API.",
    url: APP_URL,
  },
  twitter: {
    card: "summary_large_image",
    title: "SIGNAL — Solana Ecosystem Intelligence",
    description:
      "Discover Solana before everyone talks about it. Real-time Solana DEX heatmap, AI analysis, and Telegram alerts powered by CoinGecko API.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable} dark`}>
      <body className="flex min-h-screen flex-col bg-[#090A0D] pb-14 text-zinc-100 antialiased selection:bg-emerald-500/25 selection:text-emerald-100 md:pb-0">
        <SolanaWalletProvider>
          <SiteHeader />
          <div className="flex flex-1 flex-col">{children}</div>
          <SiteFooter />
          <MobileBottomNav />
        </SolanaWalletProvider>
      </body>
    </html>
  );
}
