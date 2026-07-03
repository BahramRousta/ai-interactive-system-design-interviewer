/**
 * interview/types.ts
 * Shared types for the ArchitectAI interview system.
 */

export type Tool = 'pen' | 'rect' | 'arrow' | 'text' | 'eraser' | 'select';

export interface Point { x: number; y: number; }

export interface BoardElement {
  id: string;
  type: 'stroke' | 'rect' | 'arrow' | 'text';
  // For strokes: array of points
  points?: Point[];
  // For rect: top-left + bottom-right
  x1?: number; y1?: number; x2?: number; y2?: number;
  // For text
  text?: string;
  // For arrow: start + end
  // (reuse x1/y1/x2/y2)
  color: string;
  strokeWidth: number;
  // Bounding box (computed for hit-testing highlights)
  bbox?: { x: number; y: number; w: number; h: number };
  // Optional label extracted from text elements (used for AI highlight matching)
  label?: string;
}

export type MessageRole = 'interviewer' | 'candidate' | 'system';

export interface ChatMessage {
  id: string;
  role: MessageRole;
  content: string;
  timestamp: number;
  // Optional: highlight directives from AI
  highlights?: HighlightDirective[];
  // Optional: attached board snapshot URL
  snapshotUrl?: string;
}

export interface HighlightDirective {
  // Match by text label (case-insensitive substring)
  match: string;
  color: string; // hex
  durationMs: number;
}

export interface InterviewSession {
  id: string;
  questionId: string;
  questionTitle: string;
  category: string;
  difficulty: string;
  prompt: string;
  startedAt: number;
  // Running chat history (sent back to AI each turn)
  history: ChatMessage[];
  // Board snapshots keyed by turn
  snapshots: { turn: number; dataUrl: string; timestamp: number }[];
  status: 'active' | 'ended';
  evaluation?: Evaluation;
}

export interface Evaluation {
  scores: Record<string, number>;
  overall: number;
  verdict: 'reject' | 'borderline' | 'pass' | 'strong' | 'hire';
  strengths: string[];
  weaknesses: string[];
  action_items: string[];
}

export interface Question {
  id: string;
  category: string;
  title: string;
  difficulty: 'easy' | 'medium' | 'hard';
  prompt: string;
  hints: string[];
  expected_topics: string[];
}
