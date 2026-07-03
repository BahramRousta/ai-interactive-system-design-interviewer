"""
oopencode_adapter.py
====================
Wrapper around the opencode CLI (formerly `oopencode`) that powers the
AI interviewer.

Design
------
The adapter auto-detects the best invocation mode:

1. **Headless / JSON mode (preferred)** — `opencode run --format json`
   emits a stream of JSON events on stdout. We parse them to extract
   the assistant's message text and (on the first call) the session
   id, which we reuse with `--session <id> --continue` for subsequent
   turns. This gives us stateful, multi-turn conversations without
   re-sending the full context each time.

2. **Subprocess / text mode (fallback)** — if JSON parsing fails or
   `--format json` is unavailable, we fall back to plain `opencode run`
   and capture stdout as text. Session continuity still works via
   `--session <id> --continue`.

Both modes reuse a session id so the interviewer's persona prompt (set
on turn 1) carries through the entire interview.
"""

from __future__ import annotations

import json
import os
import shutil
import subprocess
from dataclasses import dataclass, field
from typing import Optional


@dataclass
class AdapterResponse:
    """Result of a single opencode invocation."""
    text: str
    session_id: Optional[str] = None
    raw_stdout: str = ""
    raw_stderr: str = ""
    mode: str = "unknown"  # "json" | "text"
    ok: bool = True
    error: str = ""


