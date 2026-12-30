'use client';

import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import {
  AreaSeries,
  CandlestickSeries,
  ColorType,
  createChart,
  CrosshairMode,
  HistogramSeries,
  IChartApi,
  ISeriesApi,
  LineSeries,
  LineStyle,
  Time,
} from 'lightweight-charts';
import { calculateBollinger, calculateEMA } from '@/lib/indicators';
import { Candle, IndicatorSummary } from '@/lib/types';
import { ChartType, IndicatorToggles } from './ChartToolbar';

export interface MarketChartHandle {
  captureScreenshot: () => string | null;
}

interface MarketChartProps {
  candles: Candle[];
  precision: number;
  symbol: string;
  chartType: ChartType;
  toggles: IndicatorToggles;
  indicators: IndicatorSummary;
  loading?: boolean;
}

export const MarketChart = forwardRef<MarketChartHandle, MarketChartProps>(function MarketChart(
  { candles, precision, symbol, chartType, toggles, indicators, loading },
  ref
) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const mainSeriesRef = useRef<ISeriesApi<'Candlestick' | 'Area' | 'Line'> | null>(null);
  const volumeSeriesRef = useRef<ISeriesApi<'Histogram'> | null>(null);
  const candleMapRef = useRef<Map<number, Candle>>(new Map());
  const seriesSignatureRef = useRef<string>('');
  const [hovered, setHovered] = useState<Candle | null>(null);

  useImperativeHandle(ref, () => ({
    captureScreenshot: () => {
      if (!chartRef.current) return null;
      try {
        const canvas = chartRef.current.takeScreenshot();
        return canvas.toDataURL('image/png');
      } catch {
        return null;
      }
    },
  }));

  // Compute a lightweight signature that changes on asset/timeframe/reload/toggle,
  // NOT on single-bar WebSocket tick updates.
  const firstBarTime = candles[0]?.time ?? 0;
  const barCount = candles.length;
  const structureKey = `${symbol}|${chartType}|${precision}|${toggles.volume}|${toggles.ema20}|${toggles.ema50}|${toggles.ema200}|${toggles.bollinger}|${toggles.pivots}|${firstBarTime}|${barCount}`;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const chart = createChart(container, {
      layout: {
        background: { type: ColorType.Solid, color: '#090d16' },
        textColor: '#8ea0bb',
        fontSize: 11,
        fontFamily: 'var(--font-mono), ui-monospace, monospace',
      },
      grid: {
        vertLines: { color: 'rgba(30, 41, 61, 0.45)' },
        horzLines: { color: 'rgba(30, 41, 61, 0.45)' },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: { color: 'rgba(99, 102, 241, 0.5)', width: 1, style: LineStyle.Dashed },
        horzLine: { color: 'rgba(99, 102, 241, 0.5)', width: 1, style: LineStyle.Dashed },
      },
      rightPriceScale: {
        borderColor: '#1e293d',
        scaleMargins: { top: 0.1, bottom: toggles.volume ? 0.24 : 0.08 },
      },
      timeScale: {
        borderColor: '#1e293d',
        timeVisible: true,
        secondsVisible: false,
      },
      width: container.clientWidth,
      height: container.clientHeight,
    });

    chartRef.current = chart;
    seriesSignatureRef.current = structureKey;
    candleMapRef.current = new Map<number, Candle>(candles.map((c) => [c.time, c]));

    const priceFormat = {
      type: 'price' as const,
      precision,
      minMove: Math.pow(10, -precision),
    };

    let mainSeries: ISeriesApi<'Candlestick' | 'Area' | 'Line'>;
    if (chartType === 'candles') {
      mainSeries = chart.addSeries(CandlestickSeries, {
        upColor: '#10b981',
        downColor: '#f43f5e',
        borderVisible: false,
        wickUpColor: '#10b981',
        wickDownColor: '#f43f5e',
        priceFormat,
      });
      mainSeries.setData(
        candles.map((c) => ({
          time: c.time as Time,
          open: c.open,
          high: c.high,
          low: c.low,
          close: c.close,
        }))
      );
    } else if (chartType === 'area') {
      mainSeries = chart.addSeries(AreaSeries, {
        lineColor: '#6366f1',
        topColor: 'rgba(99, 102, 241, 0.35)',
        bottomColor: 'rgba(99, 102, 241, 0.01)',
        lineWidth: 2,
        priceFormat,
      });
      mainSeries.setData(candles.map((c) => ({ time: c.time as Time, value: c.close })));
    } else {
      mainSeries = chart.addSeries(LineSeries, {
        color: '#38bdf8',
        lineWidth: 2,
        priceFormat,
      });
      mainSeries.setData(candles.map((c) => ({ time: c.time as Time, value: c.close })));
    }
    mainSeriesRef.current = mainSeries;

    if (toggles.volume && candles.length > 0) {
      const volSeries = chart.addSeries(HistogramSeries, {
        priceFormat: { type: 'volume' },
        priceScaleId: 'volume',
      });
      chart.priceScale('volume').applyOptions({
        scaleMargins: { top: 0.8, bottom: 0 },
      });
      volSeries.setData(
        candles.map((c) => ({
          time: c.time as Time,
          value: c.volume,
          color: c.close >= c.open ? 'rgba(16, 185, 129, 0.28)' : 'rgba(244, 63, 94, 0.28)',
        }))
      );
      volumeSeriesRef.current = volSeries;
    } else {
      volumeSeriesRef.current = null;
    }

    if (toggles.ema20) {
      const s = chart.addSeries(LineSeries, {
        color: '#f59e0b',
        lineWidth: 1,
        priceLineVisible: false,
        lastValueVisible: false,
      });
      s.setData(calculateEMA(candles, 20).map((p) => ({ time: p.time as Time, value: p.value })));
    }
    if (toggles.ema50) {
      const s = chart.addSeries(LineSeries, {
        color: '#38bdf8',
        lineWidth: 1,
        priceLineVisible: false,
        lastValueVisible: false,
      });
      s.setData(calculateEMA(candles, 50).map((p) => ({ time: p.time as Time, value: p.value })));
    }
    if (toggles.ema200) {
      const s = chart.addSeries(LineSeries, {
        color: '#a855f7',
        lineWidth: 2,
        priceLineVisible: false,
        lastValueVisible: false,
      });
      s.setData(calculateEMA(candles, 200).map((p) => ({ time: p.time as Time, value: p.value })));
    }

    if (toggles.bollinger) {
      const bb = calculateBollinger(candles, 20, 2);
      const upper = chart.addSeries(LineSeries, {
        color: 'rgba(45, 212, 191, 0.7)',
        lineWidth: 1,
        lineStyle: LineStyle.Dotted,
        priceLineVisible: false,
        lastValueVisible: false,
      });
      const lower = chart.addSeries(LineSeries, {
        color: 'rgba(45, 212, 191, 0.7)',
        lineWidth: 1,
        lineStyle: LineStyle.Dotted,
        priceLineVisible: false,
        lastValueVisible: false,
      });
      upper.setData(bb.map((p) => ({ time: p.time as Time, value: p.upper })));
      lower.setData(bb.map((p) => ({ time: p.time as Time, value: p.lower })));
    }

    if (toggles.pivots && indicators.pivots) {
      const { r1, s1, pivot } = indicators.pivots;
      mainSeries.createPriceLine({
        price: r1,
        color: 'rgba(244, 63, 94, 0.65)',
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        axisLabelVisible: true,
        title: 'R1',
      });
      mainSeries.createPriceLine({
        price: pivot,
        color: 'rgba(148, 163, 184, 0.5)',
        lineWidth: 1,
        lineStyle: LineStyle.Dotted,
        axisLabelVisible: true,
        title: 'P',
      });
      mainSeries.createPriceLine({
        price: s1,
        color: 'rgba(16, 185, 129, 0.65)',
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        axisLabelVisible: true,
        title: 'S1',
      });
    }

    chart.timeScale().fitContent();

    chart.subscribeCrosshairMove((param) => {
      if (!param.time) {
        setHovered(null);
        return;
      }
      const c = candleMapRef.current.get(Number(param.time));
      setHovered(c ?? null);
    });

    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        if (width > 0 && height > 0) {
          chart.applyOptions({ width, height });
        }
      }
    });
    ro.observe(container);

    return () => {
      ro.disconnect();
      chart.remove();
      chartRef.current = null;
      mainSeriesRef.current = null;
      volumeSeriesRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [structureKey]);

  // Smooth incremental update for live WebSocket ticks (preserves zoom/pan)
  useEffect(() => {
    const last = candles.at(-1);
    if (!last || !mainSeriesRef.current || seriesSignatureRef.current !== structureKey) return;
    candleMapRef.current.set(last.time, last);
    try {
      if (chartType === 'candles') {
        mainSeriesRef.current.update({
          time: last.time as Time,
          open: last.open,
          high: last.high,
          low: last.low,
          close: last.close,
        });
      } else {
        mainSeriesRef.current.update({
          time: last.time as Time,
          value: last.close,
        });
      }
      volumeSeriesRef.current?.update({
        time: last.time as Time,
        value: last.volume,
        color: last.close >= last.open ? 'rgba(16, 185, 129, 0.28)' : 'rgba(244, 63, 94, 0.28)',
      });
    } catch {
      // ignore out-of-order updates
    }
  }, [candles, chartType, structureKey]);

  const activeBar = hovered ?? candles.at(-1) ?? null;
  const barUp = activeBar ? activeBar.close >= activeBar.open : true;

  return (
    <div className="relative flex-1 min-h-[260px] w-full bg-[#090d16] overflow-hidden">
      {/* Live OHLC Overlay */}
      {activeBar && (
        <div className="pointer-events-none absolute top-2 left-3 z-10 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] font-mono tabular-nums bg-[#090d16]/75 backdrop-blur-sm px-2 py-1 rounded border border-[#1e293d]/60">
          <span className="font-semibold text-slate-200">{symbol}</span>
          <span className="text-slate-500">
            O <span className={barUp ? 'text-emerald-400' : 'text-rose-400'}>{activeBar.open.toFixed(precision)}</span>
          </span>
          <span className="text-slate-500">
            H <span className={barUp ? 'text-emerald-400' : 'text-rose-400'}>{activeBar.high.toFixed(precision)}</span>
          </span>
          <span className="text-slate-500">
            L <span className={barUp ? 'text-emerald-400' : 'text-rose-400'}>{activeBar.low.toFixed(precision)}</span>
          </span>
          <span className="text-slate-500">
            C <span className={barUp ? 'text-emerald-400' : 'text-rose-400'}>{activeBar.close.toFixed(precision)}</span>
          </span>
          {activeBar.volume > 0 && (
            <span className="text-slate-500 hidden sm:inline">
              V <span className="text-slate-300">{Math.round(activeBar.volume).toLocaleString()}</span>
            </span>
          )}
        </div>
      )}

      {/* Legend pills for active indicators */}
      {(toggles.ema20 || toggles.ema50 || toggles.ema200 || toggles.bollinger) && (
        <div className="pointer-events-none absolute top-9 left-3 right-16 z-10 hidden sm:flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] font-mono">
          {toggles.ema20 && indicators.ema20 !== null && (
            <span className="text-amber-300">EMA20 {indicators.ema20.toFixed(precision)}</span>
          )}
          {toggles.ema50 && indicators.ema50 !== null && (
            <span className="text-sky-300">EMA50 {indicators.ema50.toFixed(precision)}</span>
          )}
          {toggles.ema200 && indicators.ema200 !== null && (
            <span className="text-purple-300">EMA200 {indicators.ema200.toFixed(precision)}</span>
          )}
          {toggles.bollinger && indicators.bollinger && (
            <span className="text-teal-300">
              BB {indicators.bollinger.lower.toFixed(precision)}–{indicators.bollinger.upper.toFixed(precision)}
            </span>
          )}
        </div>
      )}

      {loading && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#090d16]/55 backdrop-blur-[1px]">
          <div className="flex items-center gap-2 text-xs text-slate-300 bg-[#101726] px-3 py-2 rounded-md border border-[#1e293d]">
            <span className="w-2 h-2 rounded-full bg-indigo-400 animate-pulse" />
            Loading market candles…
          </div>
        </div>
      )}

      <div ref={containerRef} className="w-full h-full" />
    </div>
  );
});
