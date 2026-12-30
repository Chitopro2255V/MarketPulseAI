'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bell, RefreshCw, Trash2, TrendingDown, TrendingUp, X } from 'lucide-react';
import { buildChartContext } from '@/lib/ai/buildChartContext';
import { buildIndicatorSummary } from '@/lib/indicators';
import {
  CURATED_ASSETS,
  DEFAULT_WATCHLIST_IDS,
  formatCompactNumber,
  formatPercent,
  formatPrice,
  getAssetById,
} from '@/lib/symbols';
import {
  AssetDefinition,
  AssetDetailsResponse,
  Candle,
  DataSource,
  OHLCVResponse,
  ProviderStatus,
  Quote,
  SentimentResponse,
  Timeframe,
} from '@/lib/types';
import { useBinanceStream } from '@/hooks/useBinanceStream';
import { ChartToolbar, ChartType, IndicatorToggles } from './chart/ChartToolbar';
import { MarketChart, MarketChartHandle } from './chart/MarketChart';
import { OscillatorPane } from './chart/OscillatorPane';
import { GeminiAnalystPanel } from './chat/ClaudeAnalystPanel';
import { AssetInfoTabs } from './info/AssetInfoTabs';
import { ApiStatusModal } from './layout/ApiStatusModal';
import { TopTickerBar } from './layout/TopTickerBar';
import { WatchlistSidebar } from './layout/WatchlistSidebar';

