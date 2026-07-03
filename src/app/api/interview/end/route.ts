/**
 * POST /api/interview/end
 * Body: { sessionId, snapshot? }
 * Returns: { evaluation: Evaluation, finalMessage: ChatMessage }
 *
 * Triggers evaluation mode: sends EVALUATE_PROMPT with full context + final snapshot.
 */
import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { getSession, appendMessage, endSession } from '@/lib/interview/store';
import { sendToBackend, getDefaultBackend, type BackendName, type BackendMessage } from '@/lib/interview/backend';
import { EVALUATE_PROMPT, PERSONA } from '@/lib/interview/persona';
import { parseEvaluation, parseHighlights } from '@/lib/interview/rubric';
import type { ChatMessage } from '@/lib/interview/types';

export const runtime = 'nodejs';
export const maxDuration = 120;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const { sessionId, snapshot, backend: reqBackend } = body as { sessionId?: string; snapshot?: string; backend?: BackendName };
    if (!sessionId) return NextResponse.json({ error: 'sessionId required' }, { status: 400 });
    const backend = reqBackend || getDefaultBackend();

    const session = getSession(sessionId);
    if (!session) return NextResponse.json({ error: 'session not found' }, { status: 404 });

    // Build final context: persona + history + EVALUATE_PROMPT (+ final snapshot).
    const messages: BackendMessage[] = [{ role: 'user', content: PERSONA }];
    for (const h of session.history) {
      messages.push({
        role: h.role === 'interviewer' ? 'assistant' : 'user',
        content: h.role === 'candidate'
          ? `Candidate says:\n${h.content}`
          : `Interviewer (Alex) said:\n${h.content}`,
      });
    }
    messages.push({
      role: 'user',
      content: snapshot
        ? `${EVALUATE_PROMPT}\n\nA final whiteboard snapshot is attached.`
        : EVALUATE_PROMPT,
      image: snapshot,
    });

    const result = await sendToBackend(backend, messages, { timeoutMs: 90_000 });
    if (!result.ok) {
      return NextResponse.json({ error: result.error, stderr: result.stderr?.slice(-500) }, { status: 502 });
    }

    const evaluation = parseEvaluation(result.text);
    // If parse succeeded, the reply text is just the JSON. If not, show raw text.
    const displayText = evaluation ? formatEvaluationText(evaluation) : result.text;
    const { text, highlights } = parseHighlights(displayText);
    const finalMessage: ChatMessage = {
      id: randomUUID(),
      role: 'interviewer',
      content: text,
      timestamp: Date.now(),
      highlights: highlights.map((h) => ({ match: h.match, color: h.color, durationMs: 3500 })),
    };
    appendMessage(sessionId, finalMessage);
    endSession(sessionId, evaluation ?? undefined);

    return NextResponse.json({ evaluation, finalMessage });
  } catch (err: any) {
    console.error('[interview/end] error', err);
    return NextResponse.json({ error: err?.message ?? 'unknown error' }, { status: 500 });
  }
}

function formatEvaluationText(e: NonNullable<ReturnType<typeof parseEvaluation>>): string {
  const lines: string[] = [];
  lines.push(`## Evaluation Complete`);
  lines.push('');
  lines.push(`**Verdict:** ${e.verdict.toUpperCase()}  |  **Overall:** ${e.overall}/10`);
  lines.push('');
  lines.push(`### Dimension Scores`);
  for (const [k, v] of Object.entries(e.scores)) {
    lines.push(`- ${k}: ${v}/10`);
  }
  if (e.strengths.length) {
    lines.push('');
    lines.push(`### Strengths`);
    for (const s of e.strengths) lines.push(`+ ${s}`);
  }
  if (e.weaknesses.length) {
    lines.push('');
    lines.push(`### Weaknesses`);
    for (const w of e.weaknesses) lines.push(`- ${w}`);
  }
  if (e.action_items.length) {
    lines.push('');
    lines.push(`### Action Items`);
    for (const a of e.action_items) lines.push(`→ ${a}`);
  }
  return lines.join('\n');
}
