'use client';
/**
 * HomePage.tsx — question picker landing.
 */
import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Input } from '@/components/ui/input';
import type { Question } from '@/lib/interview/types';

const CATEGORY_LABELS: Record<string, { label: string; color: string }> = {
  classic: { label: 'Classic', color: 'bg-blue-500/20 text-blue-300 border-blue-500/30' },
  'real-time': { label: 'Real-time', color: 'bg-purple-500/20 text-purple-300 border-purple-500/30' },
  storage: { label: 'Storage', color: 'bg-amber-500/20 text-amber-300 border-amber-500/30' },
  'scale-heavy': { label: 'Scale-heavy', color: 'bg-red-500/20 text-red-300 border-red-500/30' },
  modern: { label: 'Modern', color: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' },
};

const DIFFICULTY_LABELS: Record<string, string> = {
  easy: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  medium: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  hard: 'bg-red-500/15 text-red-300 border-red-500/30',
};

export function HomePage() {
  const router = useRouter();
  const [questions, setQuestions] = useState<Question[]>([]);
  const [filter, setFilter] = useState('');
  const [category, setCategory] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [backend, setBackend] = useState<'opencode' | 'mimo'>('opencode');
  const [availableBackends, setAvailableBackends] = useState<string[]>([]);

  useEffect(() => {
    fetch('/api/interview/list')
      .then((r) => r.json())
      .then((d) => { setQuestions(d.questions ?? []); setLoading(false); })
      .catch(() => setLoading(false));

    fetch('/api/interview/health')
      .then((r) => r.json())
      .then((d) => {
        setAvailableBackends(d.backends ?? []);
        if (d.default) setBackend(d.default);
      })
      .catch(() => {});
  }, []);

  const filtered = questions.filter((q) => {
    if (category && q.category !== category) return false;
    if (filter) {
      const f = filter.toLowerCase();
      return q.title.toLowerCase().includes(f) || q.id.toLowerCase().includes(f) || q.prompt.toLowerCase().includes(f);
    }
    return true;
  });

  const categories = Array.from(new Set(questions.map((q) => q.category)));

  return (
    <div className="min-h-screen bg-[#0F1117] text-white">
      <div className="max-w-5xl mx-auto px-4 py-12 sm:py-20">
        {/* Hero */}
        <div className="text-center mb-12">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 text-xs font-medium mb-4">
            <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            AI-powered • Whiteboard-driven
          </div>
          <h1 className="text-4xl sm:text-6xl font-bold tracking-tight mb-4">
            Architect<span className="text-emerald-400">AI</span>
          </h1>
          <p className="text-white/60 text-base sm:text-lg max-w-2xl mx-auto">
            A mock system design interviewer that watches you draw on a shared whiteboard,
            asks Socratic follow-ups, points at components, and scores you on a structured rubric.
          </p>
        </div>

        {/* Search + Backend selector */}
        <div className="flex gap-2 mb-4">
          <Input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Search questions…"
            className="bg-[#161922] border-white/10 text-white placeholder:text-white/30 flex-1"
          />
          {availableBackends.length > 1 && (
            <div className="flex rounded-lg border border-white/10 bg-[#161922] overflow-hidden">
              {availableBackends.map((b) => (
                <button
                  key={b}
                  onClick={() => setBackend(b as 'opencode' | 'mimo')}
                  className={`px-3 py-1.5 text-xs font-medium transition-colors ${
                    backend === b ? 'bg-emerald-500/20 text-emerald-300' : 'text-white/50 hover:text-white/70'
                  }`}
                >
                  {b}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Category filter */}
        <div className="flex flex-wrap gap-2 mb-6">
          <button
            onClick={() => setCategory(null)}
            className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
              category === null ? 'bg-white/10 text-white border-white/30' : 'bg-transparent text-white/50 border-white/10 hover:bg-white/5'
            }`}
          >
            All
          </button>
          {categories.map((c) => {
            const meta = CATEGORY_LABELS[c] ?? { label: c, color: '' };
            return (
              <button
                key={c}
                onClick={() => setCategory(c)}
                className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
                  category === c ? meta.color : 'bg-transparent text-white/50 border-white/10 hover:bg-white/5'
                }`}
              >
                {meta.label}
              </button>
            );
          })}
        </div>

        {/* Question grid */}
        {loading ? (
          <div className="text-center text-white/40 py-12">Loading question bank…</div>
        ) : (
          <div className="grid sm:grid-cols-2 gap-3">
            {filtered.map((q) => {
              const meta = CATEGORY_LABELS[q.category] ?? { label: q.category, color: '' };
              return (
                <button
                  key={q.id}
                  onClick={() => router.push(`/interview/${q.id}?backend=${backend}`)}
                  className="group text-left p-4 rounded-xl border border-white/10 bg-[#161922] hover:bg-[#1c2030] hover:border-emerald-500/30 transition-all"
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex gap-1.5">
                      <span className={`text-[10px] uppercase tracking-wider px-2 py-0.5 rounded border ${meta.color}`}>{meta.label}</span>
                      <span className={`text-[10px] uppercase tracking-wider px-2 py-0.5 rounded border ${DIFFICULTY_LABELS[q.difficulty]}`}>{q.difficulty}</span>
                    </div>
                    <span className="text-emerald-400 opacity-0 group-hover:opacity-100 transition-opacity text-sm">→</span>
                  </div>
                  <h3 className="font-semibold text-white text-sm mb-1">{q.title}</h3>
                  <p className="text-xs text-white/50 line-clamp-2">{q.prompt.split('\n')[0]}</p>
                </button>
              );
            })}
          </div>
        )}

        {!loading && filtered.length === 0 && (
          <div className="text-center text-white/40 py-12">No questions match your filter.</div>
        )}
      </div>
    </div>
  );
}
