// Jade in Retrograde · Herbarium Plate talking-head composition.
// Layers, back to front: parchment, illustrated background (one of six templates), speaker footage,
// text and subtitles, and (preview only) safe-zone guides.
import React, {useMemo} from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {BgProps, withDefaults} from './types';
import {layoutFor} from './layout';
import {makeMotion, PlateBorder} from './draw';
import {Facts, TEMPLATE_COMPONENTS} from './templates';
import {Speaker} from './Speaker';
import {Guides, TextLayer} from './TextLayer';
import {aspectBetween, moonFact, parseDate, planetFact} from './ephem';
import {INK, LINEN, PARCHMENT, SAGE, OCHRE, ROSE, alpha} from './theme';
import {STYLE, TOPIC} from './style';
import {PLANETS, ZODIAC} from './glyphs';

export const HERBARIUM_FPS = 30;

// Band colors per background: [color, opacity] repeated around the ring.
const RING: Record<string, [string, number][] | null> = {
  'celestial-atlas': [[SAGE, 0.42], [LINEN, 0.9], [SAGE, 0.3], [OCHRE, 0.38]],
  'planetary-herbarium': null,
  observatory: null,
  'lunar-archive': [[OCHRE, 0.42], [LINEN, 0.95], [OCHRE, 0.26], [SAGE, 0.3]],
  grimoire: [[ROSE, 0.42], [LINEN, 0.8], [ROSE, 0.26], [OCHRE, 0.36]],
  dispatch: null,
};

// Rich palette ground: Linen section bands with ochre rules, a Sage-tinted field behind the main diagram,
// and Linen cards behind the side panels. Kept away from the speaker's face.
const RichGround: React.FC<{L: ReturnType<typeof layoutFor>; dark: boolean; p: BgProps}> = ({L, dark, p}) => {
  const band = dark ? alpha(PARCHMENT, 0.06) : alpha(LINEN, 0.5);
  const rule = OCHRE;
  const f = L.feature;
  return (
    <g>
      <rect x={0} y={0} width={1080} height={200} fill={band} />
      <rect x={0} y={1720} width={1080} height={200} fill={band} />
      <line x1={60} y1={200} x2={1020} y2={200} stroke={rule} strokeWidth={1.4} />
      <line x1={60} y1={1720} x2={1020} y2={1720} stroke={rule} strokeWidth={1.4} />
      {RING[p.template] ? (
        // Each department has its own color identity in the band around the main diagram.
        <g>
          {Array.from({length: 24}, (_, i) => {
            const R1 = L.halo ? f.r - 6 : f.r * 1.1;
            const R0 = R1 - (L.halo ? 50 : 36);
            const a0 = (i * 15 - 90) * (Math.PI / 180);
            const a1 = ((i + 1) * 15 - 90) * (Math.PI / 180);
            const pt = (R: number, a: number) => `${(f.cx + R * Math.cos(a)).toFixed(1)} ${(f.cy + R * Math.sin(a)).toFixed(1)}`;
            const [col, al] = RING[p.template]![i % RING[p.template]!.length];
            return <path key={i} d={`M${pt(R1, a0)} A${R1} ${R1} 0 0 1 ${pt(R1, a1)} L${pt(R0, a1)} A${R0} ${R0} 0 0 0 ${pt(R0, a0)} Z`} fill={alpha(col, dark ? al * 1.2 : al)} stroke={dark ? alpha(PARCHMENT, 0.25) : alpha(INK, 0.35)} strokeWidth={0.6} />;
          })}
        </g>
      ) : null}
      {!L.halo ? <circle cx={f.cx} cy={f.cy} r={f.r * 1.1 - 34} fill={dark ? alpha(PARCHMENT, 0.04) : alpha(LINEN, 0.35)} /> : null}
      {p.template === 'grimoire' && dark ? <rect x={0} y={0} width={1080} height={1920} fill={alpha(INK, 0)} /> : null}
    </g>
  );
};

const stampOf = (d: Date, offset: number) => {
  const local = new Date(d.getTime() + offset * 3600000);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const hh = String(local.getUTCHours()).padStart(2, '0');
  const mm = String(local.getUTCMinutes()).padStart(2, '0');
  const zone = offset === 0 ? 'UT' : `UTC${offset > 0 ? '+' : '−'}${Math.abs(offset)}`;
  return `${local.getUTCDate()} ${months[local.getUTCMonth()]} ${local.getUTCFullYear()}, ${hh}:${mm} ${zone}`;
};

