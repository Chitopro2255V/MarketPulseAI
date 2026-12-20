import { AssetDefinition, Candle, Quote, Timeframe } from '../types';

const TD_INTERVAL_MAP: Record<Timeframe, string> = {
  '1m': '1min',
  '5m': '5min',
  '15m': '15min',
  '1h': '1h',
  '4h': '4h',
  '1d': '1day',
  '1w': '1week',
};

export function hasTwelveDataKey(): boolean {
  return Boolean(process.env.TWELVE_DATA_API_KEY?.trim());
}

export async function fetchTwelveDataOHLCV(
  asset: AssetDefinition,
  timeframe: Timeframe,
  outputsize = 220
): Promise<Candle[]> {
  const apiKey = process.env.TWELVE_DATA_API_KEY?.trim();
  if (!apiKey) throw new Error('TWELVE_DATA_API_KEY not configured');

  const symbol = asset.twelveDataSymbol ?? asset.symbol;
  const interval = TD_INTERVAL_MAP[timeframe];
  const url = `https://api.twelvedata.com/time_series?symbol=${encodeURIComponent(
    symbol
  )}&interval=${interval}&outputsize=${outputsize}&timezone=UTC&apikey=${encodeURIComponent(apiKey)}`;

  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new Error(`Twelve Data HTTP ${res.status}`);
  const data = (await res.json()) as {
    status?: string;
    message?: string;
    values?: Array<{
      datetime: string;
      open: string;
      high: string;
      low: string;
      close: string;
      volume?: string;
    }>;
  };

  if (data.status === 'error' || !Array.isArray(data.values) || data.values.length === 0) {
    throw new Error(data.message ?? 'Twelve Data returned no values');
  }

  // Twelve Data returns newest first; reverse for ascending chart timestamps
  return data.values
    .slice()
    .reverse()
    .map((v) => {
      const iso = v.datetime.includes('T')
        ? v.datetime.endsWith('Z')
          ? v.datetime
          : `${v.datetime}Z`
        : v.datetime.includes(' ')
        ? `${v.datetime.replace(' ', 'T')}Z`
        : `${v.datetime}T00:00:00Z`;
      return {
        time: Math.floor(new Date(iso).getTime() / 1000),
        open: Number(v.open),
        high: Number(v.high),
        low: Number(v.low),
        close: Number(v.close),
        volume: Number(v.volume ?? 0),
      };
    })
    .filter((c) => Number.isFinite(c.time) && Number.isFinite(c.close));
}

export async function fetchTwelveDataQuote(asset: AssetDefinition): Promise<Quote> {
  const apiKey = process.env.TWELVE_DATA_API_KEY?.trim();
  if (!apiKey) throw new Error('TWELVE_DATA_API_KEY not configured');

  const symbol = asset.twelveDataSymbol ?? asset.symbol;
  const url = `https://api.twelvedata.com/quote?symbol=${encodeURIComponent(symbol)}&apikey=${encodeURIComponent(
    apiKey
  )}`;
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new Error(`Twelve Data quote HTTP ${res.status}`);
  const d = (await res.json()) as Record<string, string | number>;
  if (d.status === 'error' || d.code) {
    throw new Error(String(d.message ?? 'Twelve Data quote error'));
  }

  const price = Number(d.close ?? d.price);
  const open = Number(d.open ?? price);
  const high = Number(d.high ?? price);
  const low = Number(d.low ?? price);
  const change = Number(d.change ?? price - open);
  const changePercent = Number(d.percent_change ?? 0);

  return {
    id: asset.id,
    symbol: asset.symbol,
    price,
    change,
    changePercent,
    high24h: high,
    low24h: low,
    open24h: open,
    volume24h: Number(d.volume ?? 0),
    updatedAt: Date.now(),
    source: 'twelvedata',
  };
}
