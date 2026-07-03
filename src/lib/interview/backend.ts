/**
 * interview/backend.ts
 * Generic backend abstraction for AI CLI tools.
 * Routes `sendToBackend()` calls to either opencode or mimo.
 */
import { sendToOpencode, type OpencodeMessage, type OpencodeResult, isOpencodeAvailable } from './opencode';
import { sendToMimo, type MimoResult, isMimoAvailable } from './mimo';

export type BackendName = 'opencode' | 'mimo';

export type BackendMessage = OpencodeMessage;

export type BackendResult = OpencodeResult | MimoResult;

export interface BackendOptions {
  model?: string;
  timeoutMs?: number;
  cwd?: string;
}

/** Send a message to the selected backend. */
export async function sendToBackend(
  backend: BackendName,
  messages: BackendMessage[],
  opts: BackendOptions = {},
): Promise<BackendResult> {
  if (backend === 'mimo') {
    return sendToMimo(messages, opts);
  }
  return sendToOpencode(messages, opts);
}

/** Detect which backends are available on this system. */
export function detectAvailableBackends(): BackendName[] {
  const backends: BackendName[] = [];
  if (isOpencodeAvailable()) backends.push('opencode');
  if (isMimoAvailable()) backends.push('mimo');
  return backends;
}

/** Get the default backend: prefer mimo if available, fallback to opencode. */
export function getDefaultBackend(): BackendName {
  const available = detectAvailableBackends();
  if (available.includes('mimo')) return 'mimo';
  if (available.includes('opencode')) return 'opencode';
  return 'opencode';
}
