"use client";

import { useEffect, useRef, useState } from "react";
import {
  createChart,
  ColorType,
  CrosshairMode,
  type Time,
} from "lightweight-charts";
import type { OhlcvCandle } from "@/lib/types";
import { formatUsd } from "@/lib/format";

interface OhlcvChartProps {
  candles: OhlcvCandle[];
  height?: number;
}

function getPricePrecision(candles: OhlcvCandle[]): { precision: number; minMove: number } {
  const sample = candles[candles.length - 1]?.close || 1;
  if (sample >= 100) return { precision: 2, minMove: 0.01 };
  if (sample >= 1) return { precision: 4, minMove: 0.0001 };
  if (sample >= 0.01) return { precision: 6, minMove: 0.000001 };
  return { precision: 8, minMove: 0.00000001 };
}

export function OhlcvChart({ candles, height = 500 }: OhlcvChartProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [hovered, setHovered] = useState<OhlcvCandle | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || candles.length === 0) return;

    const { precision, minMove } = getPricePrecision(candles);

    const chart = createChart(el, {
      width: el.clientWidth,
      height,
      layout: {
        background: { type: ColorType.Solid, color: "#0B0E14" },
        textColor: "#8A94A6",
        fontFamily: "var(--font-mono), monospace",
        fontSize: 11,
      },
      grid: {
        vertLines: { color: "rgba(255, 255, 255, 0.04)" },
        horzLines: { color: "rgba(255, 255, 255, 0.04)" },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: {
          color: "rgba(148, 163, 184, 0.45)",
          width: 1,
          style: 2,
          labelBackgroundColor: "#1E2433",
        },
        horzLine: {
          color: "rgba(148, 163, 184, 0.45)",
          width: 1,
          style: 2,
          labelBackgroundColor: "#1E2433",
        },
      },
      rightPriceScale: {
        borderColor: "rgba(255, 255, 255, 0.08)",
        scaleMargins: { top: 0.12, bottom: 0.22 },
      },
      timeScale: {
        borderColor: "rgba(255, 255, 255, 0.08)",
        timeVisible: true,
        secondsVisible: false,
      },
    });

    const candleSeries = chart.addCandlestickSeries({
      upColor: "#26A69A",
      downColor: "#EF5350",
      borderUpColor: "#26A69A",
      borderDownColor: "#EF5350",
      wickUpColor: "#26A69A",
      wickDownColor: "#EF5350",
      priceFormat: {
        type: "price",
        precision,
        minMove,
      },
    });

    const volumeSeries = chart.addHistogramSeries({
      priceFormat: { type: "volume" },
      priceScaleId: "",
    });
    volumeSeries.priceScale().applyOptions({
      scaleMargins: { top: 0.82, bottom: 0 },
    });

    candleSeries.setData(
      candles.map((c) => ({
        time: c.time as Time,
        open: c.open,
        high: c.high,
        low: c.low,
        close: c.close,
      }))
    );

    volumeSeries.setData(
      candles.map((c) => ({
        time: c.time as Time,
        value: c.volume,
        color:
          c.close >= c.open
            ? "rgba(38, 166, 154, 0.35)"
            : "rgba(239, 83, 80, 0.35)",
      }))
    );

    // 20-period EMA overlay
    if (candles.length >= 20) {
      const emaSeries = chart.addLineSeries({
        color: "#3B82F6",
        lineWidth: 1,
        priceLineVisible: false,
        lastValueVisible: false,
      });
      const k = 2 / (20 + 1);
      let ema = candles[0].close;
      const emaData = candles.map((c) => {
        ema = c.close * k + ema * (1 - k);
        return { time: c.time as Time, value: ema };
      });
      emaSeries.setData(emaData);
    }

    const candleByTime = new Map<number, OhlcvCandle>(
      candles.map((c) => [c.time, c])
    );

    chart.subscribeCrosshairMove((param) => {
      if (!param.time) {
        setHovered(null);
        return;
      }
      const match = candleByTime.get(Number(param.time));
      setHovered(match ?? null);
    });

    chart.timeScale().fitContent();

    const handleResize = () => {
      if (containerRef.current) {
        chart.applyOptions({ width: containerRef.current.clientWidth });
      }
    };
    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
      chart.remove();
    };
  }, [candles, height]);

  const activeCandle = hovered || candles[candles.length - 1] || null;

  if (candles.length === 0) {
    return (
      <div
        className="flex items-center justify-center rounded-md border border-zinc-800 bg-[#0B0E14] text-xs text-zinc-400"
        style={{ height }}
      >
        No OHLCV candles available for this timeframe yet.
      </div>
    );
  }

  return (
    <div className="relative w-full overflow-hidden rounded-md border border-zinc-800 bg-[#0B0E14]">
      {/* TradingView-style OHLCV HUD */}
      {activeCandle && (
        <div className="pointer-events-none absolute top-2.5 left-3 z-10 flex flex-wrap items-center gap-3 rounded bg-[#0B0E14]/85 px-2.5 py-1 font-mono text-[11px] tabular">
          <span className="text-zinc-500">
            O <span className="text-zinc-200">{formatUsd(activeCandle.open)}</span>
          </span>
          <span className="text-zinc-500">
            H <span className="text-emerald-400">{formatUsd(activeCandle.high)}</span>
          </span>
          <span className="text-zinc-500">
            L <span className="text-rose-400">{formatUsd(activeCandle.low)}</span>
          </span>
          <span className="text-zinc-500">
            C{" "}
            <span
              className={
                activeCandle.close >= activeCandle.open
                  ? "text-emerald-400"
                  : "text-rose-400"
              }
            >
              {formatUsd(activeCandle.close)}
            </span>
          </span>
          <span className="text-zinc-500">
            Vol <span className="text-zinc-200">{formatUsd(activeCandle.volume)}</span>
          </span>
          <span className="text-blue-400">EMA(20)</span>
        </div>
      )}
      <div ref={containerRef} className="w-full" />
    </div>
  );
}
