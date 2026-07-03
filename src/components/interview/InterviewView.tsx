'use client';
/**
 * InterviewView.tsx — split-pane: whiteboard + chat.
 * Orchestrates calls to /api/interview/start | turn | end.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Whiteboard, type WhiteboardHandle } from './Whiteboard';
import { ChatPanel } from './ChatPanel';
import { Scorecard } from './Scorecard';
import { useInterviewStore } from '@/hooks/useInterviewStore';
import type { HighlightDirective } from '@/lib/interview/types';
import { Button } from '@/components/ui/button';

interface Props {
  questionId: string;
  backend: 'opencode' | 'mimo';
  onExit: () => void;
}

export function InterviewView({ questionId, backend, onExit }: Props) {
  const wbRef = useRef<WhiteboardHandle>(null);
  const store = useInterviewStore();
  const [highlights, setHighlights] = useState<HighlightDirective[]>([]);
  const [starting, setStarting] = useState(true);
  const [elapsed, setElapsed] = useState(0);
  const startedAtRef = useRef<number>(Date.now());

  // Start session on mount
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/interview/start', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ questionId, backend }),
        });
        if (cancelled) return;
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.error || `Failed to start (${res.status})`);
        }
        const data = await res.json();
        if (cancelled) return;
        store.startSession(data.session, data.openingMessage);
        startedAtRef.current = Date.now();
        setStarting(false);
      } catch (e: any) {
        if (cancelled) return;
        store.setAiStatus('error', e.message);
        setStarting(false);
      }
    })();
    return () => { cancelled = true; };
  }, [questionId]);

  // Timer
  useEffect(() => {
    if (starting) return;
    const t = setInterval(() => setElapsed(Math.floor((Date.now() - startedAtRef.current) / 1000)), 1000);
    return () => clearInterval(t);
  }, [starting]);

  // When a new interviewer message arrives with highlights, trigger them.
  useEffect(() => {
    const last = store.messages[store.messages.length - 1];
    if (last && last.role === 'interviewer' && last.highlights && last.highlights.length) {
      setHighlights((h) => [...h, ...last.highlights!]);
    }
  }, [store.messages]);

  const expireHighlight = useCallback((idx: number) => {
    setHighlights((h) => h.filter((_, i) => i !== idx));
  }, []);

  async function syncCanvas() {
    if (!store.sessionId) return;
    store.setAiStatus('thinking');
    const snapshot = await wbRef.current?.exportPng() ?? null;
    try {
      const res = await fetch('/api/interview/turn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: store.sessionId,
          message: 'Please review my current whiteboard design and provide feedback.',
          snapshot,
          backend,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || `Sync failed (${res.status})`);
      }
      const data = await res.json();
      store.addCandidateMessage('Synced my current design for review.');
      store.addInterviewerMessage(data.reply);
    } catch (e: any) {
      store.setAiStatus('error', e.message);
    }
  }

  async function sendTurn(text: string) {
    if (!store.sessionId) return;
    store.addCandidateMessage(text);
    store.setAiStatus('thinking');
    const snapshot = await wbRef.current?.exportPng() ?? null;
    try {
      const res = await fetch('/api/interview/turn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: store.sessionId, message: text, snapshot, backend }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || `Turn failed (${res.status})`);
      }
      const data = await res.json();
      store.addInterviewerMessage(data.reply);
    } catch (e: any) {
      store.setAiStatus('error', e.message);
    }
  }

  async function endInterview() {
    if (!store.sessionId) return;
    store.setAiStatus('thinking');
    const snapshot = await wbRef.current?.exportPng() ?? null;
    try {
      const res = await fetch('/api/interview/end', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: store.sessionId, snapshot, backend }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || `End failed (${res.status})`);
      }
      const data = await res.json();
      if (data.finalMessage) store.addInterviewerMessage(data.finalMessage);
      store.setEvaluation(data.evaluation ?? null);
      store.setAiStatus('idle');
    } catch (e: any) {
      store.setAiStatus('error', e.message);
    }
  }

  function downloadTranscript() {
    if (!store.session) return;
    const lines: string[] = [];
    lines.push(`# ArchitectAI — ${store.session.questionTitle}`);
    lines.push(`Date: ${new Date(store.session.startedAt).toLocaleString()}`);
    lines.push(`Category: ${store.session.category} | Difficulty: ${store.session.difficulty}`);
    lines.push('');
    lines.push('## Prompt');
    lines.push('```');
    lines.push(store.session.prompt);
    lines.push('```');
    lines.push('');
    lines.push('## Transcript');
    for (const m of store.messages) {
      lines.push(`### ${m.role === 'interviewer' ? 'Alex (Interviewer)' : 'Candidate'}`);
      lines.push(m.content);
      if (m.highlights?.length) {
        lines.push(`_Highlights: ${m.highlights.map((h) => h.match).join(', ')}_`);
      }
      lines.push('');
    }
    if (store.evaluation) {
      lines.push('## Evaluation');
      lines.push(`Verdict: ${store.evaluation.verdict} | Overall: ${store.evaluation.overall}/10`);
      lines.push('');
      for (const [k, v] of Object.entries(store.evaluation.scores)) lines.push(`- ${k}: ${v}/10`);
      if (store.evaluation.strengths.length) { lines.push('\nStrengths:'); for (const s of store.evaluation.strengths) lines.push(`+ ${s}`); }
      if (store.evaluation.weaknesses.length) { lines.push('\nWeaknesses:'); for (const w of store.evaluation.weaknesses) lines.push(`- ${w}`); }
      if (store.evaluation.action_items.length) { lines.push('\nAction items:'); for (const a of store.evaluation.action_items) lines.push(`→ ${a}`); }
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `architectai-${store.session.questionId}-${Date.now()}.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const mins = Math.floor(elapsed / 60);
  const secs = elapsed % 60;
  const turnCount = store.messages.filter((m) => m.role === 'candidate').length;

  return (
    <div className="h-screen flex flex-col bg-[#0F1117]">
      {/* Top bar */}
      <header className="px-4 py-2 border-b border-white/10 bg-[#161922] flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={onExit}>← Exit</Button>
          <div className="hidden sm:block">
            <div className="text-sm font-semibold text-white">{store.session?.questionTitle ?? 'Loading…'}</div>
            <div className="text-xs text-white/50">
              {store.session?.category} • {store.session?.difficulty} • Turn {turnCount} • {mins}:{secs.toString().padStart(2, '0')}
            </div>
          </div>
        </div>
        <div className="text-emerald-400 font-bold text-sm hidden sm:block flex items-center gap-2">
          Architect<span className="text-white">AI</span>
          <span className="text-xs font-normal text-white/40 bg-white/5 px-2 py-0.5 rounded">{backend}</span>
        </div>
      </header>

      {/* Main split */}
      <div className="flex-1 flex flex-col md:flex-row min-h-0">
        <div className="flex-1 min-h-[300px] border-b md:border-b-0 md:border-r border-white/10">
          <Whiteboard ref={wbRef} highlights={highlights} onHighlightExpire={expireHighlight} />
        </div>
        <div className="w-full md:w-[400px] md:flex-shrink-0 h-[50vh] md:h-auto">
          <ChatPanel
            messages={store.messages}
            aiStatus={store.aiStatus}
            errorMsg={store.errorMsg}
            onSend={sendTurn}
            onSyncCanvas={syncCanvas}
            onEnd={endInterview}
            disabled={starting}
          />
        </div>
      </div>

      {/* Scorecard modal */}
      <Scorecard
        evaluation={store.evaluation}
        onClose={() => store.setShowScorecard(false)}
        onDownloadTranscript={downloadTranscript}
      />
      {/* Re-open scorecard button after close */}
      {store.evaluation && !store.showScorecard && (
        <button
          onClick={() => store.setShowScorecard(true)}
          className="fixed bottom-4 right-4 z-40 px-4 py-2 rounded-full bg-emerald-500 text-white text-sm font-semibold shadow-lg hover:bg-emerald-400"
        >
          View Scorecard
        </button>
      )}
    </div>
  );
}
