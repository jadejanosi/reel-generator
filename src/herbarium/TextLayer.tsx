// Optional text: hook, secondary headline, transit name, date, degree, sign, figure label,
// comparison, source, closing call to action, and subtitles. Empty fields are never drawn.
import React from 'react';
import {interpolate, Easing} from 'remotion';
import type {BgProps, Cue} from './types';
import type {Layout} from './layout';
import type {Motion} from './draw';
import {INK, LINEN, PARCHMENT, ROSE, SAGE, FELL, FELL_SC, MONO, SANS, alpha} from './theme';

// "*word*" marks italic emphasis in Dried Rose.
export const Emph: React.FC<{text: string; color?: string; size?: number}> = ({text, color = ROSE}) => (
  <>
    {text.split(/(\*[^*]+\*)/g).map((part, i) =>
      part.startsWith('*') && part.endsWith('*') ? (
        <span key={i} style={{fontStyle: 'italic', color}}>{part.slice(1, -1)}</span>
      ) : (
        <span key={i}>{part}</span>
      ),
    )}
  </>
);

const hookSize = (t: string) => {
  const n = t.replace(/\*/g, '').length;
  return n <= 24 ? 96 : n <= 42 ? 82 : n <= 70 ? 68 : n <= 110 ? 56 : 48;
};

const Appear: React.FC<{m: Motion; at: number; children: React.ReactNode; style?: React.CSSProperties}> = ({m, at, children, style}) => {
  const p = m.reveal(at, m.editorial ? 1.1 : 0.7);
  const rise = m.editorial ? (1 - p) * 26 : (1 - p) * 8;
  const spacing = m.editorial ? (1 - p) * 0.06 : 0;
  return <div style={{...style, opacity: p, transform: `translateY(${rise}px)`, letterSpacing: spacing ? `${spacing}em` : style?.letterSpacing}}>{children}</div>;
};

export const TextLayer: React.FC<{p: BgProps; L: Layout; m: Motion; dark: boolean}> = ({p, L, m, dark}) => {
  const t = p.text;
  const ink = dark ? PARCHMENT : INK;
  const meta = [t.date, t.degree, t.sign].filter(Boolean).join('  ·  ');
  const hasTop = !!(t.hook || t.secondary || t.transit || meta || t.figure || t.comparison || t.source);
  const T = m.total / m.fps;
  const now = m.f / m.fps;
  const ctaOn = !!t.cta && (m.k === 0 ? false : now > T - 3.5);
  const ctaP = t.cta && m.k > 0 ? interpolate(now, [T - 3.5, T - 2.8], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.inOut(Easing.cubic)}) : 0;
  const topFade = 1 - ctaP;
  const news = p.template === 'dispatch';
  const card: React.CSSProperties = news ? {padding: '0 30px', textAlign: 'center'} : {
    background: dark ? alpha(INK, 0.9) : alpha(PARCHMENT, 0.94),
    border: `6px solid ${dark ? alpha(PARCHMENT, 0.18) : LINEN}`,
    outline: `1.5px solid ${dark ? alpha(PARCHMENT, 0.6) : INK}`,
    outlineOffset: -14,
    padding: '34px 46px 32px',
  };
  return (
    <>
      {hasTop && topFade > 0 ? (
        <div style={{position: 'absolute', left: L.headline.x, top: L.headline.y + (news && p.elements.labels ? 168 : 0), width: L.headline.w, opacity: topFade, color: ink}}>
          <div style={card}>
            {t.figure || t.transit ? (
              <Appear m={m} at={0.3} style={{display: 'flex', justifyContent: news ? 'center' : 'space-between', gap: 40, fontFamily: FELL_SC, fontSize: 28, letterSpacing: '0.2em', color: dark ? alpha(PARCHMENT, 0.85) : SAGE}}>
                <span>{t.transit}</span>
                <span>{t.figure}</span>
              </Appear>
            ) : null}
            {t.hook ? (
              <Appear m={m} at={0.5} style={{fontFamily: FELL, fontSize: hookSize(t.hook), lineHeight: 1.08, marginTop: t.figure || t.transit ? 10 : 0}}>
                <Emph text={t.hook} />
              </Appear>
            ) : null}
            {t.secondary ? (
              <Appear m={m} at={0.9} style={{fontFamily: FELL, fontStyle: 'italic', fontSize: 42, lineHeight: 1.2, color: ROSE, marginTop: 12}}>
                {t.secondary.replace(/\*/g, '')}
              </Appear>
            ) : null}
            {t.comparison ? (
              <Appear m={m} at={1.1} style={{fontFamily: SANS, fontSize: 30, lineHeight: 1.35, marginTop: 14}}>
                <Emph text={t.comparison} />
              </Appear>
            ) : null}
            {meta ? (
              <Appear m={m} at={1.2} style={{fontFamily: MONO, fontSize: 25, letterSpacing: '0.06em', marginTop: 18, color: ink}}>
                {meta}
              </Appear>
            ) : null}
            {t.source ? (
              <Appear m={m} at={1.4} style={{fontFamily: MONO, fontSize: 18, marginTop: 14, color: dark ? alpha(PARCHMENT, 0.8) : INK, opacity: 0.85}}>
                {t.source}
              </Appear>
            ) : null}
          </div>
        </div>
      ) : null}
      {ctaOn ? (
        <div style={{position: 'absolute', left: L.headline.x, top: L.headline.y + (news && p.elements.labels ? 168 : 0), width: L.headline.w, opacity: ctaP, color: ink}}>
          <div style={{...card, textAlign: 'center'}}>
            <div style={{fontFamily: FELL, fontSize: 64, lineHeight: 1.1}}><Emph text={t.cta} /></div>
          </div>
        </div>
      ) : null}
      {p.subtitles.enabled ? <Subtitles p={p} L={L} m={m} /> : null}
    </>
  );
};

