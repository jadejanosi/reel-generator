// 02. Forbidden Vocabulary: one rare word per reel.
// Peacock and Midnight Ink grounds, monumental cropped Vellum lettering, Antique Brass editorial marks.
import React from 'react';
import {AbsoluteFill, Easing, interpolate, Sequence, useCurrentFrame, useVideoConfig} from 'remotion';
import {ANTIQUE_BRASS, VELLUM, MIDNIGHT_INK, FELL_SC, FELL, BASKERVILLE, PLEX_MONO, vellum} from '../brand';
import {TypeProps, TypeScene, Ground, Grain, Masthead, measure, layoutWords, ramp, tag, W, H, TYPE_OUTRO} from './kit';

const SLIDE = 9;
const grounds = ['brand/peacock-ground.jpg', 'brand/ink-ground.jpg'];

const Rule: React.FC<{y: number; p: number; x?: number; w?: number}> = ({y, p, x = 72, w = W - 144}) => (
  <div style={{position: 'absolute', top: y, left: x, width: w * p, height: 2, background: ANTIQUE_BRASS}} />
);

const Mono: React.FC<{y: number; x?: number; children: React.ReactNode; o?: number; size?: number}> = ({
  y,
  x = 72,
  children,
  o = 1,
  size = 26,
}) => (
  <div
    style={{
      position: 'absolute',
      top: y,
      left: x,
      fontFamily: PLEX_MONO,
      fontSize: size,
      letterSpacing: 4,
      color: ANTIQUE_BRASS,
      opacity: o,
      textTransform: 'uppercase',
    }}
  >
    {children}
  </div>
);

/* The word itself: oversized, cropped, panning across the frame. */
const WordBeat: React.FC<{word: string; pos: string; dur: number; closing?: boolean}> = ({word, pos, dur, closing}) => {
  const f = useCurrentFrame();
  const size = 560;
  const width = measure(word, FELL_SC, size);
  const startX = 60;
  const endX = Math.min(60, W - width - 60);
  const x = interpolate(f, [0, dur], [startX, endX], {extrapolateRight: 'clamp', easing: Easing.inOut(Easing.sin)});
  const p = ramp(f, 4, 26);
  return (
    <>
      <Rule y={560} p={ramp(f, 0, 18)} />
      <Mono y={512} o={ramp(f, 6, 20)}>
        {pos ? `${pos} · ` : ''}forbidden vocabulary
      </Mono>
      <div style={{position: 'absolute', top: 600, left: x, whiteSpace: 'nowrap', fontFamily: FELL_SC, fontSize: size, lineHeight: 1, color: VELLUM}}>
        {word.split('').map((ch, i) => {
          const q = ramp(f, 2 + i * 2, 18 + i * 2);
          return (
            <span key={i} style={{display: 'inline-block', transform: `translateY(${(1 - q) * 260}px)`, opacity: q}}>
              {ch === ' ' ? ' ' : ch}
            </span>
          );
        })}
      </div>
      <Rule y={1190} p={p} x={W - 72 - (W - 144) * p} />
      {closing ? null : (
        <Mono y={1214} x={W - 72 - 420} o={ramp(f, 20, 34)}>
          <span style={{display: 'inline-block', width: 420, textAlign: 'right'}}>listen ↓</span>
        </Mono>
      )}
    </>
  );
};

// The word again, oversized and faint, cropped by the bottom edge: keeps every beat monumental.
const Ghost: React.FC<{word: string; top: number}> = ({word, top}) => {
  const f = useCurrentFrame();
  return (
    <div style={{position: 'absolute', top, left: interpolate(f, [0, 300], [-40, -260]), whiteSpace: 'nowrap', fontFamily: FELL_SC, fontSize: 520, lineHeight: 1, color: vellum(0.08)}}>
      {word}
    </div>
  );
};

const PronunciationBeat: React.FC<{word: string; say: string; pos: string}> = ({word, say, pos}) => {
  const f = useCurrentFrame();
  const size = Math.min(170, (170 * 936) / Math.max(1, measure(word, FELL_SC, 170)));
  const parts = say.split(/([-·\s]+)/);
  return (
    <>
      <Ghost word={word} top={1180} />
      <div style={{position: 'absolute', top: 470, left: 72, fontFamily: FELL_SC, fontSize: size, color: VELLUM, opacity: ramp(f, 0, 14)}}>
        {word}
      </div>
      <Rule y={470 + size * 1.25} p={ramp(f, 6, 24)} />
      <div style={{position: 'absolute', top: 520 + size * 1.25, left: 72, right: 72, fontFamily: PLEX_MONO, fontSize: 60, color: ANTIQUE_BRASS, letterSpacing: 2}}>
        {parts.map((s, i) => (
          <span key={i} style={{opacity: ramp(f, 12 + i * 4, 22 + i * 4)}}>
            {s}
          </span>
        ))}
      </div>
      <div style={{position: 'absolute', top: 640 + size * 1.25, left: 72, fontFamily: FELL, fontStyle: 'italic', fontSize: 64, color: VELLUM, opacity: ramp(f, 30, 44)}}>
        {pos}
      </div>
    </>
  );
};

