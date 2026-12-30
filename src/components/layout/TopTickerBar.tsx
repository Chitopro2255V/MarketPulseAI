'use client';

import React, { useEffect, useState } from 'react';
import { Activity, KeyRound, PanelLeft, Search, Sparkles } from 'lucide-react';
import { formatPercent, formatPrice, getAssetById, TICKER_BAR_IDS } from '@/lib/symbols';
import { AssetDefinition, ProviderStatus, Quote, SentimentResponse } from '@/lib/types';

interface TopTickerBarProps {
  quotes: Record<string, Quote>;
  selectedId: string;
  onSelectAsset: (asset: AssetDefinition) => void;
  sentiment: SentimentResponse | null;
  status: ProviderStatus | null;
  hasSessionGeminiKey: boolean;
  onToggleWatchlist: () => void;
  onToggleChat: () => void;
  onOpenApiModal: () => void;
}

export function TopTickerBar({
  quotes,
  selectedId,
  onSelectAsset,
  sentiment,
  status,
  hasSessionGeminiKey,
  onToggleWatchlist,
  onToggleChat,
  onOpenApiModal,
}: TopTickerBarProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<AssetDefinition[]>([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/market/search?q=${encodeURIComponent(trimmed)}`);
        const json = (await res.json()) as { results?: AssetDefinition[] };
        setResults(json.results ?? []);
      } catch {
        setResults([]);
      }
    }, 180);
    return () => clearTimeout(timer);
  }, [query]);

  const connectedCount = status
    ? [
        status.gemini || hasSessionGeminiKey,
        status.twelveData,
        status.coingecko,
        status.finnhub,
      ].filter(Boolean).length
    : hasSessionGeminiKey
    ? 1
    : 0;

  return (
    <header className="h-13 border-b border-[#1e293d] bg-[#0b101b]/95 backdrop-blur px-3 flex items-center gap-3 shrink-0 z-30">
      {/* Left: Brand & sidebar toggle */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          onClick={onToggleWatchlist}
          title="Toggle Watchlist"
          className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-[#161f32] transition-colors cursor-pointer"
        >
          <PanelLeft className="w-4 h-4" />
        </button>
        <div className="flex items-center gap-2 select-none">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-indigo-500 via-sky-500 to-emerald-400 flex items-center justify-center shadow-lg shadow-indigo-500/20">
            <Activity className="w-4 h-4 text-slate-950 stroke-[2.5]" />
          </div>
          <div className="hidden sm:flex flex-col leading-none">
            <span className="font-semibold text-sm tracking-tight text-white">
              MarketPulse <span className="text-indigo-400">AI</span>
            </span>
            <span className="text-[10px] text-slate-500 tracking-wider uppercase">
              Multi-Asset Terminal
            </span>
          </div>
        </div>
      </div>

      {/* Center: Pinned Tickers */}
      <div className="hidden xl:flex items-center gap-1 overflow-hidden flex-1 min-w-0 px-1">
        {TICKER_BAR_IDS.map((id, idx) => {
          const asset = getAssetById(id);
          if (!asset) return null;
          const q = quotes[id];
          const up = (q?.changePercent ?? 0) >= 0;
          const active = selectedId === id;
          const hideBelow2xl = idx >= 4 ? 'hidden 2xl:flex' : 'flex';
          return (
            <button
              key={id}
              onClick={() => onSelectAsset(asset)}
              className={`${hideBelow2xl} items-center gap-1.5 px-2 py-1 rounded-md border text-[11px] transition-all shrink-0 cursor-pointer ${
                active
                  ? 'border-indigo-500/60 bg-indigo-500/10 text-white'
                  : 'border-[#1a2438] bg-[#0f1625] text-slate-300 hover:border-slate-600'
              }`}
            >
              <span className="font-semibold tracking-tight">{asset.symbol.replace('/USD', '')}</span>
              <span className="font-mono tabular-nums text-slate-200">
                {q ? formatPrice(q.price, asset.precision) : '—'}
              </span>
              {q && (
                <span
                  className={`font-mono tabular-nums text-[10px] font-medium ${
                    up ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {formatPercent(q.changePercent)}
                </span>
              )}
            </button>
          );
        })}

        {sentiment && (
          <div
            className="flex items-center gap-1.5 px-2 py-1 rounded-md border border-[#1a2438] bg-[#0f1625] text-[11px] shrink-0"
            title={`Crypto Fear & Greed Index: ${sentiment.fearGreedLabel}`}
          >
            <span className="text-slate-400">F&amp;G</span>
            <span
              className={`font-mono font-semibold tabular-nums ${
                sentiment.fearGreedValue >= 55
                  ? 'text-emerald-400'
                  : sentiment.fearGreedValue <= 40
                  ? 'text-rose-400'
                  : 'text-amber-300'
              }`}
            >
              {sentiment.fearGreedValue}
            </span>
          </div>
        )}
      </div>

      {/* Right: Search, API status, AI Chat toggle */}
      <div className="flex items-center gap-2 ml-auto shrink-0">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onFocus={() => setOpen(true)}
            onBlur={() => setTimeout(() => setOpen(false), 180)}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
            }}
            placeholder="Search BTC, EUR/USD, XAU, NVDA..."
            className="w-32 sm:w-52 md:w-64 pl-8 pr-2.5 py-1.5 text-xs rounded-md bg-[#111827] border border-[#1e293d] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500/70 transition-colors"
          />
          {open && results.length > 0 && (
            <div className="absolute right-0 mt-1.5 w-72 rounded-lg border border-[#24324d] bg-[#0f1625] shadow-2xl overflow-hidden z-50">
              {results.map((item) => (
                <button
                  key={`${item.category}-${item.id}`}
                  onMouseDown={() => {
                    onSelectAsset(item);
                    setQuery('');
                    setOpen(false);
                  }}
                  className="w-full px-3 py-2 text-left flex items-center justify-between hover:bg-[#172136] transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-semibold text-white">{item.symbol}</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 uppercase">
                        {item.category}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 truncate">{item.name}</p>
                  </div>
                  <span className="text-[10px] text-slate-500 shrink-0 ml-2">{item.exchange}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <button
          onClick={onOpenApiModal}
          className="flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-md border border-[#1e293d] bg-[#111827] hover:border-slate-600 text-xs text-slate-300 transition-colors cursor-pointer"
          title="API Keys & Data Source Status"
          aria-label={`API Keys (${connectedCount} of 4 connected)`}
        >
          <KeyRound className="w-3.5 h-3.5 text-amber-400" />
          <span className="hidden md:inline">APIs</span>
          <span className="font-mono text-[10px] px-1 py-0.5 rounded bg-slate-800 text-slate-300">
            {connectedCount}/4
          </span>
        </button>

        <button
          onClick={onToggleChat}
          className="flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-md bg-indigo-600/90 hover:bg-indigo-500 text-xs font-medium text-white shadow-sm shadow-indigo-500/20 transition-colors cursor-pointer"
          title="Toggle Gemini AI Analyst"
          aria-label="Toggle Gemini AI Analyst"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Gemini AI</span>
        </button>
      </div>
    </header>
  );
}
