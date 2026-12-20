'use client';

import React from 'react';
import { CheckCircle2, KeyRound, X, XCircle } from 'lucide-react';
import { ProviderStatus } from '@/lib/types';

interface ApiStatusModalProps {
  open: boolean;
  onClose: () => void;
  status: ProviderStatus | null;
}

export function ApiStatusModal({ open, onClose, status }: ApiStatusModalProps) {
  if (!open) return null;

  const providers = [
    {
      name: 'Anthropic Claude API',
      env: 'ANTHROPIC_API_KEY',
      connected: status?.anthropic ?? false,
      role: 'AI chart analysis chat + screenshot vision (claude-sonnet-5-5 / opus / haiku).',
      link: 'https://console.anthropic.com/',
    },
    {
      name: 'Twelve Data API',
      env: 'TWELVE_DATA_API_KEY',
      connected: status?.twelveData ?? false,
      role: 'Live Forex (EUR/USD), Gold (XAU/USD), Silver (XAG/USD), and Stocks OHLCV (800 credits/day free).',
      link: 'https://twelvedata.com/',
    },
    {
      name: 'CoinGecko Demo API',
      env: 'COINGECKO_API_KEY',
      connected: status?.coingecko ?? false,
      role: 'Optional: enhances crypto market cap, circulating supply, ATH/ATL & global dominance.',
      link: 'https://www.coingecko.com/en/api',
    },
    {
      name: 'Finnhub API',
      env: 'FINNHUB_API_KEY',
      connected: status?.finnhub ?? false,
      role: 'Optional: live company/forex/crypto news feeds and stock catalysts.',
      link: 'https://finnhub.io/',
    },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-xl rounded-xl border border-[#26344f] bg-[#0e1523] shadow-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-[#1e293d] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-amber-400" />
            <h3 className="text-sm font-semibold text-white">API Providers &amp; Keys</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3 text-xs">
          <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-emerald-200">
            <strong>Always active (no key needed):</strong> Binance Public API + WebSocket for
            live Crypto charts &amp; Alternative.me for Fear &amp; Greed Index.
          </div>

          <div className="space-y-2">
            {providers.map((p) => (
              <div
                key={p.env}
                className="rounded-lg border border-[#1e293d] bg-[#090e19] p-3 flex items-start justify-between gap-3"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-100">{p.name}</span>
                    <code className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-sky-300">
                      {p.env}
                    </code>
                  </div>
                  <p className="text-[11px] text-slate-400">{p.role}</p>
                  <a
                    href={p.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[10px] text-indigo-400 hover:underline inline-block pt-0.5"
                  >
                    Get API key →
                  </a>
                </div>
                <div className="shrink-0">
                  {p.connected ? (
                    <span className="flex items-center gap-1 text-emerald-400 font-medium text-[11px]">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Connected
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 text-slate-500 font-medium text-[11px]">
                      <XCircle className="w-3.5 h-3.5" /> Not set
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-lg border border-[#1e293d] bg-[#11192a] p-3 text-[11px] text-slate-300 space-y-1">
            <div className="font-semibold text-white">How to connect:</div>
            <p className="text-slate-400">
              1. Copy <code className="text-sky-300">.env.example</code> to{' '}
              <code className="text-sky-300">.env.local</code> in the project root.
            </p>
            <p className="text-slate-400">
              2. Paste your keys (they stay 100% server-side in Next.js API routes).
            </p>
            <p className="text-slate-400">
              3. Restart <code className="text-sky-300">npm run dev</code>.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
