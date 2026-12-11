// Programmatic botanical line drawings in the manner of an engraved herbarium plate.
// These are stylized forms (flowering stem, leafy sprig, fern, umbel, bulb, berry branch), not portraits
// of a particular species, so the label on the plate names the plant and the drawing never claims to be exact.
import React from 'react';
import {rng} from './draw';
import {INK, SAGE, PARCHMENT, ROSE, alpha} from './theme';
import type {PlantForm} from './types';
import {fillAlpha} from './style';

type P = {x: number; y: number};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const seg = (progress: number, a: number, b: number) => clamp01((progress - a) / (b - a));

// Point and tangent angle along a cubic Bézier.
const bez = (p0: P, p1: P, p2: P, p3: P, t: number) => {
  const u = 1 - t;
  const x = u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x;
  const y = u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y;
  const dx = 3 * u * u * (p1.x - p0.x) + 6 * u * t * (p2.x - p1.x) + 3 * t * t * (p3.x - p2.x);
  const dy = 3 * u * u * (p1.y - p0.y) + 6 * u * t * (p2.y - p1.y) + 3 * t * t * (p3.y - p2.y);
  return {x, y, a: (Math.atan2(dy, dx) * 180) / Math.PI};
};

const Drawn: React.FC<{d: string; p: number; color?: string; w?: number; fill?: string}> = ({d, p, color = SAGE, w = 1.6, fill}) =>
  p <= 0 ? null : (
    <path d={d} fill={fill && p >= 1 ? fill : 'none'} stroke={color} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round"
      pathLength={1} strokeDasharray={p < 1 ? `${p} 1` : undefined} />
  );

// A leaf pointing along +x from the origin, length L, width Wd, with midrib and veins.
const Leaf: React.FC<{L: number; Wd: number; p: number; veins?: number; color?: string; serrate?: boolean}> = ({L, Wd, p, veins = 4, color = SAGE, serrate}) => {
  const outline = serrate
    ? (() => {
        const top: string[] = [];
        const bot: string[] = [];
        const n = 7;
        for (let i = 1; i <= n; i++) {
          const t = i / (n + 1);
          const w = Math.sin(Math.PI * t) * Wd * 0.5;
          top.push(`${(t * L).toFixed(1)} ${(-w - (i % 2) * 2.5).toFixed(1)}`);
          bot.unshift(`${(t * L).toFixed(1)} ${(w + (i % 2) * 2.5).toFixed(1)}`);
        }
        return `M0 0 L${top.join(' L')} L${L} 0 L${bot.join(' L')} Z`;
      })()
    : `M0 0 C${L * 0.25} ${-Wd * 0.65} ${L * 0.7} ${-Wd * 0.55} ${L} 0 C${L * 0.7} ${Wd * 0.55} ${L * 0.25} ${Wd * 0.65} 0 0 Z`;
  return (
    <g>
      <Drawn d={outline} p={p} color={color} w={1.5} fill={alpha(SAGE, fillAlpha(0.1, 0.5))} />
      <Drawn d={`M0 0 L${L * 0.94} 0`} p={seg(p, 0.3, 1)} color={color} w={0.9} />
      {Array.from({length: veins}, (_, i) => {
        const t = (i + 1) / (veins + 1);
        const x = t * L;
        const w = Math.sin(Math.PI * t) * Wd * 0.38;
        return (
          <g key={i}>
            <Drawn d={`M${x - L * 0.08} 0 Q${x} ${-w * 0.4} ${x + L * 0.07} ${-w}`} p={seg(p, 0.5, 1)} color={color} w={0.6} />
            <Drawn d={`M${x - L * 0.08} 0 Q${x} ${w * 0.4} ${x + L * 0.07} ${w}`} p={seg(p, 0.5, 1)} color={color} w={0.6} />
          </g>
        );
      })}
    </g>
  );
};

