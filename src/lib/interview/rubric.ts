/**
 * interview/rubric.ts
 * Scoring rubric dimensions + JSON evaluation parser.
 */
import type { Evaluation } from './types';

export interface RubricDimension {
  key: string;
  name: string;
  weight: number;
  description: string;
}

export const RUBRIC_DIMENSIONS: RubricDimension[] = [
  { key: 'requirements_clarification', name: 'Requirements Clarification', weight: 0.10,
    description: 'Did the candidate identify functional & non-functional requirements, ask clarifying questions, and define scope before designing?' },
  { key: 'capacity_estimation', name: 'Capacity Estimation', weight: 0.10,
    description: 'Did they estimate QPS, storage, bandwidth, and use the numbers to inform design decisions?' },
  { key: 'high_level_design', name: 'High-Level Design', weight: 0.20,
    description: 'Is the box-and-arrow architecture coherent? Are components correctly chosen and connected?' },
  { key: 'api_design', name: 'API Design', weight: 0.10,
    description: 'Are endpoints RESTful (or appropriately RPC), well-named, with sensible request/response shapes and error semantics?' },
  { key: 'data_model', name: 'Data Model & Storage', weight: 0.15,
    description: 'Schema design, DB technology choice (SQL/NoSQL/NewSQL), partitioning, indexing.' },
  { key: 'scalability_deep_dive', name: 'Scalability & Deep Dive', weight: 0.20,
    description: 'Bottleneck analysis, caching, sharding, replication, failover, consistency trade-offs.' },
  { key: 'communication', name: 'Communication', weight: 0.15,
    description: 'Structure, clarity, driving the interview, asking for hints when stuck, managing time.' },
];

export function verdictFor(overall: number): Evaluation['verdict'] {
  if (overall <= 3.9) return 'reject';
  if (overall <= 5.9) return 'borderline';
  if (overall <= 7.9) return 'pass';
  if (overall <= 9.4) return 'strong';
  return 'hire';
}

/**
 * Extract a JSON evaluation block from the AI's final response.
 * Tolerates ```json fences and surrounding prose.
 */
export function parseEvaluation(text: string): Evaluation | null {
  // Try fenced block first.
  const fenced = text.match(/```(?:json)?\s*(\{[\s\S]*?\})\s*```/);
  let candidate: string | null = null;
  if (fenced) {
    candidate = fenced[1];
  } else {
    // Largest {...} block.
    const m = text.match(/\{[\s\S]*\}/);
    if (m) candidate = m[0];
  }
  if (!candidate) return null;

  try {
    const data = JSON.parse(candidate);
    const scores: Record<string, number> = {};
    for (const [k, v] of Object.entries(data.scores ?? {})) {
      scores[k] = typeof v === 'number' ? v : Number(v) ?? 0;
    }
    const overall = typeof data.overall === 'number' ? data.overall : 0;
    const verdict = (data.verdict ?? verdictFor(overall)) as Evaluation['verdict'];
    return {
      scores,
      overall,
      verdict,
      strengths: Array.isArray(data.strengths) ? data.strengths : [],
      weaknesses: Array.isArray(data.weaknesses) ? data.weaknesses : [],
      action_items: Array.isArray(data.action_items) ? data.action_items : [],
    };
  } catch {
    // Try repairing common issues.
    try {
      const repaired = candidate.replace(/，/g, ',').replace(/[""]/g, '"');
      const data = JSON.parse(repaired);
      return {
        scores: data.scores ?? {},
        overall: data.overall ?? 0,
        verdict: data.verdict ?? 'borderline',
        strengths: data.strengths ?? [],
        weaknesses: data.weaknesses ?? [],
        action_items: data.action_items ?? [],
      };
    } catch {
      return null;
    }
  }
}

/**
 * Extract [HIGHLIGHT match="..." color="..."] directives from a reply.
 * Returns the reply text with directives stripped, plus the parsed directives.
 */
export interface ParsedReply {
  text: string;
  highlights: { match: string; color: string }[];
}

export function parseHighlights(reply: string): ParsedReply {
  const highlights: { match: string; color: string }[] = [];
  const re = /\[HIGHLIGHT\s+match="([^"]+)"\s+color="([^"]+)"\s*\]/gi;
  const text = reply.replace(re, (_m, match, color) => {
    highlights.push({ match, color });
    return '';
  }).trim();
  return { text, highlights };
}
