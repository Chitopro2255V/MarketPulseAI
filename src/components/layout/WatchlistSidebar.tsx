'use client';

import React, { useMemo, useState } from 'react';
import { Star, X } from 'lucide-react';
import { CURATED_ASSETS, formatPercent, formatPrice } from '@/lib/symbols';
import { AssetCategory, AssetDefinition, Quote } from '@/lib/types';
import { Sparkline } from '../info/Sparkline';

interface WatchlistSidebarProps {
  selectedId: string;
  quotes: Record<string, Quote>;
  favorites: string[];
  onToggleFavorite: (id: string) => void;
  onSelectAsset: (asset: AssetDefinition) => void;
  extraAssets: AssetDefinition[];
  onClose?: () => void;
}

const TABS: Array<{ value: 'all' | 'fav' | AssetCategory; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'crypto', label: 'Crypto' },
  { value: 'forex', label: 'FX' },
  { value: 'metal', label: 'Metals' },
  { value: 'stock', label: 'Stocks' },
  { value: 'fav', label: '★' },
];

export function WatchlistSidebar({
  selectedId,
  quotes,
  favorites,
  onToggleFavorite,
  onSelectAsset,
  extraAssets,
  onClose,
}: WatchlistSidebarProps) {
  const [tab, setTab] = useState<'all' | 'fav' | AssetCategory>('all');
  const [filter, setFilter] = useState('');

  const allAssets = useMemo(() => {
    const map = new Map<string, AssetDefinition>();
    for (const a of CURATED_ASSETS) map.set(a.id, a);
    for (const a of extraAssets) {
      if (!map.has(a.id)) map.set(a.id, a);
    }
    return Array.from(map.values());
  }, [extraAssets]);

  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return allAssets.filter((a) => {
      if (tab === 'fav' && !favorites.includes(a.id)) return false;
      if (tab !== 'all' && tab !== 'fav' && a.category !== tab) return false;
      if (!q) return true;
      return (
        a.symbol.toLowerCase().includes(q) ||
        a.name.toLowerCase().includes(q) ||
        a.id.toLowerCase().includes(q)
      );
    });
  }, [allAssets, tab, filter, favorites]);

  return (
    <aside className="w-64 xl:w-72 border-r border-[#1e293d] bg-[#0c121e] flex flex-col shrink-0 h-full overflow-hidden">
      <div className="p-2.5 border-b border-[#1e293d] space-y-2 shrink-0">
        <div className="flex items-center justify-between">
          <h2 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Markets &amp; Watchlist
          </h2>
          <span className="text-[10px] font-mono text-slate-500 ml-auto">{filtered.length} assets</span>
          {onClose && (
            <button
              onClick={onClose}
              aria-label="Close watchlist"
              className="ml-2 p-1 rounded text-slate-400 hover:text-white hover:bg-[#172136] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-6 gap-1 bg-[#090d16] p-0.5 rounded-md border border-[#1a2438]">
          {TABS.map((t) => (
            <button
              key={t.value}
              onClick={() => setTab(t.value)}
              className={`py-1 text-[10px] font-medium rounded transition-colors cursor-pointer ${
                tab === t.value
                  ? 'bg-[#1b2740] text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <input
          type="text"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Filter watchlist..."
          className="w-full px-2.5 py-1.5 text-[11px] rounded-md bg-[#090d16] border border-[#1a2438] text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500/60"
        />
      </div>

      <div className="flex-1 overflow-y-auto divide-y divide-[#151e30]">
        {filtered.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500">
            {tab === 'fav' ? 'Star any asset to pin it here.' : 'No matching assets.'}
          </div>
        ) : (
          filtered.map((asset) => {
            const q = quotes[asset.id];
            const active = selectedId === asset.id;
            const up = (q?.changePercent ?? 0) >= 0;
            const isFav = favorites.includes(asset.id);
            return (
              <div
                key={asset.id}
                onClick={() => onSelectAsset(asset)}
                className={`group px-2.5 py-2 flex items-center gap-2 cursor-pointer transition-colors ${
                  active
                    ? 'bg-indigo-500/12 border-l-2 border-indigo-400 pl-2'
                    : 'hover:bg-[#121a2b] border-l-2 border-transparent pl-2'
                }`}
              >
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleFavorite(asset.id);
                  }}
                  aria-label={`Toggle favorite ${asset.symbol}`}
                  className="text-slate-600 hover:text-amber-400 transition-colors cursor-pointer shrink-0"
                >
                  <Star
                    className={`w-3 h-3 ${isFav ? 'fill-amber-400 text-amber-400' : ''}`}
                  />
                </button>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1">
                    <span className="text-xs font-semibold text-slate-100 truncate">
                      {asset.symbol}
                    </span>
                    {q?.source === 'demo' && (
                      <span
                        title="Simulated demo feed — add TWELVE_DATA_API_KEY for live data"
                        className="w-1.5 h-1.5 rounded-full bg-amber-500/80 shrink-0"
                      />
                    )}
                    {q?.source === 'binance' && (
                      <span
                        title="Live Binance feed"
                        className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0"
                      />
                    )}
                    {q?.source === 'twelvedata' && (
                      <span
                        title="Live Twelve Data feed"
                        className="w-1.5 h-1.5 rounded-full bg-sky-400 shrink-0"
                      />
                    )}
                  </div>
                  <p className="text-[10px] text-slate-500 truncate">{asset.name}</p>
                </div>

                <div className="hidden xl:block">
                  <Sparkline data={q?.sparkline} positive={up} width={48} height={18} />
                </div>

                <div className="text-right shrink-0 min-w-[64px]">
                  <div className="text-xs font-mono tabular-nums font-medium text-slate-100">
                    {q ? formatPrice(q.price, asset.precision) : '—'}
                  </div>
                  <div
                    className={`text-[10px] font-mono tabular-nums font-medium ${
                      up ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {q ? formatPercent(q.changePercent) : '…'}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      <div className="px-3 py-2 border-t border-[#1e293d] bg-[#0a0f1a] flex items-center justify-between text-[10px] text-slate-500 shrink-0">
        <span className="flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" /> Live
          <span className="w-1.5 h-1.5 rounded-full bg-amber-500 ml-2" /> Demo
        </span>
        <span className="font-mono">XAU = Gold</span>
      </div>
    </aside>
  );
}
