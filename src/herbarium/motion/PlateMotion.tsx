// "Plate Motion" backgrounds for Jade in Retrograde: real hand-colored plates (Cellarius 1708,
// Library of Congress; Merian 1693 and Thornton's Temple of Flora 1799, The Met; all public domain),
// graded to the Herbarium palette, cut into discs and cards that turn, rock and drift, with
// brand-colored rings, bands, rays, orbiting planets and twinkling stars drawn on top.
// Every motion uses whole cycles over the loop length, so each video loops without a jump.
// Raster layers are drawn on <canvas> (no CSS transforms over big images, which tile in Chrome).
import React, {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {AbsoluteFill, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {FELL, INK, LINEN, OCHRE, PARCHMENT, ROSE, SAGE, alpha} from '../theme';
import {Glyph, ZODIAC} from '../glyphs';
import {rng, moonShadowPath} from '../draw';

export const PLATE_FPS = 30;
export const PLATE_TEMPLATES = ['atlas', 'herbarium', 'observatory', 'lunar', 'grimoire', 'clock', 'midnight', 'starlit'] as const;
export type PlateTemplate = (typeof PLATE_TEMPLATES)[number];
export type PlateMotionProps = {template: PlateTemplate; loopSeconds: number; speed: number};
export const PLATE_DEFAULTS: PlateMotionProps = {template: 'atlas', loopSeconds: 180, speed: 1};

const TAU = Math.PI * 2;
const W = 1080;
const H = 1920;
const P = (n: string) => `herbarium/plates/${n}.webp`;

/* ---------------- motion helpers (whole cycles per loop) ---------------- */
type T = {t: number; L: number};
const turn = ({t, L}: T, turns: number) => (360 * turns * t) / L;
const wave = ({t, L}: T, cycles: number, phase = 0) => Math.sin((TAU * cycles * t) / L + phase);
const pt = (cx: number, cy: number, r: number, deg: number) => ({x: cx + r * Math.cos((deg * Math.PI) / 180), y: cy + r * Math.sin((deg * Math.PI) / 180)});

/* ---------------- layers ---------------- */
type ImgLayer = {
  kind: 'img';
  src: string;
  x: number;
  y: number;
  w: number;
  h?: number; // defaults to w (discs)
  rot?: number; // degrees
  pivotBottom?: boolean; // rotate around the bottom center (plants)
  shadow?: 'disc' | 'card';
  mat?: number; // Linen mat with an Ochre rule around a card
  opacity?: number;
};
type SvgLayer = {kind: 'svg'; node: React.ReactNode};
type Layer = ImgLayer | SvgLayer;
type Ground = {kind: 'sky'; glowX: number; glowY: number} | {kind: 'band'; band: number; glowX: number};
type Scene = {bg: string; glow: string; glowA: number; ground?: Ground; layers: Layer[]; stars: {count: number; colors: string[]; day?: string[]; split?: number}; frame: [string, string]; sweep?: number};

/* Jade in Retrograde web tokens: Starlit Cream + Peacock Midnight (Jade, 2026-12-11). */
const J = {
  page: '#F3ECDC', card: '#FAF6EC', mist: '#C8D8D4', ink: '#14213D', peacockDeep: '#0E6A70', peacock: '#13777E',
  jungle: '#2E7D5B', jungleDeep: '#246B4C', goldDeep: '#B8963A',
  midnight: '#0F1A2E', black: '#0B0C10', skyPeacock: '#1C7C84', peacockLight: '#5FB8BE', cream: '#F1E8D4', gold: '#E6C877',
};

/* ---------------- SVG building blocks ---------------- */
const Band: React.FC<{cx: number; cy: number; r: number; w: number; color: string; edge: string; rot: number; ticks?: number; tickColor?: string; glyphs?: string; numerals?: string}> = ({
  cx, cy, r, w, color, edge, rot, ticks = 0, tickColor = OCHRE, glyphs, numerals,
}) => (
  <g>
    <circle cx={cx} cy={cy} r={r} fill="none" stroke={color} strokeWidth={w} />
    <circle cx={cx} cy={cy} r={r - w / 2} fill="none" stroke={edge} strokeWidth={4} />
    <circle cx={cx} cy={cy} r={r + w / 2} fill="none" stroke={edge} strokeWidth={4} />
    <g transform={`rotate(${rot} ${cx} ${cy})`}>
      {Array.from({length: ticks}, (_, i) => {
        const a = (i / ticks) * 360;
        const big = i % 5 === 0;
        const p1 = pt(cx, cy, r + w / 2 - (big ? w * 0.55 : w * 0.25), a);
        const p2 = pt(cx, cy, r + w / 2, a);
        return <line key={i} x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke={tickColor} strokeWidth={big ? 4 : 2.5} />;
      })}
      {glyphs &&
        ZODIAC.map((s, i) => {
          const p = pt(cx, cy, r, ((i + 0.5) / 12) * 360);
          return <Glyph key={s} name={s} x={p.x} y={p.y} size={w * 0.72} color={glyphs} weight={3.2} />;
        })}
      {numerals &&
        ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'].map((n, i) => {
          const a = (i / 12) * 360 - 60;
          const p = pt(cx, cy, r, a);
          return (
            <text key={n} x={p.x} y={p.y} transform={`rotate(${a + 90} ${p.x} ${p.y})`} textAnchor="middle" dominantBaseline="central" fontFamily={FELL} fontSize={w * 0.66} fill={numerals}>
              {n}
            </text>
          );
        })}
    </g>
  </g>
);

