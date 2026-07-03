"""
rubric.py
=========
Loads the scoring rubric (config/rubric.yaml) and parses the JSON
evaluation block that the AI interviewer emits at the end of a session.
"""

from __future__ import annotations

import json
import re
from dataclasses import dataclass
from pathlib import Path
from typing import Optional

import yaml


@dataclass
class Dimension:
    key: str
    name: str
    weight: float
    description: str
    score_guide: dict[int, str]


@dataclass
class Evaluation:
    scores: dict[str, float]
    overall: float
    verdict: str
    strengths: list[str]
    weaknesses: list[str]
    action_items: list[str]
    raw: dict

    def weighted_overall(self, rubric: "Rubric") -> float:
        total = 0.0
        weight_sum = 0.0
        for dim in rubric.dimensions:
            s = self.scores.get(dim.key)
            if s is None:
                continue
            total += s * dim.weight
            weight_sum += dim.weight
        return round(total / weight_sum, 2) if weight_sum else 0.0


class Rubric:
    def __init__(self, path: Path | str):
        self.path = Path(path)
        self.dimensions: list[Dimension] = []
        self.verdicts: list[dict] = []
        self.session_cfg: dict = {}
        self._load()

    def _load(self) -> None:
        with open(self.path, "r", encoding="utf-8") as f:
            data = yaml.safe_load(f)
        for d in data.get("dimensions", []):
            self.dimensions.append(Dimension(
                key=d["key"],
                name=d["name"],
                weight=float(d["weight"]),
                description=d.get("description", ""),
                score_guide={int(k): v for k, v in d.get("score_guide", {}).items()},
            ))
        self.verdicts = data.get("verdicts", [])
        self.session_cfg = data.get("session", {})

    # ------------------------------------------------------------------
    def verdict_for(self, overall: float) -> str:
        for v in self.verdicts:
            if overall <= float(v["max"]):
                return v["label"]
        return "hire"

    @property
    def max_turns(self) -> int:
        return int(self.session_cfg.get("max_turns", 14))

    @property
    def min_turns_for_eval(self) -> int:
        return int(self.session_cfg.get("min_turns_for_eval", 6))

    # ------------------------------------------------------------------
    @staticmethod
    def parse_evaluation(text: str) -> Optional[Evaluation]:
        """
        Extract the JSON evaluation block from the interviewer's final
        response. Tolerates surrounding prose / fences.
        """
        # Try fenced ```json ... ``` first.
        m = re.search(r"```(?:json)?\s*(\{.*?\})\s*```", text, re.DOTALL)
        if m:
            candidate = m.group(1)
        else:
            # Fall back to the largest {...} block in the text.
            m2 = re.search(r"\{.*\}", text, re.DOTALL)
            if not m2:
                return None
            candidate = m2.group(0)

        try:
            data = json.loads(candidate)
        except json.JSONDecodeError:
            # Last resort: try to repair trailing commas / smart quotes.
            repaired = candidate.replace("，", ",").replace("“", '"').replace("”", '"')
            try:
                data = json.loads(repaired)
            except json.JSONDecodeError:
                return None

        scores = {k: float(v) for k, v in data.get("scores", {}).items()}
        return Evaluation(
            scores=scores,
            overall=float(data.get("overall", 0.0)),
            verdict=data.get("verdict", ""),
            strengths=data.get("strengths", []),
            weaknesses=data.get("weaknesses", []),
            action_items=data.get("action_items", []),
            raw=data,
        )
