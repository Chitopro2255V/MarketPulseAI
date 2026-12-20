import {
  BollingerPoint,
  Candle,
  IndicatorPoint,
  IndicatorSummary,
  MACDPoint,
} from './types';

export function calculateSMA(candles: Candle[], period: number): IndicatorPoint[] {
  const result: IndicatorPoint[] = [];
  if (candles.length < period) return result;
  let sum = 0;
  for (let i = 0; i < candles.length; i++) {
    sum += candles[i].close;
    if (i >= period) sum -= candles[i - period].close;
    if (i >= period - 1) {
      result.push({ time: candles[i].time, value: sum / period });
    }
  }
  return result;
}

export function calculateEMA(candles: Candle[], period: number): IndicatorPoint[] {
  const result: IndicatorPoint[] = [];
  if (candles.length < period) return result;
  const k = 2 / (period + 1);
  let sum = 0;
  for (let i = 0; i < period; i++) sum += candles[i].close;
  let ema = sum / period;
  result.push({ time: candles[period - 1].time, value: ema });
  for (let i = period; i < candles.length; i++) {
    ema = candles[i].close * k + ema * (1 - k);
    result.push({ time: candles[i].time, value: ema });
  }
  return result;
}

function emaFromValues(values: number[], period: number): Array<number | null> {
  const out: Array<number | null> = new Array(values.length).fill(null);
  if (values.length < period) return out;
  const k = 2 / (period + 1);
  let sum = 0;
  for (let i = 0; i < period; i++) sum += values[i];
  let ema = sum / period;
  out[period - 1] = ema;
  for (let i = period; i < values.length; i++) {
    ema = values[i] * k + ema * (1 - k);
    out[i] = ema;
  }
  return out;
}

export function calculateRSI(candles: Candle[], period = 14): IndicatorPoint[] {
  const result: IndicatorPoint[] = [];
  if (candles.length <= period) return result;

  let gainSum = 0;
  let lossSum = 0;
  for (let i = 1; i <= period; i++) {
    const diff = candles[i].close - candles[i - 1].close;
    if (diff >= 0) gainSum += diff;
    else lossSum -= diff;
  }

  let avgGain = gainSum / period;
  let avgLoss = lossSum / period;
  const firstRsi = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
  result.push({ time: candles[period].time, value: firstRsi });

  for (let i = period + 1; i < candles.length; i++) {
    const diff = candles[i].close - candles[i - 1].close;
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? -diff : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
    const rsi = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
    result.push({ time: candles[i].time, value: rsi });
  }
  return result;
}

export function calculateMACD(
  candles: Candle[],
  fastPeriod = 12,
  slowPeriod = 26,
  signalPeriod = 9
): MACDPoint[] {
  const result: MACDPoint[] = [];
  if (candles.length < slowPeriod + signalPeriod) return result;
  const closes = candles.map((c) => c.close);
  const fast = emaFromValues(closes, fastPeriod);
  const slow = emaFromValues(closes, slowPeriod);

  const macdSeries: number[] = [];
  const macdTimes: number[] = [];
  for (let i = 0; i < candles.length; i++) {
    if (fast[i] !== null && slow[i] !== null) {
      macdSeries.push((fast[i] as number) - (slow[i] as number));
      macdTimes.push(candles[i].time);
    }
  }

  const signal = emaFromValues(macdSeries, signalPeriod);
  for (let i = 0; i < macdSeries.length; i++) {
    if (signal[i] !== null) {
      const m = macdSeries[i];
      const s = signal[i] as number;
      result.push({
        time: macdTimes[i],
        macd: m,
        signal: s,
        histogram: m - s,
      });
    }
  }
  return result;
}

export function calculateBollinger(
  candles: Candle[],
  period = 20,
  mult = 2
): BollingerPoint[] {
  const result: BollingerPoint[] = [];
  if (candles.length < period) return result;
  for (let i = period - 1; i < candles.length; i++) {
    let sum = 0;
    for (let j = i - period + 1; j <= i; j++) sum += candles[j].close;
    const mean = sum / period;
    let sqSum = 0;
    for (let j = i - period + 1; j <= i; j++) {
      const d = candles[j].close - mean;
      sqSum += d * d;
    }
    const std = Math.sqrt(sqSum / period);
    result.push({
      time: candles[i].time,
      upper: mean + mult * std,
      middle: mean,
      lower: mean - mult * std,
    });
  }
  return result;
}

