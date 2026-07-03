/**
 * interview/mimo.ts
 * Server-side adapter that talks to the `mimo` CLI.
 *
 * Same stateless strategy as opencode: each turn sends full conversation
 * context (system prompt + history + new message + optional image).
 * mimo CLI has the same interface shape as opencode.
 */
import { spawn, execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { randomUUID } from 'crypto';

export interface MimoMessage {
  role: 'user' | 'assistant';
  content: string;
  image?: string;
}

export interface MimoResult {
  ok: boolean;
  text: string;
  error?: string;
  stderr?: string;
}

export interface MimoOptions {
  model?: string;
  timeoutMs?: number;
  cwd?: string;
}

export async function sendToMimo(
  messages: MimoMessage[],
  opts: MimoOptions = {},
): Promise<MimoResult> {
  const { model, timeoutMs = 120_000, cwd } = opts;

  const parts: string[] = [];
  const tempFiles: string[] = [];

  try {
    for (const msg of messages) {
      const tag = msg.role === 'assistant' ? 'INTERVIEWER (Alex)' : 'CANDIDATE';
      if (msg.image) {
        const filePath = await saveDataUrlToFile(msg.image);
        tempFiles.push(filePath);
        parts.push(`[${tag} (see attached image: ${path.basename(filePath)})]\n${msg.content}`);
      } else {
        parts.push(`[${tag}]\n${msg.content}`);
      }
    }

    const prompt = parts.join('\n\n---\n\n');

    const args = ['run', '--format', 'json'];
    if (model) args.push('--model', model);
    args.push(prompt);
    for (const f of tempFiles) args.push('-f', f);

    const result = await runMimo(args, timeoutMs, cwd);
    if (!result.ok) return result;

    const text = parseJsonStream(result.text);
    if (!text) {
      return {
        ok: false,
        text: '',
        error: 'mimo returned no parseable assistant text. Run `mimo auth login` or check your provider config.',
        stderr: result.text.slice(-500),
      };
    }
    return { ok: true, text };
  } finally {
    for (const f of tempFiles) {
      try { fs.unlinkSync(f); } catch {}
    }
  }
}

async function saveDataUrlToFile(dataUrl: string): Promise<string> {
  const m = dataUrl.match(/^data:(.+?);base64,(.*)$/);
  if (!m) throw new Error('Invalid data URL');
  const ext = m[1].includes('png') ? 'png' : 'jpg';
  const buf = Buffer.from(m[2], 'base64');
  const filePath = path.join(os.tmpdir(), `architectai-mimo-${randomUUID()}.${ext}`);
  fs.writeFileSync(filePath, buf);
  return filePath;
}

function runMimo(
  args: string[],
  timeoutMs: number,
  cwd?: string,
): Promise<MimoResult> {
  return new Promise((resolve) => {
    const bin = 'mimo';
    const child = spawn(bin, args, {
      cwd: cwd ?? process.cwd(),
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env },
    });

    let stdout = '';
    let stderr = '';
    let timedOut = false;

    const timer = setTimeout(() => {
      timedOut = true;
      child.kill('SIGTERM');
      setTimeout(() => child.kill('SIGKILL'), 2000);
    }, timeoutMs);

    child.stdout.on('data', (d) => { stdout += d.toString(); });
    child.stderr.on('data', (d) => { stderr += d.toString(); });

    child.on('error', (err) => {
      clearTimeout(timer);
      resolve({
        ok: false,
        text: '',
        error: `Failed to spawn mimo: ${err.message}. Is mimo installed and on PATH?`,
        stderr,
      });
    });

    child.on('close', (code) => {
      clearTimeout(timer);
      if (timedOut) {
        resolve({ ok: false, text: '', error: `mimo timed out after ${timeoutMs}ms`, stderr });
        return;
      }
      if (code !== 0) {
        const err = humanizeError(code ?? -1, stdout, stderr);
        resolve({ ok: false, text: '', error: err, stderr });
        return;
      }
      resolve({ ok: true, text: stdout });
    });
  });
}

function humanizeError(rc: number, stdout: string, stderr: string): string {
  const blob = (stdout + '\n' + stderr).toLowerCase();
  if (blob.includes('auth') || blob.includes('credential') || blob.includes('api key') || blob.includes('provider')) {
    return 'mimo has no provider credentials configured. Run `mimo auth login` or set an API key env var (e.g. ANTHROPIC_API_KEY) and retry.';
  }
  if (blob.includes('not found') && blob.includes('command')) {
    return 'mimo binary not found on PATH. Install with: npm install -g mimocode';
  }
  return `mimo exited with code ${rc}. See stderr for details.`;
}

/**
 * Parse mimo's --format json newline-delimited event stream.
 * Extracts the concatenated assistant text.
 */
function parseJsonStream(stdout: string): string {
  const parts: string[] = [];
  for (const line of stdout.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed.startsWith('{')) continue;
    try {
      const evt = JSON.parse(trimmed);
      const type = evt.type ?? '';

      if (type === 'text' || type === 'message_part') {
        const part = evt.part ?? {};
        if (part.type === 'text' && typeof part.text === 'string') {
          parts.push(part.text);
        }
      } else if (type === 'message') {
        const msg = evt.message ?? {};
        if (msg.role === 'assistant') {
          for (const p of msg.content ?? []) {
            if (typeof p === 'object' && p.type === 'text' && typeof p.text === 'string') {
              parts.push(p.text);
            }
          }
        }
      }
    } catch {
      // skip unparseable lines
    }
  }
  return parts.join('').trim();
}

export function isMimoAvailable(): boolean {
  try {
    execSync('mimo --version', { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}
