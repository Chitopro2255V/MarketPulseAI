'use client';

import React from 'react';
import { IndicatorSummary } from '@/lib/types';

interface TechnicalGaugeProps {
  summary: IndicatorSummary;
}

export function TechnicalGauge({ summary }: TechnicalGaugeProps) {
  // Map -100..+100 score to 0..100% bar position
  const pct = Math.max(0, Math.min(100, (summary.overallScore + 100) / 2));
  const labelColor =
    summary.overallLabel === 'Strong Buy' || summary.overallLabel === 'Buy'
      ? 'text-emerald-400'
      : summary.overallLabel === 'Strong Sell' || summary.overallLabel === 'Sell'
      ? 'text-rose-400'
      : 'text-amber-300';

  return (
    <div className="rounded-lg border border-[#1e293d] bg-[#0c121e] p-3 flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider whitespace-nowrap">
          Consensus
        </span>
        <span className={`text-xs font-bold whitespace-nowrap ${labelColor}`}>
          {summary.overallLabel}
        </span>
      </div>

      <div className="relative h-2 rounded-full bg-gradient-to-r from-rose-500 via-amber-400 to-emerald-500 overflow-visible">
        <div
          style={{ left: `${pct}%` }}
          className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-white border-2 border-[#090d16] shadow-md transition-all duration-300"
        />
      </div>

      <div className="grid grid-cols-3 text-center text-[11px] pt-1">
        <div>
          <div className="font-mono font-semibold text-rose-400">{summary.sellCount}</div>
          <div className="text-[10px] text-slate-500">Sell</div>
        </div>
        <div>
          <div className="font-mono font-semibold text-slate-300">{summary.neutralCount}</div>
          <div className="text-[10px] text-slate-500">Neutral</div>
        </div>
        <div>
          <div className="font-mono font-semibold text-emerald-400">{summary.buyCount}</div>
          <div className="text-[10px] text-slate-500">Buy</div>
        </div>
      </div>
    </div>
  );
}