@dataclass
class OpenCodeAdapter:
    """
    Talks to the opencode CLI.

    Parameters
    ----------
    model : str | None
        Model spec in `provider/model` form, e.g. "anthropic/claude-3-5-sonnet".
        If None, opencode uses its configured default.
    binary : str | None
        CLI binary name. Auto-detected if None (tries `opencode` then
        `oopencode` for backward compatibility).
    timeout : int
        Per-call subprocess timeout in seconds.
    prefer_json : bool
        Try JSON event format first; fall back to text on failure.
    cwd : str | None
        Working directory for opencode (defaults to current dir).
    """

    model: Optional[str] = None
    binary: Optional[str] = None
    timeout: int = 180
    prefer_json: bool = True
    cwd: Optional[str] = None

    # Runtime state
    session_id: Optional[str] = field(default=None, init=False)
    _binary_resolved: Optional[str] = field(default=None, init=False)
    _json_broken: bool = field(default=False, init=False)

    # ------------------------------------------------------------------
    # Binary detection
    # ------------------------------------------------------------------
    def resolve_binary(self) -> str:
        """Find the opencode binary, preferring `opencode` then `oopencode`."""
        if self._binary_resolved:
            return self._binary_resolved
        if self.binary and shutil.which(self.binary):
            self._binary_resolved = self.binary
            return self._binary_resolved
        for name in ("opencode", "oopencode"):
            path = shutil.which(name)
            if path:
                self._binary_resolved = name
                return name
        raise RuntimeError(
            "Neither `opencode` nor `oopencode` was found in PATH. "
            "Install it with:  npm install -g opencode-ai   "
            "or see https://opencode.ai"
        )

    @staticmethod
    def check_available() -> tuple[bool, str]:
        """Quick availability check. Returns (ok, message)."""
        for name in ("opencode", "oopencode"):
            if shutil.which(name):
                try:
                    out = subprocess.run(
                        [name, "--version"],
                        capture_output=True, text=True, timeout=10,
                    )
                    return True, f"{name} {out.stdout.strip()}"
                except Exception as e:
                    return False, f"found {name} but version check failed: {e}"
        return False, "opencode/oopencode not installed"

    # ------------------------------------------------------------------
    # Public API
    # ------------------------------------------------------------------
    def send(self, message: str) -> AdapterResponse:
        """
        Send a message to the interviewer and return the response.

        On the first call, opencode starts a new session (the persona
        prompt is embedded in `message`). The session id is captured
        and reused for subsequent calls via `--session <id> --continue`.
        """
        if not message.strip():
            return AdapterResponse(text="", ok=False, error="empty message")

        # Try JSON first (if not previously broken), then text fallback.
        if self.prefer_json and not self._json_broken:
            try:
                resp = self._send_json(message)
                if resp.ok:
                    return resp
                # JSON failed — record and fall through.
                self._json_broken = True
            except subprocess.TimeoutExpired:
                self._json_broken = True
                # Fall through to text mode (it will also time out,
                # but we get a clean AdapterResponse).
            except Exception:
                self._json_broken = True
                # Fall through to text mode.

        try:
            return self._send_text(message)
        except subprocess.TimeoutExpired:
            return AdapterResponse(
                text="", ok=False, mode="text",
                error=f"opencode call timed out after {self.timeout}s",
            )

    def reset(self) -> None:
        """Forget the current session id so the next call starts fresh."""
        self.session_id = None

    # ------------------------------------------------------------------
    # JSON mode
    # ------------------------------------------------------------------
    def _send_json(self, message: str) -> AdapterResponse:
        cmd = self._build_cmd(message, json_format=True)
        # stdin=DEVNULL prevents opencode from hanging on interactive
        # prompts (e.g. first-run auth wizard) when no provider is set.
        proc = subprocess.run(
            cmd, capture_output=True, text=True,
            timeout=self.timeout, cwd=self.cwd,
            stdin=subprocess.DEVNULL,
        )
        if proc.returncode != 0:
            err = self._humanize_error(proc.returncode, proc.stdout, proc.stderr)
            return AdapterResponse(
                text="", ok=False,
                mode="json",
                raw_stdout=proc.stdout,
                raw_stderr=proc.stderr,
                error=err,
            )

        text, sid = self._parse_json_stream(proc.stdout)
        if not text:
            # Couldn't extract a message — let text mode try.
            return AdapterResponse(
                text="", ok=False, mode="json",
                raw_stdout=proc.stdout, raw_stderr=proc.stderr,
                error="no assistant message in JSON stream",
            )

        if sid:
            self.session_id = sid
        return AdapterResponse(
            text=text, session_id=self.session_id,
            mode="json", ok=True,
            raw_stdout=proc.stdout, raw_stderr=proc.stderr,
        )

    def _parse_json_stream(self, stdout: str) -> tuple[str, Optional[str]]:
        """
        opencode --format json emits newline-delimited JSON events.
        We look for message-text events and the session id.

        opencode event types (observed in v1.17):
          {"type":"session","session":{"id":"..."}}
          {"type":"message","message":{"role":"assistant","content":[{"type":"text","text":"..."}]}}
          {"type":"message_part", ...}   (incremental)
        """
        text_parts: list[str] = []
        session_id: Optional[str] = None

        for line in stdout.splitlines():
            line = line.strip()
            if not line or not line.startswith("{"):
                continue
            try:
                evt = json.loads(line)
            except json.JSONDecodeError:
                continue

            etype = evt.get("type", "")

            if etype == "session":
                session_id = evt.get("session", {}).get("id") or session_id

            elif etype == "message":
                msg = evt.get("message", {})
                if msg.get("role") == "assistant":
                    for part in msg.get("content", []):
                        if isinstance(part, dict) and part.get("type") == "text":
                            text_parts.append(part.get("text", ""))

            # Some opencode builds emit message_part for streaming chunks.
            elif etype == "message_part":
                part = evt.get("part", {})
                if part.get("type") == "text":
                    text_parts.append(part.get("text", ""))

            # Session id may also surface in other event envelopes.
            if not session_id:
                session_id = evt.get("sessionID") or evt.get("session_id")

        return ("".join(text_parts).strip(), session_id)

    # ------------------------------------------------------------------
    # Text mode (fallback)
    # ------------------------------------------------------------------
    def _send_text(self, message: str) -> AdapterResponse:
        cmd = self._build_cmd(message, json_format=False)
        proc = subprocess.run(
            cmd, capture_output=True, text=True,
            timeout=self.timeout, cwd=self.cwd,
            stdin=subprocess.DEVNULL,
        )
        if proc.returncode != 0:
            err = self._humanize_error(proc.returncode, proc.stdout, proc.stderr)
            return AdapterResponse(
                text="", ok=False, mode="text",
                raw_stdout=proc.stdout, raw_stderr=proc.stderr,
                error=err,
            )

        text = proc.stdout.strip()
        # Best-effort session id extraction from text output.
        if not self.session_id:
            sid = self._scrape_session_id(proc.stdout, proc.stderr)
            if sid:
                self.session_id = sid

        if not text:
            return AdapterResponse(
                text="", ok=False, mode="text",
                raw_stdout=proc.stdout, raw_stderr=proc.stderr,
                error="empty stdout from opencode",
            )
        return AdapterResponse(
            text=text, session_id=self.session_id,
            mode="text", ok=True,
            raw_stdout=proc.stdout, raw_stderr=proc.stderr,
        )

    @staticmethod
    def _humanize_error(rc: int, stdout: str, stderr: str) -> str:
        """Turn a subprocess failure into a user-actionable message."""
        blob = (stdout + "\n" + stderr).lower()
        if any(s in blob for s in ("auth", "credential", "api key", "provider")):
            return (
                "opencode has no provider credentials configured. "
                "Run `opencode auth login` (or set an API key env var "
                "like ANTHROPIC_API_KEY) and retry."
            )
        if "not found" in blob and "command" in blob:
            return "opencode binary not found on PATH."
        if "timeout" in blob or "timed out" in blob:
            return "opencode call timed out."
        return f"opencode exited {rc}. See stderr for details."

    @staticmethod
    def _scrape_session_id(stdout: str, stderr: str) -> Optional[str]:
        """Look for a session id in plain text output (best effort)."""
        import re
        blob = stdout + "\n" + stderr
        m = re.search(r'"?session"?\s*[:=]\s*"?([A-Za-z0-9_\-]{8,})"?', blob)
        if m:
            return m.group(1)
        m = re.search(r'\bsession[:\s]+([A-Za-z0-9_\-]{16,})', blob, re.IGNORECASE)
        return m.group(1) if m else None

    # ------------------------------------------------------------------
    # Command builder
    # ------------------------------------------------------------------
    def _build_cmd(self, message: str, json_format: bool) -> list[str]:
        binary = self.resolve_binary()
        cmd = [binary, "run"]

        # Session continuity — only after the first call.
        if self.session_id:
            cmd += ["--session", self.session_id, "--continue"]

        if self.model:
            cmd += ["--model", self.model]

        if json_format:
            cmd += ["--format", "json"]

        # The message is the last positional arg.
        cmd.append(message)
        return cmd