const OriginBeat: React.FC<{word: string; origin: string; first: string}> = ({word, origin, first}) => {
  const f = useCurrentFrame();
  const lay = layoutWords(origin, {family: FELL, size: 66, maxWidth: 900, lineHeight: 84, style: 'italic'});
  return (
    <>
      {/* A giant cropped initial behind the text. */}
      <div style={{position: 'absolute', top: 260, left: -120, fontFamily: FELL_SC, fontSize: 1500, lineHeight: 1, color: vellum(0.09), transform: `translateX(${interpolate(f, [0, 200], [0, -60])}px)`}}>
        {word.slice(0, 1)}
      </div>
      <Mono y={440} o={ramp(f, 0, 12)}>
        Origin
      </Mono>
      <Rule y={488} p={ramp(f, 2, 20)} w={300} />
      <div style={{position: 'absolute', top: 530, left: 72}}>
        {lay.words.map((wd, i) => {
          const q = ramp(f, 8 + i * 1.5, 20 + i * 1.5);
          return (
            <span
              key={i}
              style={{position: 'absolute', left: wd.x, top: wd.y + (1 - q) * 24, whiteSpace: 'nowrap', fontFamily: FELL, fontStyle: 'italic', fontSize: 66, color: VELLUM, opacity: q}}
            >
              {wd.text}
            </span>
          );
        })}
      </div>
      {first ? (
        <>
          <Mono y={560 + lay.lines * 84 + 80} o={ramp(f, 30, 42)}>
            First known use
          </Mono>
          <div style={{position: 'absolute', top: 600 + lay.lines * 84 + 80, left: 66, fontFamily: PLEX_MONO, fontSize: 200, lineHeight: 1, color: ANTIQUE_BRASS, opacity: ramp(f, 34, 50)}}>
            {first}
          </div>
        </>
      ) : null}
    </>
  );
};

const DefinitionBeat: React.FC<{defs: string[]; word: string}> = ({defs, word}) => {
  const f = useCurrentFrame();
  let y = 540;
  return (
    <>
      <Ghost word={word} top={1240} />
      <Mono y={440} o={ramp(f, 0, 12)}>
        Definition
      </Mono>
      <Rule y={488} p={ramp(f, 2, 20)} w={300} />
      <div style={{position: 'absolute', left: 72, top: 540, width: 2, height: 760 * ramp(f, 4, 40), background: ANTIQUE_BRASS, opacity: 0.6}} />
      {defs.map((d, i) => {
        const lay = layoutWords(d, {family: BASKERVILLE, size: 56, maxWidth: 800, lineHeight: 80});
        const top = y;
        y += lay.lines * 80 + 70;
        const q = ramp(f, 10 + i * 30, 26 + i * 30);
        return (
          <div key={i} style={{position: 'absolute', top, left: 110, opacity: q, transform: `translateX(${(1 - q) * 40}px)`}}>
            <div style={{position: 'absolute', left: 0, top: 10, fontFamily: PLEX_MONO, fontSize: 30, color: ANTIQUE_BRASS}}>
              {String(i + 1).padStart(2, '0')}
            </div>
            <div style={{position: 'absolute', left: 86, width: 820, fontFamily: BASKERVILLE, fontSize: 56, lineHeight: '80px', color: VELLUM}}>{d}</div>
          </div>
        );
      })}
    </>
  );
};

const ExampleBeat: React.FC<{example: string; word: string}> = ({example, word}) => {
  const f = useCurrentFrame();
  const lay = layoutWords(example, {family: FELL, size: 70, maxWidth: 900, lineHeight: 92, style: 'italic'});
  const stem = word.toLowerCase().slice(0, Math.max(4, word.length - 3));
  const hit = lay.words.find((w) => w.text.toLowerCase().replace(/[^a-z]/g, '').startsWith(stem));
  const u = ramp(f, 34, 52, Easing.inOut(Easing.cubic));
  return (
    <>
      <div style={{position: 'absolute', top: 300, left: 40, fontFamily: FELL, fontStyle: 'italic', fontSize: 420, lineHeight: 1, color: ANTIQUE_BRASS, opacity: 0.85 * ramp(f, 0, 14)}}>
        “
      </div>
      <div style={{position: 'absolute', top: 640, left: 90}}>
        {lay.words.map((wd, i) => {
          const q = ramp(f, 6 + i * 1.6, 18 + i * 1.6);
          return (
            <span key={i} style={{position: 'absolute', left: wd.x, top: wd.y, whiteSpace: 'nowrap', fontFamily: FELL, fontStyle: 'italic', fontSize: 70, color: VELLUM, opacity: q}}>
              {wd.text}
            </span>
          );
        })}
        {hit ? <div style={{position: 'absolute', left: hit.x, top: hit.y + 86, width: hit.w * u, height: 3, background: ANTIQUE_BRASS}} /> : null}
      </div>
    </>
  );
};

