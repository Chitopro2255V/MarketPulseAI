import { AssetDefinition, Candle, Quote, Timeframe } from '../types';

const BINANCE_INTERVAL_MAP: Record<Timeframe, string> = {
  '1m': '1m',
  '5m': '5m',
  '15m': '15m',
  '1h': '1h',
  '4h': '4h',
  '1d': '1d',
  '1w': '1w',
};

const BINANCE_HOSTS = [
  'https://api.binance.com',
  'https://data-api.binance.vision',
];

async function fetchWithFallback(path: string, timeoutMs = 4500): Promise<Response> {
  let lastError: unknown;
  for (const host of BINANCE_HOSTS) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(`${host}${path}`, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });
      if (res.ok) return res;
      lastError = new Error(`Binance ${host} returned ${res.status}`);
    } catch (err) {
      lastError = err;
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastError ?? new Error('Binance fetch failed');
}

export async function fetchBinanceOHLCV(
  asset: AssetDefinition,
  timeframe: Timeframe,
  limit = 260
): Promise<Candle[]> {
  if (!asset.binanceSymbol) throw new Error('No Binance symbol mapped');
  const interval = BINANCE_INTERVAL_MAP[timeframe];
  const res = await fetchWithFallback(
    `/api/v3/klines?symbol=${encodeURIComponent(asset.binanceSymbol)}&interval=${interval}&limit=${limit}`
  );
  const raw = (await res.json()) as Array<Array<string | number>>;
  if (!Array.isArray(raw) || raw.length === 0) {
    throw new Error('Empty Binance klines response');
  }
  return raw.map((row) => ({
    time: Math.floor(Number(row[0]) / 1000),
    open: Number(row[1]),
    high: Number(row[2]),
    low: Number(row[3]),
    close: Number(row[4]),
    volume: Number(row[5]),
  }));
}

export async function fetchBinanceQuote(asset: AssetDefinition): Promise<Quote> {
  if (!asset.binanceSymbol) throw new Error('No Binance symbol mapped');
  const [tickerRes, sparkRes] = await Promise.all([
    fetchWithFallback(`/api/v3/ticker/24hr?symbol=${encodeURIComponent(asset.binanceSymbol)}`),
    fetchWithFallback(`/api/v3/klines?symbol=${encodeURIComponent(asset.binanceSymbol)}&interval=1h&limit=24`).catch(
      () => null
    ),
  ]);
  const t = (await tickerRes.json()) as Record<string, string>;
  let sparkline: number[] | undefined;
  if (sparkRes && sparkRes.ok) {
    const k = (await sparkRes.json()) as Array<Array<string | number>>;
    sparkline = k.map((row) => Number(row[4]));
  }
  return {
    id: asset.id,
    symbol: asset.symbol,
    price: Number(t.lastPrice),
    change: Number(t.priceChange),
    changePercent: Number(t.priceChangePercent),
    high24h: Number(t.highPrice),
    low24h: Number(t.lowPrice),
    open24h: Number(t.openPrice),
    volume24h: Number(t.quoteVolume || t.volume),
    updatedAt: Date.now(),
    source: 'binance',
    sparkline,
  };
}

/** Fetches 24h ticker quotes for many crypto pairs in ONE single Binance API call. */
export async function fetchBinanceBatchQuotes(assets: AssetDefinition[]): Promise<Quote[]> {
  const mapped = assets.filter((a) => Boolean(a.binanceSymbol));
  if (mapped.length === 0) return [];
  const symbolsParam = JSON.stringify(mapped.map((a) => a.binanceSymbol));
  const res = await fetchWithFallback(
    `/api/v3/ticker/24hr?symbols=${encodeURIComponent(symbolsParam)}`,
    6000
  );
  const raw = (await res.json()) as Array<Record<string, string>>;
  if (!Array.isArray(raw)) return [];
  const bySymbol = new Map<string, Record<string, string>>();
  for (const row of raw) {
    if (row.symbol) bySymbol.set(row.symbol.toUpperCase(), row);
  }
  const now = Date.now();
  const out: Quote[] = [];
  for (const asset of mapped) {
    const t = bySymbol.get(asset.binanceSymbol!.toUpperCase());
    if (!t) continue;
    out.push({
      id: asset.id,
      symbol: asset.symbol,
      price: Number(t.lastPrice),
      change: Number(t.priceChange),
      changePercent: Number(t.priceChangePercent),
      high24h: Number(t.highPrice),
      low24h: Number(t.lowPrice),
      open24h: Number(t.openPrice),
      volume24h: Number(t.quoteVolume || t.volume),
      updatedAt: now,
      source: 'binance',
    });
  }
  return out;
}
