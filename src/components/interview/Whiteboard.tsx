'use client';
import React, { forwardRef, useImperativeHandle, useRef, useState, useCallback, useEffect, Suspense } from 'react';
import dynamic from 'next/dynamic';
import type { BoardElement, Point, HighlightDirective } from '@/lib/interview/types';
import { HighlightOverlay } from './HighlightOverlay';

const ExcalidrawWrapper = dynamic(
  () => import('./ExcalidrawCanvas'),
  { ssr: false, loading: () => <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#666' }}>Loading whiteboard…</div> },
);

export interface WhiteboardHandle {
  exportPng: () => Promise<string | null>;
  clear: () => void;
  getElements: () => any[];
}

interface Props {
  highlights: HighlightDirective[];
  onHighlightExpire: (idx: number) => void;
}

function toBoardElements(elements: any[]): BoardElement[] {
  return elements.map((el) => {
    const base = { id: el.id, color: el.strokeColor, strokeWidth: el.strokeWidth ?? 2 };
    const x = el.x, y = el.y, w = el.width, h = el.height;
    if (el.type === 'rectangle' || el.type === 'ellipse' || el.type === 'diamond')
      return { ...base, type: 'rect' as const, x1: x, y1: y, x2: x + w, y2: y + h, bbox: { x, y, w, h } };
    if (el.type === 'arrow' || el.type === 'line')
      return { ...base, type: 'arrow' as const, x1: x, y1: y, x2: x + w, y2: y + h, bbox: { x: x - 12, y: y - 12, w: w + 24, h: h + 24 } };
    if (el.type === 'text')
      return { ...base, type: 'text' as const, x1: x, y1: y, text: el.originalText ?? el.text ?? '', label: el.originalText ?? el.text ?? '', bbox: { x, y, w, h } };
    if (el.type === 'freedraw') {
      const points: Point[] = (el.points ?? []).map((p: [number, number]) => ({ x: x + p[0], y: y + p[1] }));
      const xs = points.map((p) => p.x), ys = points.map((p) => p.y);
      return { ...base, type: 'stroke' as const, points, bbox: { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) } };
    }
    return { ...base, type: 'rect' as const, x1: x, y1: y, x2: x + w, y2: y + h, bbox: { x, y, w, h } };
  });
}

export const Whiteboard = forwardRef<WhiteboardHandle, Props>(function Whiteboard(
  { highlights, onHighlightExpire },
  ref,
) {
  const apiRef = useRef<any>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [boardElements, setBoardElements] = useState<BoardElement[]>([]);

  const handleAPI = useCallback((api: any) => { apiRef.current = api; }, []);

  useEffect(() => {
    let lastJson = '';
    const interval = setInterval(() => {
      const api = apiRef.current;
      if (!api) return;
      const els = api.getSceneElements();
      const json = JSON.stringify(els);
      if (json !== lastJson) { lastJson = json; setBoardElements(toBoardElements(els)); }
    }, 500);
    return () => clearInterval(interval);
  }, []);

  useImperativeHandle(ref, () => ({
    exportPng: async () => {
      const api = apiRef.current;
      if (!api) return null;
      try {
        const { exportToBlob } = await import('@excalidraw/excalidraw');
        const blob = await exportToBlob({ elements: api.getSceneElements(), appState: api.getAppState(), files: api.getFiles(), mimeType: 'image/png' });
        return new Promise<string>((resolve) => { const r = new FileReader(); r.onloadend = () => resolve(r.result as string); r.readAsDataURL(blob); });
      } catch { return null; }
    },
    clear: () => { apiRef.current?.resetScene(); setBoardElements([]); },
    getElements: () => apiRef.current?.getSceneElements() ?? [],
  }));

  return (
    <div ref={containerRef} style={{ position: 'relative', width: '100%', height: '100%', minHeight: 400, background: '#0F1117' }}>
      <Suspense fallback={<div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#666' }}>Loading…</div>}>
        <ExcalidrawWrapper onAPI={handleAPI} />
      </Suspense>
      <HighlightOverlay elements={boardElements} highlights={highlights} onExpire={onHighlightExpire} />
    </div>
  );
});
