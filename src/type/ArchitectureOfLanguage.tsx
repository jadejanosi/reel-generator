// 04. Architecture of Language: an idea drawn as an antique scientific plate.
// Midnight Ink ground, fine Antique Brass construction lines, Peacock semantic nodes,
// Vellum lettering. Each scene adds a node; the structure builds itself.
import React from 'react';
import {AbsoluteFill, Easing, Sequence, useCurrentFrame, useVideoConfig} from 'remotion';
import {ANTIQUE_BRASS, PEACOCK, VELLUM, MIDNIGHT_INK, FELL_SC, FELL, BASKERVILLE, PLEX_MONO} from '../brand';
import {TypeProps, Ground, Grain, Masthead, layoutWords, ramp, tag, W, TYPE_OUTRO} from './kit';

const C = {x: W / 2, y: 960};
const R = 270;
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];

// The fine brass construction drawing: circles, radii and a degree ring, drawn on slowly.
const Construction: React.FC<{p: number; rot: number}> = ({p, rot}) => {
  const ticks = Array.from({length: 72}, (_, i) => i * 5);
  return (
    <g transform={`rotate(${rot} ${C.x} ${C.y})`} stroke={ANTIQUE_BRASS} fill="none">
      {[R * 0.42, R, R * 1.32, R * 1.42].map((r, i) => (
        <circle key={i} cx={C.x} cy={C.y} r={r} strokeWidth={i === 3 ? 1.6 : 1} opacity={0.75} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - p} />
      ))}
      {ticks.map((a, i) => {
        const long = a % 30 === 0;
        const r0 = R * 1.32;
        const r1 = R * (long ? 1.42 : 1.37);
        const rad = (a * Math.PI) / 180;
        return (
          <line
            key={i}
            x1={C.x + Math.cos(rad) * r0}
            y1={C.y + Math.sin(rad) * r0}
            x2={C.x + Math.cos(rad) * r1}
            y2={C.y + Math.sin(rad) * r1}
            strokeWidth={long ? 1.4 : 0.8}
            opacity={i / ticks.length < p ? 0.8 : 0}
          />
        );
      })}
      {Array.from({length: 12}, (_, i) => {
        const rad = (i * 30 * Math.PI) / 180;
        return (
          <line
            key={`r${i}`}
            x1={C.x}
            y1={C.y}
            x2={C.x + Math.cos(rad) * R * 1.32}
            y2={C.y + Math.sin(rad) * R * 1.32}
            strokeWidth={0.6}
            opacity={0.35}
            pathLength={1}
            strokeDasharray="1 1"
            strokeDashoffset={1 - p}
          />
        );
      })}
    </g>
  );
};

