#!/usr/bin/env python3
"""
interviewer.py
==============
AI System Design Interviewer — uses opencode CLI as the interviewer brain.

Quick start
-----------
    # 0. Make sure opencode is installed and configured:
    opencode auth login

    # 1. Verify the environment:
    python interviewer.py check

    # 2. List available questions:
    python interviewer.py list

    # 3. Start a random interview:
    python interviewer.py start --random

    # 4. Start a specific question:
    python interviewer.py start --id url-shortener

    # 5. Start a random question from a category:
    python interviewer.py start --category modern

    # 6. Use a specific model:
    python interviewer.py start --random --model anthropic/claude-3-5-sonnet

Session controls
----------------
    During the interview, type your answers and end with a blank line.
    Type `END` (or `done` / `quit`) alone to finish early and trigger
    evaluation.

Transcripts are saved to: /home/z/my-project/download/sessions/
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

# Make sibling modules importable when run as a script.
SCRIPT_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(SCRIPT_DIR))

from oopencode_adapter import OpenCodeAdapter
from questions import QuestionBank
from rubric import Rubric
from session import InterviewSession

# --------------------------------------------------------------------
# Paths
# --------------------------------------------------------------------
PROJECT_ROOT = Path("/home/z/my-project")
CONFIG_DIR = PROJECT_ROOT / "config"
QUESTIONS_PATH = CONFIG_DIR / "questions.yaml"
RUBRIC_PATH = CONFIG_DIR / "rubric.yaml"
PERSONA_PATH = CONFIG_DIR / "persona.md"


# --------------------------------------------------------------------
# Commands
# --------------------------------------------------------------------
def cmd_check(args: argparse.Namespace) -> int:
    """Verify opencode is installed and reachable."""
    ok, msg = OpenCodeAdapter.check_available()
    status = "OK" if ok else "FAIL"
    print(f"[{status}] opencode: {msg}")

    # Check config files.
    for label, p in [("questions", QUESTIONS_PATH),
                     ("rubric", RUBRIC_PATH),
                     ("persona", PERSONA_PATH)]:
        if p.exists():
            print(f"[OK]   {label}: {p}")
        else:
            print(f"[FAIL] {label}: {p} missing")
            ok = False

    # Check YAML loads.
    try:
        QuestionBank(QUESTIONS_PATH)
        print(f"[OK]   questions.yaml parses")
    except Exception as e:
        print(f"[FAIL] questions.yaml: {e}")
        ok = False
    try:
        Rubric(RUBRIC_PATH)
        print(f"[OK]   rubric.yaml parses")
    except Exception as e:
        print(f"[FAIL] rubric.yaml: {e}")
        ok = False

    # Check PyYAML is available.
    try:
        import yaml  # noqa: F401
        print(f"[OK]   PyYAML available")
    except ImportError:
        print(f"[FAIL] PyYAML not installed — run: pip install pyyaml")
        ok = False

    if ok:
        print("\nAll checks passed. Ready to interview.")
    else:
        print("\nSome checks failed. Fix the issues above.", file=sys.stderr)
    return 0 if ok else 1


def cmd_list(args: argparse.Namespace) -> int:
    """List available questions, optionally filtered by category."""
    bank = QuestionBank(QUESTIONS_PATH)
    cats = bank.categories()
    print(f"\nSystem Design Interview — Question Bank")
    print(f"  Total: {len(bank.all())} questions across {len(cats)} categories\n")

    target_cat = args.category.lower() if args.category else None
    for cat in cats:
        if target_cat and cat != target_cat:
            continue
        qs = bank.by_category(cat)
        print(f"  [{cat}]  ({len(qs)} questions)")
        for q in qs:
            print(f"      {q.display()}")
        print()

    print("Start with:  python interviewer.py start --id <id>")
    print("         or:  python interviewer.py start --random")
    return 0


def cmd_start(args: argparse.Namespace) -> int:
    """Start an interview session."""
    bank = QuestionBank(QUESTIONS_PATH)
    rubric = Rubric(RUBRIC_PATH)

    # Resolve which question.
    if args.id:
        q = bank.by_id(args.id)
        if q is None:
            print(f"Error: no question with id '{args.id}'", file=sys.stderr)
            print("Run `python interviewer.py list` to see available ids.")
            return 2
    elif args.random:
        q = bank.random(category=args.category, difficulty=args.difficulty)
    elif args.category:
        q = bank.random(category=args.category)
    else:
        # Default to a random question if nothing specified.
        q = bank.random()

    # Build adapter.
    adapter = OpenCodeAdapter(
        model=args.model,
        timeout=args.timeout,
        prefer_json=not args.no_json,
        cwd=str(PROJECT_ROOT),
    )

    # Confirm with the user before launching.
    print(f"\nSelected question:")
    print(f"  Title:    {q.title}")
    print(f"  Category: {q.category}")
    print(f"  Difficulty: {q.difficulty}")
    print(f"  ID:       {q.id}")
    if not args.yes:
        confirm = input("\nStart this interview? [Y/n] ").strip().lower()
        if confirm and confirm not in ("y", "yes"):
            print("Aborted.")
            return 0

    model_label = args.model or "(opencode default)"
    session = InterviewSession(
        adapter=adapter,
        rubric=rubric,
        question=q,
        persona_path=PERSONA_PATH,
        model_label=model_label,
    )

    evaluation = session.run()

    # Print a final summary.
    if evaluation:
        print("\n" + "=" * 70)
        print("  FINAL SCORECARD")
        print("=" * 70)
        print(f"\n  Verdict:  {evaluation.verdict.upper()}")
        print(f"  Overall:  {evaluation.overall}/10")
        print(f"\n  Dimension scores:")
        for dim in rubric.dimensions:
            score = evaluation.scores.get(dim.key, "-")
            print(f"    {dim.name:<28} {score}/10  (weight {dim.weight:.0%})")
        if evaluation.strengths:
            print(f"\n  Strengths:")
            for s in evaluation.strengths:
                print(f"    + {s}")
        if evaluation.weaknesses:
            print(f"\n  Weaknesses:")
            for w in evaluation.weaknesses:
                print(f"    - {w}")
        if evaluation.action_items:
            print(f"\n  Action items:")
            for a in evaluation.action_items:
                print(f"    → {a}")
        print("\n" + "=" * 70)
    return 0


# --------------------------------------------------------------------
# Argparse
# --------------------------------------------------------------------
def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(
        prog="interviewer",
        description="AI System Design Interviewer (powered by opencode CLI)",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=__doc__,
    )
    sub = p.add_subparsers(dest="command", required=True)

    # check
    p_check = sub.add_parser("check", help="Verify opencode + config are ready")
    p_check.set_defaults(func=cmd_check)

    # list
    p_list = sub.add_parser("list", help="List available questions")
    p_list.add_argument("--category", "-c", help="Filter by category")
    p_list.set_defaults(func=cmd_list)

    # start
    p_start = sub.add_parser("start", help="Start an interview session")
    g = p_start.add_mutually_exclusive_group()
    g.add_argument("--id", help="Specific question id (e.g. url-shortener)")
    g.add_argument("--random", action="store_true", help="Pick a random question")
    p_start.add_argument("--category", "-c",
                         help="Category filter (classic|real-time|storage|scale-heavy|modern)")
    p_start.add_argument("--difficulty",
                         help="Difficulty filter (easy|medium|hard)")
    p_start.add_argument("--model", "-m",
                         help="opencode model spec, e.g. anthropic/claude-3-5-sonnet")
    p_start.add_argument("--timeout", type=int, default=180,
                         help="Per-turn timeout in seconds (default: 180)")
    p_start.add_argument("--no-json", action="store_true",
                         help="Disable JSON event parsing; use plain subprocess mode")
    p_start.add_argument("--yes", "-y", action="store_true",
                         help="Skip confirmation prompt")
    p_start.set_defaults(func=cmd_start)

    return p


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    return args.func(args)


if __name__ == "__main__":
    sys.exit(main())
