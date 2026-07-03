/**
 * interview/questions.ts
 * Loads the system design question bank (Hello Interview aligned).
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
  // =====================================================================
  // EASY — Good for mid-level candidates or warm-up questions.
  // =====================================================================

  {
    id: 'url-shortener',
    category: 'classic',
    title: 'Design a URL shortener (Bitly)',
    difficulty: 'easy',
    prompt: `Design a URL shortener like Bitly or TinyURL.

Functional requirements:
- Users can submit a long URL and receive a short, unique link
- Following the short link redirects to the original URL
- Basic analytics (click count, referrer)

Non-functional requirements:
- Low latency redirect (< 100ms)
- High availability
- Scale: 100M URLs created per day, 10:1 read-to-write ratio

Walk me through your design, starting with requirements clarification.`,
    hints: [
      "What's the trade-off between random IDs vs counter-based IDs?",
      'How do you handle collisions?',
      'Should redirects be 301 or 302? Why does it matter for analytics?',
      'What happens when a small set of URLs becomes extremely hot?',
    ],
    expected_topics: ['base62 encoding', 'ID generation', 'collisions', 'redirect semantics', 'caching', 'analytics'],
  },
  {
    id: 'pastebin',
    category: 'classic',
    title: 'Design Pastebin',
    difficulty: 'easy',
    prompt: `Design a Pastebin-like service.

Functional requirements:
- Users can paste text and receive a unique shareable URL
- Pastes can be public or private
- Pastes can have expiration (TTL)
- Support syntax highlighting

Non-functional requirements:
- Low latency reads
- Scale: 10M pastes created per day, 5:1 read-to-write ratio
- Pastes up to 10MB

Walk me through your design, starting with requirements clarification.`,
    hints: ['How do you store large pastes — database row or blob storage?', 'How do you expire old pastes efficiently?', 'How do you protect the service from abuse or very large pastes?'],
    expected_topics: ['blob storage', 'expiration/TTL', 'access control', 'rate limiting', 'CDN'],
  },
  {
    id: 'local-delivery',
    category: 'classic',
    title: 'Design a local delivery service (Gopuff)',
    difficulty: 'easy',
    prompt: `Design a local delivery service that delivers groceries/convenience items within 30 minutes.

Functional requirements:
- Users can browse products by store/warehouse
- Users can place orders and track delivery status
- Users can see estimated delivery time

Non-functional requirements:
- Low latency for product search and order placement
- High availability during peak hours
- Scale: 100K daily active users, 10K orders per hour at peak

Walk me through your design, starting with requirements clarification.`,
    hints: ['How do you match orders to nearby warehouses?', 'How do you handle real-time inventory updates?', 'How do you optimize delivery routing?'],
    expected_topics: ['inventory management', 'order pipeline', 'real-time tracking', 'geospatial queries', 'payment processing'],
  },

  // =====================================================================
  // MEDIUM — Standard FAANG difficulty.
  // =====================================================================

  {
    id: 'chat-system',
    category: 'real-time',
    title: 'Design a chat system (WhatsApp/Slack)',
    difficulty: 'medium',
    prompt: `Design a real-time chat system.

Functional requirements:
- 1:1 and group messaging
- Online presence indicators
- Message delivery receipts (sent/delivered/read)
- Message history and search

Non-functional requirements:
- Low latency message delivery (< 200ms)
- High availability (prioritize availability over consistency)
- Scale: 50M DAU, 10B messages per day
- Support multiple devices per user

Walk me through your design, starting with requirements clarification.`,
    hints: ['WebSocket vs long polling vs SSE?', 'How do you keep messages ordered in group chat?', 'What happens when the same user is online on three devices?', 'How do you handle offline messages?'],
    expected_topics: ['WebSocket', 'connection servers', 'presence', 'ordering', 'group fan-out', 'offline storage', 'E2EE'],
  },
  {
    id: 'notification-system',
    category: 'real-time',
    title: 'Design a notification system',
    difficulty: 'medium',
    prompt: `Design a multi-channel notification platform.

Functional requirements:
- Support push, email, SMS, and in-app notifications
- User preference management (opt-in/out per channel)
- Templating system for notification content
- Basic delivery analytics

Non-functional requirements:
- At-least-once delivery guarantee
- Rate limiting per user and per channel
- Scale: 10M notifications per day
- Handle provider outages gracefully

Walk me through your design, starting with requirements clarification.`,
    hints: ['Prevent notification storms?', 'Dedup if same event fires twice?', 'Provider outages?'],
    expected_topics: ['notification queue', 'channel adapters', 'preferences', 'rate limiting', 'templating', 'retry/DLQ', 'analytics'],
  },
  {
    id: 'ticket-booking',
    category: 'scale-heavy',
    title: 'Design a ticket booking system (Ticketmaster)',
    difficulty: 'medium',
    prompt: `Design a ticket booking system for high-demand events.

Functional requirements:
- Users browse shows and view available seats
- Users can hold seats temporarily during checkout
- Users complete payment to confirm booking
- Users can view their booking history

Non-functional requirements:
- Prevent double-booking (strong consistency for seat reservation)
- Handle flash sales with 100K+ concurrent users
- Low latency seat availability check
- Payment must be idempotent

Walk me through your design, starting with requirements clarification.`,
    hints: ['Prevent two users booking same seat?', 'Hold-and-expire strategy?', 'Thundering herd at showtime?'],
    expected_topics: ['seat locking', 'hold & expire', 'concurrency control', 'virtual queue', 'payment idempotency', 'eventual consistency'],
  },
  {
    id: 'web-crawler',
    category: 'classic',
    title: 'Design a web crawler',
    difficulty: 'medium',
    prompt: `Design a distributed web crawler.

Functional requirements:
- Crawl billions of pages periodically
- Respect robots.txt and rate limits per host
- Prioritize fresh content
- Deduplicate URLs across workers

Non-functional requirements:
- Handle 1B+ pages per crawl cycle
- Politeness: max 1 request per second per domain
- Fault tolerant: recover from worker crashes
- Incremental: don't re-crawl unchanged pages

Walk me through your design, starting with requirements clarification.`,
    hints: ['Decide what to crawl next?', 'Avoid same URL twice?', 'Partition work across machines?', 'How do you detect page changes without full re-fetch?'],
    expected_topics: ['URL frontier', 'deduplication', 'politeness', 'distributed workers', 'DNS caching', 'freshness'],
  },
  {
    id: 'rate-limiter',
    category: 'scale-heavy',
    title: 'Design a distributed rate limiter',
    difficulty: 'medium',
    prompt: `Design a distributed rate limiter for an API platform.

Functional requirements:
- Enforce per-user or per-API-key quotas
- Support multiple policies: fixed window, sliding window, token bucket
- Return clear rate-limit headers (remaining, reset time)

Non-functional requirements:
- Sub-millisecond decision latency
- Consistent enforcement across all API servers
- Tolerate backing store failures gracefully
- Scale: 100K requests per second

Walk me through your design, starting with requirements clarification.`,
    hints: ['Limiter at gateway or each service?', 'Avoid distributed counter bottleneck?', 'Redis down?'],
    expected_topics: ['token bucket', 'leaky bucket', 'sliding window', 'shared counter store', 'atomic ops', 'hybrid local+remote', 'failure modes'],
  },

  // =====================================================================
  // HARD — Senior/staff-level questions.
  // =====================================================================

  {
    id: 'twitter',
    category: 'classic',
    title: 'Design Twitter (timeline)',
    difficulty: 'hard',
    prompt: `Design Twitter's core timeline system.

Functional requirements:
- Users can post tweets (text, images)
- Users can follow other users
- Users see a home timeline of recent tweets from people they follow
- Users can like, retweet, and reply

Non-functional requirements:
- Low latency feed rendering (< 200ms)
- High availability (prioritize availability over consistency)
- Scale: 300M+ DAU, 500K tweets per second
- Handle celebrity accounts with 100M+ followers

Walk me through your design, starting with requirements clarification.`,
    hints: ['Pull vs push for timeline?', 'Celebrity accounts with millions of followers?', 'Fan-out latency?', 'What is the read/write ratio?'],
    expected_topics: ['fan-out on write vs read', 'timeline generation', 'celebrity problem', 'sharding', 'cache', 'tweet storage'],
  },
  {
    id: 'news-feed',
    category: 'classic',
    title: 'Design a news feed (Facebook)',
    difficulty: 'hard',
    prompt: `Design a social news feed like Facebook's.

Functional requirements:
- Users post content (text, images, videos)
- Users follow people or pages
- Users see a ranked feed (not just reverse chronological)
- Users can interact (like, comment, share)

Non-functional requirements:
- Feed should load in < 500ms
- Scale: 2B+ monthly active users
- Ranking must be personalized per user
- Handle users with 5000+ friends

Walk me through your design, starting with requirements clarification.`,
    hints: ['How do you rank posts at scale?', 'Pull vs push with ranking?', 'User with 5000 friends?'],
    expected_topics: ['fan-out hybrid', 'ranking model', 'feed assembly', 'edge ranking', 'cache hierarchy'],
  },
  {
    id: 'youtube',
    category: 'storage',
    title: 'Design YouTube',
    difficulty: 'hard',
    prompt: `Design a video streaming service like YouTube.

Functional requirements:
- Users can upload videos
- Users can browse and search video catalog
- Users can stream video with adaptive bitrate
- Users can like, comment, and subscribe

Non-functional requirements:
- Smooth playback across varying network conditions
- Global delivery with low startup latency
- Scale: 2B+ monthly active users, 500+ hours of video uploaded per minute
- Video processing pipeline must handle multiple renditions

Walk me through your design, starting with requirements clarification.`,
    hints: ['Adaptive bitrate (DASH/HLS)?', 'CDN edges and caching?', 'Transcode one video into many resolutions?'],
    expected_topics: ['transcoding pipeline', 'CDN architecture', 'adaptive bitrate', 'catalog service', 'recommendation', 'DRM', 'ingestion'],
  },
  {
    id: 'uber',
    category: 'modern',
    title: 'Design Uber (ride-sharing)',
    difficulty: 'hard',
    prompt: `Design a ride-sharing service like Uber.

Functional requirements:
- Riders can request a ride and see nearby drivers
- Drivers can accept ride requests
- Real-time location tracking during ride
- Fare calculation and payment processing
- Rating system for drivers and riders

Non-functional requirements:
- Location updates every 3-5 seconds for active drivers
- Match rider to driver in < 30 seconds
- Scale: 20M+ daily active users
- High availability in all served cities

Walk me through your design, starting with requirements clarification.`,
    hints: ['How do you efficiently find nearby drivers?', 'How do you handle location updates at scale?', 'How do you prevent two riders from getting the same driver?'],
    expected_topics: ['geospatial indexing (quadtree, geohash)', 'location service', 'matching algorithm', 'trip state machine', 'payment processing', 'surge pricing'],
  },
  {
    id: 'google-drive',
    category: 'storage',
    title: 'Design Google Drive / Dropbox',
    difficulty: 'hard',
    prompt: `Design a cloud file storage service.

Functional requirements:
- Users can upload, download, and sync files across devices
- Users can share files with other users
- File versioning and conflict resolution
- Support for very large files (multi-GB)

Non-functional requirements:
- Strong consistency for file state
- Efficient sync: only transfer changed bytes
- Scale: petabytes of storage, millions of users
- Offline support with eventual sync

Walk me through your design, starting with requirements clarification.`,
    hints: ['Large files (multi-GB)?', 'Sync protocol — detect changes efficiently?', 'Conflicts when two devices edit same file?', 'What is the chunk size, and why?'],
    expected_topics: ['chunking', 'object storage + metadata DB', 'sync protocol', 'conflict resolution', 'versioning', 'sharing', 'CDN'],
  },
  {
    id: 'llm-chatbot-platform',
    category: 'modern',
    title: 'Design an LLM chatbot platform (ChatGPT)',
    difficulty: 'hard',
    prompt: `Design the backend for an LLM-powered chatbot platform.

Functional requirements:
- Multi-turn conversations with context
- Streaming token responses to clients
- Conversation history and search
- Model routing (cheap model first, escalate to expensive)
- Token-based usage limits per user

Non-functional requirements:
- Streaming response latency (first token < 500ms)
- Scale: 10M+ concurrent users
- Cost controls: enforce token budgets
- Safety: content moderation and guardrails

Walk me through your design, starting with requirements clarification.`,
    hints: ['Stream tokens with backpressure?', 'Store history — every token or just messages?', 'Per-user token quotas across stateless fleet?'],
    expected_topics: ['streaming protocol', 'model serving', 'conversation storage', 'token metering', 'model routing', 'safety layer', 'cost controls'],
  },
  {
    id: 'search-engine',
    category: 'scale-heavy',
    title: 'Design a web search engine',
    difficulty: 'hard',
    prompt: `Design a web search engine.

Functional requirements:
- Index billions of web pages
- Return relevant results for user queries
- Support query suggestions and auto-complete
- Rank results by relevance

Non-functional requirements:
- Query latency < 200ms at p99
- Scale: 100K+ queries per second
- Freshness: new pages indexed within hours
- Fault tolerant: graceful degradation on partial index failure

Walk me through your design, starting with requirements clarification.`,
    hints: ['Inverted index at scale?', 'Shard by term or document?', 'Updates without rebuilding index?'],
    expected_topics: ['inverted index', 'sharding', 'ranking', 'query planning', 'caching', 'incremental updates', 'fault tolerance'],
  },
  {
    id: 'distributed-cache',
    category: 'scale-heavy',
    title: 'Design a distributed cache (Redis cluster)',
    difficulty: 'hard',
    prompt: `Design a distributed in-memory cache.

Functional requirements:
- GET, SET, DELETE operations with sub-millisecond latency
- TTL-based expiration
- Pub/Sub for cache invalidation
- Support for common data structures (strings, lists, sets)

Non-functional requirements:
- Scale horizontally to handle billions of keys
- Tolerate node failures without data loss
- Consistent hashing for even distribution
- Handle hot keys without overwhelming a single node

Walk me through your design, starting with requirements clarification.`,
    hints: ['Consistent hashing — virtual nodes?', 'Replication — sync or async?', 'Hot key?'],
    expected_topics: ['consistent hashing', 'virtual nodes', 'replication', 'eviction', 'client routing', 'hot-key mitigation', 'failure detection'],
  },
  {
    id: 'youtube-topk',
    category: 'scale-heavy',
    title: 'Design YouTube trending (Top K)',
    difficulty: 'hard',
    prompt: `Design a system that computes the top K trending videos on YouTube in near real-time.

Functional requirements:
- Compute top 100 trending videos across all categories
- Update rankings every few minutes
- Support category-specific and global trending
- Handle tied scores and time-decay

Non-functional requirements:
- Low latency for top-K queries (< 50ms)
- Scale: billions of view events per day
- Approximate results acceptable (within 5% accuracy)
- Handle sudden viral spikes

Walk me through your design, starting with requirements clarification.`,
    hints: ['Min-heap for top-K, but what happens when it does not fit in memory?', 'How do you aggregate partial counts across shards?', 'Time decay — how do you weight recent vs older views?'],
    expected_topics: ['streaming aggregation', 'min-heap / top-K', 'time-decay scoring', 'approximate counting', 'sharding and aggregation', 'real-time vs batch trade-offs'],
  },
  {
    id: 'ad-click-aggregator',
    category: 'scale-heavy',
    title: 'Design an ad click aggregator',
    difficulty: 'hard',
    prompt: `Design a system that aggregates ad clicks in real-time for billing and analytics.

Functional requirements:
- Record every ad click with metadata (ad_id, user_id, timestamp, campaign)
- Aggregate click counts per ad, per campaign, per hour
- Support real-time dashboards for advertisers
- Detect and filter click fraud

Non-functional requirements:
- Exactly-once counting (or close to it)
- Scale: 1M+ clicks per second
- Query latency for dashboards < 5 seconds
- Data retention: 90 days raw, 1 year aggregated

Walk me through your design, starting with requirements clarification.`,
    hints: ['How do you handle late-arriving events?', 'How do you achieve exactly-once semantics at scale?', 'Stream processing vs batch — what is the trade-off?'],
    expected_topics: ['event ingestion (Kafka)', 'stream processing (Flink/Spark)', 'exactly-once semantics', 'time-window aggregation', 'click fraud detection', 'time-series storage'],
  },
  {
    id: 'metrics-monitoring',
    category: 'scale-heavy',
    title: 'Design a metrics monitoring system (Datadog)',
    difficulty: 'hard',
    prompt: `Design a metrics monitoring and alerting system.

Functional requirements:
- Ingest metrics from thousands of services
- Store time-series data with configurable retention
- Support query by metric name, tags, and time range
- Alert when metrics breach thresholds

Non-functional requirements:
- Ingest 10M+ data points per second
- Query latency < 5 seconds for 24-hour ranges
- Alert within 1 minute of threshold breach
- Handle metric cardinality explosion

Walk me through your design, starting with requirements clarification.`,
    hints: ['How do you handle high-cardinality metrics?', 'What storage engine works best for time-series data?', 'How do you evaluate alerts efficiently?'],
    expected_topics: ['time-series database', 'metric ingestion pipeline', 'downsampling and rollups', 'alert evaluation engine', 'tag-based querying', 'anomaly detection'],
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
