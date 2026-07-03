"""
session.py
==========
Orchestrates a single interview session: builds the persona prompt,
drives the interactive loop, handles end-of-session evaluation, and
saves the transcript.
"""

from __future__ import annotations

import sys
from datetime import datetime
from pathlib import Path
from typing import Optional

from oopencode_adapter import OpenCodeAdapter
from questions import Question
from rubric import Rubric, Evaluation
from transcript import Transcript


# End-of-interview trigger words typed by the candidate.
END_TOKENS = {"done", "end", "quit", "exit", "wrap", "evaluate", "that's it", "thats it"}

# How to ask the AI for the final evaluation.
EVAL_PROMPT = (
    "The candidate has indicated they are done. Please switch to "
    "evaluation mode now and emit the JSON evaluation block exactly "
    "as specified in your persona instructions — nothing before or "
    "after, just the JSON object."
)


class InterviewSession:
    def __init__(
        self,
        adapter: OpenCodeAdapter,
        rubric: Rubric,
        question: Question,
        persona_path: Path,
        model_label: str = "",
    ):
        self.adapter = adapter
        self.rubric = rubric
        self.question = question
        self.persona_text = persona_path.read_text(encoding="utf-8")
        self.transcript = Transcript(
            question_id=question.id,
            question_title=question.title,
            question_category=question.category,
            question_prompt=question.prompt,
            model=model_label,
        )

    # ------------------------------------------------------------------
    def _build_opening_message(self) -> str:
        """
        The first message to opencode — embeds the persona, the
        question, and an instruction to open the interview.
        """
        return (
            f"{self.persona_text}\n\n"
            f"---\n\n"
            f"## Interview Question for Today\n\n"
            f"**Title:** {self.question.title}\n"
            f"**Category:** {self.question.category}\n"
            f"**Difficulty:** {self.question.difficulty}\n\n"
            f"{self.question.prompt}\n\n"
            f"---\n\n"
            f"## Your Task Right Now\n\n"
            f"You are now starting the interview with the candidate. "
            f"Open with a brief, friendly intro (1-2 sentences), then "
            f"pose the problem above in your own words and invite the "
            f"candidate to start by clarifying requirements. Do NOT "
            f"give any hints or solutions. Keep your opening under 5 "
            f"sentences total. End with a question to the candidate."
        )

    def _build_candidate_turn(self, candidate_text: str) -> str:
        """Subsequent messages — just the candidate's reply, forwarded
        verbatim. The persona and history live in opencode's session."""
        return f"Candidate:\n{candidate_text}"

    # ------------------------------------------------------------------
    def run(self) -> Optional[Evaluation]:
        """
        Drive the interactive interview. Returns the parsed Evaluation
        (or None if evaluation failed).
        """
        max_turns = self.rubric.max_turns

        # ---- Opening turn ----
        print("\n" + "=" * 70)
        print(f"  Starting interview: {self.question.title}")
        print(f"  Category: {self.question.category}   "
              f"Difficulty: {self.question.difficulty}")
        print(f"  Max turns: {max_turns}   "
              f"Model: {self.transcript.model or '(opencode default)'}")
        print("=" * 70)
        print("\nConnecting to opencode... (this can take a few seconds)\n")

        opening = self._send(self._build_opening_message())
        if opening is None:
            return None
        self.transcript.add("interviewer", opening)
        self._print_interviewer(opening)

        # ---- Main loop ----
        for turn_num in range(1, max_turns + 1):
            remaining = max_turns - turn_num
            candidate = self._read_candidate(turn_num, remaining)
            if candidate is None:
                # Candidate asked to end the interview.
                break

            self.transcript.add("candidate", candidate)
            reply = self._send(self._build_candidate_turn(candidate))
            if reply is None:
                break
            self.transcript.add("interviewer", reply)
            self._print_interviewer(reply)

            # If the interviewer spontaneously produces an evaluation
            # block, treat the interview as ended.
            if "scores" in reply and "verdict" in reply:
                print("\n[Interviewer emitted evaluation early — wrapping up.]")
                self.transcript.evaluation_text = reply
                path = self.transcript.save()
                print(f"\nTranscript saved: {path}")
                return Rubric.parse_evaluation(reply)

        # ---- Evaluation ----
        print("\n" + "=" * 70)
        print("  Interview complete. Requesting evaluation from interviewer...")
        print("=" * 70 + "\n")

        eval_text = self._send(EVAL_PROMPT, is_final=True)
        if eval_text is None:
            print("[Failed to retrieve evaluation.]")
            self.transcript.evaluation_text = "(evaluation failed)"
        else:
            self.transcript.evaluation_text = eval_text
            self._print_interviewer(eval_text)

        path = self.transcript.save()
        print(f"\nTranscript saved: {path}")

        evaluation = None
        if eval_text:
            evaluation = Rubric.parse_evaluation(eval_text)
            if evaluation is None:
                print("\n[Warning: could not parse JSON evaluation from "
                      "interviewer output. See transcript for raw text.]")
        return evaluation

    # ------------------------------------------------------------------
    # I/O helpers
    # ------------------------------------------------------------------
    def _send(self, message: str, is_final: bool = False) -> Optional[str]:
        try:
            resp = self.adapter.send(message)
        except Exception as exc:
            print(f"\n[Error calling opencode: {exc}]", file=sys.stderr)
            return None
        if not resp.ok:
            sys.stderr.write(
                f"\n[opencode error ({resp.mode}): {resp.error}]\n"
            )
            if resp.raw_stderr:
                sys.stderr.write(
                    f"[stderr tail]: {resp.raw_stderr[-400:]}\n"
                )
            return None
        return resp.text

    def _read_candidate(self, turn_num: int, remaining: int) -> Optional[str]:
        """Read multi-line candidate input. Returns None to end the interview."""
        prompt = (
            f"\n[Turn {turn_num}/{self.rubric.max_turns} | {remaining} left] "
            f"Your answer (type END alone to finish >>> "
        )
        print(prompt, end="", flush=True)
        try:
            first = input()
        except (EOFError, KeyboardInterrupt):
            return None
        text = first

        # Multi-line: keep reading until blank line or END token.
        while True:
            try:
                line = input("... ")
            except (EOFError, KeyboardInterrupt):
                break
            if line.strip() == "":
                break
            text += "\n" + line

        stripped = text.strip()
        if not stripped:
            return self._read_candidate(turn_num, remaining)
        if stripped.lower() in END_TOKENS:
            return None
        return stripped

    def _print_interviewer(self, text: str) -> None:
        print("\n" + "-" * 70)
        print("Alex (Interviewer):")
        print("-" * 70)
        print(text)
        print("-" * 70)
