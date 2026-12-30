import { cacheGet, cacheSet } from '../cache';
import { TIMEFRAMES } from '../symbols';
import {
  AssetDefinition,
  AssetDetailsResponse,
  DataSource,
  OHLCVResponse,
  Quote,
  SentimentResponse,
  Timeframe,
} from '../types';
import { fetchBinanceBatchQuotes, fetchBinanceOHLCV, fetchBinanceQuote } from './binance';
import { fetchCoinGeckoDetails, fetchGlobalCryptoSentiment } from './coingecko';
import { fetchFinnhubNews, hasFinnhubKey } from './finnhub';
import { generateMockCandles, generateMockDetails, generateMockQuote } from './mock';
import { fetchTwelveDataOHLCV, fetchTwelveDataQuote, hasTwelveDataKey } from './twelvedata';

export async function getOHLCV(
  asset: AssetDefinition,
  timeframe: Timeframe
): Promise<OHLCVResponse> {
  const tfMeta = TIMEFRAMES.find((t) => t.value === timeframe) ?? TIMEFRAMES[3];
  const cacheKey = `ohlcv:${asset.id}:${timeframe}`;
  const cached = cacheGet<OHLCVResponse>(cacheKey);
  if (cached) {
    return { ...cached, cached: true };
  }

  let candles;
  let source: DataSource = 'demo';

  // 1. Crypto -> Binance Public API first (free, no key, real-time)
  if (asset.category === 'crypto' && asset.binanceSymbol) {
    try {
      candles = await fetchBinanceOHLCV(asset, timeframe, 260);
      source = 'binance';
    } catch {
      // fall through
    }
  }

  // 2. Forex / Metals / Stocks (or Crypto fallback) -> Twelve Data if key set
  if (!candles && hasTwelveDataKey()) {
    try {
      candles = await fetchTwelveDataOHLCV(asset, timeframe, 220);
      source = 'twelvedata';
    } catch {
      // fall through
    }
  }

  // 3. Deterministic Demo fallback
  if (!candles) {
    candles = generateMockCandles(asset, timeframe, 240);
    source = 'demo';
  }

  const response: OHLCVResponse = {
    asset,
    timeframe,
    candles,
    source,
    cached: false,
    fetchedAt: Date.now(),
  };

  cacheSet(cacheKey, response, source === 'demo' ? 60_000 : tfMeta.ttlMs);
  return response;
}

export async function getQuote(asset: AssetDefinition, allowLiveTwelveData = true): Promise<Quote> {
  const cacheKey = `quote:${asset.id}`;
  const cached = cacheGet<Quote>(cacheKey);
  if (cached) return cached;

  let quote: Quote | null = null;

  if (asset.category === 'crypto' && asset.binanceSymbol) {
    try {
      quote = await fetchBinanceQuote(asset);
    } catch {
      // fall through
    }
  }

  if (!quote && allowLiveTwelveData && hasTwelveDataKey()) {
    try {
      quote = await fetchTwelveDataQuote(asset);
    } catch {
      // fall through
    }
  }

  if (!quote) {
    quote = generateMockQuote(asset);
  }

  cacheSet(
    cacheKey,
    quote,
    quote.source === 'binance' ? 12_000 : quote.source === 'twelvedata' ? 5 * 60_000 : 30_000
  );
  return quote;
}

/** Efficient batch quote loader: 1 Binance call for all crypto + smart caching to preserve Twelve Data credits. */
export async function getBatchQuotes(assets: AssetDefinition[], activeId?: string): Promise<Quote[]> {
  const results = new Map<string, Quote>();
  const cryptoUncached: AssetDefinition[] = [];
  const otherUncached: AssetDefinition[] = [];

  for (const asset of assets) {
    const cached = cacheGet<Quote>(`quote:${asset.id}`);
    if (cached) {
      results.set(asset.id, cached);
    } else if (asset.category === 'crypto' && asset.binanceSymbol) {
      cryptoUncached.push(asset);
    } else {
      otherUncached.push(asset);
    }
  }

  if (cryptoUncached.length > 0) {
    try {
      const liveCrypto = await fetchBinanceBatchQuotes(cryptoUncached);
      for (const q of liveCrypto) {
        results.set(q.id, q);
        cacheSet(`quote:${q.id}`, q, 12_000);
      }
    } catch {
      // fallback individually below
    }
    for (const asset of cryptoUncached) {
      if (!results.has(asset.id)) {
        const mock = generateMockQuote(asset);
        results.set(asset.id, mock);
        cacheSet(`quote:${asset.id}`, mock, 30_000);
      }
    }
  }

  // Only hit Twelve Data in background batch for the active asset (or up to 6 key benchmarks),
  // preventing 60+ asset watchlist polling from draining the 800/day free quota.
  const prioritySet = new Set([activeId, 'EUR-USD', 'GBP-USD', 'USD-JPY', 'XAU-USD', 'SPY', 'NVDA'].filter(Boolean));
  const others = await Promise.all(
    otherUncached.map(async (asset) => {
      const q = await getQuote(asset, prioritySet.has(asset.id));
      return q;
    })
  );
  for (const q of others) {
    results.set(q.id, q);
  }

  return assets.map((a) => results.get(a.id)).filter((q): q is Quote => Boolean(q));
}

export async function getAssetDetails(asset: AssetDefinition): Promise<AssetDetailsResponse> {
  const cacheKey = `details:${asset.id}`;
  const cached = cacheGet<AssetDetailsResponse>(cacheKey);
  if (cached) return cached;

  const quote = await getQuote(asset);
  const base = generateMockDetails(asset, quote);

  let description = base.description;
  let stats = base.stats;
  let range52w = base.range52w;
  let news = base.news;
  let source: DataSource = quote.source === 'demo' ? 'demo' : quote.source;

  if (asset.category === 'crypto' && asset.coingeckoId) {
    try {
      const cg = await fetchCoinGeckoDetails(asset);
      if (cg.description) description = cg.description;
      if (cg.stats.length > 0) stats = cg.stats;
      if (cg.range52w) range52w = cg.range52w;
      source = 'coingecko';
    } catch {
      // keep fallback stats
    }
  }

  if (hasFinnhubKey()) {
    try {
      const fhNews = await fetchFinnhubNews(asset);
      if (fhNews.length > 0) {
        news = fhNews;
        if (source === 'demo') source = 'finnhub';
      }
    } catch {
      // keep fallback news
    }
  }

  const response: AssetDetailsResponse = {
    id: asset.id,
    description,
    stats,
    range52w,
    news,
    source,
    updatedAt: Date.now(),
  };

  cacheSet(cacheKey, response, 5 * 60_000);
  return response;
}

export async function getSentiment(): Promise<SentimentResponse> {
  const cacheKey = 'global:sentiment';
  const cached = cacheGet<SentimentResponse>(cacheKey);
  if (cached) return cached;

  const sentiment = await fetchGlobalCryptoSentiment();
  cacheSet(cacheKey, sentiment, 5 * 60_000);
  return sentiment;
}
