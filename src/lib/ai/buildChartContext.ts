import {
  AssetDefinition,
  AssetDetailsResponse,
  Candle,
  IndicatorSummary,
  Quote,
  SentimentResponse,
  Timeframe,
} from '../types';

export interface ChartContextInput {
  asset: AssetDefinition;
  timeframe: Timeframe;
  quote: Quote | null;
  candles: Candle[];
  indicators: IndicatorSummary;
  details: AssetDetailsResponse | null;
  sentiment: SentimentResponse | null;
}

export function buildChartContext(input: ChartContextInput): string {
  const { asset, timeframe, quote, candles, indicators, details, sentiment } = input;
  const p = asset.precision;
  const fmt = (n: number | null | undefined) =>
    n === null || n === undefined || !Number.isFinite(n) ? 'N/A' : n.toFixed(p);

  const recent = candles.slice(-30);
  const candleLines = recent
    .map((c) => {
      const dt = new Date(c.time * 1000).toISOString().slice(0, 16).replace('T', ' ');
      return `${dt} | O:${fmt(c.open)} H:${fmt(c.high)} L:${fmt(c.low)} C:${fmt(c.close)} V:${Math.round(c.volume)}`;
    })
    .join('\n');

  const firstRecent = recent[0];
  const lastRecent = recent.at(-1);
  const periodChangePct =
    firstRecent && lastRecent && firstRecent.close > 0
      ? ((lastRecent.close - firstRecent.close) / firstRecent.close) * 100
      : null;

  const statsLines = details?.stats
    ? details.stats.slice(0, 10).map((s) => `- ${s.label}: ${s.value}`).join('\n')
    : 'N/A';

  const newsLines = details?.news?.length
    ? details.news.slice(0, 5).map((n) => `- [${n.source}] ${n.title}`).join('\n')
    : 'None loaded';

  return [
    `# ACTIVE MARKET SNAPSHOT`,
    `- Asset: ${asset.name} (${asset.symbol}) — Category: ${asset.category.toUpperCase()} | Exchange: ${asset.exchange}`,
    `- Timeframe: ${timeframe.toUpperCase()} | Loaded candles: ${candles.length} | Source: ${quote?.source ?? 'unknown'}`,
    `- Current Price: ${fmt(quote?.price ?? lastRecent?.close)} | 24h Change: ${quote ? `${quote.changePercent.toFixed(2)}%` : 'N/A'}`,
    `- 24h High / Low: ${fmt(quote?.high24h)} / ${fmt(quote?.low24h)} | 24h Volume: ${quote ? quote.volume24h.toFixed(0) : 'N/A'}`,
    `- Change across last ${recent.length} candles: ${periodChangePct !== null ? `${periodChangePct.toFixed(2)}%` : 'N/A'}`,
    ``,
    `## COMPUTED TECHNICAL INDICATORS (${timeframe.toUpperCase()})`,
    `- Overall Technical Rating: ${indicators.overallLabel} (Score: ${indicators.overallScore}/100 | Buy: ${indicators.buyCount}, Neutral: ${indicators.neutralCount}, Sell: ${indicators.sellCount})`,
    `- EMA 20 / 50 / 200: ${fmt(indicators.ema20)} / ${fmt(indicators.ema50)} / ${fmt(indicators.ema200)}`,
    `- SMA 20 / 50 / 200: ${fmt(indicators.sma20)} / ${fmt(indicators.sma50)} / ${fmt(indicators.sma200)}`,
    `- RSI (14): ${indicators.rsi14 !== null ? indicators.rsi14.toFixed(2) : 'N/A'}`,
    `- MACD (12,26,9): ${indicators.macd ? `Line=${indicators.macd.macd.toFixed(Math.max(2, p - 1))}, Signal=${indicators.macd.signal.toFixed(Math.max(2, p - 1))}, Hist=${indicators.macd.histogram.toFixed(Math.max(2, p - 1))}` : 'N/A'}`,
    `- Bollinger (20,2): Upper=${fmt(indicators.bollinger?.upper)} | Mid=${fmt(indicators.bollinger?.middle)} | Lower=${fmt(indicators.bollinger?.lower)} | %B=${indicators.bollinger ? (indicators.bollinger.percentB * 100).toFixed(1) + '%' : 'N/A'}`,
    `- ATR (14): ${fmt(indicators.atr14)} (${indicators.atrPercent !== null ? indicators.atrPercent.toFixed(2) + '%' : 'N/A'}) | VWAP(50): ${fmt(indicators.vwap)}`,
    `- Recent Swing High / Low (60 bars): ${fmt(indicators.swingHigh)} / ${fmt(indicators.swingLow)}`,
    `- Floor Pivots: S2=${fmt(indicators.pivots?.s2)} | S1=${fmt(indicators.pivots?.s1)} | P=${fmt(indicators.pivots?.pivot)} | R1=${fmt(indicators.pivots?.r1)} | R2=${fmt(indicators.pivots?.r2)}`,
    ``,
    `## ASSET STATS & FUNDAMENTALS`,
    statsLines,
    ``,
    sentiment
      ? `## MACRO / CRYPTO SENTIMENT\n- Fear & Greed Index: ${sentiment.fearGreedValue}/100 (${sentiment.fearGreedLabel})${sentiment.btcDominance ? ` | BTC Dominance: ${sentiment.btcDominance.toFixed(1)}%` : ''}`
      : '',
    `## RECENT HEADLINES`,
    newsLines,
    ``,
    `## LAST ${recent.length} OHLCV CANDLES (UTC)`,
    candleLines,
  ]
    .filter(Boolean)
    .join('\n');
}
