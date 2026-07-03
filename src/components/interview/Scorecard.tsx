'use client';
/**
 * Scorecard.tsx — end-of-interview scorecard modal.
 */
import React from 'react';
import type { Evaluation } from '@/lib/interview/types';
import { RUBRIC_DIMENSIONS } from '@/lib/interview/rubric';
import { Button } from '@/components/ui/button';

interface Props {
  evaluation: Evaluation | null;
  onClose: () => void;
  onDownloadTranscript?: () => void;
}

const VERDICT_STYLES: Record<string, string> = {
  reject: 'bg-red-500/20 text-red-300 border-red-500/40',
  borderline: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  pass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
  strong: 'bg-emerald-400/25 text-emerald-200 border-emerald-400/50',
  hire: 'bg-emerald-300/30 text-emerald-100 border-emerald-300/60',
};

export function Scorecard({ evaluation, onClose, onDownloadTranscript }: Props) {
  if (!evaluation) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="bg-[#161922] border border-white/10 rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <div className="p-6 border-b border-white/10 flex items-start justify-between">
          <div>
            <h2 className="text-2xl font-bold text-white">Interview Scorecard</h2>
            <p className="text-sm text-white/50 mt-1">Final evaluation from Alex</p>
          </div>
          <Button variant="ghost" size="sm" onClick={onClose}>✕</Button>
        </div>

        <div className="p-6 space-y-6">
          {/* Verdict + overall */}
          <div className="flex items-center gap-4">
            <div className={`px-4 py-2 rounded-lg border text-lg font-bold uppercase tracking-wide ${VERDICT_STYLES[evaluation.verdict] ?? VERDICT_STYLES.borderline}`}>
              {evaluation.verdict}
            </div>
            <div className="text-4xl font-bold text-white">
              {evaluation.overall}<span className="text-lg text-white/40">/10</span>
            </div>
          </div>

          {/* Per-dimension bars */}
          <div className="space-y-3">
            <h3 className="text-sm uppercase tracking-wider text-white/40">Dimension Scores</h3>
            {RUBRIC_DIMENSIONS.map((dim) => {
              const score = evaluation.scores[dim.key] ?? 0;
              return (
                <div key={dim.key}>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-white/80">{dim.name}</span>
                    <span className="text-white/50">{score}/10 <span className="text-white/30">({Math.round(dim.weight * 100)}%)</span></span>
                  </div>
                  <div className="h-2 bg-white/5 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${score * 10}%`,
                        backgroundColor: score >= 7 ? '#10B981' : score >= 5 ? '#F59E0B' : '#EF4444',
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Strengths */}
          {evaluation.strengths.length > 0 && (
            <div>
              <h3 className="text-sm uppercase tracking-wider text-emerald-400 mb-2">Strengths</h3>
              <ul className="space-y-1">
                {evaluation.strengths.map((s, i) => (
                  <li key={i} className="text-sm text-white/80 flex gap-2">
                    <span className="text-emerald-400">+</span>{s}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Weaknesses */}
          {evaluation.weaknesses.length > 0 && (
            <div>
              <h3 className="text-sm uppercase tracking-wider text-red-400 mb-2">Weaknesses</h3>
              <ul className="space-y-1">
                {evaluation.weaknesses.map((w, i) => (
                  <li key={i} className="text-sm text-white/80 flex gap-2">
                    <span className="text-red-400">−</span>{w}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Action items */}
          {evaluation.action_items.length > 0 && (
            <div>
              <h3 className="text-sm uppercase tracking-wider text-amber-400 mb-2">Action Items</h3>
              <ul className="space-y-1">
                {evaluation.action_items.map((a, i) => (
                  <li key={i} className="text-sm text-white/80 flex gap-2">
                    <span className="text-amber-400">→</span>{a}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="p-6 border-t border-white/10 flex justify-end gap-2">
          {onDownloadTranscript && (
            <Button variant="outline" onClick={onDownloadTranscript}>Download Transcript</Button>
          )}
          <Button onClick={onClose}>Done</Button>
        </div>
      </div>
    </div>
  );
}
