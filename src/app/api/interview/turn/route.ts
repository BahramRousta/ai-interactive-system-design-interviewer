/**
 * POST /api/interview/turn
 * Body: { sessionId, message, snapshot? (data URL) }
 * Returns: { reply: ChatMessage }
 *
 * Stateless turn: rebuilds full context from session history + new message,
 * optionally attaches the whiteboard PNG, calls opencode, parses reply
 * (including [HIGHLIGHT] directives).
 */
import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { getSession, appendMessage, appendSnapshot } from '@/lib/interview/store';
import { sendToBackend, getDefaultBackend, type BackendName, type BackendMessage } from '@/lib/interview/backend';
import { CANDIDATE_TURN_PREFIX, PERSONA } from '@/lib/interview/persona';
import { parseHighlights } from '@/lib/interview/rubric';
import type { ChatMessage, MessageRole } from '@/lib/interview/types';

export const runtime = 'nodejs';
export const maxDuration = 120;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const { sessionId, message, snapshot, backend: reqBackend } = body as {
      sessionId?: string;
      message?: string;
      snapshot?: string;
      backend?: BackendName;
    };
    if (!sessionId) return NextResponse.json({ error: 'sessionId required' }, { status: 400 });
    if (!message) return NextResponse.json({ error: 'message required' }, { status: 400 });
    const backend = reqBackend || getDefaultBackend();

    const session = getSession(sessionId);
    if (!session) return NextResponse.json({ error: 'session not found' }, { status: 404 });
    if (session.status === 'ended') return NextResponse.json({ error: 'session has ended' }, { status: 400 });

    // Record candidate message.
    const candidateMsg: ChatMessage = {
      id: randomUUID(),
      role: 'candidate',
      content: message,
      timestamp: Date.now(),
      snapshotUrl: snapshot ? `turn-${session.history.length}` : undefined,
    };
    appendMessage(sessionId, candidateMsg);
    if (snapshot) appendSnapshot(sessionId, session.history.length, snapshot);

    // Build messages: persona first, then full history, then current turn.
    const messages: BackendMessage[] = [
      { role: 'user', content: PERSONA },
    ];
    for (const h of session.history) {
      const role: MessageRole = h.role;
      const isCurrent = h.id === candidateMsg.id;
      // Only attach the snapshot image to the most recent candidate turn.
      if (isCurrent && snapshot) {
        messages.push({
          role: role === 'interviewer' ? 'assistant' : 'user',
          content: CANDIDATE_TURN_PREFIX + h.content,
          image: snapshot,
        });
      } else {
        messages.push({
          role: role === 'interviewer' ? 'assistant' : 'user',
          content: role === 'candidate' ? `Candidate says:\n${h.content}` : `Interviewer (Alex) said:\n${h.content}`,
        });
      }
    }

    const result = await sendToBackend(backend, messages, { timeoutMs: 90_000 });
    if (!result.ok) {
      return NextResponse.json({
        error: result.error,
        stderr: result.stderr?.slice(-500),
      }, { status: 502 });
    }

    const { text, highlights } = parseHighlights(result.text);
    const reply: ChatMessage = {
      id: randomUUID(),
      role: 'interviewer',
      content: text,
      timestamp: Date.now(),
      highlights: highlights.map((h) => ({ match: h.match, color: h.color, durationMs: 3500 })),
    };
    appendMessage(sessionId, reply);

    return NextResponse.json({ reply });
  } catch (err: any) {
    console.error('[interview/turn] error', err);
    return NextResponse.json({ error: err?.message ?? 'unknown error' }, { status: 500 });
  }
}
