import { NextRequest, NextResponse } from 'next/server';
import { buildDynamicAsset, CURATED_ASSETS } from '@/lib/symbols';
import { hasTwelveDataKey } from '@/lib/providers/twelvedata';
import { AssetDefinition } from '@/lib/types';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get('q') ?? '').trim();

  if (!q) {
    return NextResponse.json({ results: CURATED_ASSETS });
  }

  const lower = q.toLowerCase();
  const aliasQuery = lower === 'xaausd' || lower === 'gold' ? 'xau' : lower;

  const localMatches = CURATED_ASSETS.filter(
    (a) =>
      a.symbol.toLowerCase().includes(aliasQuery) ||
      a.name.toLowerCase().includes(aliasQuery) ||
      a.id.toLowerCase().includes(aliasQuery) ||
      a.category.toLowerCase().includes(aliasQuery) ||
      (aliasQuery === 'oil' && (a.id === 'WTI-USD' || a.id === 'BRENT-USD')) ||
      (aliasQuery === 'indices' && a.category === 'index') ||
      (a.tags?.some((t) => t.toLowerCase().includes(aliasQuery)) ?? false)
  );

  // Optional live symbol lookup via Twelve Data if key is configured
  let remoteMatches: AssetDefinition[] = [];
  if (hasTwelveDataKey() && q.length >= 2) {
    try {
      const apiKey = process.env.TWELVE_DATA_API_KEY!.trim();
      const res = await fetch(
        `https://api.twelvedata.com/symbol_search?symbol=${encodeURIComponent(q)}&outputsize=6&apikey=${encodeURIComponent(
          apiKey
        )}`,
        { cache: 'no-store' }
      );
      if (res.ok) {
        const json = (await res.json()) as {
          data?: Array<{
            symbol: string;
            instrument_name: string;
            exchange: string;
            instrument_type: string;
          }>;
        };
        if (Array.isArray(json.data)) {
          remoteMatches = json.data
            .filter((item) => !localMatches.some((l) => l.symbol === item.symbol || l.twelveDataSymbol === item.symbol))
            .slice(0, 5)
            .map((item) => {
              const type = item.instrument_type.toLowerCase();
              const category: AssetDefinition['category'] = type.includes('crypto')
                ? 'crypto'
                : type.includes('forex')
                ? 'forex'
                : item.symbol.startsWith('XAU') || item.symbol.startsWith('XAG')
                ? 'metal'
                : 'stock';
              const base = buildDynamicAsset(item.symbol, category);
              return {
                ...base,
                name: item.instrument_name || base.name,
                exchange: item.exchange || base.exchange,
              };
            });
        }
      }
    } catch {
      // Ignore remote search error and return local matches
    }
  }

  // Always allow user to jump directly to custom ticker if no exact match
  const results = [...localMatches, ...remoteMatches];
  if (results.length === 0 && /^[A-Za-z0-9./-]{2,12}$/.test(q)) {
    results.push(buildDynamicAsset(q, q.includes('/') ? 'forex' : 'stock'));
  }

  return NextResponse.json({ results });
}
