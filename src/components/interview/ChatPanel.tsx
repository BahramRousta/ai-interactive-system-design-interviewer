'use client';
/**
 * ChatPanel.tsx — interviewer/candidate message stream + input.
 */
import React, { useEffect, useRef, useState } from 'react';
import type { ChatMessage } from '@/lib/interview/types';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';

interface Props {
  messages: ChatMessage[];
  aiStatus: 'idle' | 'thinking' | 'error';
  errorMsg: string | null;
  onSend: (text: string) => void;
  onSyncCanvas: () => void;
  onEnd: () => void;
  disabled?: boolean;
}

export function ChatPanel({ messages, aiStatus, errorMsg, onSend, onSyncCanvas, onEnd, disabled }: Props) {
  const [input, setInput] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, aiStatus]);

  function submit() {
    const t = input.trim();
    if (!t || disabled) return;
    onSend(t);
    setInput('');
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      submit();
    }
  }

  return (
    <div className="flex flex-col h-full bg-[#161922]">
      <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bg-emerald-500/20 flex items-center justify-center text-emerald-400 font-bold text-sm">A</div>
          <div>
            <div className="text-sm font-semibold text-white">Alex — Interviewer</div>
            <div className="text-xs text-white/50 flex items-center gap-1">
              {aiStatus === 'thinking' && (
                <>
                  <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  thinking…
                </>
              )}
              {aiStatus === 'idle' && <span>ready</span>}
              {aiStatus === 'error' && <span className="text-red-400">error</span>}
            </div>
          </div>
        </div>
        <Button
          variant="destructive"
          size="sm"
          onClick={onEnd}
          disabled={disabled || aiStatus === 'thinking'}
        >
          End Interview
        </Button>
      </div>

      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3 min-h-0">
        {messages.map((m) => (
          <MessageBubble key={m.id} msg={m} />
        ))}
        {aiStatus === 'thinking' && (
          <div className="flex items-center gap-2 text-white/40 text-sm pl-2">
            <span className="inline-block w-2 h-2 rounded-full bg-emerald-400 animate-bounce" style={{ animationDelay: '0ms' }} />
            <span className="inline-block w-2 h-2 rounded-full bg-emerald-400 animate-bounce" style={{ animationDelay: '150ms' }} />
            <span className="inline-block w-2 h-2 rounded-full bg-emerald-400 animate-bounce" style={{ animationDelay: '300ms' }} />
          </div>
        )}
        {errorMsg && (
          <div className="text-sm text-red-400 bg-red-500/10 border border-red-500/20 rounded p-3">
            {errorMsg}
          </div>
        )}
      </div>

      <div className="border-t border-white/10 p-3">
        <Textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Type your answer… (⌘/Ctrl+Enter to send)"
          disabled={disabled || aiStatus === 'thinking'}
          className="bg-[#0F1117] border-white/10 text-white placeholder:text-white/30 resize-none min-h-[80px] max-h-[160px]"
        />
        <div className="flex justify-between items-center mt-2">
          <Button
            onClick={onSyncCanvas}
            disabled={disabled || aiStatus === 'thinking'}
            size="sm"
          >
            Sync Canvas
          </Button>
          <Button onClick={submit} disabled={!input.trim() || disabled || aiStatus === 'thinking'} size="sm">
            Send
          </Button>
        </div>
      </div>
    </div>
  );
}

function MessageBubble({ msg }: { msg: ChatMessage }) {
  const isCandidate = msg.role === 'candidate';
  return (
    <div className={`flex ${isCandidate ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`max-w-[85%] rounded-lg px-3 py-2 text-sm whitespace-pre-wrap break-words ${
          isCandidate
            ? 'bg-blue-500/15 text-blue-50 border border-blue-500/20'
            : 'bg-emerald-500/10 text-emerald-50 border border-emerald-500/20'
        }`}
      >
        {msg.highlights && msg.highlights.length > 0 && (
          <div className="text-[10px] uppercase tracking-wider text-emerald-400/70 mb-1">
            ⤴ pointing at: {msg.highlights.map((h) => h.match).join(', ')}
          </div>
        )}
        {msg.content}
      </div>
    </div>
  );
}
