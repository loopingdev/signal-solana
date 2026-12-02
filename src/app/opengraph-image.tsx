import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "SIGNAL — Solana Ecosystem Intelligence";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#090A0D",
          padding: "64px",
          border: "2px solid #232732",
          color: "#F4F4F5",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "20px" }}>
          <div
            style={{
              width: "64px",
              height: "64px",
              borderRadius: "14px",
              backgroundColor: "#111318",
              border: "2px solid #232732",
              display: "flex",
              alignItems: "flex-end",
              justifyContent: "center",
              gap: "5px",
              padding: "12px",
            }}
          >
            <div style={{ width: "8px", height: "16px", backgroundColor: "#52525B", borderRadius: "2px" }} />
            <div style={{ width: "8px", height: "24px", backgroundColor: "#A1A1AA", borderRadius: "2px" }} />
            <div style={{ width: "8px", height: "32px", backgroundColor: "#F4F4F5", borderRadius: "2px" }} />
            <div style={{ width: "8px", height: "40px", backgroundColor: "#10B981", borderRadius: "2px" }} />
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <span style={{ fontSize: "34px", fontWeight: 800, letterSpacing: "0.08em" }}>
              SIGNAL
            </span>
            <span
              style={{
                fontSize: "16px",
                fontWeight: 600,
                color: "#10B981",
                border: "1px solid #232732",
                backgroundColor: "#111318",
                padding: "6px 14px",
                borderRadius: "6px",
              }}
            >
              SOLANA
            </span>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <div style={{ fontSize: "58px", fontWeight: 700, lineHeight: 1.1, color: "#FFFFFF" }}>
            Solana Ecosystem Intelligence
          </div>
          <div style={{ fontSize: "28px", color: "#A1A1AA" }}>
            Discover Solana before everyone talks about it.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: "1px solid #232732",
            paddingTop: "24px",
            fontSize: "20px",
            color: "#71717A",
          }}
        >
          <span>Real-Time DEX Liquidity Map • AI Signal Scoring • Telegram Alerts</span>
          <span style={{ color: "#10B981", fontWeight: 600 }}>Powered by CoinGecko API</span>
        </div>
      </div>
    ),
    size
  );
}
