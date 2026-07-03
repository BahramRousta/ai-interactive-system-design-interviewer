/**
 * POST /api/interview/start
 * Body: { questionId: string }
 * Returns: { session: InterviewSession, openingMessage: ChatMessage }
 */
import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { getQuestion } from '@/lib/interview/questions';
import { buildOpeningMessage } from '@/lib/interview/persona';
import { sendToBackend, getDefaultBackend, type BackendName } from '@/lib/interview/backend';
import { createSession, appendMessage } from '@/lib/interview/store';
import { parseHighlights } from '@/lib/interview/rubric';
import type { ChatMessage } from '@/lib/interview/types';

export const runtime = 'nodejs';
export const maxDuration = 120;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const { questionId, backend: reqBackend } = body as { questionId?: string; backend?: BackendName };
    if (!questionId) {
      return NextResponse.json({ error: 'questionId is required' }, { status: 400 });
    }
    const backend = reqBackend || getDefaultBackend();
    const question = getQuestion(questionId);
    if (!question) {
      return NextResponse.json({ error: `Unknown question: ${questionId}` }, { status: 404 });
    }

    const sessionId = randomUUID();
    const session = createSession({
      id: sessionId,
      questionId: question.id,
      questionTitle: question.title,
      category: question.category,
      difficulty: question.difficulty,
      prompt: question.prompt,
      startedAt: Date.now(),
    });

    const result = await sendToBackend(
      backend,
      [{ role: 'user', content: buildOpeningMessage(question) }],
      { timeoutMs: 90_000 },
    );

    if (!result.ok) {
      return NextResponse.json({
        error: result.error,
        stderr: result.stderr?.slice(-500),
        hint: `Run \`${backend} auth login\` to configure a provider, then retry.`,
      }, { status: 502 });
    }

    const { text, highlights } = parseHighlights(result.text);
    const msg: ChatMessage = {
      id: randomUUID(),
      role: 'interviewer',
      content: text,
      timestamp: Date.now(),
      highlights: highlights.map((h) => ({ match: h.match, color: h.color, durationMs: 3500 })),
    };
    appendMessage(sessionId, msg);

    return NextResponse.json({ session, openingMessage: msg });
  } catch (err: any) {
    console.error('[interview/start] error', err);
    return NextResponse.json({ error: err?.message ?? 'unknown error' }, { status: 500 });
  }
}
