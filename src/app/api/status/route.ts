import { connection, NextResponse } from 'next/server';
import { hasCoinGeckoKey } from '@/lib/providers/coingecko';
import { hasFinnhubKey } from '@/lib/providers/finnhub';
import { hasTwelveDataKey } from '@/lib/providers/twelvedata';
import { ProviderStatus } from '@/lib/types';

export async function GET() {
  await connection();
  const status: ProviderStatus = {
    anthropic: Boolean(process.env.ANTHROPIC_API_KEY?.trim()),
    twelveData: hasTwelveDataKey(),
    coingecko: hasCoinGeckoKey(),
    finnhub: hasFinnhubKey(),
    defaultModel: process.env.ANTHROPIC_MODEL?.trim() || 'claude-sonnet-5-5',
  };
  return NextResponse.json(status);
}
