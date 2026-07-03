# AI System Design Interviewer

A mock system design interviewer that uses AI as its brain. Conducts realistic,
45-minute FAANG-style interviews with Socratic follow-ups, then scores you against
a structured rubric based on [Hello Interview](https://www.hellointerview.com/learn/system-design/in-a-hurry/delivery)'s
delivery framework.

## Architecture

```
config/
  persona.md              # "Alex" — the interviewer's system prompt (Hello Interview aligned)
  questions.yaml          # 19 questions across 5 categories, organized by difficulty
  rubric.yaml             # 4 weighted scoring dimensions (Hello Interview themes)

src/lib/interview/
  persona.ts              # System prompt builder (Delivery Framework + 4 rubric themes)
  questions.ts            # Question bank (TS inline for browser + YAML source of truth)
  rubric.ts               # Scoring rubric + JSON evaluation parser
  types.ts                # Shared types (Question, Evaluation, ChatMessage, etc.)
  backend.ts              # AI backend abstraction (opencode / mimo)
  store.ts                # In-memory session store
  opencode.ts / mimo.ts   # Backend adapters

src/app/api/interview/
  start/route.ts          # POST — start interview with a question
  turn/route.ts           # POST — send candidate message, get interviewer reply
  end/route.ts            # POST — trigger evaluation, get scorecard
  list/route.ts           # GET  — list all questions
  health/route.ts         # GET  — check backend availability
```

## Setup

```bash
# 1. Install AI backend (opencode or mimo)
npm install -g opencode-ai

# 2. Authenticate with your provider
opencode auth login
#   (or set API keys: export ANTHROPIC_API_KEY=sk-... etc.)

# 3. Install dependencies
npm install

# 4. Start dev server
npm run dev
```

## Usage

Open `http://localhost:3000` in your browser.

### Question Selection

Questions are organized by **difficulty tier** following Hello Interview's structure:

| Tier    | Focus | Examples |
|---------|-------|----------|
| Easy    | Clear requirements, basic architecture, straightforward trade-offs | URL Shortener, Pastebin, Local Delivery |
| Medium  | Multiple interacting components, some depth on trade-offs | Chat System, Notification System, Ticket Booking, Web Crawler, Rate Limiter |
| Hard    | Complex multi-component systems, deep scaling, senior/staff-level | Twitter, YouTube, Uber, Google Drive, Search Engine, LLM Platform |

### Categories

| Category   | Color | Description |
|------------|-------|-------------|
| classic    | Blue  | Foundational system design problems |
| real-time  | Purple | Systems requiring low-latency, real-time communication |
| storage    | Amber | File storage, media, and content delivery |
| scale-heavy | Red | Systems that push the limits of scale and distribution |
| modern     | Green | AI/ML-powered and contemporary systems |

### During the Interview

- The interviewer (Alex) opens with the problem and invites you to clarify requirements
- Draw your architecture on the shared whiteboard (Excalidraw)
- Type your responses in the chat — Alex will probe your decisions
- Type **`END`** (or `done`, `quit`, `exit`) to finish and trigger evaluation
- The interview auto-ends after **14 turns** (configurable in `rubric.yaml`)

### Interview Flow (Hello Interview Delivery Framework)

The interviewer guides you through these phases naturally:

1. **Requirements** (~5 min) — Functional + non-functional requirements, scale
2. **Core Entities** (~2 min) — Key nouns/resources
3. **API Design** (~5 min) — Endpoints, request/response shapes
4. **High-Level Design** (~10-15 min) — Box-and-arrow architecture
5. **Deep Dives** (~10 min) — Scaling, bottlenecks, failure modes, trade-offs

## Scoring Rubric (4 Themes)

Aligned with Hello Interview's assessment framework:

| Theme | Weight | What It Measures |
|-------|--------|------------------|
| Problem Navigation | 30% | Exploring ambiguity, prioritizing, recovering when stuck |
| Solution Design | 30% | Architecture coherence, component justification, data flow |
| Technical Excellence | 25% | Technology knowledge, scaling depth, trade-off reasoning |
| Communication & Collaboration | 15% | Structure, clarity, driving the interview, handling pushback |

Verdict thresholds: reject ≤3.9, borderline ≤5.9, pass ≤7.9, strong ≤9.4, hire ≤10.

### Level Expectations

- **Mid-level**: Should cover basics — clear requirements, reasonable architecture, basic API/data model. May need prompting for deep dives.
- **Senior**: Should quickly work through basics and demonstrate depth in scaling, failure modes, and trade-offs. Should lead deep dives proactively.

## Customization

- **Change the interviewer's personality** → edit `config/persona.md`
- **Add your own questions** → append to `config/questions.yaml` or `src/lib/interview/questions.ts`
- **Tweak scoring weights** → edit `config/rubric.yaml`
- **Change interview length** → `session.max_turns` in `rubric.yaml`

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