const Flower: React.FC<{r: number; p: number; petals?: number; seed: number}> = ({r, p, petals = 5, seed}) => {
  const rand = rng(seed);
  return (
    <g>
      {Array.from({length: petals}, (_, i) => {
        const a = (360 / petals) * i + rand() * 8;
        const d = `M0 0 C${r * 0.35} ${-r * 0.45} ${r * 0.95} ${-r * 0.42} ${r} 0 C${r * 0.95} ${r * 0.42} ${r * 0.35} ${r * 0.45} 0 0 Z`;
        const pp = seg(p, i / petals / 2, 0.5 + i / petals / 2);
        return (
          <g key={i} transform={`rotate(${a})`}>
            <Drawn d={d} p={pp} color={INK} w={1.3} fill={alpha(ROSE, fillAlpha(0.1, 0.6))} />
            <Drawn d={`M${r * 0.15} 0 L${r * 0.75} 0`} p={pp} color={INK} w={0.5} />
          </g>
        );
      })}
      {p > 0.8 ? <circle r={r * 0.16} fill={PARCHMENT} stroke={INK} strokeWidth={1.2} /> : null}
      {p > 0.9
        ? Array.from({length: 8}, (_, i) => {
            const a = (i / 8) * Math.PI * 2;
            return <circle key={i} cx={Math.cos(a) * r * 0.28} cy={Math.sin(a) * r * 0.28} r={1.8} fill={INK} />;
          })
        : null}
    </g>
  );
};

export type PlantProps = {
  form: PlantForm;
  x: number; // base of the stem
  y: number;
  height: number;
  seed: number;
  progress: number; // 0..1 drawing progress
  sway: (i: number) => number; // small rotation in degrees for leaf i (delicate movement)
  roots?: boolean;
  mirror?: boolean;
};

