import { connection, NextResponse } from 'next/server';
import { hasCoinGeckoKey } from '@/lib/providers/coingecko';
import { hasFinnhubKey } from '@/lib/providers/finnhub';
import { hasTwelveDataKey } from '@/lib/providers/twelvedata';
import { ProviderStatus } from '@/lib/types';

export async function GET() {
  await connection();
  const status: ProviderStatus = {
    gemini: Boolean(process.env.GEMINI_API_KEY?.trim()),
    twelveData: hasTwelveDataKey(),
    coingecko: hasCoinGeckoKey(),
    finnhub: hasFinnhubKey(),
    defaultModel: process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite',
    hosted: Boolean(process.env.VERCEL),
  };
  return NextResponse.json(status);
}
