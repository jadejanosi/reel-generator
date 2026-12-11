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
import {INK, LINEN, PARCHMENT, alpha} from './theme';

export const HERBARIUM_FPS = 30;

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
  const p = useMemo(() => withDefaults(raw), [raw]);
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const m = makeMotion(frame, fps, durationInFrames, p.intensity);
  const L = layoutFor(p);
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
            {p.elements.border ? <PlateBorder color={dark ? alpha(PARCHMENT, 0.8) : INK} progress={m.reveal(0, 1.6)} /> : null}
            <Tpl p={p} L={L} m={m} facts={facts} dark={dark} topFree={topFree} />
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