export const Plant: React.FC<PlantProps> = ({form, x, y, height, seed, progress, sway, roots = true, mirror}) => {
  const rand = rng(seed * 31 + form.length);
  const h = height;
  const bend = (rand() - 0.5) * h * 0.25;
  const p0 = {x: 0, y: 0};
  const p1 = {x: bend * 0.2, y: -h * 0.33};
  const p2 = {x: bend, y: -h * 0.66};
  const p3 = {x: bend * 0.6, y: -h};
  const stemP = seg(progress, 0, 0.4);
  const leafP = (i: number, n: number) => seg(progress, 0.25 + (0.45 * i) / n, 0.45 + (0.45 * i) / n);
  const tipP = seg(progress, 0.65, 1);
  const stem = `M0 0 C${p1.x} ${p1.y} ${p2.x} ${p2.y} ${p3.x} ${p3.y}`;
  const tip = bez(p0, p1, p2, p3, 1);
  const parts: React.ReactNode[] = [];

  const rootLines = roots
    ? Array.from({length: 7}, (_, i) => {
        const a = 90 + (i - 3) * 22 + (rand() - 0.5) * 10;
        const L = h * (0.08 + rand() * 0.1);
        const ex = Math.cos((a * Math.PI) / 180) * L;
        const ey = Math.sin((a * Math.PI) / 180) * L;
        return <Drawn key={`r${i}`} d={`M0 0 Q${ex * 0.4 + (rand() - 0.5) * 20} ${ey * 0.6} ${ex} ${ey}`} p={seg(progress, 0.05, 0.35)} color={INK} w={0.9} />;
      })
    : null;

  if (form === 'fern') {
    const n = 16;
    for (let i = 0; i < n; i++) {
      const t = 0.12 + (i / n) * 0.86;
      const b = bez(p0, p1, p2, p3, t);
      const L = h * 0.24 * Math.sin(Math.PI * (0.15 + t * 0.8)) * (1 - t * 0.5);
      [1, -1].forEach((side) => {
        parts.push(
          <g key={`${i}${side}`} transform={`translate(${b.x} ${b.y}) rotate(${b.a + side * 62 + sway(i)})`}>
            <Leaf L={L} Wd={L * 0.32} p={leafP(i, n)} veins={3} serrate />
          </g>,
        );
      });
    }
  } else if (form === 'leafy-sprig') {
    const n = 10;
    for (let i = 0; i < n; i++) {
      const t = 0.12 + (i / n) * 0.84;
      const b = bez(p0, p1, p2, p3, t);
      const L = h * 0.13 * (1 - t * 0.45);
      [1, -1].forEach((side) => {
        parts.push(
          <g key={`${i}${side}`} transform={`translate(${b.x} ${b.y}) rotate(${b.a + side * 48 + sway(i)})`}>
            <Leaf L={L} Wd={L * 0.36} p={leafP(i, n)} veins={2} />
          </g>,
        );
      });
    }
  } else if (form === 'bulb') {
    // Bulb, roots below, long strap leaves and one flower.
    parts.push(<Drawn key="bulb" d={`M0 0 C${-h * 0.09} ${-h * 0.01} ${-h * 0.08} ${h * 0.09} 0 ${h * 0.1} C${h * 0.08} ${h * 0.09} ${h * 0.09} ${-h * 0.01} 0 0`} p={seg(progress, 0, 0.3)} color={INK} w={1.5} fill={alpha(SAGE, fillAlpha(0.08, 0.3))} />);
    parts.push(<Drawn key="bulb2" d={`M${-h * 0.05} ${h * 0.02} C${-h * 0.05} ${h * 0.07} ${-h * 0.02} ${h * 0.09} 0 ${h * 0.1}`} p={seg(progress, 0.1, 0.35)} color={INK} w={0.8} />);
    [-1, 1, -0.5, 0.6].forEach((s, i) => {
      const L = h * (0.55 + i * 0.07);
      parts.push(
        <g key={`strap${i}`} transform={`rotate(${-90 + s * 14 + sway(i) * 0.6})`}>
          <Leaf L={L} Wd={h * 0.05} p={leafP(i, 4)} veins={0} />
        </g>,
      );
    });
  } else {
    // Alternate leaves along the stem for flowering stem, umbel and berry branch.
    const n = form === 'umbel' ? 4 : 6;
    for (let i = 0; i < n; i++) {
      const t = 0.14 + (i / n) * 0.62;
      const b = bez(p0, p1, p2, p3, t);
      const side = i % 2 ? 1 : -1;
      const L = h * (form === 'berry-branch' ? 0.17 : 0.2) * (1 - t * 0.35);
      parts.push(
        <g key={`l${i}`} transform={`translate(${b.x} ${b.y}) rotate(${b.a + side * 55 + sway(i)})`}>
          <Leaf L={L} Wd={L * 0.42} p={leafP(i, n)} veins={4} serrate={form === 'umbel'} />
        </g>,
      );
    }
  }

  // The tip: flower, umbel, berries, fern curl.
  if (form === 'flowering-stem' || form === 'bulb') {
    const fx = form === 'bulb' ? 0 : tip.x;
    const fy = form === 'bulb' ? -h * 0.78 : tip.y;
    if (form === 'bulb') parts.push(<Drawn key="scape" d={`M0 0 Q${h * 0.04} ${-h * 0.4} 0 ${-h * 0.78}`} p={stemP} color={SAGE} w={1.8} />);
    parts.push(<g key="flower" transform={`translate(${fx} ${fy}) rotate(${sway(20) * 0.5})`}><Flower r={h * 0.1} p={tipP} seed={seed} /></g>);
    if (form === 'flowering-stem') {
      const b = bez(p0, p1, p2, p3, 0.72);
      parts.push(
        <g key="bud" transform={`translate(${b.x} ${b.y}) rotate(${b.a - 40})`}>
          <Drawn d={`M0 0 L${h * 0.08} 0`} p={tipP} color={SAGE} w={1.2} />
          <Drawn d={`M${h * 0.08} 0 C${h * 0.1} ${-h * 0.025} ${h * 0.14} ${-h * 0.02} ${h * 0.15} 0 C${h * 0.14} ${h * 0.02} ${h * 0.1} ${h * 0.025} ${h * 0.08} 0`} p={tipP} color={INK} w={1.2} />
        </g>,
      );
    }
  } else if (form === 'umbel') {
    const rays = 9;
    for (let i = 0; i < rays; i++) {
      const a = -90 + (i - (rays - 1) / 2) * 15;
      const L = h * 0.16;
      const ex = tip.x + Math.cos((a * Math.PI) / 180) * L;
      const ey = tip.y + Math.sin((a * Math.PI) / 180) * L;
      parts.push(<Drawn key={`ray${i}`} d={`M${tip.x} ${tip.y} L${ex} ${ey}`} p={tipP} color={SAGE} w={1} />);
      if (tipP > 0.7)
        for (let j = 0; j < 5; j++) {
          const b = ((j - 2) * 14 * Math.PI) / 180 + (a * Math.PI) / 180;
          parts.push(<circle key={`fl${i}${j}`} cx={ex + Math.cos(b) * 12} cy={ey + Math.sin(b) * 12} r={2.6} fill={PARCHMENT} stroke={INK} strokeWidth={0.9} />);
        }
    }
  } else if (form === 'berry-branch') {
    [0.55, 0.8, 1].forEach((t, k) => {
      const b = bez(p0, p1, p2, p3, t);
      for (let j = 0; j < 6; j++) {
        const a = rand() * Math.PI * 2;
        const d = 8 + rand() * 16;
        if (tipP > j / 6)
          parts.push(<circle key={`b${k}${j}`} cx={b.x + Math.cos(a) * d + (k % 2 ? 22 : -22)} cy={b.y + Math.sin(a) * d} r={7 + rand() * 3} fill={alpha(ROSE, fillAlpha(0.18, 0.75))} stroke={INK} strokeWidth={1.1} />);
      }
    });
  } else if (form === 'fern') {
    parts.push(<Drawn key="curl" d={`M${tip.x} ${tip.y} c 10 -12 26 -6 22 8 c -3 8 -12 6 -10 0`} p={tipP} color={SAGE} w={1.5} />);
  } else if (form === 'leafy-sprig') {
    parts.push(<g key="tip" transform={`translate(${tip.x} ${tip.y}) rotate(${tip.a})`}><Leaf L={h * 0.07} Wd={h * 0.025} p={tipP} veins={1} /></g>);
  }

  return (
    <g transform={`translate(${x} ${y})${mirror ? ' scale(-1 1)' : ''}`}>
      {rootLines}
      {form !== 'bulb' ? <Drawn d={stem} p={stemP} color={SAGE} w={2} /> : null}
      {parts}
    </g>
  );
};

