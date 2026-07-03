/**
 * GET /api/interview/health
 * Returns which AI backends are available on this machine.
 */
import { NextResponse } from 'next/server';
import { detectAvailableBackends, getDefaultBackend } from '@/lib/interview/backend';

export const runtime = 'nodejs';

export async function GET() {
  const available = detectAvailableBackends();
  return NextResponse.json({ backends: available, default: getDefaultBackend() });
}
