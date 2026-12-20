import { AssetDefinition, Timeframe } from './types';

export const TIMEFRAMES: Array<{ value: Timeframe; label: string; ttlMs: number }> = [
  { value: '1m', label: '1m', ttlMs: 10_000 },
  { value: '5m', label: '5m', ttlMs: 20_000 },
  { value: '15m', label: '15m', ttlMs: 30_000 },
  { value: '1h', label: '1H', ttlMs: 60_000 },
  { value: '4h', label: '4H', ttlMs: 120_000 },
  { value: '1d', label: '1D', ttlMs: 300_000 },
  { value: '1w', label: '1W', ttlMs: 600_000 },
];

export const CURATED_ASSETS: AssetDefinition[] = [
  // Crypto
  {
    id: 'BTC-USD',
    symbol: 'BTC/USD',
    name: 'Bitcoin',
    category: 'crypto',
    exchange: 'Binance Spot',
    precision: 2,
    binanceSymbol: 'BTCUSDT',
    twelveDataSymbol: 'BTC/USD',
    coingeckoId: 'bitcoin',
    basePrice: 96450,
    volatility: 0.014,
    description: 'First decentralized peer-to-peer digital currency and dominant crypto store of value.',
    tags: ['Layer 1', 'Store of Value', 'Halving'],
  },
  {
    id: 'ETH-USD',
    symbol: 'ETH/USD',
    name: 'Ethereum',
    category: 'crypto',
    exchange: 'Binance Spot',
    precision: 2,
    binanceSymbol: 'ETHUSDT',
    twelveDataSymbol: 'ETH/USD',
    coingeckoId: 'ethereum',
    basePrice: 3420,
    volatility: 0.018,
    description: 'Leading programmable smart-contract blockchain powering DeFi, Layer 2s, and tokenization.',
    tags: ['Layer 1', 'Smart Contracts', 'DeFi'],
  },
  {
    id: 'SOL-USD',
    symbol: 'SOL/USD',
    name: 'Solana',
    category: 'crypto',
    exchange: 'Binance Spot',
    precision: 2,
    binanceSymbol: 'SOLUSDT',
    twelveDataSymbol: 'SOL/USD',
    coingeckoId: 'solana',
    basePrice: 214,
    volatility: 0.025,
    description: 'High-throughput Proof-of-History blockchain optimized for consumer apps and DEX trading.',
    tags: ['Layer 1', 'High TPS'],
  },
  {
    id: 'BNB-USD',
    symbol: 'BNB/USD',
    name: 'BNB',
    category: 'crypto',
    exchange: 'Binance Spot',
    precision: 2,
    binanceSymbol: 'BNBUSDT',
    twelveDataSymbol: 'BNB/USD',
    coingeckoId: 'binancecoin',
    basePrice: 685,
    volatility: 0.016,
    description: 'Native utility and gas token of BNB Chain and the Binance ecosystem.',
    tags: ['Exchange', 'Layer 1'],
  },
  {
    id: 'XRP-USD',
    symbol: 'XRP/USD',
    name: 'XRP',
    category: 'crypto',
    exchange: 'Binance Spot',
    precision: 4,
    binanceSymbol: 'XRPUSDT',
    twelveDataSymbol: 'XRP/USD',
    coingeckoId: 'ripple',
    basePrice: 2.38,
    volatility: 0.028,
    description: 'Digital asset designed for fast, low-cost cross-border institutional settlement.',
    tags: ['Payments', 'Cross-border'],
  },
  {
    id: 'ADA-USD',
    symbol: 'ADA/USD',
    name: 'Cardano',
    category: 'crypto',
    exchange: 'Binance Spot',
    precision: 4,
    binanceSymbol: 'ADAUSDT',
    twelveDataSymbol: 'ADA/USD',
    coingeckoId: 'cardano',
    basePrice: 0.96,
    volatility: 0.026,
    description: 'Peer-reviewed Proof-of-Stake smart contract platform built on formal methods.',
    tags: ['Layer 1', 'PoS'],
  },
  {
    id: 'LINK-USD',
    symbol: 'LINK/USD',
    name: 'Chainlink',
    category: 'crypto',
    exchange: 'Binance Spot',
    precision: 3,
    binanceSymbol: 'LINKUSDT',
    twelveDataSymbol: 'LINK/USD',
    coingeckoId: 'chainlink',
    basePrice: 24.5,
    volatility: 0.024,
    description: 'Decentralized oracle network connecting real-world data and CCIP to smart contracts.',
    tags: ['Oracle', 'Infrastructure'],
  },

  // Forex
  {
    id: 'EUR-USD',
    symbol: 'EUR/USD',
    name: 'Euro / US Dollar',
    category: 'forex',
    exchange: 'FX Spot',
    precision: 5,
    twelveDataSymbol: 'EUR/USD',
    basePrice: 1.0542,
    volatility: 0.0028,
    description: 'The world’s most liquid currency pair, tracking ECB vs. Federal Reserve monetary policy.',
    tags: ['Major FX', 'ECB/Fed'],
  },
  {
    id: 'GBP-USD',
    symbol: 'GBP/USD',
    name: 'British Pound / USD',
    category: 'forex',
    exchange: 'FX Spot',
    precision: 5,
    twelveDataSymbol: 'GBP/USD',
    basePrice: 1.2685,
    volatility: 0.0032,
    description: 'Major currency pair (“Cable”) driven by Bank of England policy, UK inflation, and USD flows.',
    tags: ['Major FX', 'BoE/Fed'],
  },
  {
    id: 'USD-JPY',
    symbol: 'USD/JPY',
    name: 'US Dollar / Yen',
    category: 'forex',
    exchange: 'FX Spot',
    precision: 3,
    twelveDataSymbol: 'USD/JPY',
    basePrice: 154.62,
    volatility: 0.0035,
    description: 'Key carry-trade and yield-differential pair sensitive to US Treasuries and BoJ intervention.',
    tags: ['Major FX', 'Carry'],
  },
  {
    id: 'USD-CHF',
    symbol: 'USD/CHF',
    name: 'US Dollar / Swiss Franc',
    category: 'forex',
    exchange: 'FX Spot',
    precision: 5,
    twelveDataSymbol: 'USD/CHF',
    basePrice: 0.8894,
    volatility: 0.0029,
    description: 'Safe-haven FX pair often inversely correlated with EUR/USD during risk-off shocks.',
    tags: ['Major FX', 'Safe Haven'],
  },
  {
    id: 'AUD-USD',
    symbol: 'AUD/USD',
    name: 'Australian Dollar / USD',
    category: 'forex',
    exchange: 'FX Spot',
    precision: 5,
    twelveDataSymbol: 'AUD/USD',
    basePrice: 0.6342,
    volatility: 0.0038,
    description: 'Commodity-linked major pair correlated with industrial metals, gold, and China growth.',
    tags: ['Major FX', 'Commodity FX'],
  },

  // Metals / Commodities
  {
    id: 'XAU-USD',
    symbol: 'XAU/USD',
    name: 'Gold Spot',
    category: 'metal',
    exchange: 'Metals Spot',
    precision: 2,
    twelveDataSymbol: 'XAU/USD',
    basePrice: 2684.5,
    volatility: 0.0055,
    description: 'Benchmark spot price of one troy ounce of gold in USD. Core inflation hedge and safe haven.',
    tags: ['Precious Metal', 'Safe Haven'],
  },
  {
    id: 'XAG-USD',
    symbol: 'XAG/USD',
    name: 'Silver Spot',
    category: 'metal',
    exchange: 'Metals Spot',
    precision: 3,
    twelveDataSymbol: 'XAG/USD',
    basePrice: 31.42,
    volatility: 0.0095,
    description: 'Dual monetary and industrial metal with higher beta than gold during macro cycles.',
    tags: ['Precious Metal', 'Industrial'],
  },

  // Stocks & ETFs
  {
    id: 'NVDA',
    symbol: 'NVDA',
    name: 'NVIDIA Corp.',
    category: 'stock',
    exchange: 'NASDAQ',
    precision: 2,
    twelveDataSymbol: 'NVDA',
    finnhubSymbol: 'NVDA',
    basePrice: 138.4,
    volatility: 0.019,
    description: 'Accelerated computing and AI GPU leader powering global data centers and foundation models.',
    tags: ['AI', 'Semiconductors'],
  },
  {
    id: 'AAPL',
    symbol: 'AAPL',
    name: 'Apple Inc.',
    category: 'stock',
    exchange: 'NASDAQ',
    precision: 2,
    twelveDataSymbol: 'AAPL',
    finnhubSymbol: 'AAPL',
    basePrice: 248.2,
    volatility: 0.011,
    description: 'Consumer hardware, silicon, and high-margin services ecosystem giant.',
    tags: ['Mega Cap', 'Consumer Tech'],
  },
  {
    id: 'MSFT',
    symbol: 'MSFT',
    name: 'Microsoft Corp.',
    category: 'stock',
    exchange: 'NASDAQ',
    precision: 2,
    twelveDataSymbol: 'MSFT',
    finnhubSymbol: 'MSFT',
    basePrice: 446.8,
    volatility: 0.011,
    description: 'Enterprise software, Azure cloud infrastructure, and AI productivity platform leader.',
    tags: ['Mega Cap', 'Cloud'],
  },
  {
    id: 'TSLA',
    symbol: 'TSLA',
    name: 'Tesla Inc.',
    category: 'stock',
    exchange: 'NASDAQ',
    precision: 2,
    twelveDataSymbol: 'TSLA',
    finnhubSymbol: 'TSLA',
    basePrice: 412.6,
    volatility: 0.026,
    description: 'Electric vehicles, grid-scale energy storage, autonomous driving, and robotics company.',
    tags: ['EV', 'High Beta'],
  },
  {
    id: 'AMZN',
    symbol: 'AMZN',
    name: 'Amazon.com Inc.',
    category: 'stock',
    exchange: 'NASDAQ',
    precision: 2,
    twelveDataSymbol: 'AMZN',
    finnhubSymbol: 'AMZN',
    basePrice: 226.4,
    volatility: 0.014,
    description: 'Global e-commerce logistics network, AWS cloud leader, and digital advertising business.',
    tags: ['Mega Cap', 'Cloud'],
  },
  {
    id: 'SPY',
    symbol: 'SPY',
    name: 'SPDR S&P 500 ETF',
    category: 'stock',
    exchange: 'NYSE Arca',
    precision: 2,
    twelveDataSymbol: 'SPY',
    finnhubSymbol: 'SPY',
    basePrice: 604.3,
    volatility: 0.007,
    description: 'Premier ETF tracking the 500 largest US public companies across every sector.',
    tags: ['ETF', 'Benchmark'],
  },
  {
    id: 'QQQ',
    symbol: 'QQQ',
    name: 'Invesco QQQ Trust',
    category: 'stock',
    exchange: 'NASDAQ',
    precision: 2,
    twelveDataSymbol: 'QQQ',
    finnhubSymbol: 'QQQ',
    basePrice: 528.9,
    volatility: 0.009,
    description: 'Growth-tilted ETF tracking the Nasdaq-100 index of largest non-financial companies.',
    tags: ['ETF', 'Tech'],
  },
];

