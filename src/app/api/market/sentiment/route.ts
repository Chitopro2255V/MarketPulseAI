import { NextResponse } from 'next/server';
import { getSentiment } from '@/lib/providers';

export async function GET() {
  try {
    const sentiment = await getSentiment();
    return NextResponse.json(sentiment);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to fetch sentiment';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
