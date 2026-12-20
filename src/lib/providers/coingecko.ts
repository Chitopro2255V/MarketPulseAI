import { AssetDefinition, KeyStat, SentimentResponse } from '../types';
import { formatCompactNumber } from '../symbols';

export function hasCoinGeckoKey(): boolean {
  return Boolean(process.env.COINGECKO_API_KEY?.trim());
}

function headers(): HeadersInit {
  const key = process.env.COINGECKO_API_KEY?.trim();
  return key
    ? { Accept: 'application/json', 'x-cg-demo-api-key': key }
    : { Accept: 'application/json' };
}

export async function fetchCoinGeckoDetails(asset: AssetDefinition): Promise<{
  description?: string;
  stats: KeyStat[];
  range52w?: { low: number; high: number; current: number };
}> {
  if (!asset.coingeckoId) throw new Error('No CoinGecko ID mapped');
  const url = `https://api.coingecko.com/api/v3/coins/${encodeURIComponent(
    asset.coingeckoId
  )}?localization=false&tickers=false&community_data=false&developer_data=false&sparkline=false`;

  const res = await fetch(url, { headers: headers(), cache: 'no-store' });
  if (!res.ok) throw new Error(`CoinGecko HTTP ${res.status}`);
  const d = (await res.json()) as {
    description?: { en?: string };
    market_cap_rank?: number;
    market_data?: {
      current_price?: { usd?: number };
      market_cap?: { usd?: number };
      total_volume?: { usd?: number };
      circulating_supply?: number;
      max_supply?: number | null;
      ath?: { usd?: number };
      ath_change_percentage?: { usd?: number };
      atl?: { usd?: number };
      high_24h?: { usd?: number };
      low_24h?: { usd?: number };
      price_change_percentage_7d?: number;
      price_change_percentage_30d?: number;
    };
  };

  const md = d.market_data;
  const price = md?.current_price?.usd ?? asset.basePrice;
  const stats: KeyStat[] = [
    {
      label: 'Market Cap',
      value: md?.market_cap?.usd ? `$${formatCompactNumber(md.market_cap.usd)}` : '—',
      hint: d.market_cap_rank ? `Rank #${d.market_cap_rank}` : undefined,
      tone: 'accent',
    },
    {
      label: '24h Volume',
      value: md?.total_volume?.usd ? `$${formatCompactNumber(md.total_volume.usd)}` : '—',
    },
    {
      label: 'Circulating Supply',
      value: md?.circulating_supply ? formatCompactNumber(md.circulating_supply) : '—',
      hint: md?.max_supply ? `Max ${formatCompactNumber(md.max_supply)}` : 'Uncapped',
    },
    {
      label: 'All-Time High',
      value: md?.ath?.usd ? `$${md.ath.usd.toLocaleString('en-US', { maximumFractionDigits: asset.precision })}` : '—',
      hint:
        md?.ath_change_percentage?.usd !== undefined
          ? `${md.ath_change_percentage.usd.toFixed(1)}% from ATH`
          : undefined,
    },
    {
      label: '7d Change',
      value:
        md?.price_change_percentage_7d !== undefined
          ? `${md.price_change_percentage_7d >= 0 ? '+' : ''}${md.price_change_percentage_7d.toFixed(2)}%`
          : '—',
      tone:
        md?.price_change_percentage_7d !== undefined
          ? md.price_change_percentage_7d >= 0
            ? 'positive'
            : 'negative'
          : 'neutral',
    },
    {
      label: '30d Change',
      value:
        md?.price_change_percentage_30d !== undefined
          ? `${md.price_change_percentage_30d >= 0 ? '+' : ''}${md.price_change_percentage_30d.toFixed(2)}%`
          : '—',
      tone:
        md?.price_change_percentage_30d !== undefined
          ? md.price_change_percentage_30d >= 0
            ? 'positive'
            : 'negative'
          : 'neutral',
    },
  ];

  const cleanDesc = d.description?.en
    ? d.description.en.replace(/<[^>]+>/g, '').split('. ').slice(0, 2).join('. ') + '.'
    : undefined;

  return {
    description: cleanDesc,
    stats,
    range52w:
      md?.atl?.usd && md?.ath?.usd
        ? { low: md.atl.usd, high: md.ath.usd, current: price }
        : undefined,
  };
}

export async function fetchGlobalCryptoSentiment(): Promise<SentimentResponse> {
  let fearGreedValue = 62;
  let fearGreedLabel = 'Greed';
  let btcDominance: number | undefined;
  let ethDominance: number | undefined;
  let totalMarketCapUsd: number | undefined;
  let marketCapChange24h: number | undefined;
  let gotLive = false;

  const [fgRes, globalRes] = await Promise.allSettled([
    fetch('https://api.alternative.me/fng/?limit=1', { cache: 'no-store' }),
    fetch('https://api.coingecko.com/api/v3/global', { headers: headers(), cache: 'no-store' }),
  ]);

  if (fgRes.status === 'fulfilled' && fgRes.value.ok) {
    const fgJson = (await fgRes.value.json()) as {
      data?: Array<{ value: string; value_classification: string }>;
    };
    const item = fgJson.data?.[0];
    if (item) {
      fearGreedValue = Number(item.value);
      fearGreedLabel = item.value_classification;
      gotLive = true;
    }
  }

  if (globalRes.status === 'fulfilled' && globalRes.value.ok) {
    const gJson = (await globalRes.value.json()) as {
      data?: {
        market_cap_percentage?: { btc?: number; eth?: number };
        total_market_cap?: { usd?: number };
        market_cap_change_percentage_24h_usd?: number;
      };
    };
    const gd = gJson.data;
    if (gd) {
      btcDominance = gd.market_cap_percentage?.btc;
      ethDominance = gd.market_cap_percentage?.eth;
      totalMarketCapUsd = gd.total_market_cap?.usd;
      marketCapChange24h = gd.market_cap_change_percentage_24h_usd;
      gotLive = true;
    }
  }

  return {
    fearGreedValue,
    fearGreedLabel,
    btcDominance,
    ethDominance,
    totalMarketCapUsd,
    marketCapChange24h,
    updatedAt: Date.now(),
    source: gotLive ? 'live' : 'demo',
  };
}