// A small seed or pod, for specimen detail boxes.
export const Seed: React.FC<{x: number; y: number; s: number; kind: number; p: number}> = ({x, y, s, kind, p}) => {
  const shapes = [
    `M${-s} 0 C${-s} ${-s * 0.7} ${s} ${-s * 0.7} ${s} 0 C${s} ${s * 0.7} ${-s} ${s * 0.7} ${-s} 0 Z M${-s * 0.7} 0 L${s * 0.7} 0`,
    `M0 ${-s} C${s * 0.8} ${-s * 0.6} ${s * 0.8} ${s * 0.6} 0 ${s} C${-s * 0.8} ${s * 0.6} ${-s * 0.8} ${-s * 0.6} 0 ${-s} Z M0 ${-s * 0.7} L0 ${s * 0.7} M${-s * 0.4} ${-s * 0.2} L${s * 0.4} ${-s * 0.2} M${-s * 0.4} ${s * 0.25} L${s * 0.4} ${s * 0.25}`,
    `M${-s} ${s * 0.3} Q0 ${-s * 1.2} ${s} ${s * 0.3} Q0 ${s * 0.8} ${-s} ${s * 0.3} Z M0 ${-s * 0.4} L0 ${s * 0.5}`,
  ];
  return <g transform={`translate(${x} ${y})`}><Drawn d={shapes[kind % 3]} p={p} color={INK} w={1.1} fill={alpha(SAGE, fillAlpha(0.1, 0.35))} /></g>;
};