const Rays: React.FC<{cx: number; cy: number; r: number; len: number; count: number; rot: number; colors: string[]; opacity?: number}> = ({cx, cy, r, len, count, rot, colors, opacity = 0.8}) => (
  <g transform={`rotate(${rot} ${cx} ${cy})`} opacity={opacity}>
    {Array.from({length: count}, (_, i) => {
      const a = (i / count) * 360;
      const p1 = pt(cx, cy, r, a);
      const p2 = pt(cx, cy, r + (i % 2 ? len * 0.6 : len), a);
      return <line key={i} x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke={colors[i % colors.length]} strokeWidth={i % 2 ? 3 : 6} strokeLinecap="round" />;
    })}
  </g>
);

type Planet = {rx: number; ry: number; tilt: number; turns: number; color: string; size: number; ph: number; path?: string; dashed?: boolean};
const Orbits: React.FC<{cx: number; cy: number; planets: Planet[]; tt: T; ring?: string; paths?: boolean}> = ({cx, cy, planets, tt, ring = PARCHMENT, paths = true}) => {
  const at = (pl: Planet, a: number) => {
    const x = pl.rx * Math.cos(a);
    const y = pl.ry * Math.sin(a);
    const tr = (pl.tilt * Math.PI) / 180;
    return {x: cx + x * Math.cos(tr) - y * Math.sin(tr), y: cy + x * Math.sin(tr) + y * Math.cos(tr)};
  };
  return (
    <g>
      {paths &&
        planets.map((pl, i) => (
          <ellipse key={`o${i}`} cx={cx} cy={cy} rx={pl.rx} ry={pl.ry} transform={`rotate(${pl.tilt} ${cx} ${cy})`} fill="none" stroke={pl.path ?? SAGE} strokeWidth={3} strokeDasharray={pl.dashed ? '10 10' : undefined} opacity={0.85} />
        ))}
      {planets.map((pl, i) => {
        const a = (TAU * pl.turns * tt.t) / tt.L + pl.ph;
        const pts = Array.from({length: 14}, (_, k) => at(pl, a - Math.sign(pl.turns) * k * 0.05));
        const p0 = pts[0];
        return (
          <g key={`p${i}`}>
            <polyline points={pts.map((q) => `${q.x},${q.y}`).join(' ')} fill="none" stroke={pl.color} strokeWidth={pl.size * 0.5} strokeLinecap="round" opacity={0.45} />
            <circle cx={p0.x} cy={p0.y} r={pl.size + 7} fill={ring} />
            <circle cx={p0.x} cy={p0.y} r={pl.size} fill={pl.color} stroke={OCHRE} strokeWidth={4} />
          </g>
        );
      })}
    </g>
  );
};

// A colored elliptical band that tumbles (its tilt turns and its height breathes), with traveling dashes.
const Hoop: React.FC<{cx: number; cy: number; rx: number; ry: number; tilt: number; w: number; color: string; dash: string; offset: number; edge?: string}> = ({cx, cy, rx, ry, tilt, w, color, dash, offset, edge = INK}) => (
  <g transform={`rotate(${tilt} ${cx} ${cy})`}>
    <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="none" stroke={edge} strokeWidth={w + 6} opacity={0.85} />
    <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="none" stroke={color} strokeWidth={w} />
    <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="none" stroke={dash} strokeWidth={w * 0.22} strokeDasharray="18 26" strokeDashoffset={offset} />
  </g>
);

// A small Moon whose phase keeps cycling.
const PhaseMoon: React.FC<{x: number; y: number; r: number; phase: number}> = ({x, y, r, phase}) => (
  <g>
    <circle cx={x} cy={y} r={r + 8} fill={INK} />
    <circle cx={x} cy={y} r={r} fill={PARCHMENT} stroke={OCHRE} strokeWidth={4} />
    <path d={moonShadowPath(x, y, r, phase)} fill={alpha(INK, 0.88)} />
  </g>
);

const Sparkle: React.FC<{x: number; y: number; s: number; color: string; o: number; rot: number}> = ({x, y, s, color, o, rot}) => {
  if (s <= 0.5 || o <= 0.02) return null;
  const k = s * 0.22;
  const d = `M0 ${-s} Q${k} ${-k} ${s} 0 Q${k} ${k} 0 ${s} Q${-k} ${k} ${-s} 0 Q${-k} ${-k} 0 ${-s}Z`;
  return <path d={d} transform={`translate(${x} ${y}) rotate(${rot})`} fill={color} opacity={o} />;
};

