/**
 * interview/store.ts
 * In-memory session store.
 *
 * Uses a global singleton so the store survives Next.js dev hot-reloads.
 * (Same pattern as the Prisma client in lib/db.ts.)
 */
import type { InterviewSession, ChatMessage } from './types';

const globalForStore = globalThis as unknown as {
  __architectaiSessions?: Map<string, InterviewSession>;
};

const sessions: Map<string, InterviewSession> =
  globalForStore.__architectaiSessions ?? new Map();

if (!globalForStore.__architectaiSessions) {
  globalForStore.__architectaiSessions = sessions;
}

export function createSession(s: Omit<InterviewSession, 'history' | 'snapshots' | 'status'>): InterviewSession {
  const session: InterviewSession = {
    ...s,
    history: [],
    snapshots: [],
    status: 'active',
  };
  sessions.set(session.id, session);
  return session;
}

export function getSession(id: string): InterviewSession | undefined {
  return sessions.get(id);
}

export function appendMessage(id: string, msg: ChatMessage): void {
  const s = sessions.get(id);
  if (!s) throw new Error(`Session ${id} not found`);
  s.history.push(msg);
}

export function appendSnapshot(id: string, turn: number, dataUrl: string): void {
  const s = sessions.get(id);
  if (!s) throw new Error(`Session ${id} not found`);
  s.snapshots.push({ turn, dataUrl, timestamp: Date.now() });
}

export function endSession(id: string, evaluation: InterviewSession['evaluation']): void {
  const s = sessions.get(id);
  if (!s) return;
  s.status = 'ended';
  s.evaluation = evaluation;
}

export function deleteSession(id: string): void {
  sessions.delete(id);
}

export function listSessions(): InterviewSession[] {
  return Array.from(sessions.values());
}
