import { GoogleGenAI, type Content, type Part } from '@google/genai';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

const AllowedModels = [
  'gemini-3.5-flash-lite',
  'gemini-3.8-flash',
] as const;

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

const SYSTEM_PROMPT = `You are MarketPulse AI, an expert multi-asset market analyst powered by Google Gemini and integrated directly into a live trading dashboard covering Crypto (BTC, ETH, SOL, etc.), Forex (EUR/USD, GBP/USD, USD/JPY, etc.), Precious Metals (XAU/USD Gold, XAG/USD Silver), and US Stocks/ETFs.

Your job:
- Analyze the exact numeric chart data, computed technical indicators (EMAs, SMAs, RSI, MACD, Bollinger Bands, ATR, VWAP, pivots, swing highs/lows), asset stats, and headlines provided in the context.
- If a chart screenshot image is attached, also examine its visual structure (trendlines, channels, chart patterns, candle rejections, breakouts, volume profile) and synthesize both visual + numerical evidence.
- Be structured, crisp, and actionable: use clear Markdown headings, bullet lists, and compact tables where helpful (Trend, Momentum, Key Support/Resistance, Bull vs. Bear Scenarios, Risk Notes / Invalidation).
- Always cite exact price levels from the provided data—never fabricate quotes or news.
- Note clearly when data is labeled as demo/fallback vs. live.
- Respond in the same language as the user's question (English or Spanish).
- Include a brief one-line reminder that analysis is informational/educational only and not personalized financial advice.`;

export async function POST(req: NextRequest) {
  // Support either server-configured GEMINI_API_KEY or user-supplied session key (BYOK header).
  // The header key is used solely for this single request and never logged or stored server-side.
  const headerKey = req.headers.get('x-gemini-api-key')?.trim();
  const apiKey = headerKey || process.env.GEMINI_API_KEY?.trim();

  if (!apiKey) {
    const hostedHint = process.env.VERCEL
      ? 'Open the APIs modal to enter your personal Gemini API key for this session, or configure GEMINI_API_KEY in Vercel Environment Variables.'
      : 'Open the APIs modal to paste a session key, or add GEMINI_API_KEY to .env.local and restart the dev server.';
    return NextResponse.json(
      { error: `GEMINI_API_KEY is not configured. ${hostedHint}` },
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

  const defaultModel = process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite';
  const requestedModel = parsedBody.model?.trim() || defaultModel;
  // Remap deprecated 2.5 IDs automatically if still cached or set in env
  const normalizedModel =
    requestedModel === 'gemini-2.5-flash' || requestedModel === 'gemini-2.5-flash-lite'
      ? 'gemini-3.5-flash-lite'
      : requestedModel === 'gemini-2.5-pro'
      ? 'gemini-3.8-flash'
      : requestedModel;
  const model = (AllowedModels as readonly string[]).includes(normalizedModel)
    ? normalizedModel
    : 'gemini-3.5-flash-lite';

  const ai = new GoogleGenAI({ apiKey });

  // Build Gemini Content[] array, attaching chart context + optional PNG screenshot to the latest user turn.
  const contents: Content[] = parsedBody.messages.map((m, idx) => {
    const isLastUser = m.role === 'user' && idx === parsedBody.messages.length - 1;
    const role: Content['role'] = m.role === 'assistant' ? 'model' : 'user';

    if (!isLastUser) {
      return { role, parts: [{ text: m.content }] };
    }

    const parts: Part[] = [];
    if (parsedBody.chartImageBase64) {
      const cleanBase64 = parsedBody.chartImageBase64.replace(/^data:image\/[a-zA-Z]+;base64,/, '');
      parts.push({
        inlineData: {
          mimeType: parsedBody.chartImageMediaType ?? 'image/png',
          data: cleanBase64,
        },
      });
    }

    const textWithContext = parsedBody.chartContext
      ? `${parsedBody.chartContext}\n\n---\n\nUser Question: ${m.content}`
      : m.content;

    parts.push({ text: textWithContext });

    return { role, parts };
  });

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (payload: Record<string, unknown>) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
      };

      try {
        const responseStream = await ai.models.generateContentStream({
          model,
          contents,
          config: {
            systemInstruction: SYSTEM_PROMPT,
            maxOutputTokens: 2048,
          },
        });

        for await (const chunk of responseStream) {
          if (chunk.text) {
            send({ type: 'delta', text: chunk.text });
          }
        }

        send({ type: 'done', model });
      } catch (err) {
        const rawMessage = err instanceof Error ? err.message : 'Gemini stream failed';
        let message = rawMessage;
        try {
          const outer = JSON.parse(rawMessage) as { error?: { message?: string } };
          if (outer.error?.message) {
            try {
              const inner = JSON.parse(outer.error.message) as { error?: { message?: string } };
              message = inner.error?.message || outer.error.message;
            } catch {
              message = outer.error.message;
            }
          }
        } catch {
          // keep raw message
        }
        if (message.includes('API_KEY_INVALID')) {
          message = 'Invalid Gemini API key. Double-check your key from Google AI Studio (aistudio.google.com/apikey).';
        }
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
