'use client';

import React from 'react';
import { Camera, CandlestickChart, LineChart, Layers } from 'lucide-react';
import { TIMEFRAMES } from '@/lib/symbols';
import { Timeframe } from '@/lib/types';

export type ChartType = 'candles' | 'area' | 'line';

export interface IndicatorToggles {
  volume: boolean;
  ema20: boolean;
  ema50: boolean;
  ema200: boolean;
  bollinger: boolean;
  pivots: boolean;
  oscillator: 'none' | 'rsi' | 'macd';
}

interface ChartToolbarProps {
  timeframe: Timeframe;
  onTimeframeChange: (tf: Timeframe) => void;
  chartType: ChartType;
  onChartTypeChange: (type: ChartType) => void;
  toggles: IndicatorToggles;
  onToggle: (key: keyof Omit<IndicatorToggles, 'oscillator'>) => void;
  onOscillatorChange: (osc: IndicatorToggles['oscillator']) => void;
  onCaptureForAI: () => void;
}

export function ChartToolbar({
  timeframe,
  onTimeframeChange,
  chartType,
  onChartTypeChange,
  toggles,
  onToggle,
  onOscillatorChange,
  onCaptureForAI,
}: ChartToolbarProps) {
  return (
    <div className="px-2.5 py-1.5 border-b border-[#1e293d] bg-[#0d1320] flex flex-wrap items-center gap-1.5 shrink-0">
      {/* Timeframes */}
      <div className="flex items-center gap-0.5 bg-[#090d16] p-0.5 rounded-md border border-[#1a2438]">
        {TIMEFRAMES.map((tf) => (
          <button
            key={tf.value}
            onClick={() => onTimeframeChange(tf.value)}
            className={`px-1.5 py-0.5 text-[10px] font-mono font-medium rounded transition-colors cursor-pointer ${
              timeframe === tf.value
                ? 'bg-indigo-600 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {tf.label}
          </button>
        ))}
      </div>

      {/* Chart type */}
      <div className="flex items-center gap-0.5 bg-[#090d16] p-0.5 rounded-md border border-[#1a2438]">
        <button
          onClick={() => onChartTypeChange('candles')}
          title="Candlesticks"
          className={`px-1 py-0.5 rounded text-[11px] flex items-center gap-1 cursor-pointer ${
            chartType === 'candles'
              ? 'bg-[#1b2740] text-white'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <CandlestickChart className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={() => onChartTypeChange('area')}
          title="Area Chart"
          className={`px-1 py-0.5 rounded text-[11px] flex items-center gap-1 cursor-pointer ${
            chartType === 'area'
              ? 'bg-[#1b2740] text-white'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={() => onChartTypeChange('line')}
          title="Line Chart"
          className={`px-1 py-0.5 rounded text-[11px] flex items-center gap-1 cursor-pointer ${
            chartType === 'line'
              ? 'bg-[#1b2740] text-white'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <LineChart className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Indicator pills */}
      <div className="flex items-center gap-1 flex-wrap">
        {(
          [
            { key: 'ema20', label: 'EMA20', color: 'text-amber-300 border-amber-400/50 bg-amber-500/10' },
            { key: 'ema50', label: 'EMA50', color: 'text-sky-300 border-sky-400/50 bg-sky-500/10' },
            { key: 'ema200', label: 'EMA200', color: 'text-purple-300 border-purple-400/50 bg-purple-500/10' },
            { key: 'bollinger', label: 'BB', color: 'text-teal-300 border-teal-400/50 bg-teal-500/10' },
            { key: 'pivots', label: 'Pivots', color: 'text-rose-300 border-rose-400/50 bg-rose-500/10' },
            { key: 'volume', label: 'Vol', color: 'text-slate-200 border-slate-400/40 bg-slate-500/15' },
          ] as const
        ).map((item) => {
          const active = toggles[item.key];
          return (
            <button
              key={item.key}
              onClick={() => onToggle(item.key)}
              className={`px-1.5 py-0.5 text-[10px] font-medium rounded border transition-colors cursor-pointer ${
                active
                  ? item.color
                  : 'border-[#1a2438] text-slate-500 hover:text-slate-300 bg-transparent'
              }`}
            >
              {item.label}
            </button>
          );
        })}

        <div className="flex items-center gap-0.5 bg-[#090d16] p-0.5 rounded-md border border-[#1a2438]">
          {(
            [
              { value: 'none', label: 'Off' },
              { value: 'rsi', label: 'RSI' },
              { value: 'macd', label: 'MACD' },
            ] as const
          ).map((osc) => (
            <button
              key={osc.value}
              onClick={() => onOscillatorChange(osc.value)}
              className={`px-1.5 py-0.5 text-[10px] font-medium rounded transition-colors cursor-pointer ${
                toggles.oscillator === osc.value
                  ? 'bg-[#1f2c47] text-indigo-300'
                  : 'text-slate-500 hover:text-slate-300'
              }`}
            >
              {osc.label}
            </button>
          ))}
        </div>
      </div>

      {/* Capture chart screenshot for Gemini AI vision */}
      <button
        onClick={onCaptureForAI}
        className="ml-auto flex items-center gap-1 px-2 py-0.5 rounded-md border border-indigo-500/40 bg-indigo-500/10 hover:bg-indigo-500/20 text-[10.5px] font-medium text-indigo-300 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
        title="Capture this chart as PNG and attach it to Gemini AI chat"
      >
        <Camera className="w-3 h-3" />
        <span className="hidden sm:inline">Capture</span>
      </button>
    </div>
  );
}
