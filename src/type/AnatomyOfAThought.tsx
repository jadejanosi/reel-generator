// 01. Anatomy of a Thought: one sentence, taken apart.
// Midnight Ink ground; Vellum and Peacock floating type in layered depth; Antique Brass lines
// connecting words to each other and to the annotations.
import React from 'react';
import {AbsoluteFill, Easing, Sequence, useCurrentFrame, useVideoConfig} from "remotion";
import {ANTIQUE_BRASS, VELLUM, PEACOCK, MIDNIGHT_INK, FELL_SC, FELL, PLEX_MONO} from '../brand';
import {TypeProps, Ground, Grain, Masthead, layoutWords, ramp, tag, W, TYPE_OUTRO, Placed} from './kit';

const SIZE = 88;
const LH = 112;
const BOX = {x: 90, y: 560, w: 900};

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9']/g, '');

// Index range of a phrase inside the laid-out words, or null.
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

// A fixed pseudo-random depth for each word, so the layers are the same on every render.
const depth = (i: number) => ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1;

// Large faint letters drifting at different speeds behind the sentence.
const Atmosphere: React.FC<{letters: string}> = ({letters}) => {
  const f = useCurrentFrame();
  return (
    <>
      {letters.split('').slice(0, 4).map((ch, i) => {
        const d = depth(i + 3);
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: (i * 197) % 900 - 120,
              top: 300 + ((i * 431) % 1200),
              fontFamily: FELL_SC,
              fontSize: 500 + d * 600,
              lineHeight: 1,
              color: PEACOCK,
              opacity: 0.07 + d * 0.07,
              transform: `translateY(${-f * (0.15 + d * 0.5)}px)`,
            }}
          >
            {ch}
          </div>
        );
      })}
    </>
  );
};

