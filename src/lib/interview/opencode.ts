/**
 * interview/opencode.ts
 * Server-side adapter that talks to the `opencode` CLI.
 *
 * Strategy: STATELESS — every turn sends the full conversation context
 * (system prompt + history + new message + optional image) to opencode.
 * This avoids the session-id continuity issues we hit with the CLI version
 * and works cleanly with vision input.
 *
 * Vision: when a PNG snapshot is provided, we save it to a temp file and
 * pass it via `opencode run -f <file>`. Opencode forwards file attachments
 * to the model as multimodal inputs.
 */
import { spawn, execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { randomUUID } from 'crypto';

export interface OpencodeMessage {
  role: 'user' | 'assistant';
  content: string;
  // Optional image data URL (e.g. "data:image/png;base64,...")
  image?: string;
}

export interface OpencodeResult {
  ok: boolean;
  text: string;
  error?: string;
  stderr?: string;
}

export interface OpencodeOptions {
  model?: string;
  timeoutMs?: number;
  cwd?: string;
}

/**
 * Send a single turn to opencode and get the assistant reply.
 *
 * We use `opencode run` in non-interactive mode. The full message
 * (including persona + history) is concatenated into a single user
 * message — opencode's model then sees the entire context.
 */
export async function sendToOpencode(
  messages: OpencodeMessage[],
  opts: OpencodeOptions = {},
): Promise<OpencodeResult> {
  const { model, timeoutMs = 120_000, cwd } = opts;

  // Build the combined prompt.
  const parts: string[] = [];
  const tempFiles: string[] = [];

  try {
    for (const msg of messages) {
      const tag = msg.role === 'assistant' ? 'INTERVIEWER (Alex)' : 'CANDIDATE';
      if (msg.image) {
        // Save image to temp file; opencode -f attaches it.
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
    // IMPORTANT: the message must come BEFORE -f flags, because opencode's
    // yargs config treats trailing positionals as additional -f file paths.
    args.push(prompt);
    for (const f of tempFiles) args.push('-f', f);

    const result = await runOpencode(args, timeoutMs, cwd);
    if (!result.ok) return result;

    // Parse JSON event stream to extract assistant text.
    const text = parseJsonStream(result.text);
    if (!text) {
      // Parsing failed — don't dump raw JSON to the user.
      return {
        ok: false,
        text: '',
        error: 'opencode returned no parseable assistant text. Try `opencode auth login` or check `opencode run "hi"` in your terminal.',
        stderr: result.text.slice(-500),
      };
    }
    return { ok: true, text };
  } finally {
    // Cleanup temp files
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
  const filePath = path.join(os.tmpdir(), `architectai-${randomUUID()}.${ext}`);
  fs.writeFileSync(filePath, buf);
  return filePath;
}

function runOpencode(
  args: string[],
  timeoutMs: number,
  cwd?: string,
): Promise<OpencodeResult> {
  return new Promise((resolve) => {
    const bin = 'opencode';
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
        error: `Failed to spawn opencode: ${err.message}. Is opencode installed and on PATH?`,
        stderr,
      });
    });

    child.on('close', (code) => {
      clearTimeout(timer);
      if (timedOut) {
        resolve({ ok: false, text: '', error: `opencode timed out after ${timeoutMs}ms`, stderr });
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
    return 'opencode has no provider credentials configured. Run `opencode auth login` or set an API key env var (e.g. ANTHROPIC_API_KEY) and retry.';
  }
  if (blob.includes('not found') && blob.includes('command')) {
    return 'opencode binary not found on PATH. Install with: npm install -g opencode-ai';
  }
  return `opencode exited with code ${rc}. See stderr for details.`;
}

/**
 * Parse opencode's --format json newline-delimited event stream.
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

      // opencode v1.17 emits events with the text nested under `part.text`
      // for type:"text" events (streaming). Also handle the older
      // `message` / `message_part` envelopes just in case.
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

/** Quick check: is opencode installed? */
export function isOpencodeAvailable(): boolean {
  try {
    execSync('opencode --version', { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}