const Beat: React.FC<{scene: TypeScene; props: TypeProps; dur: number; index: number; last: boolean}> = ({scene, props, dur, index, last}) => {
  const f = useCurrentFrame();
  const h = props.header;
  const word = h.word || props.title;
  const show = (tag(scene, 'show') || 'word').toLowerCase();
  const enter = index === 0 ? 0 : interpolate(f, [0, SLIDE], [H, 0], {extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic)});
  const leave = last ? 0 : interpolate(f, [dur - SLIDE, dur], [0, -260], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.in(Easing.cubic)});
  let body: React.ReactNode = null;
  if (show.startsWith('pron')) body = <PronunciationBeat word={word} say={h.pronunciation || ''} pos={h['part of speech'] || ''} />;
  else if (show.startsWith('orig')) body = <OriginBeat word={word} origin={h.origin || ''} first={h['first use'] || ''} />;
  else if (show.startsWith('def')) body = <DefinitionBeat word={word} defs={(h.definition || '').split('|').map((s) => s.trim()).filter(Boolean)} />;
  else if (show.startsWith('ex')) body = <ExampleBeat example={h.example || ''} word={word} />;
  else body = <WordBeat word={word} pos={h['part of speech'] || ''} dur={dur} closing={index > 0} />;
  return (
    <AbsoluteFill style={{transform: `translateY(${enter + leave}px)`, overflow: 'hidden'}}>
      <Ground src={grounds[index % 2]} />
      {body}
    </AbsoluteFill>
  );
};

const Outro: React.FC<{brand: string; cta: string}> = ({brand, cta}) => {
  const f = useCurrentFrame();
  const p = ramp(f, 0, 14);
  const lay = layoutWords(cta, {family: FELL_SC, size: 84, maxWidth: 900, lineHeight: 96});
  return (
    <AbsoluteFill>
      <Ground src="brand/ink-ground.jpg" />
      <div style={{position: 'absolute', top: 560, width: W, textAlign: 'center', fontFamily: PLEX_MONO, fontSize: 26, letterSpacing: 4, color: VELLUM, opacity: 0.8 * p, textTransform: 'uppercase'}}>
        {brand}
      </div>
      <div style={{position: 'absolute', top: 620, left: (W - 480 * p) / 2, width: 480 * p, height: 2, background: ANTIQUE_BRASS}} />
      <div style={{position: 'absolute', top: 680, left: 90, width: 900, height: lay.lines * 96, textAlign: 'center', fontFamily: FELL_SC, fontSize: 84, lineHeight: '96px', color: VELLUM, opacity: p}}>
        {cta}
      </div>
    </AbsoluteFill>
  );
};

export const ForbiddenVocabulary: React.FC<TypeProps> = (props) => {
  const {fps} = useVideoConfig();
  const f = useCurrentFrame();
  const total = Math.round(props.durationSeconds * fps);
  const t = f / fps;
  const cur = Math.max(0, props.scenes.findIndex((s) => t >= s.start && t < s.end));
  return (
    <AbsoluteFill style={{background: MIDNIGHT_INK}}>
      {props.scenes.map((s, i) => {
        const from = Math.max(0, Math.round(s.start * fps) - (i > 0 ? SLIDE : 0));
        const to = Math.round(s.end * fps);
        return (
          <Sequence key={i} from={from} durationInFrames={to - from} layout="none">
            <Beat scene={s} props={props} dur={to - from} index={i} last={i === props.scenes.length - 1} />
          </Sequence>
        );
      })}
      {f < total ? <Masthead left={[props.series, props.issue].filter(Boolean).join(' · ')} index={cur} count={props.scenes.length} /> : null}
      <Sequence from={total} durationInFrames={Math.round(TYPE_OUTRO * fps)} layout="none">
        <Outro brand={props.brand} cta={props.cta} />
      </Sequence>
      <Grain opacity={0.1} />
    </AbsoluteFill>
  );
};