// The website's leafy vine: a wavy stem that travels sideways, leaves that sway, curling tendrils, gold buds.
const Vine: React.FC<{y: number; tt: T; stem: string; leaves: string[]; bud: string; amp?: number}> = ({y, tt, stem, leaves, bud, amp = 26}) => {
  const ph = (TAU * 6 * tt.t) / tt.L;
  const yAt = (x: number) => y + amp * Math.sin((TAU * x) / 360 + ph) + amp * 0.35 * Math.sin((TAU * x) / 150 - ph * 2);
  const slope = (x: number) => (yAt(x + 1) - yAt(x - 1)) / 2;
  const d = Array.from({length: 100}, (_, i) => {
    const x = -40 + i * 12;
    return `${i ? 'L' : 'M'}${x} ${yAt(x).toFixed(1)}`;
  }).join(' ');
  const items: React.ReactNode[] = [];
  for (let k = 0; k < 18; k++) {
    const x = -10 + k * 64;
    const yy = yAt(x);
    const ang = (Math.atan(slope(x)) * 180) / Math.PI;
    const up = k % 2 ? -1 : 1;
    const sz = 40 + (k % 3) * 8;
    const rot = ang + up * 52 + 12 * wave(tt, 30, k);
    items.push(
      <g key={`l${k}`} transform={`translate(${x} ${yy}) rotate(${rot})`}>
        <path d={`M0 0 Q${sz * 0.5} ${-sz * 0.42} ${sz} 0 Q${sz * 0.5} ${sz * 0.42} 0 0Z`} fill={leaves[k % leaves.length]} stroke={stem} strokeWidth={1.5} />
        <line x1={2} y1={0} x2={sz * 0.85} y2={0} stroke={stem} strokeWidth={1.2} opacity={0.7} />
      </g>,
    );
    if (k % 3 === 1) {
      const pts = Array.from({length: 26}, (_, u) => {
        const f = u / 25;
        const rr = 24 * (1 - f * 0.85);
        const a = f * Math.PI * 3.2 + (TAU * 2 * tt.t) / tt.L * (k % 2 ? 1 : -1) * 0.5;
        return `${(x + 10 + f * 30 + rr * Math.cos(a)).toFixed(1)},${(yy - up * (10 + f * 26) + rr * Math.sin(a) * up).toFixed(1)}`;
      });
      items.push(<polyline key={`t${k}`} points={pts.join(' ')} fill="none" stroke={stem} strokeWidth={2.5} strokeLinecap="round" />);
    }
    if (k % 4 === 2) {
      const s = 7 + 4 * Math.max(0, wave(tt, 36, k));
      items.push(<circle key={`b${k}`} cx={x + 20} cy={yAt(x + 20) + up * 8} r={s} fill={bud} />);
    }
  }
  return (
    <g>
      <path d={d} fill="none" stroke={stem} strokeWidth={8} strokeLinecap="round" />
      {items}
    </g>
  );
};

