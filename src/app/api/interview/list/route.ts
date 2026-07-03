/**
 * GET /api/interview/list
 * Returns the question bank.
 */
import { NextResponse } from 'next/server';
import { listQuestions, listCategories } from '@/lib/interview/questions';

export const runtime = 'nodejs';

export async function GET() {
  return NextResponse.json({
    questions: listQuestions(),
    categories: listCategories(),
  });
}
