'use client';

import React, { useMemo, useState } from 'react';
import { ExternalLink, Gauge, Globe, Newspaper, Scale } from 'lucide-react';
import { formatCompactNumber, formatPercent, formatPrice } from '@/lib/symbols';
import {
  AssetDefinition,
  AssetDetailsResponse,
  IndicatorSummary,
  Quote,
  SentimentResponse,
} from '@/lib/types';
import { TechnicalGauge } from './TechnicalGauge';

interface AssetInfoTabsProps {
  asset: AssetDefinition;
  quote: Quote | null;
  details: AssetDetailsResponse | null;
  indicators: IndicatorSummary;
  sentiment: SentimentResponse | null;
  quotes: Record<string, Quote>;
  onSelectCompareAsset?: (id: string) => void;
}

type InfoTab = 'overview' | 'technicals' | 'news' | 'compare';

export function AssetInfoTabs({
  asset,
  quote,
  details,
  indicators,
  sentiment,
  quotes,
  onSelectCompareAsset,
}: AssetInfoTabsProps) {
  const [tab, setTab] = useState<InfoTab>('overview');

  const compareRows = useMemo(() => {
    const benchmarkIds = [
      'BTC-USD',
      'ETH-USD',
      'SOL-USD',
      'EUR-USD',
      'GBP-USD',
      'USD-JPY',
      'XAU-USD',
      'XAG-USD',
      'WTI-USD',
      'SPY',
      'QQQ',
      'DIA',
      'NVDA',
      'AAPL',
      'TSLA',
    ];
    return benchmarkIds
      .map((id) => ({ id, q: quotes[id] }))
      .filter((r) => Boolean(r.q));
  }, [quotes]);

  const topMovers = useMemo(() => {
    const list = Object.values(quotes).filter((q) => Number.isFinite(q.changePercent));
    const gainers = [...list].sort((a, b) => b.changePercent - a.changePercent).slice(0, 4);
    const losers = [...list].sort((a, b) => a.changePercent - b.changePercent).slice(0, 4);
    return { gainers, losers };
  }, [quotes]);

  const rangePct = useMemo(() => {
    const r = details?.range52w;
    if (!r || r.high <= r.low) return 50;
    return Math.max(0, Math.min(100, ((r.current - r.low) / (r.high - r.low)) * 100));
  }, [details?.range52w]);

  const p = asset.precision;

  return (
    <section className="h-60 border-t border-[#1e293d] bg-[#0b101b] flex flex-col shrink-0 overflow-hidden">
      {/* Tab bar */}
      <div className="px-3 h-9 border-b border-[#1e293d] flex items-center gap-1 bg-[#0d1320] shrink-0">
        {(
          [
            { id: 'overview', label: 'Overview & Stats', icon: Globe },
            { id: 'technicals', label: 'Technicals', icon: Gauge },
            { id: 'news', label: 'News & Catalysts', icon: Newspaper },
            { id: 'compare', label: 'Cross-Market', icon: Scale },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              aria-label={item.label}
              title={item.label}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                active
                  ? 'bg-[#1a253b] text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">{item.label}</span>
            </button>
          );
        })}

        {quote && (
          <div className="ml-auto hidden lg:flex items-center gap-3 text-[10px] font-mono text-slate-400 whitespace-nowrap shrink-0">
            <span>
              24h L/H:{' '}
              <span className="text-slate-200">
                {formatPrice(quote.low24h, p)} – {formatPrice(quote.high24h, p)}
              </span>
            </span>
            {indicators.atrPercent !== null && (
              <span>
                ATR: <span className="text-indigo-300">{indicators.atrPercent.toFixed(2)}%</span>
              </span>
            )}
          </div>
        )}
      </div>

      {/* Tab Body */}
      <div className="flex-1 overflow-y-auto p-3">
        {tab === 'overview' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            <div className="lg:col-span-8 space-y-2.5">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {(details?.stats ?? []).map((s) => (
                  <div
                    key={s.label}
                    className="rounded-md border border-[#1a2438] bg-[#0f1625] px-2.5 py-2"
                  >
                    <div className="text-[10px] text-slate-500 uppercase tracking-wide">
                      {s.label}
                    </div>
                    <div
                      className={`text-xs font-mono font-semibold tabular-nums mt-0.5 ${
                        s.tone === 'positive'
                          ? 'text-emerald-400'
                          : s.tone === 'negative'
                          ? 'text-rose-400'
                          : s.tone === 'accent'
                          ? 'text-sky-300'
                          : 'text-slate-100'
                      }`}
                    >
                      {s.value}
                    </div>
                    {s.hint && <div className="text-[10px] text-slate-500 mt-0.5">{s.hint}</div>}
                  </div>
                ))}
              </div>

              {details?.range52w && (
                <div className="rounded-md border border-[#1a2438] bg-[#0f1625] px-3 py-2">
                  <div className="flex items-center justify-between text-[10px] text-slate-400 mb-1.5">
                    <span>
                      {asset.category === 'crypto' ? 'Historical Range (ATL – ATH)' : 'Reference 52W Range'}
                    </span>
                    <span className="font-mono text-slate-200">
                      {formatPrice(details.range52w.low, p)} — {formatPrice(details.range52w.high, p)}
                    </span>
                  </div>
                  <div className="relative h-1.5 rounded-full bg-[#1d2a42]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-400"
                      style={{ width: `${rangePct}%` }}
                    />
                    <div
                      className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full bg-white shadow"
                      style={{ left: `${rangePct}%` }}
                    />
                  </div>
                </div>
              )}

              <p className="text-[11px] text-slate-400 leading-relaxed">
                {details?.description ?? asset.description}
              </p>
            </div>

            <div className="lg:col-span-4 space-y-2">
              <TechnicalGauge summary={indicators} />
              {asset.category === 'crypto' && sentiment ? (
                <div className="rounded-lg border border-[#1e293d] bg-[#0c121e] px-3 py-2 text-[11px] space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">Crypto Fear &amp; Greed</span>
                    <span className="font-mono font-semibold text-emerald-400 whitespace-nowrap">
                      {sentiment.fearGreedValue}/100 ({sentiment.fearGreedLabel})
                    </span>
                  </div>
                  {sentiment.btcDominance !== undefined && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-400">BTC Dominance</span>
                      <span className="font-mono text-slate-200">
                        {sentiment.btcDominance.toFixed(1)}%
                      </span>
                    </div>
                  )}
                  {sentiment.totalMarketCapUsd !== undefined && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-400">Total Crypto MCap</span>
                      <span className="font-mono text-slate-200">
                        ${formatCompactNumber(sentiment.totalMarketCapUsd)}
                      </span>
                    </div>
                  )}
                </div>
              ) : (
                <div className="rounded-lg border border-[#1e293d] bg-[#0c121e] px-3 py-2 text-[11px] space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">Asset Class</span>
                    <span className="font-medium text-sky-300 uppercase">{asset.category}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">Venue</span>
                    <span className="text-slate-200">{asset.exchange}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">Price Precision</span>
                    <span className="font-mono text-slate-200">{asset.precision} decimals</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'technicals' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            <div className="lg:col-span-4 space-y-2">
              <TechnicalGauge summary={indicators} />
              {indicators.pivots && (
                <div className="rounded-lg border border-[#1e293d] bg-[#0c121e] p-2.5">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                    Floor Pivot Levels
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 text-center font-mono text-[10px] tabular-nums">
                    <div className="bg-rose-500/10 border border-rose-500/20 rounded px-1.5 py-1 text-rose-300 flex items-center justify-between gap-1">
                      <span className="text-[9px] text-rose-400/80">R2</span>
                      <span>{formatPrice(indicators.pivots.r2, p)}</span>
                    </div>
                    <div className="bg-rose-500/10 border border-rose-500/20 rounded px-1.5 py-1 text-rose-400 flex items-center justify-between gap-1">
                      <span className="text-[9px] text-rose-400/80">R1</span>
                      <span>{formatPrice(indicators.pivots.r1, p)}</span>
                    </div>
                    <div className="bg-slate-800/80 border border-slate-700/60 rounded px-1.5 py-1 text-slate-200 flex items-center justify-between gap-1">
                      <span className="text-[9px] text-slate-400">P</span>
                      <span>{formatPrice(indicators.pivots.pivot, p)}</span>
                    </div>
                    <div className="bg-emerald-500/10 border border-emerald-500/20 rounded px-1.5 py-1 text-emerald-400 flex items-center justify-between gap-1">
                      <span className="text-[9px] text-emerald-400/80">S1</span>
                      <span>{formatPrice(indicators.pivots.s1, p)}</span>
                    </div>
                    <div className="bg-emerald-500/10 border border-emerald-500/20 rounded px-1.5 py-1 text-emerald-300 flex items-center justify-between gap-1">
                      <span className="text-[9px] text-emerald-400/80">S2</span>
                      <span>{formatPrice(indicators.pivots.s2, p)}</span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="rounded-lg border border-[#1e293d] bg-[#0c121e] p-2.5">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  Oscillators
                </div>
                <div className="divide-y divide-[#172133]">
                  {indicators.signals
                    .filter((s) => s.group === 'oscillator')
                    .map((s) => (
                      <div key={s.name} className="py-1 flex items-center justify-between text-[11px]">
                        <span className="text-slate-300">{s.name}</span>
                        <div className="flex items-center gap-3 font-mono">
                          <span className="text-slate-200">{s.value}</span>
                          <span
                            className={`w-12 text-right font-semibold ${
                              s.signal === 'Buy'
                                ? 'text-emerald-400'
                                : s.signal === 'Sell'
                                ? 'text-rose-400'
                                : 'text-slate-400'
                            }`}
                          >
                            {s.signal}
                          </span>
                        </div>
                      </div>
                    ))}
                </div>
              </div>

              <div className="rounded-lg border border-[#1e293d] bg-[#0c121e] p-2.5">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  Moving Averages
                </div>
                <div className="divide-y divide-[#172133]">
                  {indicators.signals
                    .filter((s) => s.group === 'ma')
                    .map((s) => (
                      <div key={s.name} className="py-1 flex items-center justify-between text-[11px]">
                        <span className="text-slate-300">{s.name}</span>
                        <div className="flex items-center gap-3 font-mono">
                          <span className="text-slate-200">{s.value}</span>
                          <span
                            className={`w-12 text-right font-semibold ${
                              s.signal === 'Buy'
                                ? 'text-emerald-400'
                                : s.signal === 'Sell'
                                ? 'text-rose-400'
                                : 'text-slate-400'
                            }`}
                          >
                            {s.signal}
                          </span>
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {tab === 'news' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {(details?.news ?? []).map((item, idx) => (
              <a
                key={`${item.title}-${idx}`}
                href={item.url === '#' ? undefined : item.url}
                target={item.url === '#' ? undefined : '_blank'}
                rel="noopener noreferrer"
                className="rounded-lg border border-[#1a2438] bg-[#0f1625] p-2.5 hover:border-indigo-500/40 transition-colors flex flex-col gap-1"
              >
                <div className="flex items-center justify-between text-[10px] text-slate-500">
                  <span className="font-medium text-indigo-300">{item.source}</span>
                  <span className="flex items-center gap-1">
                    {new Date(item.publishedAt).toLocaleString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                    {item.url !== '#' && <ExternalLink className="w-3 h-3" />}
                  </span>
                </div>
                <p className="text-xs font-medium text-slate-100 leading-snug">{item.title}</p>
                {item.summary && (
                  <p className="text-[11px] text-slate-400 line-clamp-2">{item.summary}</p>
                )}
              </a>
            ))}
          </div>
        )}

        {tab === 'compare' && (
          <div className="space-y-3">
            {/* Top Movers mini-leaderboard across all loaded markets */}
            {(topMovers.gainers.length > 0 || topMovers.losers.length > 0) && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-2">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-400 mb-1">
                    Top Gainers (24h)
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {topMovers.gainers.map((g) => (
                      <button
                        key={g.id}
                        onClick={() => onSelectCompareAsset?.(g.id)}
                        className="px-2 py-1 rounded border border-emerald-500/25 bg-[#0c121e] hover:border-emerald-400/60 text-[10px] font-mono flex items-center gap-1.5 cursor-pointer"
                      >
                        <span className="font-sans font-semibold text-slate-200">{g.symbol}</span>
                        <span className="text-emerald-400">{formatPercent(g.changePercent)}</span>
                      </button>
                    ))}
                  </div>
                </div>
                <div className="rounded-lg border border-rose-500/20 bg-rose-500/5 p-2">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-rose-400 mb-1">
                    Top Losers (24h)
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {topMovers.losers.map((l) => (
                      <button
                        key={l.id}
                        onClick={() => onSelectCompareAsset?.(l.id)}
                        className="px-2 py-1 rounded border border-rose-500/25 bg-[#0c121e] hover:border-rose-400/60 text-[10px] font-mono flex items-center gap-1.5 cursor-pointer"
                      >
                        <span className="font-sans font-semibold text-slate-200">{l.symbol}</span>
                        <span className="text-rose-400">{formatPercent(l.changePercent)}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-[10px] uppercase tracking-wider text-slate-500 border-b border-[#1a2438]">
                    <th className="text-left py-1.5 px-2">Benchmark</th>
                    <th className="text-right py-1.5 px-2">Last Price</th>
                    <th className="text-right py-1.5 px-2">24h Change</th>
                    <th className="text-right py-1.5 px-2">24h Spread vs {asset.symbol}</th>
                    <th className="text-right py-1.5 px-2">Feed</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#151e30] font-mono tabular-nums">
                  {compareRows.map(({ id, q }) => {
                    const spread = quote ? quote.changePercent - q.changePercent : 0;
                    return (
                      <tr
                        key={id}
                        onClick={() => onSelectCompareAsset?.(id)}
                        className="hover:bg-[#121a2b] cursor-pointer transition-colors"
                      >
                        <td className="py-1.5 px-2 font-sans font-semibold text-slate-200">
                          {q.symbol}
                        </td>
                        <td className="py-1.5 px-2 text-right text-slate-100">
                          {formatPrice(q.price)}
                        </td>
                        <td
                          className={`py-1.5 px-2 text-right ${
                            q.changePercent >= 0 ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {formatPercent(q.changePercent)}
                        </td>
                        <td
                          className={`py-1.5 px-2 text-right ${
                            spread >= 0 ? 'text-sky-300' : 'text-amber-300'
                          }`}
                        >
                          {quote ? `${spread >= 0 ? '+' : ''}${spread.toFixed(2)}%` : '—'}
                        </td>
                        <td className="py-1.5 px-2 text-right font-sans text-[10px] uppercase text-slate-500">
                          {q.source}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
