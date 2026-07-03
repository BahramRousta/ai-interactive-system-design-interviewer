"""
questions.py
============
Loads and queries the system design question bank (config/questions.yaml).
"""

from __future__ import annotations

import random
from dataclasses import dataclass
from pathlib import Path
from typing import Optional

import yaml


@dataclass
class Question:
    id: str
    category: str
    title: str
    difficulty: str
    prompt: str
    hints: list[str]
    expected_topics: list[str]

    def display(self) -> str:
        """Short one-line display for listing."""
        return f"[{self.category:>11}] [{self.difficulty:>6}] {self.title}  ({self.id})"


class QuestionBank:
    def __init__(self, path: Path | str):
        self.path = Path(path)
        self.questions: list[Question] = []
        self._load()

    def _load(self) -> None:
        with open(self.path, "r", encoding="utf-8") as f:
            data = yaml.safe_load(f)
        for q in data.get("questions", []):
            self.questions.append(Question(
                id=q["id"],
                category=q["category"],
                title=q["title"],
                difficulty=q["difficulty"],
                prompt=q["prompt"].strip(),
                hints=q.get("hints", []),
                expected_topics=q.get("expected_topics", []),
            ))

    # ------------------------------------------------------------------
    def all(self) -> list[Question]:
        return list(self.questions)

    def categories(self) -> list[str]:
        return sorted({q.category for q in self.questions})

    def by_id(self, qid: str) -> Optional[Question]:
        for q in self.questions:
            if q.id == qid:
                return q
        return None

    def by_category(self, category: str) -> list[Question]:
        cat = category.lower()
        return [q for q in self.questions if q.category.lower() == cat]

    def random(self, category: Optional[str] = None,
               difficulty: Optional[str] = None) -> Question:
        pool = self.questions
        if category:
            pool = self.by_category(category)
        if difficulty:
            pool = [q for q in pool if q.difficulty == difficulty]
        if not pool:
            raise ValueError(
                f"No questions match category={category} difficulty={difficulty}"
            )
        return random.choice(pool)
