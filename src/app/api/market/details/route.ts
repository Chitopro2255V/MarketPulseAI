import { NextRequest, NextResponse } from 'next/server';
import { getAssetDetails } from '@/lib/providers';
import { buildDynamicAsset, getAssetById } from '@/lib/symbols';
import { AssetCategory } from '@/lib/types';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const symbolParam = searchParams.get('symbol') ?? 'BTC-USD';
  const categoryParam = searchParams.get('category') as AssetCategory | null;

  const asset =
    getAssetById(symbolParam) ??
    buildDynamicAsset(symbolParam, categoryParam ?? (symbolParam.includes('/') ? 'forex' : 'stock'));

  try {
    const details = await getAssetDetails(asset);
    return NextResponse.json(details);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load asset details';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
