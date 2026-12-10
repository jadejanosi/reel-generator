// Shared pieces for the four Peacock Cabinet typography templates.
import React from 'react';
import {AbsoluteFill, Img, interpolate, Easing, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {ANTIQUE_BRASS, VELLUM, PLEX_MONO} from '../brand';

export const TYPE_FPS = 30;
export const TYPE_OUTRO = 2.5;
export const W = 1080;
export const H = 1920;

export type TypeScene = {
  start: number;
  end: number;
  text: string; // voiceover line (for timing and the cue sheet)
  tags: Record<string, string[]>; // [key: value] lines in the story, by key
};

export type TypeProps = {
  template: string;
  brand: string;
  series: string;
  issue: string;
  title: string;
  cta: string;
  header: Record<string, string>;
  durationSeconds: number;
  scenes: TypeScene[];
};

export const tag = (s: TypeScene | undefined, key: string): string => (s?.tags[key] || [])[0] || '';
export const tags = (s: TypeScene | undefined, key: string): string[] => s?.tags[key] || [];

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
export const ramp = (f: number, a: number, b: number, ease = Easing.out(Easing.cubic)) =>
  interpolate(f, [a, b], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: ease});

/* ---------- Text measuring (the render browser's own font metrics) ---------- */

let ctx: CanvasRenderingContext2D | null = null;
export const measure = (text: string, family: string, size: number, style = 'normal', weight = 400): number => {
  if (!ctx) ctx = document.createElement('canvas').getContext('2d');
  if (!ctx) return text.length * size * 0.5;
  ctx.font = `${style} ${weight} ${size}px ${family}`;
  return ctx.measureText(text).width;
};

export type Placed = {text: string; x: number; y: number; w: number; line: number; index: number};

// Greedy word wrap with real widths. Returns each word's position (x from the left edge of the box).
export const layoutWords = (
  text: string,
  o: {family: string; size: number; maxWidth: number; lineHeight: number; style?: string; weight?: number},
): {words: Placed[]; lines: number; width: number} => {
  const space = measure(' ', o.family, o.size, o.style, o.weight);
  const words: Placed[] = [];
  let x = 0;
  let line = 0;
  let width = 0;
  text
    .split(/\s+/)
    .filter(Boolean)
    .forEach((t, index) => {
      const w = measure(t, o.family, o.size, o.style, o.weight);
      if (x > 0 && x + w > o.maxWidth) {
        line += 1;
        x = 0;
      }
      words.push({text: t, x, y: line * o.lineHeight, w, line, index});
      x += w + space;
      width = Math.max(width, x - space);
    });
  return {words, lines: line + 1, width};
};

/* ---------- Grounds and furniture ---------- */

export const Ground: React.FC<{src: string; drift?: number}> = ({src, drift = 0}) => {
  const frame = useCurrentFrame();
  const s = 1.04 + 0.02 * Math.sin(frame / 90);
  return (
    <AbsoluteFill style={{overflow: 'hidden'}}>
      <Img
        src={staticFile(src)}
        style={{width: W, height: H, transform: `scale(${s}) translateX(${drift * Math.sin(frame / 120)}px)`}}
      />
    </AbsoluteFill>
  );
};

// Fine film grain from the shared pre-made images (no live SVG noise: it made Chrome mis-draw frames).
export const Grain: React.FC<{opacity?: number}> = ({opacity = 0.14}) => {
  const frame = useCurrentFrame();
  const k = Math.floor(frame / 2) % 6;
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      <Img src={staticFile(`atlas/grain-${k}.jpg`)} style={{width: W, height: H, opacity, mixBlendMode: 'multiply'}} />
    </AbsoluteFill>
  );
};

// Series line at the top: IBM Plex Mono, brass numbering.
export const Masthead: React.FC<{left: string; index: number; count: number; color?: string}> = ({
  left,
  index,
  count,
  color = VELLUM,
}) => {
  const frame = useCurrentFrame();
  const o = ramp(frame, 0, 18);
  return (
    <div
      style={{
        position: 'absolute',
        top: 236,
        left: 72,
        right: 72,
        display: 'flex',
        justifyContent: 'space-between',
        fontFamily: PLEX_MONO,
        fontSize: 26,
        letterSpacing: 3,
        color,
        opacity: 0.86 * o,
        textTransform: 'uppercase',
      }}
    >
      <span>{left}</span>
      <span>
        <span style={{color: ANTIQUE_BRASS}}>{String(index + 1).padStart(2, '0')}</span> / {String(count).padStart(2, '0')}
      </span>
    </div>
  );
};

// Index of the scene showing at this frame.
export const useSceneIndex = (scenes: TypeScene[]) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const i = scenes.findIndex((s) => t >= s.start && t < s.end);
  return i === -1 ? scenes.length - 1 : i;
};

export const sceneFrames = (s: TypeScene, fps: number) => ({
  from: Math.round(s.start * fps),
  dur: Math.max(1, Math.round((s.end - s.start) * fps)),
});
