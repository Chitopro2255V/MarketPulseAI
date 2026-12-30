import { AssetDefinition, AssetDetailsResponse, Candle, KeyStat, NewsItem, Quote, Timeframe } from '../types';

const TIMEFRAME_SECONDS: Record<Timeframe, number> = {
  '1m': 60,
  '5m': 300,
  '15m': 900,
  '1h': 3600,
  '4h': 14400,
  '1d': 86400,
  '1w': 604800,
};

/** Fast deterministic PRNG so demo charts stay coherent across refreshes */
function mulberry32(seed: number) {
  let a = seed;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function generateMockCandles(
  asset: AssetDefinition,
  timeframe: Timeframe,
  count = 240
): Candle[] {
  const step = TIMEFRAME_SECONDS[timeframe];
  const nowSec = Math.floor(Date.now() / 1000);
  const alignedNow = Math.floor(nowSec / step) * step;

  const seed = hashString(`${asset.id}-${timeframe}`);
  const rand = mulberry32(seed);

  // Scale volatility relative to 1h baseline, gently damped on daily/weekly bars so demo charts stay realistic
  const rawTfMult = Math.sqrt(step / 3600);
  const tfMult = timeframe === '1d' ? Math.min(rawTfMult, 2.8) : timeframe === '1w' ? Math.min(rawTfMult, 4.2) : rawTfMult;
  const maxVol = asset.category === 'forex' ? 0.008 : asset.category === 'metal' ? 0.015 : 0.038;
  const vol = Math.min(maxVol, Math.max(0.0008, asset.volatility * tfMult * 0.5));

  // Generate walk backward-anchored so the final candle lands near basePrice
  const rawCloses: number[] = [1];
  let drift = (rand() - 0.48) * vol * 0.35;
  for (let i = 1; i < count; i++) {
    if (i % 35 === 0) drift = (rand() - 0.48) * vol * 0.5;
    const wave = Math.sin(i / 18) * vol * 0.25;
    const shock = (rand() - 0.5) * 2 * vol;
    const next = Math.max(0.25, rawCloses[i - 1] * (1 + drift + wave + shock));
    rawCloses.push(next);
  }

  const endAnchor = rawCloses[rawCloses.length - 1];
  const scale = asset.basePrice / endAnchor;

  const candles: Candle[] = [];
  for (let i = 0; i < count; i++) {
    const time = alignedNow - (count - 1 - i) * step;
    const close = rawCloses[i] * scale;
    const prevClose = i > 0 ? rawCloses[i - 1] * scale : close * (1 - (rand() - 0.5) * vol * 0.5);
    const open = prevClose;
    const wickHigh = Math.abs(rand() * vol * 0.9) * Math.max(open, close);
    const wickLow = Math.abs(rand() * vol * 0.9) * Math.min(open, close);
    const high = Math.max(open, close) + wickHigh;
    const low = Math.max(0.0001, Math.min(open, close) - wickLow);

    const bodyRatio = Math.abs(close - open) / Math.max(open * vol, 1e-9);
    const baseVol =
      asset.category === 'crypto'
        ? (1_000_000 / Math.max(asset.basePrice, 0.5)) * 120
        : asset.category === 'stock'
        ? 420_000
        : asset.category === 'metal'
        ? 18_000
        : 65_000;
    const volume = Math.max(10, baseVol * (0.55 + rand() * 0.9 + bodyRatio * 0.35));

    candles.push({
      time,
      open: Number(open.toFixed(asset.precision + 1)),
      high: Number(high.toFixed(asset.precision + 1)),
      low: Number(low.toFixed(asset.precision + 1)),
      close: Number(close.toFixed(asset.precision + 1)),
      volume: Number(volume.toFixed(2)),
    });
  }

  return candles;
}

export function generateMockQuote(asset: AssetDefinition): Quote {
  const candles = generateMockCandles(asset, '1h', 48);
  const last = candles[candles.length - 1];
  const dayAgo = candles[candles.length - 25] ?? candles[0];
  const last24 = candles.slice(-24);
  const high24h = Math.max(...last24.map((c) => c.high));
  const low24h = Math.min(...last24.map((c) => c.low));
  const volume24h = last24.reduce((acc, c) => acc + c.volume, 0);
  const change = last.close - dayAgo.close;
  const changePercent = dayAgo.close > 0 ? (change / dayAgo.close) * 100 : 0;

  return {
    id: asset.id,
    symbol: asset.symbol,
    price: last.close,
    change,
    changePercent,
    high24h,
    low24h,
    open24h: dayAgo.close,
    volume24h,
    updatedAt: Date.now(),
    source: 'demo',
    sparkline: candles.slice(-24).map((c) => c.close),
  };
}

export function generateMockDetails(asset: AssetDefinition, quote: Quote): AssetDetailsResponse {
  const p = quote.price;
  const stats: KeyStat[] = [];
  // Keep synthetic quote and details day-range coherent (rounded consistently to asset.precision)
  const dayLowStr = quote.low24h.toFixed(asset.precision);
  const dayHighStr = quote.high24h.toFixed(asset.precision);

  if (asset.category === 'crypto') {
    const supplyMap: Record<string, number> = {
      'BTC-USD': 19_800_000,
      'ETH-USD': 120_400_000,
      'SOL-USD': 475_000_000,
      'BNB-USD': 145_000_000,
      'XRP-USD': 57_000_000_000,
      'ADA-USD': 35_000_000_000,
      'LINK-USD': 630_000_000,
    };
    const supply = supplyMap[asset.id] ?? 100_000_000;
    const mcap = p * supply;
    stats.push(
      { label: 'Market Cap', value: `$${(mcap / 1e9).toFixed(2)}B`, tone: 'accent' },
      { label: 'Circulating Supply', value: `${(supply / 1e6).toFixed(2)}M` },
      { label: '24h Volume', value: `$${((quote.volume24h * p) / 1e9).toFixed(2)}B` },
      { label: 'Vol / MCap Ratio', value: `${(((quote.volume24h * p) / mcap) * 100).toFixed(2)}%` },
      { label: 'All-Time High (Est.)', value: `$${(p * 1.18).toFixed(asset.precision)}` },
      { label: 'Network Type', value: asset.tags?.[0] ?? 'Blockchain' }
    );
  } else if (asset.category === 'forex') {
    const pipSize = asset.symbol.includes('JPY') ? '0.01' : '0.0001';
    stats.push(
      { label: 'Pip Size', value: pipSize },
      { label: 'Typical Spread', value: asset.symbol === 'EUR/USD' ? '0.1 – 0.4 pips' : '0.3 – 0.9 pips' },
      { label: 'Day Range', value: `${dayLowStr} – ${dayHighStr}` },
      { label: 'Primary Session', value: 'London / New York' },
      { label: 'Rate Driver', value: asset.tags?.[1] ?? 'Central Bank Policy' },
      { label: 'Quote Type', value: 'Spot Interbank (Demo)' }
    );
  } else if (asset.category === 'metal') {
    stats.push(
      { label: 'Unit', value: '1 Troy Ounce (USD)' },
      { label: 'Day Range', value: `$${dayLowStr} – $${dayHighStr}` },
      { label: 'Spot Category', value: asset.tags?.[0] ?? 'Commodity' },
      { label: 'Primary Driver', value: 'Real Yields & DXY' },
      { label: 'Peak Hours', value: 'COMEX / LBMA Overlap' },
      { label: 'Safe-Haven Beta', value: asset.id === 'XAU-USD' ? 'High' : 'Moderate' }
    );
  } else if (asset.category === 'index') {
    const aumMap: Record<string, string> = {
      SPY: '$618B AUM',
      QQQ: '$312B AUM',
      DIA: '$38B AUM',
      IWM: '$74B AUM',
      VGK: '$19B AUM',
      EWJ: '$16B AUM',
      FXI: '$7.8B AUM',
      EWZ: '$5.1B AUM',
      TLT: '$54B AUM',
      GLD: '$76B AUM',
    };
    stats.push(
      { label: 'Fund AUM', value: aumMap[asset.id] ?? '$12B AUM', tone: 'accent' },
      { label: 'Category', value: asset.tags?.[0] ?? 'Index ETF' },
      { label: 'Exchange', value: asset.exchange },
      { label: 'Day Range', value: `$${dayLowStr} – $${dayHighStr}` },
      { label: 'Volume (24h)', value: `${(quote.volume24h / 1e6).toFixed(2)}M` },
      { label: 'Exposure', value: asset.tags?.[1] ?? 'Benchmark' }
    );
  } else {
    const peMap: Record<string, string> = {
      NVDA: '52.4',
      AAPL: '34.8',
      MSFT: '36.2',
      TSLA: '98.5',
      AMZN: '44.1',
      META: '28.6',
      GOOGL: '24.2',
      AMD: '112.0',
      AVGO: '41.5',
      NFLX: '48.2',
      JPM: '13.4',
      V: '31.7',
      PLTR: '165.0',
      COIN: '44.8',
      MSTR: 'N/A (BTC Treasury)',
    };
    const mcapMap: Record<string, string> = {
      NVDA: '$3.39T',
      AAPL: '$3.75T',
      MSFT: '$3.32T',
      TSLA: '$1.32T',
      AMZN: '$2.38T',
      META: '$1.55T',
      GOOGL: '$2.39T',
      AMD: '$206B',
      AVGO: '$1.07T',
      NFLX: '$390B',
      JPM: '$688B',
      V: '$628B',
      PLTR: '$170B',
      COIN: '$74B',
      MSTR: '$92B',
    };
    stats.push(
      { label: 'Market Cap / AUM', value: mcapMap[asset.id] ?? '$45.2B', tone: 'accent' },
      { label: 'P/E Ratio (TTM)', value: peMap[asset.id] ?? '24.5' },
      { label: 'Exchange', value: asset.exchange },
      { label: 'Day Range', value: `$${dayLowStr} – $${dayHighStr}` },
      { label: 'Volume (24h)', value: `${(quote.volume24h / 1e6).toFixed(2)}M` },
      { label: 'Sector Focus', value: asset.tags?.[0] ?? 'Equity' }
    );
  }

  const now = Date.now();
  const news: NewsItem[] = [
    {
      title: `${asset.name} (${asset.symbol}) holds key technical zone as traders monitor macro liquidity`,
      url: '#',
      source: 'MarketPulse Wire (Demo)',
      publishedAt: now - 35 * 60_000,
      sentiment: quote.changePercent >= 0 ? 'bullish' : 'bearish',
      summary: 'Add TWELVE_DATA_API_KEY and FINNHUB_API_KEY on the server to unlock live news feeds and institutional quotes.',
    },
    {
      title: `Cross-asset focus: Correlations between ${asset.symbol}, Gold (XAU/USD), and US Dollar shift`,
      url: '#',
      source: 'Macro Desk (Demo)',
      publishedAt: now - 3 * 3600_000,
      sentiment: 'neutral',
      summary: 'Intraday volatility clusters around major central bank releases and US session open.',
    },
    {
      title: `Technical briefing: Momentum oscillators signal watching nearby pivot levels on ${asset.symbol}`,
      url: '#',
      source: 'Quant Digest (Demo)',
      publishedAt: now - 9 * 3600_000,
      sentiment: 'neutral',
      summary: 'Use the Gemini AI Analyst panel on the right to evaluate the active chart and computed indicators.',
    },
  ];

  // Compute realistic 52W range from the actual deterministic 1D demo series
  const dailySeries = generateMockCandles(asset, '1d', 260);
  const raw52wLow = Math.min(...dailySeries.map((c) => c.low), p);
  const raw52wHigh = Math.max(...dailySeries.map((c) => c.high), p);

  return {
    id: asset.id,
    description: asset.description,
    stats,
    range52w: {
      low: Number(raw52wLow.toFixed(asset.precision)),
      high: Number(raw52wHigh.toFixed(asset.precision)),
      current: p,
    },
    news,
    source: 'demo',
    updatedAt: now,
  };
}