/* ---------------- the pages ---------------- */
const scenes: Record<PlateTemplate, (tt: T) => Scene> = {
  // 01 Celestial Atlas: southern star chart over the planetary spheres, zodiac band, rays, orbits.
  atlas: (tt) => {
    const A = {x: 540, y: 740, d: 1000};
    const ringR = A.d / 2 + 34;
    return {
      bg: PARCHMENT, glow: LINEN, glowA: 0.9, frame: [INK, OCHRE], stars: {count: 70, colors: [OCHRE, OCHRE, ROSE, PARCHMENT]},
      layers: [
        {kind: 'img', src: P('disc-spheres'), x: 540, y: 1560, w: 1560, rot: -turn(tt, 2)},
        {kind: 'svg', node: <Rays cx={A.x} cy={A.y} r={ringR + 48} len={420} count={36} rot={turn(tt, 3)} colors={[ROSE, OCHRE, OCHRE]} />},
        {kind: 'img', src: P('disc-south'), x: A.x, y: A.y, w: A.d, rot: turn(tt, 4), shadow: 'disc'},
        {kind: 'svg', node: (
          <g>
            <Band cx={A.x} cy={A.y} r={ringR} w={56} color={ROSE} edge={OCHRE} rot={-turn(tt, 6)} ticks={72} glyphs={PARCHMENT} />
            <circle cx={A.x} cy={A.y} r={ringR + 44} fill="none" stroke={SAGE} strokeWidth={10} strokeDasharray="2 14" />
            <Orbits cx={A.x} cy={A.y} tt={tt} planets={[
              {rx: 640, ry: 210, tilt: -14, turns: 9, color: ROSE, size: 30, ph: 0, path: OCHRE},
              {rx: 580, ry: 290, tilt: 22, turns: -6, color: OCHRE, size: 36, ph: 2, dashed: true},
              {rx: 690, ry: 160, tilt: 4, turns: 12, color: SAGE, size: 24, ph: 4, path: OCHRE},
              {rx: 520, ry: 400, tilt: -38, turns: -4, color: INK, size: 20, ph: 1, dashed: true},
            ]} />
          </g>
        )},
      ],
    };
  },

  // 02 Planetary Herbarium: Ptolemaic spheres inside tumbling colored hoops, Merian's capers and
  // gorse swaying, Thornton's passionflower card drifting.
  herbarium: (tt) => {
    const C = {x: 560, y: 860};
    const hoops = [
      {rx: 980, k: 0.34, tilt: turn(tt, 1) - 20, w: 40, color: ROSE, dash: PARCHMENT, cyc: 3},
      {rx: 860, k: 0.42, tilt: -turn(tt, 2) + 30, w: 34, color: OCHRE, dash: INK, cyc: 4},
      {rx: 760, k: 0.3, tilt: turn(tt, 3) + 70, w: 30, color: SAGE, dash: PARCHMENT, cyc: 5},
      {rx: 660, k: 0.5, tilt: -turn(tt, 1) - 50, w: 26, color: LINEN, dash: ROSE, cyc: 6},
    ];
    const hoopNodes = hoops.map((h, i) => (
      <Hoop key={i} cx={C.x} cy={C.y} rx={h.rx} ry={h.rx * (h.k + 0.16 * wave(tt, h.cyc, i))} tilt={h.tilt} w={h.w} color={h.color} dash={h.dash} offset={(tt.t / tt.L) * 44 * 400 * (i % 2 ? 1 : -1)} />
    ));
    return {
      bg: PARCHMENT, glow: LINEN, glowA: 0.85, frame: [INK, OCHRE], stars: {count: 55, colors: [OCHRE, ROSE, OCHRE]},
      layers: [
        {kind: 'svg', node: <g>{hoopNodes.slice(0, 2)}</g>},
        {kind: 'img', src: P('disc-ptolemaic'), x: C.x, y: C.y, w: 900, rot: turn(tt, 3), shadow: 'disc'},
        {kind: 'svg', node: (
          <g>
            <Band cx={C.x} cy={C.y} r={482} w={44} color={SAGE} edge={OCHRE} rot={-turn(tt, 5)} ticks={60} tickColor={PARCHMENT} glyphs={PARCHMENT} />
            {hoopNodes.slice(2)}
            <Orbits cx={C.x} cy={C.y} tt={tt} paths={false} planets={[
              {rx: 760, ry: 260, tilt: 10, turns: 8, color: ROSE, size: 30, ph: 0},
              {rx: 640, ry: 330, tilt: -28, turns: -6, color: OCHRE, size: 34, ph: 3},
            ]} />
          </g>
        )},
        {kind: 'img', src: P('passiflora'), x: 830 + 26 * wave(tt, 10), y: 330 + 34 * wave(tt, 8, 1), w: 360, h: 469, rot: 7 + 7 * wave(tt, 12), shadow: 'card', mat: 22},
        {kind: 'img', src: P('merian'), x: 270, y: 1910, w: 700, h: 1046, rot: 7 * wave(tt, 15), pivotBottom: true},
      ],
    };
  },

  // 03 Astrological Observatory: an armillary sphere that swings over Brahe's world system,
  // brass meridian ring, tilting Dried Rose horizon, rays and orbits below.
  observatory: (tt) => {
    const A = {x: 540, y: 700, d: 1040};
    const B = {x: 540, y: 1520, d: 1240};
    const swing = 26 * wave(tt, 9) + turn(tt, 1);
    return {
      bg: PARCHMENT, glow: LINEN, glowA: 0.9, frame: [INK, OCHRE], stars: {count: 60, colors: [OCHRE, OCHRE, ROSE]},
      layers: [
        {kind: 'svg', node: <Rays cx={B.x} cy={B.y} r={B.d / 2 + 10} len={360} count={48} rot={-turn(tt, 4)} colors={[OCHRE, SAGE, OCHRE, ROSE]} />},
        {kind: 'img', src: P('disc-tychonic'), x: B.x, y: B.y, w: B.d, rot: -turn(tt, 2), shadow: 'disc'},
        {kind: 'svg', node: (
          <g>
            <Band cx={B.x} cy={B.y} r={B.d / 2 + 22} w={40} color={SAGE} edge={OCHRE} rot={turn(tt, 5)} ticks={90} tickColor={PARCHMENT} />
            <Orbits cx={B.x} cy={B.y} tt={tt} planets={[
              {rx: 700, ry: 190, tilt: -8, turns: 10, color: ROSE, size: 28, ph: 1, path: OCHRE},
              {rx: 620, ry: 280, tilt: 18, turns: -7, color: OCHRE, size: 32, ph: 4, dashed: true},
            ]} />
          </g>
        )},
        {kind: 'img', src: P('disc-armillary'), x: A.x, y: A.y, w: A.d, rot: swing, shadow: 'disc'},
        {kind: 'svg', node: (
          <g>
            <Band cx={A.x} cy={A.y} r={A.d / 2 + 30} w={52} color={OCHRE} edge={INK} rot={turn(tt, 6)} ticks={72} tickColor={INK} glyphs={INK} />
            <circle cx={A.x} cy={A.y} r={A.d / 2 + 70} fill="none" stroke={ROSE} strokeWidth={12} strokeDasharray="3 16" />
            <Hoop cx={A.x} cy={A.y} rx={680} ry={150 + 110 * wave(tt, 6)} tilt={-14 + 16 * wave(tt, 4, 1)} w={36} color={ROSE} dash={PARCHMENT} offset={(tt.t / tt.L) * 44 * 360} />
          </g>
        )},
      ],
    };
  },

  // 04 Lunar Archive: Hevelius and Riccioli's two lunar hemispheres turning over the phases plate,
  // a ring of Moons whose phases keep cycling, and Ochre ripples.
  lunar: (tt) => {
    const C = {x: 540, y: 960};
    const M1 = {x: 350, y: 520, d: 760};
    const M2 = {x: 730, y: 1430, d: 800};
    const ripple = (cx: number, cy: number, r0: number, ph: number) =>
      [0, 1, 2].map((k) => {
        const u = (((tt.t / 4 + k / 3 + ph) % 1) + 1) % 1;
        return <circle key={k} cx={cx} cy={cy} r={r0 + 30 + u * 200} fill="none" stroke={OCHRE} strokeWidth={8 * (1 - u) + 1} opacity={0.9 * (1 - u)} />;
      });
    const moons = Array.from({length: 10}, (_, i) => {
      const a = (i / 10) * 360 + turn(tt, -2);
      const p = pt(C.x, C.y, 600, a);
      return <PhaseMoon key={i} x={p.x} y={p.y} r={40} phase={(i / 10) * 360 + turn(tt, 12)} />;
    });
    return {
      bg: PARCHMENT, glow: ROSE, glowA: 0.35, frame: [INK, OCHRE], stars: {count: 65, colors: [OCHRE, PARCHMENT, OCHRE]},
      layers: [
        {kind: 'img', src: P('disc-phases'), x: C.x, y: C.y, w: 1480, rot: turn(tt, 1)},
        {kind: 'svg', node: (
          <g>
            <circle cx={C.x} cy={C.y} r={600} fill="none" stroke={SAGE} strokeWidth={14} />
            <circle cx={C.x} cy={C.y} r={600} fill="none" stroke={PARCHMENT} strokeWidth={4} strokeDasharray="6 18" transform={`rotate(${turn(tt, 4)} ${C.x} ${C.y})`} />
            {ripple(M1.x, M1.y, M1.d / 2, 0)}
            {ripple(M2.x, M2.y, M2.d / 2, 0.5)}
          </g>
        )},
        {kind: 'img', src: P('disc-moon-west'), x: M1.x, y: M1.y, w: M1.d, rot: -turn(tt, 3), shadow: 'disc'},
        {kind: 'img', src: P('disc-moon-east'), x: M2.x, y: M2.y, w: M2.d, rot: turn(tt, 3), shadow: 'disc'},
        {kind: 'svg', node: (
          <g>
            <Band cx={M1.x} cy={M1.y} r={M1.d / 2 + 22} w={36} color={ROSE} edge={OCHRE} rot={turn(tt, 6)} ticks={60} tickColor={PARCHMENT} />
            <Band cx={M2.x} cy={M2.y} r={M2.d / 2 + 22} w={36} color={SAGE} edge={OCHRE} rot={-turn(tt, 6)} ticks={60} tickColor={PARCHMENT} />
            {moons}
          </g>
        )},
      ],
    };
  },

  // 05 Seditious Grimoire (dark): the night-sky northern chart on Ink, gold rays, Dried Rose and
  // Ochre rings, a second chart turning against it, many stars.
  grimoire: (tt) => {
    const A = {x: 540, y: 820, d: 1120};
    const B = {x: 540, y: 1660, d: 620};
    return {
      bg: INK, glow: ROSE, glowA: 0.3, frame: [OCHRE, ROSE], stars: {count: 110, colors: [OCHRE, PARCHMENT, OCHRE, ROSE]},
      layers: [
        {kind: 'svg', node: (
          <g>
            <Rays cx={A.x} cy={A.y} r={A.d / 2 + 70} len={520} count={60} rot={turn(tt, 2)} colors={[OCHRE, OCHRE, ROSE]} opacity={0.9} />
            <Rays cx={B.x} cy={B.y} r={B.d / 2 + 40} len={260} count={36} rot={-turn(tt, 4)} colors={[SAGE, OCHRE]} opacity={0.9} />
          </g>
        )},
        {kind: 'img', src: P('disc-north'), x: B.x, y: B.y, w: B.d, rot: -turn(tt, 5)},
        {kind: 'svg', node: <Band cx={B.x} cy={B.y} r={B.d / 2 + 18} w={34} color={SAGE} edge={OCHRE} rot={turn(tt, 8)} ticks={48} tickColor={PARCHMENT} />},
        {kind: 'img', src: P('disc-dark-north'), x: A.x, y: A.y, w: A.d, rot: turn(tt, 4)},
        {kind: 'svg', node: (
          <g>
            <Band cx={A.x} cy={A.y} r={A.d / 2 + 30} w={58} color={OCHRE} edge={ROSE} rot={-turn(tt, 6)} ticks={72} tickColor={INK} glyphs={INK} />
            <circle cx={A.x} cy={A.y} r={A.d / 2 + 72} fill="none" stroke={ROSE} strokeWidth={14} strokeDasharray="2 18" />
            <Orbits cx={A.x} cy={A.y} tt={tt} ring={INK} planets={[
              {rx: 650, ry: 220, tilt: 12, turns: -9, color: ROSE, size: 30, ph: 0, path: PARCHMENT, dashed: true},
              {rx: 600, ry: 330, tilt: -24, turns: 6, color: PARCHMENT, size: 26, ph: 2, path: OCHRE},
              {rx: 700, ry: 150, tilt: -2, turns: 12, color: SAGE, size: 22, ph: 5, path: OCHRE},
            ]} />
          </g>
        )},
      ],
    };
  },

  // 06 Cosmographical Clock (the Astrological Dispatch page): a world dial with turning bands,
  // Roman hours, zodiac, two sweeping hands, and four turning corner plates.
  clock: (tt) => {
    const C = {x: 540, y: 860};
    const hand = (deg: number, len: number, color: string, w: number) => {
      const p = pt(C.x, C.y, len, deg - 90);
      const q = pt(C.x, C.y, 60, deg + 90);
      return (
        <g>
          <line x1={q.x} y1={q.y} x2={p.x} y2={p.y} stroke={INK} strokeWidth={w + 6} strokeLinecap="round" />
          <line x1={q.x} y1={q.y} x2={p.x} y2={p.y} stroke={color} strokeWidth={w} strokeLinecap="round" />
          <circle cx={p.x} cy={p.y} r={w * 1.6} fill={color} stroke={INK} strokeWidth={4} />
        </g>
      );
    };
    const corners: [string, number, number, number][] = [
      ['disc-north', 180, 190, 5], ['disc-dark-north', 900, 190, -5], ['disc-phases', 180, 1730, -4], ['disc-moon-east', 900, 1730, 4],
    ];
    return {
      bg: PARCHMENT, glow: LINEN, glowA: 0.9, frame: [INK, OCHRE], stars: {count: 50, colors: [OCHRE, ROSE]},
      layers: [
        {kind: 'img', src: P('disc-tychonic'), x: 540, y: 1600, w: 640, rot: turn(tt, 3), shadow: 'disc'},
        {kind: 'svg', node: <Rays cx={C.x} cy={C.y} r={600} len={300} count={48} rot={-turn(tt, 2)} colors={[OCHRE, ROSE, OCHRE, SAGE]} />},
        ...corners.map(([src, x, y, k]): ImgLayer => ({kind: 'img', src: P(src), x, y, w: 300, rot: turn(tt, k), shadow: 'disc'})),
        {kind: 'svg', node: (
          <g>
            {corners.map(([, x, y, k], i) => (
              <Band key={i} cx={x} cy={y} r={164} w={24} color={i % 2 ? ROSE : SAGE} edge={OCHRE} rot={-turn(tt, k * 2)} ticks={36} tickColor={PARCHMENT} />
            ))}
            <circle cx={540} cy={1600} r={336} fill="none" stroke={OCHRE} strokeWidth={14} />
            <circle cx={C.x} cy={C.y} r={590} fill={LINEN} stroke={INK} strokeWidth={6} />
            <Band cx={C.x} cy={C.y} r={560} w={48} color={SAGE} edge={OCHRE} rot={-turn(tt, 3)} glyphs={PARCHMENT} />
            <Band cx={C.x} cy={C.y} r={500} w={60} color={PARCHMENT} edge={INK} rot={turn(tt, 1)} ticks={60} tickColor={INK} numerals={INK} />
            <Band cx={C.x} cy={C.y} r={446} w={36} color={ROSE} edge={OCHRE} rot={turn(tt, 4)} ticks={48} tickColor={PARCHMENT} />
          </g>
        )},
        {kind: 'img', src: P('disc-world'), x: C.x, y: C.y, w: 840, rot: -turn(tt, 2)},
        {kind: 'svg', node: (
          <g>
            <circle cx={C.x} cy={C.y} r={421} fill="none" stroke={OCHRE} strokeWidth={8} />
            {hand(turn(tt, 6), 390, ROSE, 12)}
            {hand(turn(tt, 18), 470, OCHRE, 6)}
            <circle cx={C.x} cy={C.y} r={22} fill={INK} stroke={OCHRE} strokeWidth={6} />
          </g>
        )},
      ],
    };
  },

  // 07 Peacock Midnight (web tokens): a constellation chart in a peacock and gold zodiac ring on the night sky,
  // the leafy vine, a turning Moon with peacock-light ripples, gold and cream stars.
  midnight: (tt) => {
    const A = {x: 540, y: 740, d: 980};
    const M = {x: 540, y: 1640, d: 470};
    const ripple = [0, 1, 2].map((k) => {
      const u = (((tt.t / 4 + k / 3) % 1) + 1) % 1;
      return <circle key={k} cx={M.x} cy={M.y} r={M.d / 2 + 40 + u * 220} fill="none" stroke={J.peacockLight} strokeWidth={7 * (1 - u) + 1} opacity={0.85 * (1 - u)} />;
    });
    return {
      bg: J.black, glow: J.skyPeacock, glowA: 0, ground: {kind: 'sky', glowX: 540 + 320 * wave(tt, 3), glowY: 900 + 360 * wave(tt, 2, 1)},
      frame: [J.gold, J.skyPeacock], sweep: 0.07, stars: {count: 150, colors: [J.cream, J.gold, J.cream, J.gold]},
      layers: [
        {kind: 'svg', node: (
          <g>
            <Rays cx={A.x} cy={A.y} r={A.d / 2 + 80} len={460} count={48} rot={turn(tt, 2)} colors={[J.gold, J.skyPeacock, J.gold, J.peacockLight]} opacity={0.85} />
            <circle cx={A.x} cy={A.y} r={A.d / 2 + 120} fill="none" stroke={J.peacockLight} strokeWidth={3} strokeDasharray="4 16" transform={`rotate(${-turn(tt, 3)} ${A.x} ${A.y})`} />
          </g>
        )},
        {kind: 'img', src: P('jir-north'), x: A.x, y: A.y, w: A.d, rot: turn(tt, 4)},
        {kind: 'svg', node: (
          <g>
            <Band cx={A.x} cy={A.y} r={A.d / 2 + 30} w={58} color={J.peacockDeep} edge={J.gold} rot={-turn(tt, 6)} ticks={72} tickColor={J.cream} glyphs={J.cream} />
            <circle cx={A.x} cy={A.y} r={A.d / 2 + 74} fill="none" stroke={J.gold} strokeWidth={12} strokeDasharray="2 16" />
            <Orbits cx={A.x} cy={A.y} tt={tt} ring={J.midnight} planets={[
              {rx: 640, ry: 210, tilt: -12, turns: 9, color: J.gold, size: 28, ph: 0, path: J.gold},
              {rx: 590, ry: 300, tilt: 24, turns: -6, color: J.peacockLight, size: 32, ph: 2, path: J.peacockLight, dashed: true},
              {rx: 690, ry: 150, tilt: 4, turns: 12, color: J.jungle, size: 22, ph: 4, path: J.cream, dashed: true},
            ]} />
            <Vine y={1330} tt={tt} stem={J.jungleDeep} leaves={[J.jungle, J.peacock, J.jungle, J.skyPeacock]} bud={J.gold} />
            {ripple}
          </g>
        )},
        {kind: 'img', src: P('jir-moon'), x: M.x, y: M.y, w: M.d, rot: -turn(tt, 5)},
        {kind: 'svg', node: <Band cx={M.x} cy={M.y} r={M.d / 2 + 20} w={30} color={J.gold} edge={J.peacockLight} rot={turn(tt, 8)} ticks={48} tickColor={J.midnight} />},
      ],
    };
  },

  // 08 Starlit Cream (web tokens): the website's midnight hero band with a swinging armillary sphere,
  // the vine at the edge, and a cream page below with the planetary spheres in peacock and jungle rings.
  starlit: (tt) => {
    const S = {x: 540, y: 1300, d: 860};
    const A = {x: 540, y: 330, d: 540};
    const band = 640;
    const hoops = [
      {rx: 640, k: 0.3, tilt: turn(tt, 1) - 20, w: 30, color: J.peacock, dash: J.card, cyc: 3},
      {rx: 590, k: 0.42, tilt: -turn(tt, 2) + 40, w: 24, color: J.jungle, dash: J.gold, cyc: 4},
    ];
    const hoop = (i: number) => {
      const h = hoops[i];
      return <Hoop key={i} cx={S.x} cy={S.y} rx={h.rx} ry={h.rx * (h.k + 0.16 * wave(tt, h.cyc, i))} tilt={h.tilt} w={h.w} color={h.color} dash={h.dash} edge={J.ink} offset={(tt.t / tt.L) * 44 * 400 * (i ? 1 : -1)} />;
    };
    return {
      bg: J.page, glow: J.mist, glowA: 0, ground: {kind: 'band', band, glowX: 540 + 280 * wave(tt, 4)},
      frame: [J.ink, J.goldDeep], sweep: 0.22, stars: {count: 100, colors: [J.cream, J.gold, J.cream, J.gold], day: [J.goldDeep, J.peacock, J.goldDeep, J.jungle], split: band},
      layers: [
        {kind: 'svg', node: (
          <g>
            {[0, 1, 2, 3].map((k) => <circle key={k} cx={S.x} cy={S.y} r={S.d / 2 + 90 + k * 46} fill="none" stroke={J.mist} strokeWidth={k % 2 ? 3 : 8} strokeDasharray={k % 2 ? '6 14' : undefined} transform={`rotate(${turn(tt, k % 2 ? 4 : -4)} ${S.x} ${S.y})`} />)}
            {hoop(0)}
          </g>
        )},
        {kind: 'img', src: P('jir-spheres'), x: S.x, y: S.y, w: S.d, rot: -turn(tt, 3), shadow: 'disc'},
        {kind: 'svg', node: (
          <g>
            <Band cx={S.x} cy={S.y} r={S.d / 2 + 28} w={52} color={J.peacockDeep} edge={J.goldDeep} rot={turn(tt, 5)} ticks={72} tickColor={J.cream} glyphs={J.cream} />
            {hoop(1)}
            <Orbits cx={S.x} cy={S.y} tt={tt} paths={false} ring={J.card} planets={[
              {rx: 600, ry: 200, tilt: 10, turns: 8, color: J.peacock, size: 30, ph: 0},
              {rx: 540, ry: 290, tilt: -26, turns: -6, color: J.goldDeep, size: 32, ph: 3},
              {rx: 630, ry: 150, tilt: -4, turns: 11, color: J.jungle, size: 22, ph: 5},
            ]} />
            <Rays cx={A.x} cy={A.y} r={A.d / 2 + 50} len={300} count={40} rot={-turn(tt, 3)} colors={[J.gold, J.skyPeacock, J.gold, J.peacockLight]} opacity={0.85} />
          </g>
        )},
        {kind: 'img', src: P('jir-armillary'), x: A.x, y: A.y, w: A.d, rot: 24 * wave(tt, 9) + turn(tt, 1)},
        {kind: 'svg', node: (
          <g>
            <Band cx={A.x} cy={A.y} r={A.d / 2 + 22} w={36} color={J.gold} edge={J.peacockLight} rot={turn(tt, 7)} ticks={60} tickColor={J.midnight} glyphs={J.midnight} />
            <Vine y={band} tt={tt} stem={J.jungleDeep} leaves={[J.jungle, J.peacock, J.jungleDeep, J.jungle]} bud={J.gold} />
          </g>
        )},
      ],
    };
  },
};

