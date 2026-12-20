'use client';

import { useEffect } from 'react';
import { AssetDefinition, Candle, Timeframe } from '@/lib/types';

interface UseBinanceStreamOptions {
  asset: AssetDefinition;
  timeframe: Timeframe;
  enabled: boolean;
  onCandleUpdate: (candle: Candle) => void;
}

const STREAM_INTERVAL: Record<Timeframe, string> = {
  '1m': '1m',
  '5m': '5m',
  '15m': '15m',
  '1h': '1h',
  '4h': '4h',
  '1d': '1d',
  '1w': '1w',
};

export function useBinanceStream({
  asset,
  timeframe,
  enabled,
  onCandleUpdate,
}: UseBinanceStreamOptions) {
  useEffect(() => {
    if (!enabled || asset.category !== 'crypto' || !asset.binanceSymbol) return;

    const sym = asset.binanceSymbol.toLowerCase();
    const interval = STREAM_INTERVAL[timeframe];
    let ws: WebSocket | null = null;
    let closed = false;

    try {
      ws = new WebSocket(`wss://stream.binance.com:9443/ws/${sym}@kline_${interval}`);
      ws.onmessage = (event) => {
        if (closed) return;
        try {
          const payload = JSON.parse(event.data) as {
            k?: { t: number; o: string; h: string; l: string; c: string; v: string };
          };
          const k = payload.k;
          if (!k) return;
          onCandleUpdate({
            time: Math.floor(k.t / 1000),
            open: Number(k.o),
            high: Number(k.h),
            low: Number(k.l),
            close: Number(k.c),
            volume: Number(k.v),
          });
        } catch {
          // ignore malformed frames
        }
      };
      ws.onerror = () => {
        // Silently degrade to polled REST data if WebSocket blocked
      };
    } catch {
      // ignore constructor error
    }

    return () => {
      closed = true;
      if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) {
        ws.close();
      }
    };
  }, [asset.category, asset.binanceSymbol, timeframe, enabled, onCandleUpdate]);
}