export const DEFAULT_WATCHLIST_IDS = [
  'BTC-USD',
  'ETH-USD',
  'SOL-USD',
  'EUR-USD',
  'GBP-USD',
  'USD-JPY',
  'XAU-USD',
  'XAG-USD',
  'NVDA',
  'AAPL',
  'TSLA',
  'SPY',
];

export const TICKER_BAR_IDS = ['BTC-USD', 'ETH-USD', 'EUR-USD', 'XAU-USD', 'NVDA', 'SPY'];

export function getAssetById(id: string): AssetDefinition | undefined {
  const normalized = id.toUpperCase().replace('/', '-');
  // Handle common alias XAAUSD -> XAU-USD
  if (normalized === 'XAAUSD' || normalized === 'XAA-USD' || normalized === 'XAUUSD') {
    return CURATED_ASSETS.find((a) => a.id === 'XAU-USD');
  }
  if (normalized === 'EURUSD') {
    return CURATED_ASSETS.find((a) => a.id === 'EUR-USD');
  }
  if (normalized === 'BTCUSD' || normalized === 'BTCUSDT') {
    return CURATED_ASSETS.find((a) => a.id === 'BTC-USD');
  }
  if (normalized === 'ETHUSD' || normalized === 'ETHUSDT') {
    return CURATED_ASSETS.find((a) => a.id === 'ETH-USD');
  }
  return CURATED_ASSETS.find((a) => a.id === normalized || a.symbol.toUpperCase() === id.toUpperCase());
}

