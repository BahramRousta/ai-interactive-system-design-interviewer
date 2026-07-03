"""
transcript.py
=============
Writes the interview transcript as a timestamped Markdown file under
download/sessions/.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime
from pathlib import Path
from typing import Optional


@dataclass
class Turn:
    role: str  # "interviewer" | "candidate"
    content: str
    timestamp: str = field(default_factory=lambda: datetime.now().isoformat(timespec="seconds"))


@dataclass
class Transcript:
    question_id: str
    question_title: str
    question_category: str
    question_prompt: str
    turns: list[Turn] = field(default_factory=list)
    evaluation_text: str = ""
    model: str = ""
    session_dir: Path = Path("/home/z/my-project/download/sessions")

    def add(self, role: str, content: str) -> None:
        self.turns.append(Turn(role=role, content=content))

    def candidate_turns(self) -> int:
        return sum(1 for t in self.turns if t.role == "candidate")

    def save(self) -> Path:
        """Write the transcript to disk and return the path."""
        self.session_dir.mkdir(parents=True, exist_ok=True)
        ts = datetime.now().strftime("%Y%m%d_%H%M%S")
        slug = self.question_id.replace(" ", "-").lower()
        filename = f"{ts}__{slug}.md"
        path = self.session_dir / filename
        path.write_text(self._render(), encoding="utf-8")
        return path

    # ------------------------------------------------------------------
    def _render(self) -> str:
        lines: list[str] = []
        lines.append(f"# System Design Interview — {self.question_title}")
        lines.append("")
        lines.append(f"- **Question ID:** `{self.question_id}`")
        lines.append(f"- **Category:** {self.question_category}")
        lines.append(f"- **Date:** {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
        if self.model:
            lines.append(f"- **Model:** `{self.model}`")
        lines.append(f"- **Candidate turns:** {self.candidate_turns()}")
        lines.append("")
        lines.append("## Prompt")
        lines.append("")
        lines.append("```")
        lines.append(self.question_prompt.strip())
        lines.append("```")
        lines.append("")
        lines.append("## Transcript")
        lines.append("")
        for i, turn in enumerate(self.turns, 1):
            label = "Interviewer" if turn.role == "interviewer" else "Candidate"
            icon = "Q" if turn.role == "interviewer" else "A"
            lines.append(f"### Turn {i} — {label}")
            lines.append("")
            lines.append(f"> _{turn.timestamp}_")
            lines.append("")
            lines.append(f"**{icon}:** {turn.content}")
            lines.append("")
            lines.append("---")
            lines.append("")
        if self.evaluation_text:
            lines.append("## Evaluation")
            lines.append("")
            lines.append(self.evaluation_text.strip())
            lines.append("")
        return "\n".join(lines)