export const computeFacts = (p: BgProps): Facts => {
  const date = p.useEphemeris ? parseDate(p.date, p.utcOffset) : null;
  if (!date) return {date: null, stamp: '', p1: null, p2: null, moon: null, aspect: null};
  const p1 = planetFact(p.planet, date);
  const p2 = planetFact(p.planet2, date);
  return {date, stamp: stampOf(date, p.utcOffset), p1, p2, moon: moonFact(date), aspect: aspectBetween(p1.lon, p2.lon)};
};

export const HerbariumTalkingHead: React.FC<Record<string, unknown>> = (raw) => {
  const p = useMemo(() => {
    const q = withDefaults(raw);
    // No topic: drop every name, date, caption and computed fact.
    return q.neutral
      ? {...q, useEphemeris: false, date: '', elements: {...q.elements, labels: false}, text: {hook: '', secondary: '', transit: '', date: '', degree: '', sign: '', figure: '', comparison: '', source: '', cta: ''}, plant: {...q.plant, common: '', botanical: '', specimen: '', ritual: ''}, theme: '', dispatch: {...q.dispatch, edition: '', comparison: false}}
      : q;
  }, [raw]);
  STYLE.rich = p.palette === 'rich';
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const m = makeMotion(frame, fps, durationInFrames, p.intensity, p.intro);
  // Neutral mode: step through the twelve signs and ten planets over the video (loops seamlessly).
  const pt = useMemo(() => p, [p]);
  let pv = pt;
  TOPIC.neutral = pt.neutral && m.k > 0;
  TOPIC.fade = {};
  TOPIC.signT = 999;
  if (TOPIC.neutral) {
    const step = (n: number) => {
      const seg = durationInFrames / n;
      const i = Math.floor(frame / seg) % n;
      const t = (frame - i * seg) / fps;
      const segS = seg / fps;
      return {i, t, fade: Math.max(0, Math.min(1, t / 1.2, (segS - t) / 1.2))};
    };
    const cs = step(12);
    const cp = step(10);
    const sign = ZODIAC[cs.i];
    const planet = PLANETS[cp.i];
    const planet2 = PLANETS[(cp.i + 4) % 10];
    TOPIC.fade = {[sign]: cs.fade, [planet]: cp.fade, [planet2]: cp.fade};
    TOPIC.signT = cs.t;
    pv = {...pt, sign, sign2: ZODIAC[(cs.i + 4) % 12], planet, planet2, constellation: '', aspect: 'trine', moon: {...pt.moon, phase: 'new'}};
  }
  const L = layoutFor(pv);
  const facts = useMemo(() => computeFacts(p), [p]);
  const dark = p.template === 'grimoire' && p.dark;
  const Tpl = TEMPLATE_COMPONENTS[p.template] || TEMPLATE_COMPONENTS['celestial-atlas'];
  const showBg = p.exportMode !== 'overlay';
  const showSpeaker = p.exportMode === 'full';
  const topFree = !(p.text.hook || p.text.secondary || p.text.transit || p.text.figure || p.text.comparison || p.text.source || p.text.date || p.text.degree || p.text.sign);
  const paper = dark ? INK : PARCHMENT;
  const edge = dark ? '#1f1e1b' : LINEN;
  const edgeA = dark ? 0.9 : 0.55;
  return (
    <AbsoluteFill style={{background: showBg ? paper : 'transparent'}}>
      {showBg ? (
        <AbsoluteFill style={{background: `radial-gradient(ellipse 75% 62% at 50% 48%, ${paper} 55%, ${alpha(edge, edgeA)} 100%)`}} />
      ) : null}
      {showBg ? (
        <AbsoluteFill style={{opacity: p.backgroundOpacity, filter: p.backgroundBlur > 0 ? `blur(${p.backgroundBlur}px)` : undefined}}>
          <svg width={1080} height={1920} viewBox="0 0 1080 1920">
            {STYLE.rich ? <RichGround L={L} dark={dark} p={p} /> : null}
            {p.elements.border ? <PlateBorder color={dark ? alpha(PARCHMENT, 0.8) : INK} progress={m.reveal(0, 1.6)} /> : null}
            <Tpl p={pv} L={L} m={m} facts={facts} dark={dark} topFree={topFree} />
          </svg>
        </AbsoluteFill>
      ) : p.elements.border ? (
        <AbsoluteFill>
          <svg width={1080} height={1920} viewBox="0 0 1080 1920">
            <PlateBorder color={INK} progress={m.reveal(0, 1.6)} />
          </svg>
        </AbsoluteFill>
      ) : null}
      {showSpeaker ? <Speaker p={p} L={L} /> : null}
      {p.template !== 'dispatch' || true ? <TextLayer p={p} L={L} m={m} dark={dark} /> : null}
      {p.showGuides ? <Guides p={p} L={L} /> : null}
    </AbsoluteFill>
  );
};
