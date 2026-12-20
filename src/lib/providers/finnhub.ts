import { AssetDefinition, NewsItem } from '../types';

export function hasFinnhubKey(): boolean {
  return Boolean(process.env.FINNHUB_API_KEY?.trim());
}

export async function fetchFinnhubNews(asset: AssetDefinition): Promise<NewsItem[]> {
  const apiKey = process.env.FINNHUB_API_KEY?.trim();
  if (!apiKey) throw new Error('FINNHUB_API_KEY not configured');

  let url: string;
  if (asset.category === 'stock' && asset.finnhubSymbol) {
    const to = new Date().toISOString().slice(0, 10);
    const from = new Date(Date.now() - 7 * 86400_000).toISOString().slice(0, 10);
    url = `https://finnhub.io/api/v1/company-news?symbol=${encodeURIComponent(
      asset.finnhubSymbol
    )}&from=${from}&to=${to}&token=${encodeURIComponent(apiKey)}`;
  } else {
    const category = asset.category === 'crypto' ? 'crypto' : asset.category === 'forex' ? 'forex' : 'general';
    url = `https://finnhub.io/api/v1/news?category=${category}&token=${encodeURIComponent(apiKey)}`;
  }

  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new Error(`Finnhub HTTP ${res.status}`);
  const items = (await res.json()) as Array<{
    headline: string;
    url: string;
    source: string;
    datetime: number;
    summary?: string;
  }>;

  if (!Array.isArray(items)) return [];
  return items.slice(0, 8).map((n) => ({
    title: n.headline,
    url: n.url,
    source: n.source,
    publishedAt: n.datetime * 1000,
    summary: n.summary,
    sentiment: 'neutral',
  }));
}
