// "Plate Motion" backgrounds for Jade in Retrograde: real hand-colored 1708 Cellarius plates
// (Library of Congress, public domain), graded to the Herbarium palette, cut into discs that
// turn visibly, with brand-colored rings, orbiting planets, rays and twinkling stars drawn on top.
// Every motion uses whole cycles over the loop length, so the video loops without a jump.
import React, {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {AbsoluteFill, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {INK, LINEN, OCHRE, PARCHMENT, ROSE, SAGE, alpha} from '../theme';
import {Glyph, ZODIAC} from '../glyphs';
import {rng} from '../draw';

export const PLATE_FPS = 30;
export type PlateMotionProps = {template: 'atlas'; loopSeconds: number; speed: number};
export const PLATE_DEFAULTS: PlateMotionProps = {template: 'atlas', loopSeconds: 180, speed: 1};

const TAU = Math.PI * 2;
const W = 1080;
const H = 1920;

const useImages = (files: string[]) => {
  const [imgs, setImgs] = useState<HTMLImageElement[] | null>(null);
  const [handle] = useState(() => delayRender('plate images'));
  useEffect(() => {
    let left = files.length;
    const list = files.map((f) => {
      const i = new Image();
      i.onload = () => {
        left -= 1;
        if (left === 0) {
          setImgs(list);
          continueRender(handle);
        }
      };
      i.src = staticFile(f);
      return i;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return imgs;
};

// Angle in degrees after `t` seconds for a part that makes `turns` whole turns per loop.
const turn = (t: number, L: number, turns: number) => (360 * turns * t) / L;
const wave = (t: number, L: number, cycles: number, phase = 0) => Math.sin((TAU * cycles * t) / L + phase);

const drawDisc = (ctx: CanvasRenderingContext2D, img: HTMLImageElement, cx: number, cy: number, d: number, deg: number) => {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((deg * Math.PI) / 180);
  ctx.drawImage(img, -d / 2, -d / 2, d, d);
  ctx.restore();
};

const Sparkle: React.FC<{x: number; y: number; s: number; color: string; o: number; rot: number}> = ({x, y, s, color, o, rot}) => {
  if (s <= 0.5 || o <= 0.02) return null;
  const k = s * 0.22;
  const d = `M0 ${-s} Q${k} ${-k} ${s} 0 Q${k} ${k} 0 ${s} Q${-k} ${k} ${-s} 0 Q${-k} ${-k} 0 ${-s}Z`;
  return <path d={d} transform={`translate(${x} ${y}) rotate(${rot})`} fill={color} opacity={o} />;
};

export const PlateMotion: React.FC<PlateMotionProps> = (props) => {
  const p = {...PLATE_DEFAULTS, ...props};
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const L = p.loopSeconds;
  const t = ((frame / fps) * p.speed) % L;
  const imgs = useImages(['herbarium/plates/disc-south.png', 'herbarium/plates/disc-spheres.png']);
  const ref = useRef<HTMLCanvasElement>(null);

  // Camera: a breathing zoom and a slow drift, the same for the canvas and the SVG layers.
  const zoom = 1.05 + 0.05 * wave(t, L, 12);
  const camX = 34 * wave(t, L, 9, 1);
  const camY = 48 * wave(t, L, 6);
  const cam = `translate(${W / 2 + camX} ${H / 2 + camY}) scale(${zoom}) translate(${-W / 2} ${-H / 2})`;

  // Layout (frame coordinates before the camera).
  const A = {x: 540, y: 740, d: 1000}; // star chart disc
  const B = {x: 540, y: 1560, d: 1560}; // planetary spheres disc
  const rotA = turn(t, L, 4); // a full turn every 45 s
  const rotB = -turn(t, L, 2); // the other way, every 90 s
  const rotRing = -turn(t, L, 6); // zodiac band, every 30 s
  const rotRays = turn(t, L, 3);

  useLayoutEffect(() => {
    const c = ref.current;
    if (!c || !imgs) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PARCHMENT;
    ctx.fillRect(0, 0, W, H);
    // warm Linen glow behind the machinery
    const g = ctx.createRadialGradient(W / 2, H * 0.45, 100, W / 2, H * 0.45, 1200);
    g.addColorStop(0, alpha(LINEN, 0.0));
    g.addColorStop(1, alpha(LINEN, 0.9));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.translate(W / 2 + camX, H / 2 + camY);
    ctx.scale(zoom, zoom);
    ctx.translate(-W / 2, -H / 2);
    ctx.imageSmoothingQuality = 'high';
    drawDisc(ctx, imgs[1], B.x, B.y, B.d, rotB);
  }, [imgs, frame, camX, camY, zoom, rotB, B.x, B.y, B.d]);

  // A second canvas for the front disc so the rays and orbits can sit between the two discs.
  const ref2 = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const c = ref2.current;
    if (!c || !imgs) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.translate(W / 2 + camX, H / 2 + camY);
    ctx.scale(zoom, zoom);
    ctx.translate(-W / 2, -H / 2);
    // soft Ink shadow ring under the disc (drawn, not a CSS shadow)
    ctx.beginPath();
    ctx.arc(A.x + 10, A.y + 16, A.d / 2 + 6, 0, TAU);
    ctx.fillStyle = alpha(INK, 0.22);
    ctx.fill();
    ctx.imageSmoothingQuality = 'high';
    drawDisc(ctx, imgs[0], A.x, A.y, A.d, rotA);
  }, [imgs, frame, camX, camY, zoom, rotA, A.x, A.y, A.d]);

  // Stars: fixed seeded positions, each pulsing with a whole number of cycles per loop.
  const r = rng(7);
  const stars = Array.from({length: 70}, (_, i) => {
    const x = r() * W;
    const y = r() * H;
    const size = 8 + r() * 22;
    const cycles = [30, 36, 45, 60][Math.floor(r() * 4)];
    const ph = r() * TAU;
    const tw = Math.max(0, wave(t, L, cycles, ph));
    const color = i % 7 === 0 ? ROSE : i % 5 === 0 ? PARCHMENT : OCHRE;
    return {x, y, s: size * (0.25 + 0.75 * tw), o: 0.35 + 0.65 * tw, color, rot: turn(t, L, 8) * (i % 2 ? 1 : -1)};
  });

  // Planets on tilted orbits around the star chart, with trailing arcs.
  const planets = [
    {rx: 640, ry: 210, tilt: -14, turns: 9, color: ROSE, size: 30, ph: 0},
    {rx: 580, ry: 290, tilt: 22, turns: -6, color: OCHRE, size: 36, ph: 2},
    {rx: 690, ry: 160, tilt: 4, turns: 12, color: SAGE, size: 24, ph: 4},
    {rx: 520, ry: 400, tilt: -38, turns: -4, color: INK, size: 20, ph: 1},
  ];
  const ellipsePt = (rx: number, ry: number, tilt: number, a: number) => {
    const x = rx * Math.cos(a);
    const y = ry * Math.sin(a);
    const tr = (tilt * Math.PI) / 180;
    return {x: A.x + x * Math.cos(tr) - y * Math.sin(tr), y: A.y + x * Math.sin(tr) + y * Math.cos(tr)};
  };

  const ringR = A.d / 2 + 34;
  const band = 56;

  // Light sweep across the plates every 12 s.
  const sweep = ((t % 12) / 12) * 2 - 0.5; // -0.5..1.5

  return (
    <AbsoluteFill style={{backgroundColor: PARCHMENT}}>
      <canvas ref={ref} width={W} height={H} style={{position: 'absolute', inset: 0}} />
      {/* layer between the discs: sun rays, orbit paths */}
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{position: 'absolute', inset: 0}}>
        <g transform={cam}>
          <g transform={`rotate(${rotRays} ${A.x} ${A.y})`}>
            {Array.from({length: 36}, (_, i) => {
              const a = (i / 36) * TAU;
              const r1 = ringR + band / 2 + 20;
              const r2 = r1 + (i % 2 ? 260 : 420);
              return (
                <line key={i} x1={A.x + r1 * Math.cos(a)} y1={A.y + r1 * Math.sin(a)} x2={A.x + r2 * Math.cos(a)} y2={A.y + r2 * Math.sin(a)}
                  stroke={i % 3 === 0 ? ROSE : OCHRE} strokeWidth={i % 2 ? 3 : 6} strokeLinecap="round" opacity={0.75} />
              );
            })}
          </g>
        </g>
      </svg>
      <canvas ref={ref2} width={W} height={H} style={{position: 'absolute', inset: 0}} />
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{position: 'absolute', inset: 0}}>
        <defs>
          <linearGradient id="sweep" x1="0" y1="0" x2="1" y2="0.6">
            <stop offset={Math.max(0, sweep - 0.12)} stopColor={PARCHMENT} stopOpacity={0} />
            <stop offset={sweep} stopColor={PARCHMENT} stopOpacity={0.32} />
            <stop offset={Math.min(1, sweep + 0.12)} stopColor={PARCHMENT} stopOpacity={0} />
          </linearGradient>
        </defs>
        <g transform={cam}>
          {/* zodiac band: Dried Rose with Parchment glyphs and Ochre ticks */}
          <circle cx={A.x} cy={A.y} r={ringR} fill="none" stroke={ROSE} strokeWidth={band} />
          <circle cx={A.x} cy={A.y} r={ringR - band / 2} fill="none" stroke={OCHRE} strokeWidth={5} />
          <circle cx={A.x} cy={A.y} r={ringR + band / 2} fill="none" stroke={OCHRE} strokeWidth={5} />
          <circle cx={A.x} cy={A.y} r={ringR + band / 2 + 16} fill="none" stroke={SAGE} strokeWidth={10} strokeDasharray="2 14" />
          <g transform={`rotate(${rotRing} ${A.x} ${A.y})`}>
            {Array.from({length: 72}, (_, i) => {
              const a = (i / 72) * TAU;
              const r1 = ringR + band / 2 - (i % 6 === 0 ? band : 12);
              const r2 = ringR + band / 2;
              return <line key={i} x1={A.x + r1 * Math.cos(a)} y1={A.y + r1 * Math.sin(a)} x2={A.x + r2 * Math.cos(a)} y2={A.y + r2 * Math.sin(a)} stroke={OCHRE} strokeWidth={i % 6 === 0 ? 4 : 2.5} />;
            })}
            {ZODIAC.map((s, i) => {
              const a = ((i + 0.5) / 12) * TAU;
              return <Glyph key={s} name={s} x={A.x + ringR * Math.cos(a)} y={A.y + ringR * Math.sin(a)} size={40} color={PARCHMENT} weight={3.2} />;
            })}
          </g>
          {/* orbits and planets */}
          {planets.map((pl, i) => (
            <ellipse key={`o${i}`} cx={A.x} cy={A.y} rx={pl.rx} ry={pl.ry} transform={`rotate(${pl.tilt} ${A.x} ${A.y})`} fill="none"
              stroke={i % 2 ? SAGE : OCHRE} strokeWidth={3} strokeDasharray={i % 2 ? '10 10' : undefined} opacity={0.85} />
          ))}
          {planets.map((pl, i) => {
            const a = (TAU * pl.turns * t) / L + pl.ph;
            const pts = Array.from({length: 14}, (_, k) => ellipsePt(pl.rx, pl.ry, pl.tilt, a - Math.sign(pl.turns) * k * 0.05));
            const pos = pts[0];
            return (
              <g key={`p${i}`}>
                <polyline points={pts.map((q) => `${q.x},${q.y}`).join(' ')} fill="none" stroke={pl.color} strokeWidth={pl.size * 0.5} strokeLinecap="round" opacity={0.45} />
                <circle cx={pos.x} cy={pos.y} r={pl.size + 7} fill={PARCHMENT} />
                <circle cx={pos.x} cy={pos.y} r={pl.size} fill={pl.color} stroke={OCHRE} strokeWidth={4} />
              </g>
            );
          })}
          <rect x={-200} y={-200} width={W + 400} height={H + 400} fill="url(#sweep)" />
        </g>
        {stars.map((s, i) => <Sparkle key={i} {...s} />)}
        {/* plate border */}
        <rect x={26} y={26} width={W - 52} height={H - 52} fill="none" stroke={INK} strokeWidth={6} />
        <rect x={40} y={40} width={W - 80} height={H - 80} fill="none" stroke={OCHRE} strokeWidth={3} />
      </svg>
    </AbsoluteFill>
  );
};
