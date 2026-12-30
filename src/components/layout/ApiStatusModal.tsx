'use client';

import React, { useState } from 'react';
import { CheckCircle2, Eye, EyeOff, KeyRound, Trash2, X, XCircle } from 'lucide-react';
import { ProviderStatus } from '@/lib/types';

interface ApiStatusModalProps {
  open: boolean;
  onClose: () => void;
  status: ProviderStatus | null;
  sessionGeminiKey: string;
  onSaveSessionGeminiKey: (key: string) => void;
}

export function ApiStatusModal({
  open,
  onClose,
  status,
  sessionGeminiKey,
  onSaveSessionGeminiKey,
}: ApiStatusModalProps) {
  const [draftKey, setDraftKey] = useState(sessionGeminiKey);
  const [showKey, setShowKey] = useState(false);

  if (!open) return null;

  const geminiReady = Boolean(status?.gemini || sessionGeminiKey);

  const providers = [
    {
      name: 'Google Gemini API',
      env: 'GEMINI_API_KEY',
      connected: status?.gemini ?? false,
      sessionActive: Boolean(sessionGeminiKey),
      role: 'AI chart analysis chat + screenshot vision (gemini-3.5-flash-lite / gemini-3.8-flash). Free tier available.',
      link: 'https://aistudio.google.com/apikey',
    },
    {
      name: 'Twelve Data API',
      env: 'TWELVE_DATA_API_KEY',
      connected: status?.twelveData ?? false,
      sessionActive: false,
      role: 'Live Forex (EUR/USD), Gold (XAU/USD), Silver (XAG/USD), and Stocks OHLCV (800 credits/day free).',
      link: 'https://twelvedata.com/',
    },
    {
      name: 'CoinGecko Demo API',
      env: 'COINGECKO_API_KEY',
      connected: status?.coingecko ?? false,
      sessionActive: false,
      role: 'Optional: enhances crypto market cap, circulating supply, ATH/ATL & global dominance.',
      link: 'https://www.coingecko.com/en/api',
    },
    {
      name: 'Finnhub API',
      env: 'FINNHUB_API_KEY',
      connected: status?.finnhub ?? false,
      sessionActive: false,
      role: 'Optional: live company/forex/crypto news feeds and stock catalysts.',
      link: 'https://finnhub.io/',
    },
  ];

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSessionGeminiKey(draftKey.trim());
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="API Providers and Keys"
    >
      <div className="w-full max-w-xl max-h-[90vh] flex flex-col rounded-xl border border-[#26344f] bg-[#0e1523] shadow-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-[#1e293d] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-amber-400" />
            <h3 className="text-sm font-semibold text-white">API Providers &amp; Keys</h3>
          </div>
          <button
            onClick={onClose}
            aria-label="Close API settings"
            className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3 text-xs overflow-y-auto">
          <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-emerald-200">
            <strong>Always active (no key needed):</strong> Binance Public API + WebSocket for
            live Crypto charts &amp; Alternative.me for Crypto Fear &amp; Greed Index.
          </div>

          {/* Session BYOK input for Google Gemini (great for Vercel deployments) */}
          <form
            onSubmit={handleSave}
            className="rounded-lg border border-indigo-500/35 bg-indigo-500/10 p-3 space-y-2"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="font-semibold text-indigo-200">
                Use your own Gemini API key (this browser session)
              </div>
              {geminiReady && (
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-medium">
                  {sessionGeminiKey ? 'Session Key Active' : 'Server Key Active'}
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-300 leading-relaxed">
              Stored only in your browser&apos;s <code className="text-sky-300">sessionStorage</code>{' '}
              and forwarded per request to Google Gemini. Cleared automatically when you close this tab.
            </p>
            <div className="flex items-center gap-1.5">
              <div className="relative flex-1">
                <input
                  type={showKey ? 'text' : 'password'}
                  value={draftKey}
                  onChange={(e) => setDraftKey(e.target.value)}
                  placeholder="AIzaSy…"
                  autoComplete="off"
                  className="w-full pr-8 pl-2.5 py-1.5 rounded-md bg-[#090d16] border border-[#24324d] text-xs font-mono text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-indigo-400"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((v) => !v)}
                  aria-label={showKey ? 'Hide key' : 'Show key'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                >
                  {showKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
              <button
                type="submit"
                className="px-3 py-1.5 rounded-md bg-indigo-600 hover:bg-indigo-500 text-xs font-medium text-white cursor-pointer shrink-0"
              >
                Save
              </button>
              {sessionGeminiKey && (
                <button
                  type="button"
                  onClick={() => {
                    setDraftKey('');
                    onSaveSessionGeminiKey('');
                  }}
                  aria-label="Clear session Gemini key"
                  title="Clear session key"
                  className="p-1.5 rounded-md border border-rose-500/40 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20 cursor-pointer shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </form>

          <div className="space-y-2">
            {providers.map((p) => (
              <div
                key={p.env}
                className="rounded-lg border border-[#1e293d] bg-[#090e19] p-3 flex items-start justify-between gap-3"
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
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
                  {p.connected || p.sessionActive ? (
                    <span className="flex items-center gap-1 text-emerald-400 font-medium text-[11px]">
                      <CheckCircle2 className="w-3.5 h-3.5" />{' '}
                      {p.connected ? 'Server' : 'Session'}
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
            <div className="font-semibold text-white">
              {status?.hosted ? 'Server deployment setup (Vercel):' : 'Local environment setup:'}
            </div>
            {status?.hosted ? (
              <p className="text-slate-400">
                To enable server-wide keys for all visitors, add{' '}
                <code className="text-sky-300">GEMINI_API_KEY</code> and{' '}
                <code className="text-sky-300">TWELVE_DATA_API_KEY</code> under Vercel Project
                Settings → Environment Variables and redeploy.
              </p>
            ) : (
              <>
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
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