/** Creates a dynamic asset stub for arbitrary user-searched tickers */
export function buildDynamicAsset(symbolRaw: string, category: AssetDefinition['category'] = 'stock'): AssetDefinition {
  const clean = symbolRaw.trim().toUpperCase();
  const id = clean.replace('/', '-');
  if (category === 'crypto') {
    const base = clean.replace(/[-/]?USD[T]?$/, '');
    return {
      id: `${base}-USD`,
      symbol: `${base}/USD`,
      name: base,
      category: 'crypto',
      exchange: 'Binance Spot',
      precision: 4,
      binanceSymbol: `${base}USDT`,
      twelveDataSymbol: `${base}/USD`,
      basePrice: 10,
      volatility: 0.025,
      description: `Live spot market view for ${base}/USD.`,
    };
  }
  if (category === 'forex' || clean.includes('/')) {
    const parts = clean.split('/');
    const display = parts.length === 2 ? `${parts[0]}/${parts[1]}` : clean;
    return {
      id: display.replace('/', '-'),
      symbol: display,
      name: display,
      category: clean.startsWith('XAU') || clean.startsWith('XAG') ? 'metal' : 'forex',
      exchange: 'FX Spot',
      precision: display.includes('JPY') || clean.startsWith('XAU') ? 2 : 5,
      twelveDataSymbol: display,
      basePrice: 1,
      volatility: 0.0035,
      description: `Spot market view for ${display}.`,
    };
  }
  return {
    id,
    symbol: clean,
    name: clean,
    category: 'stock',
    exchange: 'US Equity',
    precision: 2,
    twelveDataSymbol: clean,
    finnhubSymbol: clean,
    basePrice: 100,
    volatility: 0.015,
    description: `Equity market view for ${clean}.`,
  };
}

export function formatPrice(price: number, precision?: number): string {
  if (!Number.isFinite(price)) return '—';
  const p =
    precision !== undefined
      ? precision
      : price >= 1000
      ? 2
      : price >= 10
      ? 2
      : price >= 1
      ? 4
      : 5;
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: Math.min(p, 2),
    maximumFractionDigits: p,
  }).format(price);
}

export function formatCompactNumber(num: number): string {
  if (!Number.isFinite(num)) return '—';
  return new Intl.NumberFormat('en-US', {
    notation: 'compact',
    maximumFractionDigits: 2,
  }).format(num);
}

export function formatPercent(val: number): string {
  if (!Number.isFinite(val)) return '—';
  const sign = val >= 0 ? '+' : '';
  return `${sign}${val.toFixed(2)}%`;
}