const Subtitles: React.FC<{p: BgProps; L: Layout; m: Motion}> = ({p, L, m}) => {
  const now = m.f / m.fps;
  const cue: Cue | undefined = p.subtitles.cues.find((c) => now >= c.start && now < c.end);
  if (!cue) return null;
  const style = p.subtitles.style;
  const fade = Math.min(1, (now - cue.start) / 0.15, (cue.end - now) / 0.15);
  const box: React.CSSProperties =
    style === 'parchment-on-ink'
      ? {background: alpha(INK, 0.92), color: PARCHMENT, padding: '14px 26px'}
      : style === 'ink-on-parchment'
        ? {background: alpha(PARCHMENT, 0.95), color: INK, padding: '14px 26px', border: `2px solid ${LINEN}`}
        : {background: alpha(PARCHMENT, 0.9), color: INK, padding: '12px 24px'};
  return (
    <div style={{position: 'absolute', left: L.subtitle.x, top: L.subtitle.y, width: L.subtitle.w, height: L.subtitle.h, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', opacity: fade}}>
      <div style={{...box, fontFamily: SANS, fontWeight: 600, fontSize: 46, lineHeight: 1.2, textAlign: 'center', maxWidth: L.subtitle.w}}>
        {style === 'highlight' ? (
          cue.text.split(/(\*[^*]+\*)/g).map((part, i) =>
            part.startsWith('*') && part.endsWith('*') ? <span key={i} style={{color: ROSE}}>{part.slice(1, -1)}</span> : <span key={i}>{part}</span>,
          )
        ) : (
          cue.text.replace(/\*/g, '')
        )}
      </div>
    </div>
  );
};

// Preview guides: Instagram interface zones, the face zone and the subtitle box. Never in a final render.
export const Guides: React.FC<{p: BgProps; L: Layout}> = ({p, L}) => {
  const s = p.safe;
  const shade = 'rgba(43,42,38,0.28)';
  const line = `2px dashed ${ROSE}`;
  return (
    <>
      <div style={{position: 'absolute', left: 0, top: 0, right: 0, height: s.top, background: shade}} />
      <div style={{position: 'absolute', left: 0, bottom: 0, right: 0, height: s.bottom, background: shade}} />
      <div style={{position: 'absolute', left: 0, top: s.top, width: s.left, bottom: s.bottom, background: shade}} />
      <div style={{position: 'absolute', right: 0, top: s.top, width: s.right, bottom: s.bottom, background: shade}} />
      <div style={{position: 'absolute', left: L.face.x, top: L.face.y, width: L.face.w, height: L.face.h, border: line, borderRadius: '50%'}} />
      <div style={{position: 'absolute', left: L.subtitle.x, top: L.subtitle.y, width: L.subtitle.w, height: L.subtitle.h, border: `2px dashed ${SAGE}`}} />
      <div style={{position: 'absolute', left: 12, top: 12, fontFamily: MONO, fontSize: 22, color: PARCHMENT, background: INK, padding: '4px 10px'}}>
        GUIDES ON: Instagram interface zones (shaded), face zone (rose), subtitles (sage). Turn off before rendering.
      </div>
    </>
  );
};
