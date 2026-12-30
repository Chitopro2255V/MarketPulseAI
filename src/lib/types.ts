export type AssetCategory = 'crypto' | 'forex' | 'metal' | 'index' | 'stock';

export type Timeframe = '1m' | '5m' | '15m' | '1h' | '4h' | '1d' | '1w';

export type DataSource = 'binance' | 'twelvedata' | 'coingecko' | 'finnhub' | 'demo';

export interface AssetDefinition {
  id: string; // URL-safe canonical ID e.g. "BTC-USD", "EUR-USD", "XAU-USD", "AAPL"
  symbol: string; // Display symbol e.g. "BTC/USD", "EUR/USD", "XAU/USD", "AAPL"
  name: string;
  category: AssetCategory;
  exchange: string;
  precision: number; // Decimal places for price display
  binanceSymbol?: string; // e.g. "BTCUSDT"
  twelveDataSymbol?: string; // e.g. "EUR/USD", "XAU/USD", "AAPL"
  coingeckoId?: string; // e.g. "bitcoin"
  finnhubSymbol?: string; // e.g. "AAPL"
  basePrice: number; // Reference price for deterministic demo fallback
  volatility: number; // Typical per-candle volatility for demo fallback
  description: string;
  tags?: string[];
}

export interface Candle {
  time: number; // Unix timestamp in seconds (UTC)
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface Quote {
  id: string;
  symbol: string;
  price: number;
  change: number;
  changePercent: number;
  high24h: number;
  low24h: number;
  open24h: number;
  volume24h: number;
  updatedAt: number; // Unix ms
  source: DataSource;
  sparkline?: number[];
}

export interface OHLCVResponse {
  asset: AssetDefinition;
  timeframe: Timeframe;
  candles: Candle[];
  source: DataSource;
  cached: boolean;
  fetchedAt: number;
}

export interface KeyStat {
  label: string;
  value: string;
  hint?: string;
  tone?: 'neutral' | 'positive' | 'negative' | 'accent';
}

export interface NewsItem {
  title: string;
  url: string;
  source: string;
  publishedAt: number; // Unix ms
  sentiment?: 'bullish' | 'bearish' | 'neutral';
  summary?: string;
}

export interface AssetDetailsResponse {
  id: string;
  description: string;
  stats: KeyStat[];
  range52w?: { low: number; high: number; current: number };
  news: NewsItem[];
  source: DataSource;
  updatedAt: number;
}

export interface SentimentResponse {
  fearGreedValue: number;
  fearGreedLabel: string;
  btcDominance?: number;
  ethDominance?: number;
  totalMarketCapUsd?: number;
  marketCapChange24h?: number;
  updatedAt: number;
  source: 'live' | 'demo';
}

export interface IndicatorPoint {
  time: number;
  value: number;
}

export interface MACDPoint {
  time: number;
  macd: number;
  signal: number;
  histogram: number;
}

export interface BollingerPoint {
  time: number;
  upper: number;
  middle: number;
  lower: number;
}

export interface IndicatorSummary {
  sma20: number | null;
  sma50: number | null;
  sma200: number | null;
  ema20: number | null;
  ema50: number | null;
  ema200: number | null;
  rsi14: number | null;
  macd: { macd: number; signal: number; histogram: number } | null;
  bollinger: { upper: number; middle: number; lower: number; percentB: number } | null;
  atr14: number | null;
  atrPercent: number | null;
  vwap: number | null;
  pivots: {
    pivot: number;
    r1: number;
    r2: number;
    s1: number;
    s2: number;
  } | null;
  swingHigh: number | null;
  swingLow: number | null;
  signals: Array<{
    name: string;
    value: string;
    signal: 'Buy' | 'Neutral' | 'Sell';
    group: 'oscillator' | 'ma';
  }>;
  overallScore: number; // -100 to +100
  overallLabel: 'Strong Sell' | 'Sell' | 'Neutral' | 'Buy' | 'Strong Buy';
  buyCount: number;
  neutralCount: number;
  sellCount: number;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: number;
  model?: string;
  hasImage?: boolean;
  imagePreviewUrl?: string;
}

export interface ProviderStatus {
  gemini: boolean;
  twelveData: boolean;
  coingecko: boolean;
  finnhub: boolean;
  defaultModel: string;
  hosted?: boolean;
}
