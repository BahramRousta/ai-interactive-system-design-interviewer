/**
 * useInterviewStore.ts
 * Zustand store for client-side interview state.
 */
'use client';
import { create } from 'zustand';
import type { ChatMessage, InterviewSession, Evaluation, HighlightDirective } from '@/lib/interview/types';

type View = 'home' | 'interview';
type AIStatus = 'idle' | 'thinking' | 'error';

interface InterviewState {
  view: View;
  sessionId: string | null;
  session: InterviewSession | null;
  messages: ChatMessage[];
  aiStatus: AIStatus;
  errorMsg: string | null;
  evaluation: Evaluation | null;
  // Active highlights (driven by AI messages; auto-expire)
  activeHighlights: HighlightDirective[];
  // Show scorecard modal
  showScorecard: boolean;

  setView: (v: View) => void;
  startSession: (s: InterviewSession, opening: ChatMessage) => void;
  addCandidateMessage: (content: string) => void;
  addInterviewerMessage: (m: ChatMessage) => void;
  setAiStatus: (s: AIStatus, err?: string | null) => void;
  setEvaluation: (e: Evaluation | null) => void;
  setShowScorecard: (b: boolean) => void;
  triggerHighlights: (hs: HighlightDirective[]) => void;
  clearExpiredHighlights: () => void;
  reset: () => void;
}

export const useInterviewStore = create<InterviewState>((set) => ({
  view: 'home',
  sessionId: null,
  session: null,
  messages: [],
  aiStatus: 'idle',
  errorMsg: null,
  evaluation: null,
  activeHighlights: [],
  showScorecard: false,

  setView: (v) => set({ view: v }),
  startSession: (s, opening) => set({
    view: 'interview',
    sessionId: s.id,
    session: s,
    messages: [opening],
    aiStatus: 'idle',
    errorMsg: null,
    evaluation: null,
    activeHighlights: [],
    showScorecard: false,
  }),
  addCandidateMessage: (content) => set((st) => ({
    messages: [...st.messages, {
      id: crypto.randomUUID(),
      role: 'candidate',
      content,
      timestamp: Date.now(),
    } as ChatMessage],
  })),
  addInterviewerMessage: (m) => set((st) => ({
    messages: [...st.messages, m],
    aiStatus: 'idle' as AIStatus,
  })),
  setAiStatus: (s, err = null) => set({ aiStatus: s, errorMsg: err }),
  setEvaluation: (e) => set({ evaluation: e, showScorecard: !!e }),
  setShowScorecard: (b) => set({ showScorecard: b }),
  triggerHighlights: (hs) => set((st) => ({
    activeHighlights: [...st.activeHighlights, ...hs],
  })),
  clearExpiredHighlights: () => set((st) => ({
    activeHighlights: st.activeHighlights.filter((h) => Date.now() < (h as any)._expiresAt),
  })),
  reset: () => set({
    view: 'home',
    sessionId: null,
    session: null,
    messages: [],
    aiStatus: 'idle',
    errorMsg: null,
    evaluation: null,
    activeHighlights: [],
    showScorecard: false,
  }),
}));
