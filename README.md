# SIGNAL — Solana Ecosystem Intelligence

> **Discover Solana before everyone talks about it.**

Built for the **[Superteam Long-Tail Hackathon](https://superteam.fun/earn/hackathon/long-tail)** by **loopingdev**.

SIGNAL is a real-time Solana market intelligence, DEX discovery, wallet portfolio, and AI opportunity platform powered by **100% live data** — zero mock, dummy, or hardcoded market data. Every price, liquidity pool, OHLCV candle, onchain trade, wallet balance, swap volume figure, AI verdict, and Telegram alert is fetched live from **CoinGecko API**, **GeckoTerminal Onchain API**, **Solana RPC**, **OpenRouter**, and **Telegram Bot API**.

---

## Core Features

1. **Smart Momentum & New Pools Liquidity Heatmap** (`/`, `/smart-momentum`, `/new-pools`)
   - **Desktop (`>= 768px`)**: 1-screen zero-scroll squarified treemap sized by live 24h volume & liquidity, with full-bleed translucent token logos, stock-market red/green performance scaling, live price tick pulses, and instant **OpenRouter AI Hover Cards** (AI Score, Verdict, Reason, and Risk).
   - **Mobile (`< 768px`)**: Touch-friendly 2-column heatmap grid + fixed bottom navigation bar (`Momentum`, `New Pools`, `Portfolio`, `Alerts`).
   - **Table View & Global Search**: Switch between Heatmap and institutional Table view, or use the debounced header search bar to jump directly to any Solana token or contract address.

2. **Token Intelligence Terminal** (`/token/<tokenname>/<address>`)
   - Full token profile (Market Cap, FDV, Liquidity, 24h Volume, ATH/ATL, supply, holders, description, official links, and social icons).
   - Multi-pool selector dropdown with token logos, embedded **TradingView** dark chart, and native **Lightweight Charts OHLCV** toggle.
   - **OpenRouter AI Signal Analysis**: On-demand deep AI thesis, risk breakdown, and momentum verdict based on live pool & trade metrics.
   - Paginated **Live Onchain Trades** and **Liquidity Pools** tables (with dedicated 4-tab mobile layout: `Chart` | `AI & Stats` | `Trades` | `Pools`).

3. **Solana Wallet Portfolio, All Token Balances & Onchain History** (`/portfolio`)
   - Connect any Wallet Standard Solana wallet (Phantom, Solflare, Backpack, Jupiter, OKX, Coinbase, Trust, etc.) or paste **any** Solana wallet address to inspect.
   - **All Token Balances & Live Net Worth**: Scans native SOL (`getBalance`) and **all SPL & Token-2022 token accounts** (`getTokenAccountsByOwner`), aggregates balances by mint, and enriches every token with live CoinGecko/GeckoTerminal USD prices, logos, 24h change, USD value, and portfolio **Allocation Bar** percentages.
   - **Last / Historical Balance & Highest Balance**: Reconstructs prior wallet balances by walking backward through parsed onchain SOL & token deltas (combined with CoinGecko Onchain Wallets PnL data) to compute **Highest Balance (USD)** and current drawdown/delta from high.
   - **All-Time Swap Volume & Transaction History**: Powered by **CoinGecko Onchain Wallets API** (`/wallets/{address}/pnl` & `/wallets/{address}/trades` on Pro/Analyst plans for all-time DEX swap volume & indexed trades) with automatic **Solana RPC** onchain DEX parser fallback (detecting Jupiter, Raydium, Orca, Meteora, PumpSwap, Pump.fun, OKX DEX, and DFlow across v0 Address Lookup Tables and program logs).

4. **Wallet-Locked Telegram AI Opportunity Alerts** (`/settings`)
   - Wallet-gated alert preferences with verified Telegram `@username` ownership (`/start SIG...` one-time verification code via `getUpdates`).
   - Customizable AI Score, minimum liquidity, 24h volume, buy-flow %, and anti-duplicate cooldown filters.
   - Delivers structured HTML Telegram briefings with direct deep links back to SIGNAL, Solscan, and CoinGecko.

---

## Architecture & Data Integrity

- **Zero Mock Data**: All market, pool, chart, trade, and wallet metrics come strictly from live upstream APIs. If an optional provider (such as OpenRouter or Telegram) is unconfigured, the UI reports an explicit unavailable state instead of fabricating output.
- **Shared JSON Snapshot Engine** (`src/lib/snapshotStore.ts`): Single-writer / multi-reader `.cache/` snapshots with zero background timers when idle, automatic frontend polling pause on hidden tabs, and 429 rate-limit circuit breakers to keep API usage clean and fast.
- **Stack**: Next.js 15 (App Router) · React 19 · TypeScript · Tailwind CSS v4 · Solana Wallet Adapter · Lightweight Charts · Lucide Icons.

---

## Quick Start (Reproducible Setup for Judges)

### 1. Prerequisites
- **Node.js 20+** and **npm**

### 2. Clone & Install
```bash
git clone <your-repo-url>
cd signal-solana
npm install --legacy-peer-deps
```

> Note: `--legacy-peer-deps` is recommended because Solana Wallet Adapter packages declare React 18 peer ranges while this project runs React 19.

### 3. Configure Environment Variables (`.env`)
Copy `.env.example` to `.env` and fill in your keys:

```bash
cp .env.example .env
```

```env
# 1. CoinGecko API (Optional — works keyless via public CoinGecko & GeckoTerminal APIs)
#    Use COINGECKO_API_PLAN=pro with a Pro/Analyst key for higher rate limits
#    and CoinGecko Onchain Wallets all-time swap volume + PnL endpoints.
COINGECKO_API_KEY=your_coingecko_api_key
COINGECKO_API_PLAN=pro

# 2. OpenRouter AI (Required for live AI Hover Cards & Token AI Signal Analysis)
OPENROUTER_API_KEY=your_openrouter_api_key
OPENROUTER_MODEL=google/gemini-2.0-flash-001

# 3. Telegram Bot Token (Optional — required only to test /settings Telegram alerts)
TELEGRAM_BOT_TOKEN=your_telegram_bot_token

# 4. Solana RPC URL (Optional — defaults to https://api.mainnet-beta.solana.com)
NEXT_PUBLIC_SOLANA_RPC_URL=https://api.mainnet-beta.solana.com

# 5. App URL (Used for Telegram deep links & OpenRouter referer header)
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

| Variable | Required? | What It Enables |
|---|---|---|
| `COINGECKO_API_KEY` + `COINGECKO_API_PLAN` | Optional (`demo` / `pro`) | Works keyless out of the box. Adding a `pro` (Analyst+) key unlocks higher rate limits and CoinGecko's **Solana Wallet PnL & Trades** endpoints (all-time DEX swap volume). |
| `OPENROUTER_API_KEY` | Recommended | Real-time **AI Hover Analysis** on Smart Momentum tiles and deep **AI Signal Analysis** on Token Detail pages. |
| `TELEGRAM_BOT_TOKEN` | Optional | Live Telegram `@username` verification and automated AI opportunity alerts in `/settings`. |
| `NEXT_PUBLIC_SOLANA_RPC_URL` | Optional | Custom Solana mainnet RPC (defaults to public Solana mainnet-beta RPC). |

### 4. Run Locally
```bash
npm run dev
```

Open **[http://localhost:3000](http://localhost:3000)** in your browser.

For a production build verification:
```bash
npx tsc --noEmit
npm run build
npm start
```

---

## Judge Walkthrough: How to Reproduce Every Outcome

Follow these steps in order to verify every live feature:

### Step 1 — Smart Momentum Heatmap & Live AI Hover Analysis (`/`)
1. Open [http://localhost:3000](http://localhost:3000).
2. Observe the **1-screen squarified treemap** populated with live trending Solana pools and the **Top 10 Trending Ticker** in the header.
3. **Hover over any token tile** on desktop: a live AI intelligence popover appears showing the **OpenRouter AI Score**, **Verdict** (`Bullish` / `Neutral` / `Caution`), **AI Thesis**, and **Key Risk** alongside live 5m/1h/24h price change, liquidity, volume, and buy/sell ratio.
4. Click **Table** in the toolbar to switch from the heatmap to the full sortable metrics table.

### Step 2 — New Pools Scanner (`/new-pools`)
1. Click **New Pools** in the top bar (or bottom nav on mobile).
2. Inspect freshly deployed Solana pools sorted by launch recency, liquidity health, and buy-flow velocity.

### Step 3 — Token Detail Terminal (`/token/<tokenname>/<address>`)
1. Click any tile/row from Smart Momentum or New Pools — or search any Solana symbol/mint in the top search bar (e.g. `SOL`, `JUP`, `BONK`).
2. Verify:
   - **Chart toggle**: Switch between the embedded **TradingView** chart and native **OHLCV** candles.
   - **Pool selector**: Open the pool dropdown to switch between DEX pools (Raydium, Meteora, Orca, PumpSwap, etc.).
   - **AI Signal Analysis**: Review the live OpenRouter AI thesis, catalysts, and risk factors.
   - **Live Trades & Liquidity Pools**: Paginate through real onchain swaps (10 per page) with Solscan tx links.

### Step 4 — Wallet Portfolio, All Token Holdings, Last/Highest Balance & Swap Volume (`/portfolio`)
1. Navigate to **[http://localhost:3000/portfolio](http://localhost:3000/portfolio)**.
2. Either click **Connect Wallet** (Phantom, Solflare, Backpack, Jupiter, OKX, etc.) **or** paste any public Solana wallet address into the inspect input — for example:
   ```text
   CUzz68q7BraxfLQuk2LXkJF3hL8SXLsB1F6t2rVXnKQt
   ```
3. Click **Inspect Wallet** and verify:
   - **Total Portfolio (USD)**, **Native SOL**, and **Est. 24h P&L** across all held tokens priced live via CoinGecko.
   - **All Token Holdings (SOL + SPL + Token-2022)**: Every non-zero token account is listed with live CoinGecko price, 24h %, USD value, allocation %, and direct link to its SIGNAL Token Intelligence page.
   - **Highest Balance (USD)** & **Last/Prior Balance Reconstruction**: Reconstructed from onchain transaction deltas and CoinGecko PnL, showing the wallet's highest historical balance and `% from high`.
   - **Swap Volume (USD)** and swap count (`all-time swaps` via CoinGecko Onchain Wallets API when `COINGECKO_API_PLAN=pro`, or `recent swaps` via Solana RPC DEX parser fallback).
   - **Parsed Transaction History**: Paginated swaps, sends, and receives with per-token balance deltas, USD values, detected DEX venue badges (`Jupiter`, `Raydium`, `Orca`, `Meteora`, `PumpSwap`, `Pump.fun`), and direct Solscan links.

### Step 5 — Wallet-Locked Telegram AI Alerts (`/settings`)
1. Navigate to **[http://localhost:3000/settings](http://localhost:3000/settings)** and connect a Solana wallet.
2. Enter your Telegram `@username`, click **Generate Verification Code**, and send `/start SIG...` to your configured Telegram bot.
3. Click **Verify Connection** — the server confirms username ownership via Telegram `getUpdates` and binds your `chat.id`.
4. Adjust AI Score / Liquidity / Volume / Buy-Flow thresholds, save settings, and click **Send Test Alert** or **Scan & Alert Now** to receive a live formatted briefing in Telegram.

### Step 6 — Mobile UI/UX Check
1. Open Chrome DevTools and toggle Device Toolbar (e.g. iPhone 14 Pro / 390px width).
2. Verify the responsive 2-column heatmap grid, fixed **Mobile Bottom Navigation Bar**, 4-tab Token Detail switcher (`Chart` | `AI & Stats` | `Trades` | `Pools`), and mobile-optimized Portfolio & Settings layouts.

---

## Attribution

Market, onchain pool, OHLCV, token metadata, and wallet trade/PnL data provided by **[CoinGecko API](https://www.coingecko.com/en/api)** & **GeckoTerminal**.
