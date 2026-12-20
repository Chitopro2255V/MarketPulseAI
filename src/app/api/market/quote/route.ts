import { NextRequest, NextResponse } from 'next/server';
import { getQuote } from '@/lib/providers';
import { buildDynamicAsset, DEFAULT_WATCHLIST_IDS, getAssetById } from '@/lib/symbols';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const single = searchParams.get('symbol');
  const batch = searchParams.get('symbols');

  if (single) {
    const asset = getAssetById(single) ?? buildDynamicAsset(single);
    const quote = await getQuote(asset);
    return NextResponse.json({ quote });
  }

  const ids = batch
    ? batch
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 24)
    : DEFAULT_WATCHLIST_IDS;

  const assets = ids.map((id) => getAssetById(id) ?? buildDynamicAsset(id));
  const quotes = await Promise.all(assets.map((asset) => getQuote(asset)));
  return NextResponse.json({ quotes });
}
