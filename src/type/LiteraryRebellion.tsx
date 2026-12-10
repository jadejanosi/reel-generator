// 03. Literary Rebellion: a passage on Vellum paper, marked up like an editor's proof.
// Midnight Ink printed type, Peacock hand-drawn underlines, circles and margin notes,
// Antique Brass ornaments. Marks stay on the page as the reel goes on.
import React from 'react';
import {AbsoluteFill, Easing, Img, Sequence, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {ANTIQUE_BRASS, PEACOCK, MIDNIGHT_INK, FELL_SC, FELL, BASKERVILLE, PLEX_MONO, ink} from '../brand';
import {TypeProps, Grain, Masthead, layoutWords, ramp, tags, W, H, TYPE_OUTRO, Placed} from './kit';

const SIZE = 66;
const LH = 110;
const PAGE = {x: 110, y: 560, w: 860};

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9']/g, '');
const findPhrase = (words: Placed[], phrase: string): [number, number] | null => {
  const p = phrase.split(/\s+/).map(norm).filter(Boolean);
  if (!p.length) return null;
  for (let i = 0; i + p.length <= words.length; i++) {
    // A word joined to the next by a dash ("point—a") still matches either half.
    if (p.every((w, k) => norm(words[i + k].text) === w || words[i + k].text.split(/[—–]/).some((h) => norm(h) === w)))
      return [i, i + p.length - 1];
  }
  return null;
};

// Deterministic wobble, so the "hand" is the same on every frame and every render.
const wob = (seed: number, k: number) => Math.sin(seed * 9.17 + k * 3.31) * 0.5 + Math.sin(seed * 2.3 + k * 7.9) * 0.5;

// One line-segment per text line covered by the phrase.
const spans = (words: Placed[], r: [number, number]) => {
  const out: {x0: number; x1: number; y: number}[] = [];
  for (let i = r[0]; i <= r[1]; i++) {
    const w = words[i];
    const last = out[out.length - 1];
    if (last && words[i - 1].line === w.line) last.x1 = w.x + w.w;
    else out.push({x0: w.x, x1: w.x + w.w, y: w.y});
  }
  return out;
};

const underlinePath = (s: {x0: number; x1: number; y: number}, seed: number) => {
  const y = PAGE.y + s.y + LH * 0.78;
  const x0 = PAGE.x + s.x0 - 6;
  const x1 = PAGE.x + s.x1 + 10;
  const n = 6;
  let d = `M ${x0} ${y + wob(seed, 0) * 3}`;
  for (let k = 1; k <= n; k++) {
    const x = x0 + ((x1 - x0) * k) / n;
    d += ` L ${x} ${y + wob(seed, k) * 4 - k * 0.6}`;
  }
  return d;
};

const loopPath = (s: {x0: number; x1: number; y: number}, seed: number) => {
  const cx = PAGE.x + (s.x0 + s.x1) / 2;
  const cy = PAGE.y + s.y + LH * 0.45;
  const rx = (s.x1 - s.x0) / 2 + 26;
  const ry = LH * 0.52;
  let d = '';
  const steps = 40;
  for (let k = 0; k <= steps; k++) {
    const a = -Math.PI * 0.85 + (k / steps) * Math.PI * 2.15; // a little past a full turn, like a pen
    const r = 1 + wob(seed, k / 4) * 0.05;
    const x = cx + Math.cos(a) * rx * r;
    const y = cy + Math.sin(a) * ry * r;
    d += `${k ? ' L' : 'M'} ${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return d;
};

type Mark = {kind: 'underline' | 'circle'; phrase: string; scene: number; note: string};

export const LiteraryRebellion: React.FC<TypeProps> = (props) => {
  const {fps} = useVideoConfig();
  const f = useCurrentFrame();
  const t = f / fps;
  const total = Math.round(props.durationSeconds * fps);
  const scenes = props.scenes;
  const cur = Math.max(0, scenes.findIndex((s) => t >= s.start && t < s.end));
  const passage = props.header.passage || '';
  const lay = layoutWords(passage, {family: BASKERVILLE, size: SIZE, maxWidth: PAGE.w, lineHeight: LH});

  const marks: Mark[] = [];
  scenes.forEach((s, i) => {
    const note = tags(s, 'note')[0] || '';
    tags(s, 'underline').forEach((p) => marks.push({kind: 'underline', phrase: p, scene: i, note}));
    tags(s, 'circle').forEach((p) => marks.push({kind: 'circle', phrase: p, scene: i, note}));
  });

  // The page drifts slowly, like a sheet under a lamp. Translation only:
  // an animated rotate/scale over the paper images made Chrome tile frames.
  const driftX = 6 * Math.sin(f / 160);
  const driftY = -24 * ramp(f, 0, total, Easing.inOut(Easing.sin));
  const appear = ramp(f, 0, 20);
  const textBottom = PAGE.y + lay.lines * LH;

  return (
    <AbsoluteFill style={{background: MIDNIGHT_INK}}>
      <AbsoluteFill style={{transform: `translate(${driftX}px, ${driftY}px)`}}>
        {/* A second sheet underneath, for layered depth. */}
        {/* Hard, offset shadows instead of CSS box-shadow: blurred shadows made Chrome tile some frames. */}
        <div style={{position: 'absolute', left: 58, top: 176, width: W - 60, height: H - 260, transform: 'rotate(3deg)', background: ink(0.55)}} />
        <div style={{position: 'absolute', left: 40, top: 150, width: W - 60, height: H - 260, transform: 'rotate(3deg)', overflow: 'hidden'}}>
          <Img src={staticFile('brand/vellum-paper.jpg')} style={{width: W, height: H}} />
          <AbsoluteFill style={{background: ink(0.18)}} />
        </div>
        <div style={{position: 'absolute', left: 44, top: 150, width: W - 60, height: H - 240, background: ink(0.45), opacity: appear}} />
        <div style={{position: 'absolute', left: 30, top: 130, width: W - 60, height: H - 240, overflow: 'hidden', opacity: appear}}>
          <Img src={staticFile('brand/vellum-paper.jpg')} style={{width: W, height: H}} />
        </div>
        {/* Brass ornaments: running head between double rules. */}
        <div style={{position: 'absolute', top: 360, left: PAGE.x, width: PAGE.w, height: 1, background: ANTIQUE_BRASS, opacity: appear}} />
        <div style={{position: 'absolute', top: 366, left: PAGE.x, width: PAGE.w, height: 3, background: ANTIQUE_BRASS, opacity: appear}} />
        <div style={{position: 'absolute', top: 392, left: PAGE.x, width: PAGE.w, display: 'flex', justifyContent: 'space-between', fontFamily: FELL_SC, fontSize: 34, color: MIDNIGHT_INK, opacity: appear}}>
          <span>{props.header.work || ''}</span>
          <span style={{display: 'inline-block', width: 14, height: 14, marginTop: 14, background: ANTIQUE_BRASS, transform: 'rotate(45deg)'}} />
          <span>{props.header.author || ''}</span>
        </div>
        <div style={{position: 'absolute', top: 456, left: PAGE.x, width: PAGE.w, height: 1, background: ANTIQUE_BRASS, opacity: appear}} />
        {/* The printed passage. */}
        {lay.words.map((w, i) => {
          const q = ramp(f, 6 + i * 0.9, 16 + i * 0.9);
          return (
            <span key={i} style={{position: 'absolute', left: PAGE.x + w.x, top: PAGE.y + w.y, whiteSpace: 'nowrap', fontFamily: BASKERVILLE, fontSize: SIZE, lineHeight: `${LH}px`, color: MIDNIGHT_INK, opacity: q}}>
              {w.text}
            </span>
          );
        })}
        <div style={{position: 'absolute', top: textBottom + 40, left: PAGE.x, width: PAGE.w, textAlign: 'center', fontFamily: PLEX_MONO, fontSize: 24, letterSpacing: 4, color: ANTIQUE_BRASS, opacity: appear}}>
          — {props.header.year || ''} —
        </div>
        {/* Brass tailpiece near the foot of the page. */}
        <div style={{position: 'absolute', top: 1680, left: W / 2 - 160, width: 320 * appear, height: 1, background: ANTIQUE_BRASS}} />
        <div style={{position: 'absolute', top: 1673, left: W / 2 - 8, width: 16, height: 16, background: ANTIQUE_BRASS, transform: 'rotate(45deg)', opacity: appear}} />
        {/* Peacock editorial marks, drawn on in their scene and kept afterwards. */}
        <svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0}}>
          {marks.map((m, mi) => {
            const r = findPhrase(lay.words, m.phrase);
            if (!r) return null;
            const s0 = Math.round(scenes[m.scene].start * fps);
            const p = ramp(f - s0, 8, 30, Easing.inOut(Easing.cubic));
            if (p <= 0) return null;
            return spans(lay.words, r).map((s, k) => (
              <path
                key={`${mi}-${k}`}
                d={m.kind === 'circle' ? loopPath(s, mi * 7 + k) : underlinePath(s, mi * 7 + k)}
                fill="none"
                stroke={PEACOCK}
                strokeWidth={m.kind === 'circle' ? 4 : 5}
                strokeLinecap="round"
                strokeLinejoin="round"
                pathLength={1}
                strokeDasharray="1 1"
                strokeDashoffset={1 - p}
              />
            ));
          })}
        </svg>
      </AbsoluteFill>
      {/* Margin notes for the current scene, in the editor's hand (IM Fell English Italic). */}
      {marks
        .filter((m) => m.scene === cur && m.note)
        .slice(0, 1)
        .map((m, k) => {
          const s0 = Math.round(scenes[m.scene].start * fps);
          const p = ramp(f - s0, 26, 42);
          return (
            <div
              key={k}
              style={{
                position: 'absolute',
                left: 120,
                top: Math.max(textBottom + 140, 1180),
                width: 840,
                transform: `rotate(-2.5deg) translateY(${(1 - p) * 20}px)`,
                opacity: p,
                fontFamily: FELL,
                fontStyle: 'italic',
                fontSize: 64,
                lineHeight: 1.15,
                color: PEACOCK,
              }}
            >
              {m.note}
            </div>
          );
        })}
      {f < total ? <Masthead left={[props.series, props.issue].filter(Boolean).join(' · ')} index={cur} count={scenes.length} color={MIDNIGHT_INK} /> : null}
      <Sequence from={total} durationInFrames={Math.round(TYPE_OUTRO * fps)} layout="none">
        <Closing brand={props.brand} cta={props.cta} />
      </Sequence>
      <Grain opacity={0.1} />
    </AbsoluteFill>
  );
};

const Closing: React.FC<{brand: string; cta: string}> = ({brand, cta}) => {
  const f = useCurrentFrame();
  const p = ramp(f, 0, 14);
  return (
    <AbsoluteFill>
      <Img src={staticFile('brand/vellum-paper.jpg')} style={{width: W, height: H}} />
      <div style={{position: 'absolute', top: 560, width: W, textAlign: 'center', fontFamily: PLEX_MONO, fontSize: 26, letterSpacing: 4, color: MIDNIGHT_INK, opacity: 0.8 * p, textTransform: 'uppercase'}}>
        {brand}
      </div>
      <div style={{position: 'absolute', top: 620, left: (W - 480 * p) / 2, width: 480 * p, height: 2, background: ANTIQUE_BRASS}} />
      <div style={{position: 'absolute', top: 680, left: 90, width: 900, textAlign: 'center', fontFamily: FELL_SC, fontSize: 84, lineHeight: '96px', color: MIDNIGHT_INK, opacity: p}}>
        {cta}
      </div>
    </AbsoluteFill>
  );
};

