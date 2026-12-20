import Anthropic from '@anthropic-ai/sdk';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

const AllowedModels = ['claude-sonnet-5-5', 'claude-opus-5-5', 'claude-haiku-5-5'] as const;

const RequestSchema = z.object({
  model: z.string().optional(),
  chartContext: z.string().max(40_000).optional(),
  chartImageBase64: z.string().max(5_000_000).optional(),
  chartImageMediaType: z.enum(['image/png', 'image/jpeg', 'image/webp']).optional(),
  messages: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().min(1).max(20_000),
      })
    )
    .min(1)
    .max(30),
});

const SYSTEM_PROMPT = `You are MarketPulse AI, an expert multi-asset market analyst integrated directly into a live trading dashboard covering Crypto (BTC, ETH, SOL, etc.), Forex (EUR/USD, GBP/USD, USD/JPY, etc.), Precious Metals (XAU/USD Gold, XAG/USD Silver), and US Stocks/ETFs.

Your job:
- Analyze the exact numeric chart data, computed technical indicators (EMAs, SMAs, RSI, MACD, Bollinger Bands, ATR, VWAP, pivots, swing highs/lows), asset stats, and headlines provided in the context.
- If a chart screenshot image is attached, also examine its visual structure (trendlines, channels, chart patterns, candle rejections, breakouts, volume profile) and synthesize both visual + numerical evidence.
- Be structured, crisp, and actionable: use clear Markdown headings, bullet lists, and compact tables where helpful (Trend, Momentum, Key Support/Resistance, Bull vs. Bear Scenarios, Risk Notes / Invalidation).
- Always cite exact price levels from the provided data—never fabricate quotes or news.
- Note clearly when data is labeled as demo/fallback vs. live.
- Include a brief one-line reminder that analysis is informational/educational only and not personalized financial advice.`;

export async function POST(req: NextRequest) {
  const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          'ANTHROPIC_API_KEY is not configured. Copy .env.example to .env.local, add your Anthropic API key, and restart the dev server.',
      },
      { status: 503 }
    );
  }

  let parsedBody;
  try {
    const raw = await req.json();
    parsedBody = RequestSchema.parse(raw);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Invalid request payload' },
      { status: 400 }
    );
  }

  const defaultModel = process.env.ANTHROPIC_MODEL?.trim() || 'claude-sonnet-5-5';
  const requestedModel = parsedBody.model?.trim() || defaultModel;
  const model = (AllowedModels as readonly string[]).includes(requestedModel)
    ? requestedModel
    : defaultModel;

  const client = new Anthropic({ apiKey });

  // Build messages array, attaching chart context (and optional screenshot) to the latest user turn
  const anthropicMessages: Anthropic.MessageParam[] = parsedBody.messages.map((m, idx) => {
    const isLastUser = m.role === 'user' && idx === parsedBody.messages.length - 1;
    if (!isLastUser) {
      return { role: m.role, content: m.content };
    }

    const contentBlocks: Anthropic.ContentBlockParam[] = [];
    if (parsedBody.chartImageBase64) {
      const cleanBase64 = parsedBody.chartImageBase64.replace(/^data:image\/[a-zA-Z]+;base64,/, '');
      contentBlocks.push({
        type: 'image',
        source: {
          type: 'base64',
          media_type: parsedBody.chartImageMediaType ?? 'image/png',
          data: cleanBase64,
        },
      });
    }

    const textWithContext = parsedBody.chartContext
      ? `${parsedBody.chartContext}\n\n---\n\nUser Question: ${m.content}`
      : m.content;

    contentBlocks.push({
      type: 'text',
      text: textWithContext,
    });

    return {
      role: 'user',
      content: contentBlocks,
    };
  });

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (payload: Record<string, unknown>) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
      };

      try {
        // Note: Do NOT send temperature/top_p/top_k — newer Claude 5.5 models reject them.
        const messageStream = client.messages.stream({
          model,
          max_tokens: 2048,
          system: SYSTEM_PROMPT,
          messages: anthropicMessages,
        });

        for await (const event of messageStream) {
          if (
            event.type === 'content_block_delta' &&
            event.delta.type === 'text_delta' &&
            event.delta.text
          ) {
            send({ type: 'delta', text: event.delta.text });
          }
        }

        send({ type: 'done', model });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Anthropic stream failed';
        send({ type: 'error', error: message });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  });
}