/* ---------------- rendering ---------------- */
const useImages = (files: string[]) => {
  const [imgs, setImgs] = useState<Record<string, HTMLImageElement> | null>(null);
  const [handle] = useState(() => delayRender('plate images'));
  useEffect(() => {
    let left = files.length;
    const out: Record<string, HTMLImageElement> = {};
    files.forEach((f) => {
      const i = new Image();
      i.onload = () => {
        out[f] = i;
        left -= 1;
        if (left === 0) {
          setImgs(out);
          continueRender(handle);
        }
      };
      i.src = staticFile(f);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return imgs;
};

type Cam = {zoom: number; x: number; y: number};
type Base = {bg: string; glow: string; glowA: number; ground?: Ground};
const ImgCanvas: React.FC<{layers: ImgLayer[]; imgs: Record<string, HTMLImageElement> | null; cam: Cam; frame: number; base?: Base}> = ({layers, imgs, cam, frame, base}) => {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const c = ref.current;
    if (!c || !imgs) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (base?.ground) {
      const gr = base.ground;
      ctx.fillStyle = base.bg;
      ctx.fillRect(0, 0, W, H);
      const skyH = gr.kind === 'sky' ? H : gr.band;
      const lin = ctx.createLinearGradient(0, 0, 0, skyH);
      lin.addColorStop(0, J.midnight);
      lin.addColorStop(gr.kind === 'sky' ? 0.62 : 0.7, J.midnight);
      lin.addColorStop(1, gr.kind === 'sky' ? J.black : '#13243A');
      ctx.fillStyle = lin;
      ctx.fillRect(0, 0, W, skyH);
      const gy = gr.kind === 'sky' ? gr.glowY : skyH * 0.55;
      const rg = ctx.createRadialGradient(gr.glowX, gy, 0, gr.glowX, gy, gr.kind === 'sky' ? 900 : 520);
      rg.addColorStop(0, alpha(J.skyPeacock, gr.kind === 'sky' ? 0.55 : 0.6));
      rg.addColorStop(1, alpha(J.skyPeacock, 0));
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, W, skyH);
    } else if (base) {
      ctx.fillStyle = base.bg;
      ctx.fillRect(0, 0, W, H);
      const g = ctx.createRadialGradient(W / 2, H * 0.45, 120, W / 2, H * 0.45, 1250);
      g.addColorStop(0, alpha(base.glow, 0));
      g.addColorStop(1, alpha(base.glow, base.glowA));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }
    ctx.translate(W / 2 + cam.x, H / 2 + cam.y);
    ctx.scale(cam.zoom, cam.zoom);
    ctx.translate(-W / 2, -H / 2);
    ctx.imageSmoothingQuality = 'high';
    for (const l of layers) {
      const img = imgs[l.src];
      const w = l.w;
      const h = l.h ?? l.w;
      ctx.save();
      ctx.globalAlpha = l.opacity ?? 1;
      ctx.translate(l.x, l.y);
      ctx.rotate(((l.rot ?? 0) * Math.PI) / 180);
      const ox = -w / 2;
      const oy = l.pivotBottom ? -h : -h / 2;
      if (l.shadow === 'disc') {
        ctx.beginPath();
        ctx.arc(8, 14, w / 2 + 6, 0, TAU);
        ctx.fillStyle = alpha(INK, 0.24);
        ctx.fill();
      }
      if (l.mat) {
        const m = l.mat;
        ctx.fillStyle = alpha(INK, 0.24);
        ctx.fillRect(ox - m + 10, oy - m + 14, w + 2 * m, h + 2 * m);
        ctx.fillStyle = LINEN;
        ctx.fillRect(ox - m, oy - m, w + 2 * m, h + 2 * m);
        ctx.strokeStyle = OCHRE;
        ctx.lineWidth = 3;
        ctx.strokeRect(ox - m / 2, oy - m / 2, w + m, h + m);
      }
      ctx.drawImage(img, ox, oy, w, h);
      if (l.mat) {
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.strokeRect(ox, oy, w, h);
      }
      ctx.restore();
    }
  });
  return <canvas ref={ref} width={W} height={H} data-frame={frame} style={{position: 'absolute', inset: 0}} />;
};

export const PlateMotion: React.FC<PlateMotionProps> = (props) => {
  const p = {...PLATE_DEFAULTS, ...props};
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const L = p.loopSeconds;
  const tt: T = {t: ((frame / fps) * p.speed) % L, L};
  const scene = scenes[p.template](tt);
  const files = scene.layers.filter((l): l is ImgLayer => l.kind === 'img').map((l) => l.src);
  const imgs = useImages(Array.from(new Set(files)));

  // Camera: a breathing zoom and a slow drift, shared by every layer.
  const cam: Cam = {zoom: 1.05 + 0.05 * wave(tt, 12), x: 34 * wave(tt, 9, 1), y: 48 * wave(tt, 6)};
  const camT = `translate(${W / 2 + cam.x} ${H / 2 + cam.y}) scale(${cam.zoom}) translate(${-W / 2} ${-H / 2})`;

  // Group consecutive image layers into one canvas each; the first canvas also paints the ground.
  const groups: Layer[][] = [];
  for (const l of scene.layers) {
    const last = groups[groups.length - 1];
    if (last && last.length && last[0].kind === 'img' && l.kind === 'img') last.push(l);
    else groups.push([l]);
  }
  if (groups[0]?.[0]?.kind !== 'img') groups.unshift([]);

  const r = rng(7 + PLATE_TEMPLATES.indexOf(p.template));
  const stars = Array.from({length: scene.stars.count}, (_, i) => {
    const x = r() * W;
    const y = r() * H;
    const size = 8 + r() * 22;
    const cycles = [30, 36, 45, 60][Math.floor(r() * 4)];
    const tw = Math.max(0, wave(tt, cycles, r() * TAU));
    return {x, y, s: size * (0.25 + 0.75 * tw), o: 0.35 + 0.65 * tw, color: (scene.stars.split !== undefined && y > scene.stars.split ? scene.stars.day ?? scene.stars.colors : scene.stars.colors)[i % scene.stars.colors.length], rot: turn(tt, 8) * (i % 2 ? 1 : -1)};
  });
  const sweep = ((tt.t % 12) / 12) * 2 - 0.5;

  return (
    <AbsoluteFill style={{backgroundColor: scene.bg}}>
      {groups.map((g, i) =>
        g.length === 0 || g[0].kind === 'img' ? (
          <ImgCanvas key={i} layers={g as ImgLayer[]} imgs={imgs} cam={cam} frame={frame} base={i === 0 ? scene : undefined} />
        ) : (
          <svg key={i} width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{position: 'absolute', inset: 0}}>
            <g transform={camT}>{(g[0] as SvgLayer).node}</g>
          </svg>
        ),
      )}
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{position: 'absolute', inset: 0}}>
        <defs>
          <linearGradient id="sweep" x1="0" y1="0" x2="1" y2="0.6">
            <stop offset={Math.min(1, Math.max(0, sweep - 0.12))} stopColor={PARCHMENT} stopOpacity={0} />
            <stop offset={Math.min(1, Math.max(0, sweep))} stopColor={PARCHMENT} stopOpacity={scene.sweep ?? (scene.bg === INK ? 0.12 : 0.3)} />
            <stop offset={Math.min(1, Math.max(0, sweep + 0.12))} stopColor={PARCHMENT} stopOpacity={0} />
          </linearGradient>
        </defs>
        <rect x={0} y={0} width={W} height={H} fill="url(#sweep)" />
        {stars.map((s, i) => <Sparkle key={i} {...s} />)}
        <rect x={26} y={26} width={W - 52} height={H - 52} fill="none" stroke={scene.frame[0]} strokeWidth={6} />
        <rect x={40} y={40} width={W - 80} height={H - 80} fill="none" stroke={scene.frame[1]} strokeWidth={3} />
      </svg>
    </AbsoluteFill>
  );
};
