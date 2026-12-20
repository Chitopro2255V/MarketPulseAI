'use client';

import React, { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  Camera,
  Code2,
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

interface ClaudeAnalystPanelProps {
  asset: AssetDefinition;
  timeframe: Timeframe;
  chartContext: string;
  status: ProviderStatus | null;
  attachedImage: string | null;
  onClearAttachedImage: () => void;
  onCaptureChart: () => void;
  onOpenApiModal: () => void;
}

const MODELS = [
  { id: 'claude-sonnet-5-5', label: 'Sonnet 5.5 (Balanced)' },
  { id: 'claude-opus-5-5', label: 'Opus 5.5 (Deep)' },
  { id: 'claude-haiku-5-5', label: 'Haiku 5.5 (Fast)' },
];

const QUICK_PROMPTS = [
  { label: 'Trend & Momentum', text: 'Analyze the current trend, momentum, and moving average alignment on this chart. What signals confirm or contradict each other?' },
  { label: 'Key Levels', text: 'Identify the most important support and resistance levels using the swing range, pivots, and recent candles. Outline a bullish and bearish scenario.' },
  { label: 'Risk / Volatility', text: 'Assess current volatility (ATR & Bollinger Bands) and highlight key invalidation levels or risks to watch.' },
  { label: 'Full Briefing', text: 'Give me a concise institutional-style market briefing combining technicals, asset stats, sentiment, and headlines for this timeframe.' },
];

export function ClaudeAnalystPanel({
  asset,
  timeframe,
  chartContext,
  status,
  attachedImage,
  onClearAttachedImage,
  onCaptureChart,
  onOpenApiModal,
}: ClaudeAnalystPanelProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [model, setModel] = useState('claude-sonnet-5-5');
  const [streaming, setStreaming] = useState(false);
  const [showContext, setShowContext] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (status?.defaultModel) setModel(status.defaultModel);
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

    const historyForApi = [...messages, userMsg].map((m) => ({
      role: m.role,
      content: m.content,
    }));

    setMessages((prev) => [...prev, userMsg, assistantMsg]);
    setStreaming(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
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
      const msg = err instanceof Error ? err.message : 'Unable to reach Claude API';
      setError(msg);
      setMessages((prev) => prev.filter((m) => !(m.id === assistantId && !m.content)));
    } finally {
      setStreaming(false);
    }
  };

  return (
    <aside className="w-80 xl:w-96 border-l border-[#1e293d] bg-[#0c121e] flex flex-col shrink-0 h-full overflow-hidden">
      {/* Header */}
      <div className="px-3 py-2 border-b border-[#1e293d] bg-[#0d1320] flex flex-col gap-2 shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-md bg-indigo-500/20 border border-indigo-500/40 flex items-center justify-center">
              <Sparkles className="w-3.5 h-3.5 text-indigo-300" />
            </div>
            <div>
              <h2 className="text-xs font-semibold text-white leading-tight">
                Claude Chart Analyst
              </h2>
              <p className="text-[10px] text-slate-400">
                Reading <span className="text-indigo-300 font-mono">{asset.symbol}</span> ·{' '}
                {timeframe.toUpperCase()}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              onClick={() => setShowContext((v) => !v)}
              title="Preview exact chart context sent to Claude"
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
              className="p-1 rounded text-slate-500 hover:text-rose-400 hover:bg-[#172136] transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={model}
            onChange={(e) => setModel(e.target.value)}
            aria-label="Claude model"
            className="flex-1 bg-[#090d16] border border-[#1a2438] rounded px-2 py-1 text-[11px] text-slate-200 focus:outline-none focus:border-indigo-500/60"
          >
            {MODELS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>

          <button
            onClick={onOpenApiModal}
            className={`text-[10px] px-2 py-1 rounded border font-medium shrink-0 cursor-pointer ${
              status?.anthropic
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                : 'border-amber-500/40 bg-amber-500/10 text-amber-300'
            }`}
          >
            {status?.anthropic ? 'API Ready' : 'Key Needed'}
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
            {!status?.anthropic && (
              <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5 text-[11px] text-amber-200 leading-relaxed">
                <strong>Connect Anthropic Claude:</strong> Add{' '}
                <code className="text-amber-100 bg-black/30 px-1 rounded">ANTHROPIC_API_KEY</code>{' '}
                to <code className="text-amber-100 bg-black/30 px-1 rounded">.env.local</code> and
                restart the server to enable live AI analysis.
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
                visual pattern recognition.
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
                  <div className="text-[10px] text-slate-400 line-clamp-1">{qp.text}</div>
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
              <div className="w-full rounded-xl rounded-tl-sm bg-[#101828] border border-[#1e293d] px-3 py-2">
                {m.content ? (
                  <div className="ai-markdown">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>{m.content}</ReactMarkdown>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-xs text-indigo-300 py-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-pulse" />
                    Claude is analyzing {asset.symbol}…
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
              className="h-10 w-16 object-cover rounded"
            />
            <div className="text-[10px] text-indigo-300 flex-1">
              Chart PNG attached for vision analysis
            </div>
            <button
              onClick={onClearAttachedImage}
              className="p-1 text-slate-400 hover:text-white cursor-pointer"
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
            placeholder={`Ask Claude about ${asset.symbol} (${timeframe.toUpperCase()})…`}
            className="flex-1 resize-none rounded-md bg-[#090d16] border border-[#1e293d] px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500/70"
          />

          <button
            type="button"
            onClick={() => sendMessage()}
            disabled={!input.trim() || streaming}
            className="p-2 rounded-md bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed text-white transition-colors cursor-pointer shrink-0"
            aria-label="Send message to Claude"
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