const SOURCE_LABELS: Record<DataSource, { label: string; className: string }> = {
  binance: { label: 'Live · Binance', className: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
  twelvedata: { label: 'Live · Twelve Data', className: 'bg-sky-500/15 text-sky-300 border-sky-500/30' },
  coingecko: { label: 'Live · CoinGecko', className: 'bg-lime-500/15 text-lime-300 border-lime-500/30' },
  finnhub: { label: 'Live · Finnhub', className: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30' },
  demo: { label: 'Demo Feed', className: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
};

const SESSION_KEY_STORAGE = 'marketpulse:gemini_session_key';
const ALERTS_STORAGE = 'marketpulse:price_alerts';

interface PriceAlert {
  id: string;
  assetId: string;
  symbol: string;
  direction: 'above' | 'below';
  targetPrice: number;
  triggered: boolean;
}

export function TradingWorkspace() {
  const [selectedAsset, setSelectedAsset] = useState<AssetDefinition>(CURATED_ASSETS[0]);
  const [extraAssets, setExtraAssets] = useState<AssetDefinition[]>([]);
  const [timeframe, setTimeframe] = useState<Timeframe>('1h');
  const [chartType, setChartType] = useState<ChartType>('candles');
  const [toggles, setToggles] = useState<IndicatorToggles>({
    volume: true,
    ema20: true,
    ema50: true,
    ema200: false,
    bollinger: false,
    pivots: true,
    oscillator: 'rsi',
  });

  const [candles, setCandles] = useState<Candle[]>([]);
  const [ohlcvSource, setOhlcvSource] = useState<DataSource>('demo');
  const [loadingChart, setLoadingChart] = useState(true);
  const [details, setDetails] = useState<AssetDetailsResponse | null>(null);
  const [quotes, setQuotes] = useState<Record<string, Quote>>({});
  const [sentiment, setSentiment] = useState<SentimentResponse | null>(null);
  const [status, setStatus] = useState<ProviderStatus | null>(null);
  const [sessionGeminiKey, setSessionGeminiKey] = useState('');

  // Default to collapsed on smaller viewports to avoid overlapping the chart
  const [showWatchlist, setShowWatchlist] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [apiModalOpen, setApiModalOpen] = useState(false);
  const [attachedImage, setAttachedImage] = useState<string | null>(null);
  const [attachedMeta, setAttachedMeta] = useState<{ symbol: string; timeframe: Timeframe } | null>(null);
  const [favorites, setFavorites] = useState<string[]>(['BTC-USD', 'ETH-USD', 'EUR-USD', 'XAU-USD', 'NVDA']);
  const [alerts, setAlerts] = useState<PriceAlert[]>([]);
  const [alertMenuOpen, setAlertMenuOpen] = useState(false);
  const [alertPriceInput, setAlertPriceInput] = useState('');
  const [alertDir, setAlertDir] = useState<'above' | 'below'>('above');
  const [alertToast, setAlertToast] = useState<PriceAlert | null>(null);

  const chartRef = useRef<MarketChartHandle | null>(null);
  const ohlcvReqSeqRef = useRef(0);
  const detailsReqSeqRef = useRef(0);
  const ohlcvAbortRef = useRef<AbortController | null>(null);
  const activeKeyRef = useRef(`${selectedAsset.id}:${timeframe}`);

  useEffect(() => {
    activeKeyRef.current = `${selectedAsset.id}:${timeframe}`;
  }, [selectedAsset.id, timeframe]);

  // Load saved favorites, optional session Gemini key & adapt initial drawer visibility
  useEffect(() => {
    try {
      const raw = localStorage.getItem('marketpulse:favorites');
      if (raw) setFavorites(JSON.parse(raw) as string[]);
      const rawAlerts = localStorage.getItem(ALERTS_STORAGE);
      if (rawAlerts) setAlerts(JSON.parse(rawAlerts) as PriceAlert[]);
      const savedKey = sessionStorage.getItem(SESSION_KEY_STORAGE);
      if (savedKey) setSessionGeminiKey(savedKey);
    } catch {
      // ignore storage errors
    }
    setShowWatchlist(window.innerWidth >= 768);
    setShowChat(window.innerWidth >= 1280);
  }, []);

  const handleSaveSessionGeminiKey = useCallback((key: string) => {
    setSessionGeminiKey(key);
    try {
      if (key) sessionStorage.setItem(SESSION_KEY_STORAGE, key);
      else sessionStorage.removeItem(SESSION_KEY_STORAGE);
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleFavorite = useCallback((id: string) => {
    setFavorites((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        localStorage.setItem('marketpulse:favorites', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const handleSelectAsset = useCallback((asset: AssetDefinition) => {
    setSelectedAsset(asset);
    setExtraAssets((prev) =>
      CURATED_ASSETS.some((a) => a.id === asset.id) || prev.some((a) => a.id === asset.id)
        ? prev
        : [asset, ...prev]
    );
  }, []);

  // Automatically clear stale chart screenshots when switching asset or timeframe
  useEffect(() => {
    setAttachedImage(null);
    setAttachedMeta(null);
  }, [selectedAsset.id, timeframe]);

  // Load API key status & global sentiment once
  useEffect(() => {
    fetch('/api/status')
      .then((r) => r.json())
      .then((d: ProviderStatus) => setStatus(d))
      .catch(() => {});

    fetch('/api/market/sentiment')
      .then((r) => r.json())
      .then((d: SentimentResponse) => setSentiment(d))
      .catch(() => {});
  }, []);

  const saveAlerts = useCallback((next: PriceAlert[]) => {
    setAlerts(next);
    try {
      localStorage.setItem(ALERTS_STORAGE, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }, []);

  const addAlert = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      const target = Number(alertPriceInput);
      if (!Number.isFinite(target) || target <= 0) return;
      const alert: PriceAlert = {
        id: `al-${Date.now()}`,
        assetId: selectedAsset.id,
        symbol: selectedAsset.symbol,
        direction: alertDir,
        targetPrice: target,
        triggered: false,
      };
      saveAlerts([alert, ...alerts]);
      setAlertPriceInput('');
      setAlertMenuOpen(false);
    },
    [alertPriceInput, alertDir, selectedAsset.id, selectedAsset.symbol, alerts, saveAlerts]
  );

  // Check active price alerts whenever quotes update
  useEffect(() => {
    if (alerts.length === 0) return;
    const hitItems: PriceAlert[] = [];
    const updated = alerts.map((a) => {
      if (a.triggered) return a;
      const q = quotes[a.assetId];
      if (!q) return a;
      const hit =
        (a.direction === 'above' && q.price >= a.targetPrice) ||
        (a.direction === 'below' && q.price <= a.targetPrice);
      if (hit) {
        const next: PriceAlert = { ...a, triggered: true };
        hitItems.push(next);
        return next;
      }
      return a;
    });
    if (hitItems.length > 0) {
      saveAlerts(updated);
      setAlertToast(hitItems[0]);
    }
  }, [quotes, alerts, saveAlerts]);

  // Poll batch quotes for watchlist
  const fetchQuotes = useCallback(async () => {
    const ids = Array.from(
      new Set([...DEFAULT_WATCHLIST_IDS, ...CURATED_ASSETS.map((a) => a.id), selectedAsset.id])
    );
    try {
      const res = await fetch(
        `/api/market/quote?symbols=${encodeURIComponent(ids.join(','))}&active=${encodeURIComponent(selectedAsset.id)}`
      );
      const json = (await res.json()) as { quotes?: Quote[] };
      if (Array.isArray(json.quotes)) {
        setQuotes((prev) => {
          const next = { ...prev };
          for (const q of json.quotes!) next[q.id] = q;
          return next;
        });
      }
    } catch {
      // ignore transient errors
    }
  }, [selectedAsset.id]);

  useEffect(() => {
    fetchQuotes();
    const timer = setInterval(fetchQuotes, 30_000);
    return () => clearInterval(timer);
  }, [fetchQuotes]);

  // Race-condition-safe OHLCV fetch using AbortController + sequence counter
  const fetchOHLCV = useCallback(async () => {
    ohlcvAbortRef.current?.abort();
    const controller = new AbortController();
    ohlcvAbortRef.current = controller;

    const reqId = ++ohlcvReqSeqRef.current;
    const expectedKey = `${selectedAsset.id}:${timeframe}`;

    setLoadingChart(true);
    try {
      const res = await fetch(
        `/api/market/ohlcv?symbol=${encodeURIComponent(selectedAsset.id)}&timeframe=${timeframe}&category=${selectedAsset.category}`,
        { signal: controller.signal }
      );
      if (!res.ok) return;
      const data = (await res.json()) as OHLCVResponse;

      // Discard stale responses if user already switched symbol or timeframe
      if (
        controller.signal.aborted ||
        reqId !== ohlcvReqSeqRef.current ||
        activeKeyRef.current !== expectedKey
      ) {
        return;
      }

      if (Array.isArray(data.candles)) {
        setCandles(data.candles);
        setOhlcvSource(data.source);
      }
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') return;
    } finally {
      if (reqId === ohlcvReqSeqRef.current) {
        setLoadingChart(false);
      }
    }
  }, [selectedAsset.id, selectedAsset.category, timeframe]);

  useEffect(() => {
    // Clear previous asset's candles immediately so mismatched candles never flash under a new symbol header
    setCandles([]);
    fetchOHLCV();
    return () => {
      ohlcvAbortRef.current?.abort();
    };
  }, [fetchOHLCV]);

  // Race-condition-safe asset details fetch
  useEffect(() => {
    const controller = new AbortController();
    const reqId = ++detailsReqSeqRef.current;
    const assetId = selectedAsset.id;

    fetch(
      `/api/market/details?symbol=${encodeURIComponent(assetId)}&category=${selectedAsset.category}`,
      { signal: controller.signal }
    )
      .then((r) => r.json())
      .then((d: AssetDetailsResponse) => {
        if (!controller.signal.aborted && reqId === detailsReqSeqRef.current && d.id === assetId) {
          setDetails(d);
        }
      })
      .catch(() => {});

    return () => controller.abort();
  }, [selectedAsset.id, selectedAsset.category]);

  // Live Binance WebSocket updates for active crypto pair
  const handleLiveCandle = useCallback(
    (incoming: Candle) => {
      const expectedKey = `${selectedAsset.id}:${timeframe}`;
      if (activeKeyRef.current !== expectedKey) return;

      setCandles((prev) => {
        if (prev.length === 0) return prev;
        const last = prev[prev.length - 1];
        if (incoming.time === last.time) {
          const next = prev.slice();
          next[next.length - 1] = incoming;
          return next;
        }
        if (incoming.time > last.time) {
          return [...prev.slice(-299), incoming];
        }
        return prev;
      });
      setQuotes((prev) => {
        const cur = prev[selectedAsset.id];
        if (!cur) return prev;
        const change = incoming.close - cur.open24h;
        return {
          ...prev,
          [selectedAsset.id]: {
            ...cur,
            price: incoming.close,
            change,
            changePercent: cur.open24h > 0 ? (change / cur.open24h) * 100 : cur.changePercent,
            updatedAt: Date.now(),
          },
        };
      });
    },
    [selectedAsset.id, timeframe]
  );

  useBinanceStream({
    asset: selectedAsset,
    timeframe,
    enabled: ohlcvSource === 'binance' && !loadingChart && candles.length > 0,
    onCandleUpdate: handleLiveCandle,
  });

  const indicators = useMemo(
    () => buildIndicatorSummary(candles, selectedAsset.precision),
    [candles, selectedAsset.precision]
  );

  const activeQuote = quotes[selectedAsset.id] ?? null;

  const chartContext = useMemo(
    () =>
      buildChartContext({
        asset: selectedAsset,
        timeframe,
        quote: activeQuote,
        candles,
        indicators,
        details,
        sentiment: selectedAsset.category === 'crypto' ? sentiment : null,
      }),
    [selectedAsset, timeframe, activeQuote, candles, indicators, details, sentiment]
  );

  const handleCaptureForAI = useCallback(() => {
    const img = chartRef.current?.captureScreenshot();
    if (img) {
      setAttachedImage(img);
      setAttachedMeta({ symbol: selectedAsset.symbol, timeframe });
      setShowChat(true);
    }
  }, [selectedAsset.symbol, timeframe]);

  const handleClearAttachment = useCallback(() => {
    setAttachedImage(null);
    setAttachedMeta(null);
  }, []);

  const handleToggleIndicator = useCallback((key: keyof Omit<IndicatorToggles, 'oscillator'>) => {
    setToggles((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);

  const isUp = (activeQuote?.changePercent ?? 0) >= 0;
  const sourceBadge = SOURCE_LABELS[ohlcvSource];

  return (
    <div className="h-screen w-screen flex flex-col bg-[#090d16] text-[#e8edf5] overflow-hidden">
      <TopTickerBar
        quotes={quotes}
        selectedId={selectedAsset.id}
        onSelectAsset={handleSelectAsset}
        sentiment={sentiment}
        status={status}
        hasSessionGeminiKey={Boolean(sessionGeminiKey)}
        onToggleWatchlist={() => {
          setShowWatchlist((v) => {
            const next = !v;
            if (next && typeof window !== 'undefined' && window.innerWidth < 768) {
              setShowChat(false);
            }
            return next;
          });
        }}
        onToggleChat={() => {
          setShowChat((v) => {
            const next = !v;
            if (next && typeof window !== 'undefined' && window.innerWidth < 768) {
              setShowWatchlist(false);
            }
            return next;
          });
        }}
        onOpenApiModal={() => setApiModalOpen(true)}
      />

      <div className="relative flex-1 flex min-h-0 overflow-hidden">
        {showWatchlist && (
          <>
            <div className="hidden md:flex h-full shrink-0">
              <WatchlistSidebar
                selectedId={selectedAsset.id}
                quotes={quotes}
                favorites={favorites}
                onToggleFavorite={toggleFavorite}
                onSelectAsset={handleSelectAsset}
                extraAssets={extraAssets}
              />
            </div>
            <div className="md:hidden fixed inset-0 top-13 z-40 flex bg-black/50 backdrop-blur-[1px]">
              <WatchlistSidebar
                selectedId={selectedAsset.id}
                quotes={quotes}
                favorites={favorites}
                onToggleFavorite={toggleFavorite}
                onSelectAsset={(asset) => {
                  handleSelectAsset(asset);
                  setShowWatchlist(false);
                }}
                extraAssets={extraAssets}
                onClose={() => setShowWatchlist(false)}
              />
              <button
                type="button"
                aria-label="Close watchlist backdrop"
                className="flex-1"
                onClick={() => setShowWatchlist(false)}
              />
            </div>
          </>
        )}

        {/* Center Chart & Deep Market Info */}
        <main className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
          {/* Active Asset Header */}
          <div className="px-3.5 py-2 border-b border-[#1e293d] bg-[#0b101b] flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-base sm:text-lg font-bold tracking-tight text-white">
                    {selectedAsset.symbol}
                  </h1>
                  <span className="text-xs text-slate-400 truncate">{selectedAsset.name}</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800/90 text-slate-300 uppercase">
                    {selectedAsset.category}
                  </span>
                  <button
                    onClick={() => setApiModalOpen(true)}
                    className={`text-[10px] px-2 py-0.5 rounded border font-medium cursor-pointer ${sourceBadge.className}`}
                  >
                    {loadingChart && candles.length === 0 ? 'Loading…' : sourceBadge.label}
                  </button>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-4">
              {activeQuote && (
                <>
                  <div className="flex items-baseline gap-2">
                    <span className="text-lg sm:text-xl font-mono font-bold tabular-nums text-white">
                      {formatPrice(activeQuote.price, selectedAsset.precision)}
                    </span>
                    <span
                      className={`flex items-center gap-0.5 text-xs font-mono font-semibold tabular-nums ${
                        isUp ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {isUp ? (
                        <TrendingUp className="w-3.5 h-3.5" />
                      ) : (
                        <TrendingDown className="w-3.5 h-3.5" />
                      )}
                      {formatPercent(activeQuote.changePercent)}
                    </span>
                  </div>

                  <div className="hidden xl:flex items-center gap-4 text-[11px] font-mono tabular-nums border-l border-[#1e293d] pl-4">
                    <div>
                      <div className="text-[9px] text-slate-500 uppercase">24h High</div>
                      <div className="text-slate-200">
                        {formatPrice(activeQuote.high24h, selectedAsset.precision)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[9px] text-slate-500 uppercase">24h Low</div>
                      <div className="text-slate-200">
                        {formatPrice(activeQuote.low24h, selectedAsset.precision)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[9px] text-slate-500 uppercase">24h Vol</div>
                      <div className="text-slate-200">
                        {formatCompactNumber(activeQuote.volume24h)}
                      </div>
                    </div>
                  </div>
                </>
              )}

              <div className="relative">
                <button
                  onClick={() => {
                    if (!alertMenuOpen && activeQuote) {
                      setAlertPriceInput(activeQuote.price.toFixed(selectedAsset.precision));
                    }
                    setAlertMenuOpen((v) => !v);
                  }}
                  title="Price alerts"
                  aria-label="Manage price alerts"
                  className={`relative p-1.5 rounded-md border transition-colors cursor-pointer ${
                    alerts.some((a) => a.assetId === selectedAsset.id && !a.triggered)
                      ? 'border-amber-500/50 bg-amber-500/15 text-amber-300'
                      : 'border-[#1e293d] bg-[#101726] text-slate-400 hover:text-white hover:border-slate-600'
                  }`}
                >
                  <Bell className="w-3.5 h-3.5" />
                  {alerts.some((a) => a.assetId === selectedAsset.id && !a.triggered) && (
                    <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-amber-400" />
                  )}
                </button>

                {alertMenuOpen && (
                  <div className="absolute right-0 mt-1.5 w-64 rounded-lg border border-[#24324d] bg-[#0e1523] shadow-2xl p-2.5 z-50 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-white">
                        Alert: {selectedAsset.symbol}
                      </span>
                      <button
                        type="button"
                        onClick={() => setAlertMenuOpen(false)}
                        className="text-slate-400 hover:text-white cursor-pointer"
                        aria-label="Close alerts"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <form onSubmit={addAlert} className="space-y-1.5">
                      <div className="flex gap-1">
                        <select
                          value={alertDir}
                          onChange={(e) => setAlertDir(e.target.value as 'above' | 'below')}
                          className="bg-[#090d16] border border-[#1a2438] rounded px-1.5 py-1 text-[11px] text-slate-200"
                        >
                          <option value="above">Above</option>
                          <option value="below">Below</option>
                        </select>
                        <input
                          type="number"
                          step="any"
                          value={alertPriceInput}
                          onChange={(e) => setAlertPriceInput(e.target.value)}
                          placeholder="Target price"
                          className="flex-1 min-w-0 bg-[#090d16] border border-[#1a2438] rounded px-2 py-1 text-[11px] font-mono text-slate-100"
                        />
                      </div>
                      <button
                        type="submit"
                        className="w-full py-1 rounded bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-medium cursor-pointer"
                      >
                        Add Price Alert
                      </button>
                    </form>

                    {alerts.length > 0 && (
                      <div className="border-t border-[#1e293d] pt-1.5 max-h-36 overflow-y-auto space-y-1">
                        {alerts.map((a) => (
                          <div
                            key={a.id}
                            className="flex items-center justify-between text-[10px] font-mono bg-[#090d16] px-2 py-1 rounded"
                          >
                            <span className={a.triggered ? 'text-amber-300' : 'text-slate-300'}>
                              {a.symbol} {a.direction === 'above' ? '≥' : '≤'} {a.targetPrice}
                              {a.triggered ? ' (Hit)' : ''}
                            </span>
                            <button
                              type="button"
                              onClick={() => saveAlerts(alerts.filter((x) => x.id !== a.id))}
                              className="text-slate-500 hover:text-rose-400 cursor-pointer"
                              aria-label="Delete alert"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <button
                onClick={fetchOHLCV}
                title="Refresh candles"
                aria-label="Refresh candles"
                className="p-1.5 rounded-md border border-[#1e293d] bg-[#101726] text-slate-400 hover:text-white hover:border-slate-600 transition-colors cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingChart ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          <ChartToolbar
            timeframe={timeframe}
            onTimeframeChange={setTimeframe}
            chartType={chartType}
            onChartTypeChange={setChartType}
            toggles={toggles}
            onToggle={handleToggleIndicator}
            onOscillatorChange={(osc) => setToggles((prev) => ({ ...prev, oscillator: osc }))}
            onCaptureForAI={handleCaptureForAI}
          />

          <MarketChart
            ref={chartRef}
            candles={candles}
            precision={selectedAsset.precision}
            symbol={selectedAsset.symbol}
            chartType={chartType}
            toggles={toggles}
            indicators={indicators}
            loading={loadingChart && candles.length === 0}
          />

          {toggles.oscillator !== 'none' && (
            <OscillatorPane
              candles={candles}
              mode={toggles.oscillator}
              precision={selectedAsset.precision}
            />
          )}

          <AssetInfoTabs
            asset={selectedAsset}
            quote={activeQuote}
            details={details}
            indicators={indicators}
            sentiment={sentiment}
            quotes={quotes}
            onSelectCompareAsset={(id) => {
              const target = getAssetById(id);
              if (target) handleSelectAsset(target);
            }}
          />
        </main>

        {showChat && (
          <>
            <div className="hidden xl:flex h-full shrink-0">
              <GeminiAnalystPanel
                asset={selectedAsset}
                timeframe={timeframe}
                chartContext={chartContext}
                status={status}
                sessionGeminiKey={sessionGeminiKey}
                attachedImage={attachedImage}
                attachedMeta={attachedMeta}
                onClearAttachedImage={handleClearAttachment}
                onCaptureChart={handleCaptureForAI}
                onOpenApiModal={() => setApiModalOpen(true)}
              />
            </div>
            <div className="xl:hidden fixed inset-0 top-13 z-40 flex justify-end bg-black/50 backdrop-blur-[1px]">
              <button
                type="button"
                aria-label="Close Gemini panel backdrop"
                className="flex-1"
                onClick={() => setShowChat(false)}
              />
              <GeminiAnalystPanel
                asset={selectedAsset}
                timeframe={timeframe}
                chartContext={chartContext}
                status={status}
                sessionGeminiKey={sessionGeminiKey}
                attachedImage={attachedImage}
                attachedMeta={attachedMeta}
                onClearAttachedImage={handleClearAttachment}
                onCaptureChart={handleCaptureForAI}
                onOpenApiModal={() => setApiModalOpen(true)}
                onClose={() => setShowChat(false)}
              />
            </div>
          </>
        )}
      </div>

      <ApiStatusModal
        open={apiModalOpen}
        onClose={() => setApiModalOpen(false)}
        status={status}
        sessionGeminiKey={sessionGeminiKey}
        onSaveSessionGeminiKey={handleSaveSessionGeminiKey}
      />

      {alertToast && (
        <div className="fixed bottom-4 right-4 z-50 max-w-xs rounded-xl border border-amber-500/50 bg-[#121a2a] shadow-2xl px-3.5 py-2.5 flex items-center gap-3">
          <Bell className="w-4 h-4 text-amber-400 shrink-0" />
          <div className="text-xs flex-1 min-w-0">
            <div className="font-semibold text-amber-300">Price Alert Triggered</div>
            <div className="text-slate-200 font-mono text-[11px]">
              {alertToast.symbol} {alertToast.direction === 'above' ? '≥' : '≤'}{' '}
              {alertToast.targetPrice}
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              const target = getAssetById(alertToast.assetId);
              if (target) handleSelectAsset(target);
              setAlertToast(null);
            }}
            className="text-[10px] font-medium px-2 py-1 rounded bg-amber-500/20 text-amber-200 hover:bg-amber-500/30 cursor-pointer shrink-0"
          >
            View
          </button>
          <button
            type="button"
            onClick={() => setAlertToast(null)}
            className="text-slate-400 hover:text-white cursor-pointer shrink-0"
            aria-label="Dismiss alert"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
