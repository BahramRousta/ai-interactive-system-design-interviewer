'use client';
/**
 * HighlightOverlay.tsx
 * Renders animated highlight rings around board elements that match
 * active HighlightDirectives (by label substring, case-insensitive).
 */
import React, { useEffect, useMemo } from 'react';
import type { BoardElement, HighlightDirective } from '@/lib/interview/types';

interface Props {
  elements: BoardElement[];
  highlights: HighlightDirective[];
  onExpire: (idx: number) => void;
}

interface ActiveBox {
  key: string;
  x: number; y: number; w: number; h: number;
  color: string;
}

export function HighlightOverlay({ elements, highlights, onExpire }: Props) {
  // Compute matching boxes purely from inputs.
  const boxes = useMemo<ActiveBox[]>(() => {
    const out: ActiveBox[] = [];
    highlights.forEach((h, hi) => {
      const match = h.match.toLowerCase();
      elements.forEach((el, ei) => {
        if (!el.label || !el.bbox) return;
        if (el.label.toLowerCase().includes(match)) {
          out.push({
            key: `${hi}-${ei}`,
            x: el.bbox.x - 8,
            y: el.bbox.y - 8,
            w: el.bbox.w + 16,
            h: el.bbox.h + 16,
            color: h.color,
          });
        }
      });
    });
    return out;
  }, [elements, highlights]);

  // Schedule one timer per highlight directive.
  useEffect(() => {
    if (!highlights.length) return;
    const timers = highlights.map((h, hi) =>
      setTimeout(() => onExpire(hi), h.durationMs || 3500),
    );
    return () => timers.forEach((t) => clearTimeout(t));
  }, [highlights, onExpire]);

  if (!boxes.length) return null;

  return (
    <div className="absolute inset-0 pointer-events-none z-10">
      <style>{`
        @keyframes architectai-pulse {
          0%, 100% { transform: scale(1); opacity: 0.9; }
          50% { transform: scale(1.05); opacity: 0.5; }
        }
        .architectai-highlight {
          position: absolute;
          border-radius: 8px;
          border: 2px solid;
          animation: architectai-pulse 1.2s ease-in-out infinite;
        }
      `}</style>
      {boxes.map((b) => (
        <div
          key={b.key}
          className="architectai-highlight"
          style={{
            left: b.x, top: b.y, width: b.w, height: b.h,
            borderColor: b.color,
            boxShadow: `0 0 24px 4px ${b.color}55`,
          }}
        />
      ))}
    </div>
  );
}
