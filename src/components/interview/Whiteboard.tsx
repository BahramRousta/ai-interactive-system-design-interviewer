'use client';
/**
 * Whiteboard.tsx — freehand canvas with pen / rect / arrow / text / clear.
 * Forwards a WhiteboardHandle so the parent can export PNG and clear.
 */
import React, { forwardRef, useImperativeHandle, useRef, useState, useEffect, useCallback } from 'react';
import type { Tool, BoardElement, Point, HighlightDirective } from '@/lib/interview/types';
import { HighlightOverlay } from './HighlightOverlay';

export interface WhiteboardHandle {
  exportPng: () => string | null;
  clear: () => void;
  getElements: () => BoardElement[];
}

interface Props {
  highlights: HighlightDirective[];
  onHighlightExpire: (idx: number) => void;
}

const COLORS = ['#E6E8EC', '#10B981', '#F59E0B', '#EF4444', '#3B82F6', '#A855F7'];
const STROKE_WIDTH = 2;

export const Whiteboard = forwardRef<WhiteboardHandle, Props>(function Whiteboard(
  { highlights, onHighlightExpire },
  ref,
) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [tool, setTool] = useState<Tool>('pen');
  const [color, setColor] = useState(COLORS[0]);
  const [elements, setElements] = useState<BoardElement[]>([]);
  const drawing = useRef(false);
  const startPos = useRef<Point | null>(null);
  const currentStroke = useRef<Point[]>([]);
  const [size, setSize] = useState({ w: 800, h: 600 });
  const [textInput, setTextInput] = useState<{ x: number; y: number; value: string } | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    const ro = new ResizeObserver((entries) => {
      const e = entries[0];
      const { width, height } = e.contentRect;
      setSize({ w: Math.max(400, Math.floor(width)), h: Math.max(300, Math.floor(height)) });
    });
    ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, []);

  const drawElement = useCallback((ctx: CanvasRenderingContext2D, el: BoardElement) => {
    ctx.strokeStyle = el.color;
    ctx.fillStyle = el.color;
    ctx.lineWidth = el.strokeWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (el.type === 'stroke' && el.points && el.points.length > 1) {
      ctx.beginPath();
      ctx.moveTo(el.points[0].x, el.points[0].y);
      for (const p of el.points) ctx.lineTo(p.x, p.y);
      ctx.stroke();
    } else if (el.type === 'rect' && el.x1 != null && el.y1 != null && el.x2 != null && el.y2 != null) {
      ctx.strokeRect(el.x1, el.y1, el.x2 - el.x1, el.y2 - el.y1);
    } else if (el.type === 'arrow' && el.x1 != null && el.y1 != null && el.x2 != null && el.y2 != null) {
      ctx.beginPath();
      ctx.moveTo(el.x1, el.y1);
      ctx.lineTo(el.x2, el.y2);
      ctx.stroke();
      const angle = Math.atan2(el.y2 - el.y1, el.x2 - el.x1);
      const headLen = 12;
      ctx.beginPath();
      ctx.moveTo(el.x2, el.y2);
      ctx.lineTo(el.x2 - headLen * Math.cos(angle - Math.PI / 6), el.y2 - headLen * Math.sin(angle - Math.PI / 6));
      ctx.moveTo(el.x2, el.y2);
      ctx.lineTo(el.x2 - headLen * Math.cos(angle + Math.PI / 6), el.y2 - headLen * Math.sin(angle + Math.PI / 6));
      ctx.stroke();
    } else if (el.type === 'text' && el.text && el.x1 != null && el.y1 != null) {
      ctx.font = '16px Inter, sans-serif';
      ctx.fillStyle = el.color;
      ctx.textBaseline = 'top';
      ctx.fillText(el.text, el.x1, el.y1);
    }
  }, []);

  const drawBackground = useCallback((ctx: CanvasRenderingContext2D, w: number, h: number) => {
    ctx.fillStyle = '#0F1117';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(255,255,255,0.04)';
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (let y = 0; y < h; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
  }, []);

  const redraw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    drawBackground(ctx, canvas.width, canvas.height);
    for (const el of elements) drawElement(ctx, el);
    if (tool === 'pen' && currentStroke.current.length > 1) {
      ctx.strokeStyle = color;
      ctx.lineWidth = STROKE_WIDTH;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(currentStroke.current[0].x, currentStroke.current[0].y);
      for (const p of currentStroke.current) ctx.lineTo(p.x, p.y);
      ctx.stroke();
    }
  }, [elements, color, tool, drawBackground, drawElement]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = size.w;
    canvas.height = size.h;
    redraw();
  }, [size, redraw]);

  function getPos(e: React.MouseEvent): Point {
    const rect = canvasRef.current!.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  function onMouseDown(e: React.MouseEvent) {
    if (textInput) return;
    const p = getPos(e);
    if (tool === 'text') { setTextInput({ x: p.x, y: p.y, value: '' }); return; }
    drawing.current = true;
    startPos.current = p;
    if (tool === 'pen') currentStroke.current = [p];
  }

  function onMouseMove(e: React.MouseEvent) {
    if (!drawing.current) return;
    const p = getPos(e);
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    if (tool === 'pen') {
      currentStroke.current.push(p);
      redraw();
    } else if (tool === 'rect' || tool === 'arrow') {
      drawBackground(ctx, canvas.width, canvas.height);
      for (const el of elements.filter((x) => x.id !== 'preview')) drawElement(ctx, el);
      const preview: BoardElement = {
        id: 'preview', type: tool,
        x1: startPos.current!.x, y1: startPos.current!.y, x2: p.x, y2: p.y,
        color, strokeWidth: STROKE_WIDTH,
      };
      drawElement(ctx, preview);
    }
  }

  function onMouseUp(e: React.MouseEvent) {
    if (!drawing.current) return;
    drawing.current = false;
    const p = getPos(e);
    if (tool === 'pen' && currentStroke.current.length > 1) {
      const pts = currentStroke.current;
      const xs = pts.map((q) => q.x), ys = pts.map((q) => q.y);
      const el: BoardElement = {
        id: crypto.randomUUID(), type: 'stroke', points: pts,
        color, strokeWidth: STROKE_WIDTH,
        bbox: { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) },
      };
      setElements((arr) => [...arr.filter((x) => x.id !== 'preview'), el]);
    } else if (tool === 'rect') {
      const el: BoardElement = {
        id: crypto.randomUUID(), type: 'rect',
        x1: startPos.current!.x, y1: startPos.current!.y, x2: p.x, y2: p.y,
        color, strokeWidth: STROKE_WIDTH,
        bbox: { x: Math.min(startPos.current!.x, p.x), y: Math.min(startPos.current!.y, p.y), w: Math.abs(p.x - startPos.current!.x), h: Math.abs(p.y - startPos.current!.y) },
      };
      setElements((arr) => [...arr.filter((x) => x.id !== 'preview'), el]);
    } else if (tool === 'arrow') {
      const el: BoardElement = {
        id: crypto.randomUUID(), type: 'arrow',
        x1: startPos.current!.x, y1: startPos.current!.y, x2: p.x, y2: p.y,
        color, strokeWidth: STROKE_WIDTH,
        bbox: { x: Math.min(startPos.current!.x, p.x) - 12, y: Math.min(startPos.current!.y, p.y) - 12, w: Math.abs(p.x - startPos.current!.x) + 24, h: Math.abs(p.y - startPos.current!.y) + 24 },
      };
      setElements((arr) => [...arr.filter((x) => x.id !== 'preview'), el]);
    }
    currentStroke.current = [];
    startPos.current = null;
  }

  function commitText() {
    if (!textInput || !textInput.value.trim()) { setTextInput(null); return; }
    const el: BoardElement = {
      id: crypto.randomUUID(), type: 'text',
      x1: textInput.x, y1: textInput.y,
      text: textInput.value, color, strokeWidth: STROKE_WIDTH,
      label: textInput.value,
      bbox: { x: textInput.x, y: textInput.y, w: textInput.value.length * 9, h: 20 },
    };
    setElements((arr) => [...arr, el]);
    setTextInput(null);
  }

  useImperativeHandle(ref, () => ({
    exportPng: () => {
      const canvas = canvasRef.current;
      if (!canvas) return null;
      return canvas.toDataURL('image/png');
    },
    clear: () => setElements([]),
    getElements: () => elements,
  }));

  const tools: { id: Tool; label: string; icon: string }[] = [
    { id: 'pen', label: 'Pen', icon: '✏️' },
    { id: 'rect', label: 'Box', icon: '▭' },
    { id: 'arrow', label: 'Arrow', icon: '→' },
    { id: 'text', label: 'Text', icon: 'T' },
  ];

  return (
    <div className="flex flex-col h-full bg-[#0F1117]">
      <div className="flex items-center gap-2 px-3 py-2 border-b border-white/10 bg-[#161922] flex-wrap">
        {tools.map((t) => (
          <button
            key={t.id}
            onClick={() => setTool(t.id)}
            className={`px-3 py-1.5 rounded text-sm font-medium transition-colors ${
              tool === t.id ? 'bg-emerald-500 text-white' : 'bg-white/5 text-white/70 hover:bg-white/10'
            }`}
          >
            <span className="mr-1">{t.icon}</span>{t.label}
          </button>
        ))}
        <div className="w-px h-6 bg-white/10 mx-1" />
        <div className="flex items-center gap-1.5">
          {COLORS.map((c) => (
            <button
              key={c}
              onClick={() => setColor(c)}
              className={`w-6 h-6 rounded-full border-2 transition-transform ${
                color === c ? 'border-white scale-110' : 'border-white/20'
              }`}
              style={{ backgroundColor: c }}
              aria-label={`color ${c}`}
            />
          ))}
        </div>
        <div className="flex-1" />
        <button
          onClick={() => setElements([])}
          className="px-3 py-1.5 rounded text-sm bg-red-500/10 text-red-400 hover:bg-red-500/20"
        >
          Clear
        </button>
      </div>
      <div ref={containerRef} className="relative flex-1 overflow-hidden">
        <canvas
          ref={canvasRef}
          width={size.w}
          height={size.h}
          className="absolute inset-0 cursor-crosshair"
          onMouseDown={onMouseDown}
          onMouseMove={onMouseMove}
          onMouseUp={onMouseUp}
          onMouseLeave={onMouseUp}
        />
        <HighlightOverlay elements={elements} highlights={highlights} onExpire={onHighlightExpire} />
        {textInput && (
          <input
            autoFocus
            value={textInput.value}
            onChange={(e) => setTextInput({ ...textInput, value: e.target.value })}
            onBlur={commitText}
            onKeyDown={(e) => { if (e.key === 'Enter') commitText(); if (e.key === 'Escape') setTextInput(null); }}
            style={{ left: textInput.x, top: textInput.y, color }}
            className="absolute bg-transparent border border-emerald-500/50 outline-none px-1 py-0 text-base font-sans"
            placeholder="type..."
          />
        )}
      </div>
    </div>
  );
});
