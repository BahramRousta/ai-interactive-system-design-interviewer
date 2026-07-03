/**
 * interview/questions.ts
 * Loads the system design question bank.
 * Server-side only (reads from filesystem).
 */
import fs from 'fs';
import path from 'path';
import yaml from 'js-yaml';
import type { Question } from './types';

// We ship a TS version of the question bank inline so it works without
// a YAML parser at runtime in the browser. The original questions.yaml
// is still the source of truth — this is a faithful copy.

export const QUESTIONS: Question[] = [
  // ===== CLASSIC =====
  {
    id: 'url-shortener',
    category: 'classic',
    title: 'Design a URL shortener (Bitly)',
    difficulty: 'easy',
    prompt: `Design a URL shortener service like Bitly or TinyURL. Users submit a long URL and get back a short, shareable link. Following the short link should redirect to the original URL. Walk me through your design.`,
    hints: [
      "What's the trade-off between random IDs vs. counter-based IDs?",
      'How do you handle collisions?',
      'Should redirects be 301 or 302? Why does it matter for analytics?',
    ],
    expected_topics: ['base62 encoding', 'ID generation', 'collisions', 'redirect semantics', 'caching', 'analytics'],
  },
  {
    id: 'pastebin',
    category: 'classic',
    title: 'Design Pastebin',
    difficulty: 'easy',
    prompt: `Design a Pastebin-like service where users can paste text, get a unique URL back, and share it. Pastes can be public or private, can expire, and should support syntax highlighting. Walk me through your design.`,
    hints: ['How do you store large pastes efficiently?', 'Deduplication strategy?', 'How do you handle hot pastes?'],
    expected_topics: ['blob storage', 'expiration/TTL', 'access control', 'rate limiting', 'CDN'],
  },
  {
    id: 'twitter',
    category: 'classic',
    title: 'Design Twitter (timeline)',
    difficulty: 'hard',
    prompt: `Design Twitter. Core features: a user can tweet, follow other users, and see a timeline of recent tweets from people they follow. Assume hundreds of millions of users and tens of thousands of QPS. Walk me through your design.`,
    hints: ['Pull vs push for timeline?', 'Celebrity accounts with millions of followers?', 'Fan-out latency?'],
    expected_topics: ['fan-out on write vs read', 'timeline generation', 'celebrity problem', 'sharding', 'cache', 'tweet storage'],
  },
  {
    id: 'news-feed',
    category: 'classic',
    title: 'Design a news feed (Facebook)',
    difficulty: 'hard',
    prompt: `Design a social news feed like Facebook's. Users post content, follow other users/pages, and see a ranked feed of recent posts. Ranking is personalized. Walk me through your design.`,
    hints: ['How do you rank posts at scale?', 'Pull vs push with ranking?', 'User with 5000 friends?'],
    expected_topics: ['fan-out hybrid', 'ranking model', 'feed assembly', 'edge ranking', 'cache hierarchy'],
  },
  {
    id: 'web-crawler',
    category: 'classic',
    title: 'Design a web crawler',
    difficulty: 'medium',
    prompt: `Design a scalable web crawler that fetches billions of pages periodically. It must respect robots.txt, avoid overwhelming target sites, prioritize fresh content, and deduplicate URLs. Walk me through your design.`,
    hints: ['Decide what to crawl next?', 'Avoid same URL twice?', 'Partition work across machines?'],
    expected_topics: ['URL frontier', 'deduplication', 'politeness', 'distributed workers', 'DNS caching', 'freshness'],
  },

  // ===== REAL-TIME =====
  {
    id: 'chat-system',
    category: 'real-time',
    title: 'Design a chat system (WhatsApp/Slack)',
    difficulty: 'medium',
    prompt: `Design a real-time chat system supporting 1:1 and group chats, online presence, delivery receipts (sent/delivered/read), and message history. Assume 50M DAU. Walk me through your design.`,
    hints: ['WebSocket vs long polling vs SSE?', 'User with multiple devices?', 'Message ordering in group chat?'],
    expected_topics: ['WebSocket', 'connection servers', 'presence', 'ordering', 'group fan-out', 'offline storage', 'E2EE'],
  },
  {
    id: 'notification-system',
    category: 'real-time',
    title: 'Design a notification system',
    difficulty: 'medium',
    prompt: `Design a multi-channel notification system (push, email, SMS, in-app). It should support user preferences, rate limiting per user and per channel, templating, and analytics. Walk me through your design.`,
    hints: ['Prevent notification storms?', 'Dedup if same event fires twice?', 'Provider outages?'],
    expected_topics: ['notification queue', 'channel adapters', 'preferences', 'rate limiting', 'templating', 'retry/DLQ', 'analytics'],
  },
  {
    id: 'live-leaderboard',
    category: 'real-time',
    title: 'Design a live leaderboard',
    difficulty: 'medium',
    prompt: `Design a real-time leaderboard for a mobile game with 100M players. Top 10 should update in near-real-time, and any player should query their rank and the players around them. Walk me through your design.`,
    hints: ['Data structure for top-N and per-user rank in O(log n)?', 'Shard a sorted set?', 'Ties?'],
    expected_topics: ['Redis sorted set', 'sharding', 'top-N aggregation', 'around-me query', 'time-windowed', 'cache'],
  },
  {
    id: 'multiplayer-game',
    category: 'real-time',
    title: 'Design a multiplayer game server',
    difficulty: 'hard',
    prompt: `Design the backend for a real-time multiplayer game (100-player battle royale). Players move, shoot, interact in a shared world with low latency. Walk me through your design.`,
    hints: ['Client vs server authoritative?', '100 players sync under 100ms?', 'Interest management?'],
    expected_topics: ['game loop', 'tick rate', 'state sync', 'interest management', 'authoritative server', 'matchmaking', 'regional servers'],
  },

  // ===== STORAGE =====
  {
    id: 'google-drive',
    category: 'storage',
    title: 'Design Google Drive / Dropbox',
    difficulty: 'hard',
    prompt: `Design a cloud file storage service like Google Drive or Dropbox. Users can upload, sync, share, and version files across devices. Assume petabytes of data and millions of users. Walk me through your design.`,
    hints: ['Large files (multi-GB)?', 'Sync protocol — detect changes efficiently?', 'Conflicts when two devices edit same file?'],
    expected_topics: ['chunking', 'object storage + metadata DB', 'sync protocol', 'conflict resolution', 'versioning', 'sharing', 'CDN'],
  },
  {
    id: 'photo-sharing',
    category: 'storage',
    title: 'Design a photo-sharing app (Instagram)',
    difficulty: 'medium',
    prompt: `Design a photo-sharing service like Instagram. Users upload photos, follow others, see a feed, and can like/comment. Assume 100M+ photos uploaded per day. Walk me through your design.`,
    hints: ['Image processing (thumbnails, multiple sizes)?', 'Storage strategy — hot vs cold?', 'Serve photos with low latency globally?'],
    expected_topics: ['object storage + CDN', 'image processing pipeline', 'feed generation', 'metadata DB', 'likes/comments at scale', 'hot content caching'],
  },
  {
    id: 'video-streaming',
    category: 'storage',
    title: 'Design a video streaming service (Netflix/YouTube)',
    difficulty: 'hard',
    prompt: `Design a video streaming service like Netflix or YouTube. Users browse a catalog, click play, and stream video with adaptive bitrate. Assume 200M+ hours watched per day. Walk me through your design.`,
    hints: ['Adaptive bitrate (DASH/HLS)?', 'CDN edges and caching?', 'Transcode one video into many resolutions?'],
    expected_topics: ['transcoding pipeline', 'CDN architecture', 'adaptive bitrate', 'catalog service', 'recommendation', 'DRM', 'ingestion'],
  },

  // ===== SCALE-HEAVY =====
  {
    id: 'search-engine',
    category: 'scale-heavy',
    title: 'Design a web search engine',
    difficulty: 'hard',
    prompt: `Design a web search engine. It indexes tens of billions of pages and answers queries in under 200ms at thousands of QPS. Walk me through your design.`,
    hints: ['Inverted index at scale?', 'Shard by term or document?', 'Updates without rebuilding index?'],
    expected_topics: ['inverted index', 'sharding', 'ranking', 'query planning', 'caching', 'incremental updates', 'fault tolerance'],
  },
  {
    id: 'distributed-cache',
    category: 'scale-heavy',
    title: 'Design a distributed cache (Redis cluster)',
    difficulty: 'medium',
    prompt: `Design a distributed in-memory cache that scales horizontally, survives node failures without losing too much data, and supports consistent hashing for partitioning. Walk me through your design.`,
    hints: ['Consistent hashing — virtual nodes?', 'Replication — sync or async?', 'Hot key?'],
    expected_topics: ['consistent hashing', 'virtual nodes', 'replication', 'eviction', 'client routing', 'hot-key mitigation', 'failure detection'],
  },
  {
    id: 'rate-limiter',
    category: 'scale-heavy',
    title: 'Design a distributed rate limiter',
    difficulty: 'medium',
    prompt: `Design a distributed rate limiter that enforces per-user API quotas across a fleet of API servers. Support fixed window, sliding window, and token bucket policies. Walk me through your design.`,
    hints: ['Limiter at gateway or each service?', 'Avoid distributed counter bottleneck?', 'Redis down?'],
    expected_topics: ['token bucket', 'leaky bucket', 'sliding window', 'shared counter store', 'atomic ops', 'hybrid local+remote', 'failure modes'],
  },
  {
    id: 'ticket-booking',
    category: 'scale-heavy',
    title: 'Design a ticket booking system (BookMyShow)',
    difficulty: 'hard',
    prompt: `Design a ticket booking system for movies and events. Users browse shows, pick seats, hold them temporarily, and confirm payment. Assume a blockbuster release generates 100K concurrent users for the same show. Walk me through your design.`,
    hints: ['Prevent two users booking same seat?', 'Hold-and-expire strategy?', 'Thundering herd at showtime?'],
    expected_topics: ['seat locking', 'hold & expire', 'concurrency control', 'virtual queue', 'payment idempotency', 'eventual consistency'],
  },

  // ===== MODERN =====
  {
    id: 'llm-chatbot-platform',
    category: 'modern',
    title: 'Design an LLM chatbot platform (ChatGPT-like)',
    difficulty: 'hard',
    prompt: `Design the backend for an LLM-powered chatbot platform serving 10M+ users. Features: multi-turn conversations, streaming responses, conversation history, model routing (cheap first, escalate), token-based usage limits. Walk me through your design.`,
    hints: ['Stream tokens with backpressure?', 'Store history — every token or just messages?', 'Per-user token quotas across stateless fleet?'],
    expected_topics: ['streaming protocol', 'model serving', 'conversation storage', 'token metering', 'model routing', 'safety layer', 'cost controls'],
  },
  {
    id: 'rag-system',
    category: 'modern',
    title: 'Design a RAG (retrieval-augmented generation) system',
    difficulty: 'medium',
    prompt: `Design a RAG system that lets users chat with their own document corpus (PDFs, wikis, code). The system must ingest documents, chunk and embed them, retrieve relevant chunks at query time, and synthesize an answer with citations. Walk me through your design.`,
    hints: ['Chunk a 200-page PDF intelligently?', 'Hybrid search — when does BM25 beat embeddings?', 'Keep index fresh when docs change?'],
    expected_topics: ['ingestion pipeline', 'vector DB', 'hybrid search', 're-ranking', 'citation tracking', 'incremental updates', 'chunking strategy'],
  },
  {
    id: 'vector-db',
    category: 'modern',
    title: 'Design a vector database (Pinecone/Weaviate)',
    difficulty: 'hard',
    prompt: `Design a vector database that supports ANN search over billions of high-dimensional vectors with sub-100ms p99 latency. Support filtering by metadata, upserts, and deletion. Walk me through your design.`,
    hints: ['HNSW vs IVF?', 'Shard a graph-based index across nodes?', 'Deletions without rebuilding graph?'],
    expected_topics: ['ANN algorithms', 'sharding', 'metadata filtering', 'distributed query fan-out', 'upsert/delete', 'replication', 'quantization'],
  },
  {
    id: 'agent-orchestration',
    category: 'modern',
    title: 'Design an AI agent orchestration platform',
    difficulty: 'hard',
    prompt: `Design a platform that runs autonomous AI agents — long-running workflows that call tools, browse the web, write code, and coordinate with each other. Features: tool sandboxing, agent memory, human-in-the-loop checkpoints, durable execution. Walk me through your design.`,
    hints: ['Resumable after crash?', 'Sandbox for untrusted tools?', 'Agents share state without races?'],
    expected_topics: ['durable execution', 'tool sandboxing', 'agent memory', 'human-in-the-loop', 'multi-agent coordination', 'token budgeting', 'observability'],
  },
];

export function listQuestions(): Question[] {
  return QUESTIONS;
}

export function getQuestion(id: string): Question | undefined {
  return QUESTIONS.find((q) => q.id === id);
}

export function listCategories(): string[] {
  return Array.from(new Set(QUESTIONS.map((q) => q.category))).sort();
}
