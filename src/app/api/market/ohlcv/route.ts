import { NextRequest, NextResponse } from 'next/server';
import { getOHLCV } from '@/lib/providers';
import { buildDynamicAsset, getAssetById } from '@/lib/symbols';
import { AssetCategory, Timeframe } from '@/lib/types';

const VALID_TIMEFRAMES = new Set<Timeframe>(['1m', '5m', '15m', '1h', '4h', '1d', '1w']);

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const symbolParam = searchParams.get('symbol') ?? 'BTC-USD';
  const tfParam = (searchParams.get('timeframe') ?? '1h').toLowerCase() as Timeframe;
  const categoryParam = searchParams.get('category') as AssetCategory | null;

  const timeframe: Timeframe = VALID_TIMEFRAMES.has(tfParam) ? tfParam : '1h';
  const asset =
    getAssetById(symbolParam) ??
    buildDynamicAsset(symbolParam, categoryParam ?? (symbolParam.includes('/') ? 'forex' : 'stock'));

  try {
    const data = await getOHLCV(asset, timeframe);
    return NextResponse.json(data);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load OHLCV data';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
