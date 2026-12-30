'use client';

import React, { useMemo } from 'react';
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { calculateMACD, calculateRSI } from '@/lib/indicators';
import { Candle } from '@/lib/types';

interface OscillatorPaneProps {
  candles: Candle[];
  mode: 'rsi' | 'macd';
  precision: number;
}

export function OscillatorPane({ candles, mode, precision }: OscillatorPaneProps) {
  const rsiData = useMemo(() => {
    if (mode !== 'rsi') return [];
    return calculateRSI(candles, 14)
      .slice(-100)
      .map((p) => ({
        time: new Date(p.time * 1000).toISOString().slice(5, 16).replace('T', ' '),
        rsi: Number(p.value.toFixed(2)),
      }));
  }, [candles, mode]);

  const macdData = useMemo(() => {
    if (mode !== 'macd') return [];
    return calculateMACD(candles, 12, 26, 9)
      .slice(-100)
      .map((p) => ({
        time: new Date(p.time * 1000).toISOString().slice(5, 16).replace('T', ' '),
        macd: Number(p.macd.toFixed(Math.max(2, precision))),
        signal: Number(p.signal.toFixed(Math.max(2, precision))),
        histogram: Number(p.histogram.toFixed(Math.max(2, precision))),
      }));
  }, [candles, mode, precision]);

  if (mode === 'rsi') {
    const latest = rsiData.at(-1)?.rsi;
    return (
      <div className="h-28 border-t border-[#1e293d] bg-[#0a0f1a] px-2 py-1 flex flex-col shrink-0">
        <div className="flex items-center justify-between text-[10px] px-1 mb-0.5">
          <span className="font-semibold text-slate-400">RSI (14)</span>
          <span
            className={`font-mono font-semibold ${
              latest !== undefined && latest >= 70
                ? 'text-rose-400'
                : latest !== undefined && latest <= 30
                ? 'text-emerald-400'
                : 'text-indigo-300'
            }`}
          >
            {latest !== undefined ? latest.toFixed(2) : '—'}
          </span>
        </div>
        <div className="flex-1 min-h-0">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={rsiData} margin={{ top: 4, right: 8, left: -24, bottom: 0 }}>
              <CartesianGrid stroke="#162033" strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="time" hide />
              <YAxis domain={[0, 100]} ticks={[30, 50, 70]} tick={{ fill: '#64748b', fontSize: 10 }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0f1625',
                  borderColor: '#24324d',
                  fontSize: '11px',
                  borderRadius: '6px',
                }}
              />
              <ReferenceLine y={70} stroke="#f43f5e" strokeDasharray="3 3" strokeOpacity={0.6} />
              <ReferenceLine y={30} stroke="#10b981" strokeDasharray="3 3" strokeOpacity={0.6} />
              <Line type="monotone" dataKey="rsi" stroke="#818cf8" strokeWidth={1.6} dot={false} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    );
  }

  const macdPrecision = Math.max(2, precision);
  const latestMacd = macdData.at(-1);
  return (
    <div className="h-28 border-t border-[#1e293d] bg-[#0a0f1a] px-2 py-1 flex flex-col shrink-0">
      <div className="flex items-center justify-between text-[10px] px-1 mb-0.5">
        <span className="font-semibold text-slate-400">MACD (12, 26, 9)</span>
        {latestMacd && (
          <div className="flex items-center gap-3 font-mono tabular-nums">
            <span className="text-sky-400">M: {latestMacd.macd.toFixed(macdPrecision)}</span>
            <span className="text-amber-400">S: {latestMacd.signal.toFixed(macdPrecision)}</span>
            <span className={latestMacd.histogram >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
              H: {latestMacd.histogram.toFixed(macdPrecision)}
            </span>
          </div>
        )}
      </div>
      <div className="flex-1 min-h-0">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={macdData} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
            <CartesianGrid stroke="#162033" strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="time" hide />
            <YAxis tick={{ fill: '#64748b', fontSize: 10 }} />
            <Tooltip
              contentStyle={{
                backgroundColor: '#0f1625',
                borderColor: '#24324d',
                fontSize: '11px',
                borderRadius: '6px',
              }}
            />
            <ReferenceLine y={0} stroke="#334155" />
            <Bar dataKey="histogram" isAnimationActive={false}>
              {macdData.map((entry, idx) => (
                <Cell
                  key={`h-${idx}`}
                  fill={entry.histogram >= 0 ? 'rgba(16,185,129,0.55)' : 'rgba(244,63,94,0.55)'}
                />
              ))}
            </Bar>
            <Line type="monotone" dataKey="macd" stroke="#38bdf8" strokeWidth={1.4} dot={false} isAnimationActive={false} />
            <Line type="monotone" dataKey="signal" stroke="#f59e0b" strokeWidth={1.2} dot={false} isAnimationActive={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