export const ArchitectureOfLanguage: React.FC<TypeProps> = (props) => {
  const {fps} = useVideoConfig();
  const f = useCurrentFrame();
  const t = f / fps;
  const total = Math.round(props.durationSeconds * fps);
  const scenes = props.scenes;
  const cur = Math.max(0, scenes.findIndex((s) => t >= s.start && t < s.end));
  const concept = props.header.concept || props.title;

  const nodes = scenes
    .map((s, i) => ({label: tag(s, 'node'), detail: tag(s, 'detail'), scene: i}))
    .filter((n) => n.label);
  const n = Math.max(3, nodes.length);
  const place = (k: number) => {
    const a = -Math.PI / 2 + (k * 2 * Math.PI) / n;
    return {x: C.x + Math.cos(a) * R, y: C.y + Math.sin(a) * R, a};
  };
  const build = ramp(f, 0, 70, Easing.inOut(Easing.cubic));
  const rot = f * 0.03;
  const curNode = nodes.findIndex((nd) => nd.scene === cur);

  return (
    <AbsoluteFill style={{background: MIDNIGHT_INK}}>
      <Ground src="brand/ink-ground.jpg" />
      <svg width={W} height={1920} style={{position: 'absolute', left: 0, top: 0}}>
        <Construction p={build} rot={rot} />
        {nodes.map((nd, k) => {
          const s0 = Math.round(scenes[nd.scene].start * fps);
          const p = ramp(f - s0, 0, 22, Easing.inOut(Easing.cubic));
          if (p <= 0) return null;
          const pt = place(k);
          const prev = k > 0 ? place(k - 1) : null;
          const closing = k === nodes.length - 1 && nodes.length > 2 ? place(0) : null;
          return (
            <g key={k}>
              <line x1={C.x} y1={C.y} x2={pt.x} y2={pt.y} stroke={ANTIQUE_BRASS} strokeWidth={1.4} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - p} />
              {prev ? <line x1={prev.x} y1={prev.y} x2={pt.x} y2={pt.y} stroke={ANTIQUE_BRASS} strokeWidth={1} opacity={0.8} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - p} /> : null}
              {closing ? (
                <line x1={pt.x} y1={pt.y} x2={closing.x} y2={closing.y} stroke={ANTIQUE_BRASS} strokeWidth={1} opacity={0.8} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - ramp(f - s0, 16, 40)} />
              ) : null}
            </g>
          );
        })}
        {/* Peacock semantic nodes with brass rings; the current one pulses. */}
        {nodes.map((nd, k) => {
          const s0 = Math.round(scenes[nd.scene].start * fps);
          const p = ramp(f - s0, 12, 26, Easing.out(Easing.back(2)));
          if (p <= 0) return null;
          const pt = place(k);
          const active = k === curNode;
          const pulse = active ? 1 + 0.08 * Math.sin((f - s0) / 6) : 1;
          return (
            <g key={`n${k}`}>
              <circle cx={pt.x} cy={pt.y} r={(active ? 44 : 30) * p * pulse} fill={PEACOCK} />
              <circle cx={pt.x} cy={pt.y} r={(active ? 54 : 38) * p} fill="none" stroke={ANTIQUE_BRASS} strokeWidth={1.4} />
            </g>
          );
        })}
        <circle cx={C.x} cy={C.y} r={70 * build} fill={MIDNIGHT_INK} stroke={ANTIQUE_BRASS} strokeWidth={1.6} />
        <circle cx={C.x} cy={C.y} r={10 * build} fill={PEACOCK} />
      </svg>
      {/* Labels in Vellum: numbering in Plex Mono, name in Fell SC, gloss in Fell Italic. */}
      {nodes.map((nd, k) => {
        const s0 = Math.round(scenes[nd.scene].start * fps);
        const p = ramp(f - s0, 18, 32);
        if (p <= 0) return null;
        const pt = place(k);
        const [name, gloss] = nd.label.split('|').map((x) => x.trim());
        // Labels sit centred just outside their node (above it in the top half, below it in the bottom half),
        // kept inside the frame.
        const width = 320;
        const up = Math.sin(pt.a) < -0.3;
        const x = Math.min(W - 30 - width, Math.max(30, pt.x + Math.cos(pt.a) * 40 - width / 2));
        const y = up ? pt.y - 170 : pt.y + 62;
        return (
          <div key={k} style={{position: 'absolute', left: x, top: y, width, textAlign: 'center', opacity: p}}>
            <div style={{fontFamily: PLEX_MONO, fontSize: 22, letterSpacing: 3, color: ANTIQUE_BRASS}}>{ROMAN[k] || k + 1}</div>
            <div style={{fontFamily: FELL_SC, fontSize: 42, color: VELLUM, lineHeight: 1.05}}>{name}</div>
            {gloss ? <div style={{fontFamily: FELL, fontStyle: 'italic', fontSize: 32, color: VELLUM, opacity: 0.85}}>{gloss}</div> : null}
          </div>
        );
      })}
      {/* Title plate above, detail text below. */}
      <div style={{position: 'absolute', top: 330, width: W, textAlign: 'center', fontFamily: FELL_SC, fontSize: 60, color: VELLUM, opacity: ramp(f, 6, 26)}}>
        {concept}
      </div>
      <div style={{position: 'absolute', top: 410, left: W / 2 - 180 * build, width: 360 * build, height: 1, background: ANTIQUE_BRASS}} />
      {(() => {
        const nd = nodes[curNode];
        const s = scenes[cur];
        const detail = nd ? nd.detail : tag(s, 'detail');
        if (!detail) return null;
        const s0 = Math.round(s.start * fps);
        const dur = Math.round((s.end - s.start) * fps);
        const p = ramp(f - s0, 24, 40) * (1 - ramp(f - s0, dur - 8, dur));
        const lay = layoutWords(detail, {family: BASKERVILLE, size: 46, maxWidth: 860, lineHeight: 66});
        return (
          <div style={{position: 'absolute', top: 1500, left: (W - lay.width) / 2, width: lay.width + 2, opacity: p, fontFamily: BASKERVILLE, fontSize: 46, lineHeight: '66px', color: VELLUM, textAlign: 'center'}}>
            {detail}
          </div>
        );
      })()}
      {f < total ? <Masthead left={[props.series, props.issue].filter(Boolean).join(' · ')} index={cur} count={scenes.length} /> : null}
      <Sequence from={total} durationInFrames={Math.round(TYPE_OUTRO * fps)} layout="none">
        <Closing brand={props.brand} cta={props.cta} />
      </Sequence>
      <Grain opacity={0.08} />
    </AbsoluteFill>
  );
};

const Closing: React.FC<{brand: string; cta: string}> = ({brand, cta}) => {
  const f = useCurrentFrame();
  const p = ramp(f, 0, 14);
  return (
    <AbsoluteFill>
      <Ground src="brand/ink-ground.jpg" />
      <div style={{position: 'absolute', top: 560, width: W, textAlign: 'center', fontFamily: PLEX_MONO, fontSize: 26, letterSpacing: 4, color: VELLUM, opacity: 0.8 * p, textTransform: 'uppercase'}}>
        {brand}
      </div>
      <div style={{position: 'absolute', top: 620, left: (W - 480 * p) / 2, width: 480 * p, height: 2, background: ANTIQUE_BRASS}} />
      <div style={{position: 'absolute', top: 680, left: 90, width: 900, textAlign: 'center', fontFamily: FELL_SC, fontSize: 84, lineHeight: '96px', color: VELLUM, opacity: p}}>
        {cta}
      </div>
    </AbsoluteFill>
  );
};
