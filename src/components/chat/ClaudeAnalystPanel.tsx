'use client';

import React, { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  Camera,
  Check,
  Code2,
  Copy,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  AssetDefinition,
  ChatMessage,
  ProviderStatus,
  Timeframe,
} from '@/lib/types';

interface GeminiAnalystPanelProps {
  asset: AssetDefinition;
  timeframe: Timeframe;
  chartContext: string;
  status: ProviderStatus | null;
  sessionGeminiKey: string;
  attachedImage: string | null;
  attachedMeta?: { symbol: string; timeframe: Timeframe } | null;
  onClearAttachedImage: () => void;
  onCaptureChart: () => void;
  onOpenApiModal: () => void;
  onClose?: () => void;
}

const MODELS = [
  { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite (Fast)' },
  { id: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash (Deep)' },
];

const QUICK_PROMPTS = [
  {
    label: 'Trend & Momentum',
    text: 'Analyze the current trend, momentum, and moving average alignment. What signals confirm or contradict each other?',
  },
  {
    label: 'Key Levels',
    text: 'Identify key support/resistance levels using pivots and swings. Outline a bull vs. bear scenario.',
  },
  {
    label: 'Risk / Volatility',
    text: 'Assess current volatility (ATR & Bollinger Bands) and highlight key invalidation levels or risks.',
  },
  {
    label: 'Full Briefing',
    text: 'Give a concise institutional briefing combining technicals, asset stats, sentiment, and headlines.',
  },
];

export function GeminiAnalystPanel({
  asset,
  timeframe,
  chartContext,
  status,
  sessionGeminiKey,
  attachedImage,
  attachedMeta,
  onClearAttachedImage,
  onCaptureChart,
  onOpenApiModal,
  onClose,
}: GeminiAnalystPanelProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [model, setModel] = useState('gemini-3.5-flash-lite');
  const [streaming, setStreaming] = useState(false);
  const [showContext, setShowContext] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [replyLang, setReplyLang] = useState<'EN' | 'ES'>('ES');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1500);
    } catch {
      // ignore clipboard errors
    }
  };

  const apiReady = Boolean(status?.gemini || sessionGeminiKey);

  useEffect(() => {
    if (status?.defaultModel && MODELS.some((m) => m.id === status.defaultModel)) {
      setModel(status.defaultModel);
    }
  }, [status?.defaultModel]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streaming]);

  const sendMessage = async (textOverride?: string) => {
    const content = (textOverride ?? input).trim();
    if (!content || streaming) return;

    setError(null);
    const imageToSend = attachedImage;
    if (!textOverride) setInput('');
    onClearAttachedImage();

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content,
      createdAt: Date.now(),
      hasImage: Boolean(imageToSend),
      imagePreviewUrl: imageToSend ?? undefined,
    };

    const assistantId = `a-${Date.now() + 1}`;
    const assistantMsg: ChatMessage = {
      id: assistantId,
      role: 'assistant',
      content: '',
      createdAt: Date.now(),
      model,
    };

    const langPrefix =
      replyLang === 'ES'
        ? '[Respond in Spanish] '
        : '[Respond in English] ';
    const apiQuestion =
      textOverride && !content.startsWith('[Respond in') ? `${langPrefix}${content}` : content;

    const historyForApi = [...messages, { ...userMsg, content: apiQuestion }].map((m) => ({
      role: m.role,
      content: m.content,
    }));

    setMessages((prev) => [...prev, userMsg, assistantMsg]);
    setStreaming(true);

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (sessionGeminiKey) {
        headers['x-gemini-api-key'] = sessionGeminiKey;
      }

      const res = await fetch('/api/chat', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model,
          chartContext,
          chartImageBase64: imageToSend ?? undefined,
          chartImageMediaType: imageToSend ? 'image/png' : undefined,
          messages: historyForApi,
        }),
      });

      if (!res.ok) {
        const errJson = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errJson.error ?? `Request failed (${res.status})`);
      }

      if (!res.body) throw new Error('Empty response stream');

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split('\n\n');
        buffer = lines.pop() ?? '';

        for (const chunk of lines) {
          const line = chunk.trim();
          if (!line.startsWith('data:')) continue;
          const jsonStr = line.slice(5).trim();
          if (!jsonStr) continue;
          const evt = JSON.parse(jsonStr) as {
            type: 'delta' | 'done' | 'error';
            text?: string;
            error?: string;
          };
          if (evt.type === 'delta' && evt.text) {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId ? { ...m, content: m.content + evt.text } : m
              )
            );
          } else if (evt.type === 'error') {
            throw new Error(evt.error ?? 'Stream error');
          }
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to reach Gemini API';
      setError(msg);
      setMessages((prev) => prev.filter((m) => !(m.id === assistantId && !m.content)));
    } finally {
      setStreaming(false);
    }
  };

  return (
    <aside className="w-80 max-w-[92vw] xl:w-96 border-l border-[#1e293d] bg-[#0c121e] flex flex-col shrink-0 h-full overflow-hidden">
      {/* Header */}
      <div className="px-3 py-2 border-b border-[#1e293d] bg-[#0d1320] flex flex-col gap-2 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-6 h-6 rounded-md bg-indigo-500/20 border border-indigo-500/40 flex items-center justify-center shrink-0">
              <Sparkles className="w-3.5 h-3.5 text-indigo-300" />
            </div>
            <div className="min-w-0">
              <h2 className="text-xs font-semibold text-white leading-tight truncate">
                Gemini Chart Analyst
              </h2>
              <p className="text-[10px] text-slate-400 truncate">
                Reading <span className="text-indigo-300 font-mono">{asset.symbol}</span> ·{' '}
                {timeframe.toUpperCase()}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={() => setShowContext((v) => !v)}
              title="Preview exact chart context sent to Gemini"
              aria-label="Preview chart context"
              className={`p-1 rounded transition-colors cursor-pointer ${
                showContext
                  ? 'bg-indigo-500/20 text-indigo-300'
                  : 'text-slate-500 hover:text-slate-200 hover:bg-[#172136]'
              }`}
            >
              <Code2 className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => {
                setMessages([]);
                setError(null);
              }}
              title="Clear chat"
              aria-label="Clear chat"
              className="p-1 rounded text-slate-500 hover:text-rose-400 hover:bg-[#172136] transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
            {onClose && (
              <button
                onClick={onClose}
                title="Close panel"
                aria-label="Close Gemini panel"
                className="p-1 rounded text-slate-400 hover:text-white hover:bg-[#172136] transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={model}
            onChange={(e) => setModel(e.target.value)}
            aria-label="Gemini model"
            className="flex-1 min-w-0 bg-[#090d16] border border-[#1a2438] rounded px-2 py-1 text-[11px] text-slate-200 focus:outline-none focus:border-indigo-500/60"
          >
            {MODELS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setReplyLang((l) => (l === 'ES' ? 'EN' : 'ES'))}
            title="Language for quick prompts"
            className="text-[10px] px-1.5 py-1 rounded border border-[#1a2438] bg-[#090d16] text-slate-300 hover:border-indigo-500/50 font-mono shrink-0 cursor-pointer"
          >
            {replyLang}
          </button>

          <button
            onClick={onOpenApiModal}
            className={`text-[10px] px-2 py-1 rounded border font-medium shrink-0 cursor-pointer whitespace-nowrap ${
              apiReady
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                : 'border-amber-500/40 bg-amber-500/10 text-amber-300'
            }`}
          >
            {apiReady ? (sessionGeminiKey ? 'Session Key' : 'API Ready') : 'Key Needed'}
          </button>
        </div>
      </div>

      {/* Optional live context inspector */}
      {showContext && (
        <div className="max-h-48 overflow-y-auto border-b border-[#1e293d] bg-[#070a11] p-2.5 text-[10px] font-mono text-slate-400 whitespace-pre-wrap shrink-0">
          {chartContext}
        </div>
      )}

      {/* Messages area */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {messages.length === 0 && (
          <div className="space-y-3">
            {!apiReady && (
              <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5 text-[11px] text-amber-200 leading-relaxed space-y-1.5">
                <p>
                  <strong>Connect Google Gemini:</strong> Click{' '}
                  <button
                    type="button"
                    onClick={onOpenApiModal}
                    className="underline font-semibold text-amber-100 cursor-pointer"
                  >
                    Key Needed / APIs
                  </button>{' '}
                  to paste a free Gemini key for this session, or configure{' '}
                  <code className="text-amber-100 bg-black/30 px-1 rounded">GEMINI_API_KEY</code> on
                  the server.
                </p>
              </div>
            )}

            <div className="rounded-lg border border-[#1a2438] bg-[#0f1625] p-3 text-xs text-slate-300 space-y-1.5">
              <p className="font-medium text-white">
                Ask anything about <span className="text-indigo-300">{asset.symbol}</span>
              </p>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Every prompt automatically includes the latest 30 OHLCV candles, RSI/MACD/EMA/BB/ATR
                readings, pivot levels, asset stats, and headlines. Click{' '}
                <strong className="text-indigo-300">Capture</strong> to add a chart screenshot for
                Gemini vision analysis.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-1.5">
              {QUICK_PROMPTS.map((qp) => (
                <button
                  key={qp.label}
                  onClick={() => sendMessage(qp.text)}
                  className="text-left px-2.5 py-2 rounded-md border border-[#1e293d] bg-[#101828] hover:border-indigo-500/50 hover:bg-[#141f35] transition-colors cursor-pointer"
                >
                  <div className="text-[11px] font-medium text-indigo-300">{qp.label}</div>
                  <div className="text-[10px] text-slate-400 line-clamp-2 leading-snug mt-0.5">
                    {qp.text}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex flex-col gap-1 ${m.role === 'user' ? 'items-end' : 'items-start'}`}
          >
            {m.role === 'user' ? (
              <div className="max-w-[92%] rounded-xl rounded-tr-sm bg-indigo-600/25 border border-indigo-500/35 px-3 py-2 text-xs text-slate-100 space-y-1.5">
                {m.imagePreviewUrl && (
                  <img
                    src={m.imagePreviewUrl}
                    alt="Attached chart screenshot"
                    className="rounded border border-indigo-400/30 max-h-28 w-full object-cover"
                  />
                )}
                <p className="whitespace-pre-wrap">{m.content}</p>
              </div>
            ) : (
              <div className="group/msg relative w-full rounded-xl rounded-tl-sm bg-[#101828] border border-[#1e293d] px-3 py-2">
                {m.content ? (
                  <>
                    <button
                      type="button"
                      onClick={() => handleCopy(m.id, m.content)}
                      title="Copy analysis"
                      aria-label="Copy analysis"
                      className="absolute top-1.5 right-1.5 p-1 rounded bg-[#0c121e]/90 border border-[#1e293d] text-slate-400 hover:text-white opacity-0 group-hover/msg:opacity-100 focus:opacity-100 transition-opacity cursor-pointer"
                    >
                      {copiedId === m.id ? (
                        <Check className="w-3 h-3 text-emerald-400" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                    </button>
                    <div className="ai-markdown pr-5">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>{m.content}</ReactMarkdown>
                    </div>
                  </>
                ) : (
                  <div className="flex items-center gap-2 text-xs text-indigo-300 py-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-pulse" />
                    Gemini is analyzing {asset.symbol}…
                  </div>
                )}
              </div>
            )}
          </div>
        ))}

        {error && (
          <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-[11px] text-rose-200">
            {error}
          </div>
        )}

        <div ref={endRef} />
      </div>

      {/* Composer */}
      <div className="p-2.5 border-t border-[#1e293d] bg-[#0d1320] space-y-2 shrink-0">
        {attachedImage && (
          <div className="relative rounded-md border border-indigo-500/40 bg-[#090d16] p-1 flex items-center gap-2">
            <img
              src={attachedImage}
              alt="Chart preview"
              className="h-10 w-16 object-cover rounded shrink-0"
            />
            <div className="text-[10px] text-indigo-300 flex-1 min-w-0 truncate">
              {attachedMeta
                ? `${attachedMeta.symbol} · ${attachedMeta.timeframe.toUpperCase()} PNG attached`
                : 'Chart PNG attached for vision'}
            </div>
            <button
              onClick={onClearAttachedImage}
              className="p-1 text-slate-400 hover:text-white cursor-pointer shrink-0"
              aria-label="Remove attached screenshot"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <div className="flex items-end gap-1.5">
          <button
            type="button"
            onClick={onCaptureChart}
            title="Attach screenshot of current chart"
            aria-label="Attach chart screenshot"
            className="p-2 rounded-md border border-[#1e293d] bg-[#090d16] text-slate-400 hover:text-indigo-300 hover:border-indigo-500/50 transition-colors cursor-pointer shrink-0"
          >
            <Camera className="w-4 h-4" />
          </button>

          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                sendMessage();
              }
            }}
            rows={2}
            placeholder={`Ask Gemini about ${asset.symbol} (${timeframe.toUpperCase()})…`}
            className="flex-1 resize-none rounded-md bg-[#090d16] border border-[#1e293d] px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500/70"
          />

          <button
            type="button"
            onClick={() => sendMessage()}
            disabled={!input.trim() || streaming}
            className="p-2 rounded-md bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed text-white transition-colors cursor-pointer shrink-0"
            aria-label="Send message to Gemini"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>

        <p className="text-[9.5px] text-slate-500 text-center">
          Educational market analysis only — not financial advice.
        </p>
      </div>
    </aside>
  );
}

// Keep alias export for backwards compatibility
export { GeminiAnalystPanel as ClaudeAnalystPanel };