export function calculateATR(candles: Candle[], period = 14): IndicatorPoint[] {
  const result: IndicatorPoint[] = [];
  if (candles.length <= period) return result;
  const trs: number[] = [];
  for (let i = 1; i < candles.length; i++) {
    const h = candles[i].high;
    const l = candles[i].low;
    const pc = candles[i - 1].close;
    trs.push(Math.max(h - l, Math.abs(h - pc), Math.abs(l - pc)));
  }
  let atr = trs.slice(0, period).reduce((a, b) => a + b, 0) / period;
  result.push({ time: candles[period].time, value: atr });
  for (let i = period; i < trs.length; i++) {
    atr = (atr * (period - 1) + trs[i]) / period;
    result.push({ time: candles[i + 1].time, value: atr });
  }
  return result;
}

export function calculateVWAP(candles: Candle[]): number | null {
  if (candles.length === 0) return null;
  const slice = candles.slice(-50);
  let pv = 0;
  let vol = 0;
  for (const c of slice) {
    const typical = (c.high + c.low + c.close) / 3;
    const v = c.volume > 0 ? c.volume : 1;
    pv += typical * v;
    vol += v;
  }
  return vol > 0 ? pv / vol : null;
}

export function buildIndicatorSummary(candles: Candle[], precision = 2): IndicatorSummary {
  const fmt = (n: number | null | undefined) =>
    n === null || n === undefined || !Number.isFinite(n) ? '—' : n.toFixed(precision);

  if (candles.length < 5) {
    return {
      sma20: null,
      sma50: null,
      sma200: null,
      ema20: null,
      ema50: null,
      ema200: null,
      rsi14: null,
      macd: null,
      bollinger: null,
      atr14: null,
      atrPercent: null,
      vwap: null,
      pivots: null,
      swingHigh: null,
      swingLow: null,
      signals: [],
      overallScore: 0,
      overallLabel: 'Neutral',
      buyCount: 0,
      neutralCount: 0,
      sellCount: 0,
    };
  }

  const last = candles[candles.length - 1];
  const price = last.close;

  const sma20Arr = calculateSMA(candles, 20);
  const sma50Arr = calculateSMA(candles, 50);
  const sma200Arr = calculateSMA(candles, 200);
  const ema20Arr = calculateEMA(candles, 20);
  const ema50Arr = calculateEMA(candles, 50);
  const ema200Arr = calculateEMA(candles, 200);
  const rsiArr = calculateRSI(candles, 14);
  const macdArr = calculateMACD(candles, 12, 26, 9);
  const bbArr = calculateBollinger(candles, 20, 2);
  const atrArr = calculateATR(candles, 14);

  const sma20 = sma20Arr.at(-1)?.value ?? null;
  const sma50 = sma50Arr.at(-1)?.value ?? null;
  const sma200 = sma200Arr.at(-1)?.value ?? null;
  const ema20 = ema20Arr.at(-1)?.value ?? null;
  const ema50 = ema50Arr.at(-1)?.value ?? null;
  const ema200 = ema200Arr.at(-1)?.value ?? null;
  const rsi14 = rsiArr.at(-1)?.value ?? null;
  const macdLast = macdArr.at(-1) ?? null;
  const bbLast = bbArr.at(-1) ?? null;
  const atr14 = atrArr.at(-1)?.value ?? null;
  const vwap = calculateVWAP(candles);

  const bollinger = bbLast
    ? {
        upper: bbLast.upper,
        middle: bbLast.middle,
        lower: bbLast.lower,
        percentB:
          bbLast.upper !== bbLast.lower
            ? (price - bbLast.lower) / (bbLast.upper - bbLast.lower)
            : 0.5,
      }
    : null;

  // Classic floor pivots using prior candle or recent 20-bar range
  const prev = candles.length >= 2 ? candles[candles.length - 2] : last;
  const pivot = (prev.high + prev.low + prev.close) / 3;
  const pivots = {
    pivot,
    r1: 2 * pivot - prev.low,
    r2: pivot + (prev.high - prev.low),
    s1: 2 * pivot - prev.high,
    s2: pivot - (prev.high - prev.low),
  };

  const lookback = candles.slice(-60);
  const swingHigh = Math.max(...lookback.map((c) => c.high));
  const swingLow = Math.min(...lookback.map((c) => c.low));

  const signals: IndicatorSummary['signals'] = [];

  // Moving averages
  const pushMA = (name: string, val: number | null) => {
    if (val === null) return;
    const diffPct = (price - val) / val;
    const signal: 'Buy' | 'Neutral' | 'Sell' =
      diffPct > 0.002 ? 'Buy' : diffPct < -0.002 ? 'Sell' : 'Neutral';
    signals.push({ name, value: fmt(val), signal, group: 'ma' });
  };
  pushMA('EMA (20)', ema20);
  pushMA('EMA (50)', ema50);
  pushMA('EMA (200)', ema200);
  pushMA('SMA (20)', sma20);
  pushMA('SMA (50)', sma50);
  pushMA('SMA (200)', sma200);
  if (vwap !== null) pushMA('VWAP (50)', vwap);

  // Oscillators
  if (rsi14 !== null) {
    const signal: 'Buy' | 'Neutral' | 'Sell' =
      rsi14 < 35 ? 'Buy' : rsi14 > 70 ? 'Sell' : rsi14 > 55 ? 'Buy' : rsi14 < 45 ? 'Sell' : 'Neutral';
    signals.push({ name: 'RSI (14)', value: rsi14.toFixed(1), signal, group: 'oscillator' });
  }
  if (macdLast !== null) {
    const signal: 'Buy' | 'Neutral' | 'Sell' =
      macdLast.histogram > 0 ? 'Buy' : macdLast.histogram < 0 ? 'Sell' : 'Neutral';
    signals.push({
      name: 'MACD (12,26,9)',
      value: macdLast.macd.toFixed(Math.max(2, precision - 1)),
      signal,
      group: 'oscillator',
    });
  }
  if (bollinger !== null) {
    const signal: 'Buy' | 'Neutral' | 'Sell' =
      bollinger.percentB < 0.15
        ? 'Buy'
        : bollinger.percentB > 0.85
        ? 'Sell'
        : 'Neutral';
    signals.push({
      name: 'Bollinger %B',
      value: `${(bollinger.percentB * 100).toFixed(0)}%`,
      signal,
      group: 'oscillator',
    });
  }
  // Stochastic K (14)
  if (candles.length >= 14) {
    const s14 = candles.slice(-14);
    const hh = Math.max(...s14.map((c) => c.high));
    const ll = Math.min(...s14.map((c) => c.low));
    const stochK = hh !== ll ? ((price - ll) / (hh - ll)) * 100 : 50;
    const signal: 'Buy' | 'Neutral' | 'Sell' =
      stochK < 25 ? 'Buy' : stochK > 80 ? 'Sell' : 'Neutral';
    signals.push({ name: 'Stoch %K (14)', value: stochK.toFixed(1), signal, group: 'oscillator' });
  }
  // Momentum (10)
  if (candles.length >= 11) {
    const mom = price - candles[candles.length - 11].close;
    signals.push({
      name: 'Momentum (10)',
      value: mom >= 0 ? `+${mom.toFixed(precision)}` : mom.toFixed(precision),
      signal: mom > 0 ? 'Buy' : mom < 0 ? 'Sell' : 'Neutral',
      group: 'oscillator',
    });
  }

  let buyCount = 0;
  let sellCount = 0;
  let neutralCount = 0;
  for (const s of signals) {
    if (s.signal === 'Buy') buyCount++;
    else if (s.signal === 'Sell') sellCount++;
    else neutralCount++;
  }

  const total = signals.length || 1;
  const overallScore = Math.round(((buyCount - sellCount) / total) * 100);
  const overallLabel: IndicatorSummary['overallLabel'] =
    overallScore >= 55
      ? 'Strong Buy'
      : overallScore >= 18
      ? 'Buy'
      : overallScore <= -55
      ? 'Strong Sell'
      : overallScore <= -18
      ? 'Sell'
      : 'Neutral';

  return {
    sma20,
    sma50,
    sma200,
    ema20,
    ema50,
    ema200,
    rsi14,
    macd: macdLast
      ? { macd: macdLast.macd, signal: macdLast.signal, histogram: macdLast.histogram }
      : null,
    bollinger,
    atr14,
    atrPercent: atr14 !== null && price > 0 ? (atr14 / price) * 100 : null,
    vwap,
    pivots,
    swingHigh,
    swingLow,
    signals,
    overallScore,
    overallLabel,
    buyCount,
    neutralCount,
    sellCount,
  };
}