export const AnatomyOfAThought: React.FC<TypeProps> = (props) => {
  const {fps} = useVideoConfig();
  const f = useCurrentFrame();
  const t = f / fps;
  const total = Math.round(props.durationSeconds * fps);
  const scenes = props.scenes;
  const cur = Math.max(0, scenes.findIndex((s) => t >= s.start && t < s.end));
  const scene = scenes[cur];
  const sceneStart = Math.round(scene.start * fps);
  const lf = f - sceneStart; // frame inside this scene
  const thought = props.header.thought || props.title;
  const lay = layoutWords(thought, {family: FELL, size: SIZE, maxWidth: BOX.w, lineHeight: LH, style: 'italic'});
  const range = findPhrase(lay.words, tag(scene, 'focus'));
  const note = tag(scene, 'note');
  // Focus eases in at the start of each scene, and out at its end.
  const sceneDur = Math.round((scene.end - scene.start) * fps);
  const focusP = range ? ramp(lf, 4, 22) * (1 - ramp(lf, sceneDur - 8, sceneDur)) : 0;
  const assemble = ramp(f, 0, 40);
  const isLast = cur === scenes.length - 1;

  const inFocus = (i: number) => (range ? i >= range[0] && i <= range[1] : false);
  const pos = lay.words.map((w, i) => {
    const d = depth(i);
    const drift = Math.sin(f / 60 + i) * (3 + d * 4);
    const lift = inFocus(i) ? -18 * focusP : 0;
    const scale = 1; // no scaling: it made focused words run into their neighbours
    return {x: BOX.x + w.x, y: BOX.y + w.y + drift + lift, scale, d};
  });

  // The focused phrase's extent, for the brass bracket and the line to the note.
  let fx0 = 0;
  let fx1 = 0;
  let fy = 0;
  if (range) {
    const a = lay.words[range[0]];
    const b = lay.words[range[1]];
    fx0 = BOX.x + (a.line === b.line ? a.x : 0);
    fx1 = BOX.x + (a.line === b.line ? b.x + b.w : lay.width);
    fy = BOX.y + b.y + LH * 0.95;
  }
  const noteY = BOX.y + lay.lines * LH + 220;
  const lineP = ramp(lf, 14, 34, Easing.inOut(Easing.cubic)) * (1 - ramp(lf, sceneDur - 8, sceneDur));
  const noteP = ramp(lf, 28, 42) * (1 - ramp(lf, sceneDur - 8, sceneDur));
  const mid = (fx0 + fx1) / 2;

  return (
    <AbsoluteFill style={{background: MIDNIGHT_INK}}>
      <Ground src="brand/ink-ground.jpg" />
      <Atmosphere letters={thought.replace(/[^A-Za-z]/g, '').toUpperCase()} />
      {/* Brass arcs joining the first letters of the focused words. */}
      <svg width={W} height={1920} style={{position: 'absolute', left: 0, top: 0}}>
        {range
          ? lay.words.slice(range[0], range[1]).map((w, k) => {
              const i = range[0] + k;
              if (lay.words[i + 1].line !== w.line) return null; // only arc between words on the same line
              const x1 = pos[i].x + 8;
              const x2 = pos[i + 1].x + 8;
              const y1 = pos[i].y + 18;
              const y2 = pos[i + 1].y + 18;
              const cy = Math.min(y1, y2) - 34;
              return (
                <path
                  key={k}
                  d={`M ${x1} ${y1} Q ${(x1 + x2) / 2} ${cy} ${x2} ${y2}`}
                  fill="none"
                  stroke={ANTIQUE_BRASS}
                  strokeWidth={2}
                  pathLength={1}
                  strokeDasharray="1 1"
                  strokeDashoffset={1 - lineP}
                />
              );
            })
          : null}
        {range ? (
          <>
            <path d={`M ${fx0} ${fy} L ${fx1} ${fy}`} stroke={ANTIQUE_BRASS} strokeWidth={2} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - lineP} />
            <path
              d={`M ${mid} ${fy} L ${mid} ${noteY - 60} L 110 ${noteY - 60}`}
              fill="none"
              stroke={ANTIQUE_BRASS}
              strokeWidth={1.5}
              pathLength={1}
              strokeDasharray="1 1"
              strokeDashoffset={1 - lineP}
            />
            <circle cx={mid} cy={fy} r={7 * lineP} fill={ANTIQUE_BRASS} />
            <circle cx={110} cy={noteY - 60} r={7 * noteP} fill={ANTIQUE_BRASS} />
          </>
        ) : null}
      </svg>
      {lay.words.map((w, i) => {
        const p = pos[i];
        const q = ramp(f, i * 2, 16 + i * 2) * (0.6 + 0.4 * assemble);
        const color = !range ? VELLUM : inFocus(i) ? VELLUM : PEACOCK;
        const dim = range && !inFocus(i) ? 1 - 0.15 * focusP : 1;
        return (
          <span
            key={i}
            style={{
              position: 'absolute',
              left: p.x,
              top: p.y,
              whiteSpace: 'nowrap',
              fontFamily: FELL,
              fontStyle: 'italic',
              fontSize: SIZE,
              lineHeight: `${LH}px`,
              color: range && focusP > 0.02 ? color : VELLUM,
              opacity: q * dim,
              transformOrigin: '0 70%',
              transform: `translateY(${(1 - q) * 40}px) scale(${p.scale})`,
            }}
          >
            {w.text}
          </span>
        );
      })}
      {note ? (
        <div style={{position: 'absolute', top: noteY - 20, left: 110, width: 860, opacity: noteP}}>
          <div style={{fontFamily: PLEX_MONO, fontSize: 24, letterSpacing: 4, color: ANTIQUE_BRASS, textTransform: 'uppercase', marginBottom: 14}}>
            Note {String(cur).padStart(2, '0')}
          </div>
          <div style={{fontFamily: PLEX_MONO, fontSize: 40, lineHeight: 1.35, color: VELLUM}}>{note}</div>
        </div>
      ) : null}
      {isLast || cur === 0 ? (
        <div
          style={{
            position: 'absolute',
            top: noteY - 40,
            left: 90,
            fontFamily: FELL_SC,
            fontSize: 54,
            color: VELLUM,
            opacity: ramp(lf, 30, 50) * (note ? 0 : 1),
          }}
        >
          {props.header.by ? `— ${props.header.by}` : ''}
          <div style={{fontFamily: PLEX_MONO, fontSize: 24, letterSpacing: 3, color: ANTIQUE_BRASS, marginTop: 14, textTransform: 'uppercase'}}>
            {props.header.work || ''}
          </div>
        </div>
      ) : null}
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

