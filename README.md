# AI System Design Interviewer

A local, CLI-based mock system design interviewer that uses the **opencode** CLI
(formerly `oopencode`) as its AI brain. Conducts realistic, 45-minute FAANG-style
interviews with Socratic follow-ups, then scores you against a structured rubric
and saves a Markdown transcript.

## Architecture

```
scripts/
  interviewer.py          # CLI entry point (argparse)
  session.py              # Interview flow orchestration
  oopencode_adapter.py    # Talks to `opencode run` CLI (JSON + text fallback)
  questions.py            # Loads question bank from YAML
  rubric.py               # Loads rubric, parses AI evaluation JSON
  transcript.py           # Writes timestamped Markdown transcript

config/
  persona.md              # "Alex" — the interviewer's system prompt
  questions.yaml          # 20 questions across 5 categories
  rubric.yaml             # 7 weighted scoring dimensions (0-10)

download/sessions/        # Saved Markdown transcripts
```

## Setup

```bash
# 1. Install opencode CLI (the AI backend)
npm install -g opencode-ai

# 2. Authenticate opencode with your provider
opencode auth login
#   (or set API keys: export ANTHROPIC_API_KEY=sk-... etc.)

# 3. Install Python deps
pip install -r requirements.txt

# 4. Verify everything is wired up
python scripts/interviewer.py check
```

## Usage

### List available questions
```bash
python scripts/interviewer.py list
python scripts/interviewer.py list --category modern
```

### Start an interview
```bash
# Random question
python scripts/interviewer.py start --random

# Specific question by ID
python scripts/interviewer.py start --id url-shortener

# Random question from a category
python scripts/interviewer.py start --category real-time

# Pick a model explicitly
python scripts/interviewer.py start --random --model anthropic/claude-3-5-sonnet

# Skip the confirmation prompt
python scripts/interviewer.py start --random -y
```

### During the interview
- Type your answer. Press **Enter on an empty line** to submit a turn.
- Continue the dialogue — the interviewer (Alex) will probe your design decisions.
- Type **`END`** alone (or `done`, `quit`, `exit`) on its own line to finish early
  and trigger evaluation.
- The interview auto-ends after **14 turns** (configurable in `rubric.yaml`).

### After the interview
- The interviewer emits a JSON evaluation block.
- You see a final scorecard: overall score, per-dimension scores, verdict
  (`reject` / `borderline` / `pass` / `strong` / `hire`), strengths, weaknesses,
  and action items.
- A full Markdown transcript is saved to `download/sessions/`.

## Question Bank (20 questions across 5 categories)

| Category    | Questions |
|-------------|-----------|
| classic     | URL shortener, Pastebin, Twitter, News feed, Web crawler |
| real-time   | Chat system, Notification system, Live leaderboard, Multiplayer game |
| storage     | Google Drive, Photo sharing (Instagram), Video streaming (Netflix) |
| scale-heavy | Search engine, Distributed cache, Rate limiter, Ticket booking |
| modern      | LLM chatbot platform, RAG system, Vector DB, Agent orchestration |

## Scoring Rubric

Seven weighted dimensions (see `config/rubric.yaml`):

| Dimension                     | Weight |
|-------------------------------|--------|
| Requirements clarification    | 10%    |
| Capacity estimation           | 10%    |
| High-level design             | 20%    |
| API design                    | 10%    |
| Data model & storage          | 15%    |
| Scalability & deep dive       | 20%    |
| Communication                 | 15%    |

Verdict thresholds: reject ≤3.9, borderline ≤5.9, pass ≤7.9, strong ≤9.4, hire ≤10.

## Customization

- **Change the interviewer's personality** → edit `config/persona.md`
- **Add your own questions** → append to `config/questions.yaml`
- **Tweak scoring weights** → edit `config/rubric.yaml`
- **Change interview length** → `session.max_turns` in `rubric.yaml`

## How opencode Integration Works

The adapter (`oopencode_adapter.py`) auto-detects the best mode:

1. **JSON mode (preferred)** — calls `opencode run --format json "<message>"`,
   parses the newline-delimited JSON event stream to extract the assistant
   message and session id. Session id is reused with `--session <id> --continue`
   so the persona prompt (sent on turn 1) carries through the whole interview.
2. **Text mode (fallback)** — if JSON parsing fails or `--no-json` is passed,
   falls back to plain `opencode run` and scrapes the session id from stdout.

Use `--no-json` if your opencode version doesn't support `--format json`.

## Troubleshooting

| Symptom | Fix |
|---------|-----|
| `opencode not found` | `npm install -g opencode-ai` |
| Empty AI responses | `opencode auth login` to configure a provider |
| JSON parse errors | Pass `--no-json` to use text mode |
| Slow responses | Increase `--timeout 300` |
| Wrong model | `opencode models` to list; pass `--model provider/model` |

## License

MIT — use it, fork it, extend it.
