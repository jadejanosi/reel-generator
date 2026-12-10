import React from 'react';
import {
  AbsoluteFill,
  Img,
  interpolate,
  Easing,
  Sequence,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import {loadFont as loadGaramond} from '@remotion/google-fonts/EBGaramond';
import {loadFont as loadElite} from '@remotion/google-fonts/SpecialElite';
import type {ReelProps, Scene} from './VictorianReel';

// "Archive" look: full-screen plates, fast detail cuts, red-ink circles, big cream hook lines.
// No live CSS filters, masks or SVG noise: those made Chrome drop or tile frames.

const {fontFamily: GARAMOND} = loadGaramond('normal', {weights: ['600', '700', '800'], subsets: ['latin']});
loadGaramond('italic', {weights: ['600', '700'], subsets: ['latin']});
const {fontFamily: ELITE} = loadElite('normal', {weights: ['400'], subsets: ['latin']});

export const ARCHIVE_FPS = 30;
export const ARCHIVE_OUTRO = 2.5;

const W = 1080;
const H = 1920;
const BLACK = '#0d0b09';
const CREAM = '#f7eed8';
const RED = '#d0391c';
const SLIDE = 9; // frames for the slide between scenes
const SHOT = 2.1; // target seconds per shot inside a scene
const AIM_TH = 640; // with TALKING HEAD: yes, details are framed in the upper part of the screen, above you

export type ArchiveScene = Scene & {text?: string; focus?: {x: number; y: number}; circle?: boolean};
export type ArchiveProps = Omit<ReelProps, 'scenes'> & {cta?: string; talkingHead?: boolean; scenes: ArchiveScene[]};

type Shot = {kind: 'wide' | 'detail' | 'mid'; from: number; dur: number};

const shotsFor = (durFrames: number, fps: number): Shot[] => {
  const n = Math.max(1, Math.round(durFrames / fps / SHOT));
  const each = durFrames / n;
  const kinds: Shot['kind'][] = ['wide', 'detail', 'mid'];
  return Array.from({length: n}, (_, k) => ({
    kind: kinds[k % 3],
    from: Math.round(k * each),
    dur: Math.round((k + 1) * each) - Math.round(k * each),
  }));
};

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

// Where the camera looks, for one shot at local frame f.
const camera = (scene: ArchiveScene, shot: Shot, f: number, index: number) => {
  const fx = scene.focus?.x ?? 0.5;
  const fy = scene.focus?.y ?? 0.45;
  const t = clamp(f / Math.max(1, shot.dur), 0, 1);
  // A quick "snap" at the start of every shot, then a slow drift.
  const snap = interpolate(f, [0, 8], [1.07, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });
  const side = index % 2 === 0 ? 1 : -1;
  if (shot.kind === 'detail') {
    return {z: (1.75 + 0.12 * t) * snap, cx: fx, cy: fy};
  }
  if (shot.kind === 'mid') {
    return {z: (1.32 - 0.08 * t) * snap, cx: fx + side * (0.12 - 0.06 * t), cy: fy + 0.04};
  }
  return {z: (1.0 + 0.07 * t) * snap, cx: fx + side * 0.03 * (1 - t), cy: 0.5};
};

// aimY: the screen height where the camera puts the detail (higher when you appear in the lower half).
const Plate: React.FC<{scene: ArchiveScene; index: number; durFrames: number; aimY: number}> = ({
  scene,
  index,
  durFrames,
  aimY,
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  if (!scene.image || !scene.width || !scene.height) {
    return <AbsoluteFill style={{background: BLACK}} />;
  }
  const shots = shotsFor(durFrames, fps);
  const k = Math.max(0, shots.findIndex((s) => frame >= s.from && frame < s.from + s.dur));
  const shot = shots[k] || shots[shots.length - 1];
  const f = frame - shot.from;
  const {z, cx, cy} = camera(scene, shot, f, index + k);
  const s0 = Math.max(W / scene.width, H / scene.height);
  const S = s0 * z;
  const iw = scene.width * S;
  const ih = scene.height * S;
  const tx = clamp(W / 2 - cx * scene.width * S, W - iw, 0);
  const ty = clamp(aimY - cy * scene.height * S, H - ih, 0);
  // Red-ink circle around the detail, drawn on like a pen stroke.
  const fx = (scene.focus?.x ?? 0.5) * scene.width * S + tx;
  const fy = (scene.focus?.y ?? 0.45) * scene.height * S + ty;
  const draw = interpolate(f, [7, 22], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.cubic),
  });
  const flash = k > 0 ? interpolate(f, [0, 4], [0.22, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}) : 0;
  const rx = 190;
  const ry = 150;
  return (
    <AbsoluteFill style={{background: BLACK, overflow: 'hidden'}}>
      <Img
        src={staticFile(scene.image)}
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: scene.width * s0,
          height: scene.height * s0,
          transformOrigin: '0 0',
          transform: `translate(${tx}px, ${ty}px) scale(${z})`,
        }}
      />
      {/* Off unless a scene asks for it: the automatic spot is the busiest detail, not always what matters. */}
      {shot.kind === 'detail' && scene.circle ? (
        <svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0}}>
          <ellipse
            cx={fx}
            cy={fy}
            rx={rx}
            ry={ry}
            fill="none"
            stroke={RED}
            strokeWidth={9}
            strokeLinecap="round"
            pathLength={1}
            strokeDasharray="1.08 1"
            strokeDashoffset={1.08 - 1.08 * draw}
            transform={`rotate(-8 ${fx} ${fy})`}
          />
          <ellipse
            cx={fx + 6}
            cy={fy - 4}
            rx={rx + 10}
            ry={ry - 6}
            fill="none"
            stroke={RED}
            strokeWidth={4}
            strokeLinecap="round"
            opacity={0.6}
            pathLength={1}
            strokeDasharray="1 1"
            strokeDashoffset={1 - draw}
            transform={`rotate(-3 ${fx} ${fy})`}
          />
        </svg>
      ) : null}
      {flash > 0 ? <AbsoluteFill style={{background: CREAM, opacity: flash}} /> : null}
    </AbsoluteFill>
  );
};

// Each scene slides in from the right over the last frames of the one before it.
const SceneLayer: React.FC<{scene: ArchiveScene; index: number; durFrames: number; last: boolean; aimY: number}> = ({
  scene,
  index,
  durFrames,
  last,
  aimY,
}) => {
  const frame = useCurrentFrame();
  const enter =
    index === 0
      ? 0
      : interpolate(frame, [0, SLIDE], [W, 0], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
          easing: Easing.out(Easing.cubic),
        });
  const leave = last
    ? 0
    : interpolate(frame, [durFrames - SLIDE, durFrames], [0, -320], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
        easing: Easing.in(Easing.cubic),
      });
  return (
    <AbsoluteFill style={{transform: `translateX(${enter + leave}px)`}}>
      <Plate scene={scene} index={index} durFrames={durFrames} aimY={aimY} />
      {index > 0 && enter > 1 ? (
        <div style={{position: 'absolute', left: -14, top: 0, width: 14, height: H, background: RED}} />
      ) : null}
    </AbsoluteFill>
  );
};

/* ---------- Big hook lines ---------- */

type Tok = {text: string; hi: boolean};

const tokens = (s: string): Tok[] => {
  const out: Tok[] = [];
  let hi = false;
  for (const raw of s.split(/\s+/).filter(Boolean)) {
    let w = raw;
    let open = false;
    let close = false;
    if (w.startsWith('*')) {
      open = true;
      w = w.slice(1);
    }
    if (w.endsWith('*') || /\*[.,!?:;]$/.test(w)) {
      close = true;
      w = w.replace(/\*([.,!?:;]?)$/, '$1');
    }
    if (open) hi = true;
    out.push({text: w, hi});
    if (close) hi = false;
  }
  return out;
};

const wrap = (toks: Tok[], maxChars: number): Tok[][] => {
  const lines: Tok[][] = [];
  let cur: Tok[] = [];
  let n = 0;
  for (const t of toks) {
    if (cur.length && n + 1 + t.text.length > maxChars) {
      lines.push(cur);
      cur = [];
      n = 0;
    }
    cur.push(t);
    n += (cur.length > 1 ? 1 : 0) + t.text.length;
  }
  if (cur.length) lines.push(cur);
  return lines;
};

// Neighboring highlighted words share one red block.
const groups = (line: Tok[]): Tok[] => {
  const out: Tok[] = [];
  for (const t of line) {
    const last = out[out.length - 1];
    if (last && last.hi === t.hi) last.text += ' ' + t.text;
    else out.push({...t});
  }
  return out;
};

const HookLines: React.FC<{text: string; durFrames: number; compact?: boolean}> = ({text, durFrames, compact}) => {
  const frame = useCurrentFrame();
  const plain = text.replace(/\*/g, '');
  const size = compact
    ? plain.length > 60 ? 62 : plain.length > 40 ? 70 : 80
    : plain.length > 70 ? 76 : plain.length > 44 ? 88 : 104;
  const maxChars = Math.round(1560 / size);
  const lines = wrap(tokens(text), maxChars);
  const out = interpolate(frame, [durFrames - 7, durFrames], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  return (
    <div style={{position: 'absolute', top: 330, left: 70, right: 70, opacity: out}}>
      {lines.map((line, li) => {
        const start = li * 4;
        const p = interpolate(frame, [start, start + 11], [0, 1], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
          easing: Easing.out(Easing.cubic),
        });
        const swipe = interpolate(frame, [start + 8, start + 17], [0, 1], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
          easing: Easing.out(Easing.quad),
        });
        return (
          <div
            key={li}
            style={{
              fontFamily: GARAMOND,
              fontWeight: 700,
              fontSize: size,
              lineHeight: 1.08,
              color: CREAM,
              opacity: p,
              transform: `translateY(${(1 - p) * 46}px)`,
              textShadow: '0 4px 24px rgba(0,0,0,0.55)',
              whiteSpace: 'nowrap',
            }}
          >
            {groups(line).map((g, i) => (
              <React.Fragment key={i}>
                {i > 0 ? ' ' : ''}
                {g.hi ? (
                  <span style={{position: 'relative', display: 'inline-block', padding: '0 12px', margin: '0 -6px'}}>
                    <span
                      style={{
                        position: 'absolute',
                        left: 0,
                        right: 0,
                        top: '12%',
                        bottom: '4%',
                        background: RED,
                        transformOrigin: '0 50%',
                        transform: `scaleX(${swipe})`,
                      }}
                    />
                    <span style={{position: 'relative', fontStyle: 'italic'}}>{g.text}</span>
                  </span>
                ) : (
                  g.text
                )}
              </React.Fragment>
            ))}
          </div>
        );
      })}
    </div>
  );
};

/* ---------- Frame furniture ---------- */

const Label: React.FC<{left: string; index: number; count: number}> = ({left, index, count}) => (
  <div
    style={{
      position: 'absolute',
      top: 236,
      left: 72,
      right: 72,
      display: 'flex',
      justifyContent: 'space-between',
      fontFamily: ELITE,
      fontSize: 30,
      letterSpacing: 2,
      color: CREAM,
      opacity: 0.88,
      textTransform: 'uppercase',
    }}
  >
    <span>{left}</span>
    <span>
      <span style={{color: RED}}>{String(index + 1).padStart(2, '0')}</span> / {String(count).padStart(2, '0')}
    </span>
  </div>
);

const Grain: React.FC = () => {
  const frame = useCurrentFrame();
  const k = Math.floor(frame / 2) % 6;
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      <Img
        src={staticFile(`atlas/grain-${k}.jpg`)}
        style={{width: '100%', height: '100%', opacity: 0.22, mixBlendMode: 'multiply'}}
      />
      <AbsoluteFill
        style={{background: 'radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0) 58%, rgba(0,0,0,0.5) 100%)'}}
      />
    </AbsoluteFill>
  );
};

const Outro: React.FC<{brand: string; cta: string; sources: string[]; top?: boolean}> = ({brand, cta, sources, top}) => {
  const frame = useCurrentFrame();
  const p = interpolate(frame, [0, 12], [0, 1], {extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic)});
  return (
    <AbsoluteFill
      style={{
        background: BLACK,
        alignItems: 'center',
        justifyContent: top ? 'flex-start' : 'center',
        paddingTop: top ? 300 : 0,
      }}
    >
      <div style={{fontFamily: ELITE, fontSize: 30, letterSpacing: 4, color: CREAM, opacity: 0.8 * p, textTransform: 'uppercase'}}>
        {brand}
      </div>
      <div style={{width: 520 * p, height: 6, background: RED, margin: '36px 0'}} />
      <div
        style={{
          fontFamily: GARAMOND,
          fontWeight: 700,
          fontSize: 84,
          lineHeight: 1.1,
          color: CREAM,
          textAlign: 'center',
          padding: '0 90px',
          opacity: p,
          transform: `translateY(${(1 - p) * 30}px)`,
        }}
      >
        {cta}
      </div>
      <div style={{position: top ? 'relative' : 'absolute', marginTop: top ? 40 : 0, bottom: top ? undefined : 470, fontFamily: ELITE, fontSize: 22, color: CREAM, opacity: 0.55 * p}}>
        Images: {sources.join(', ')}. Public domain and open access.
      </div>
    </AbsoluteFill>
  );
};

/* ---------- Composition ---------- */

export const ArchiveReel: React.FC<ArchiveProps> = (props) => {
  const {fps} = useVideoConfig();
  const frame = useCurrentFrame();
  const total = Math.round(props.durationSeconds * fps);
  const scenes = props.scenes;
  const t = frame / fps;
  const cur = Math.max(0, scenes.findIndex((s) => t >= s.start && t < s.end));
  const label = [props.series, props.issue].filter(Boolean).join(' · ');
  // TALKING HEAD: yes keeps the lower part of the screen for a cutout of you, added in CapCut.
  const th = !!props.talkingHead;
  const aimY = th ? AIM_TH : H / 2;
  return (
    <AbsoluteFill style={{background: BLACK}}>
      {scenes.map((sc, i) => {
        const from = Math.max(0, Math.round(sc.start * fps) - (i > 0 ? SLIDE : 0));
        const to = Math.round(sc.end * fps);
        return (
          <Sequence key={i} from={from} durationInFrames={Math.max(1, to - from)} layout="none">
            <SceneLayer scene={sc} index={i} durFrames={to - from} last={i === scenes.length - 1} aimY={aimY} />
          </Sequence>
        );
      })}
      {/* Dark at the top for the hook lines, a little at the bottom for your CapCut captions. */}
      <AbsoluteFill
        style={{
          background:
            th
            ? 'linear-gradient(180deg, rgba(10,8,6,0.75) 0%, rgba(10,8,6,0.35) 14%, rgba(10,8,6,0) 22%)'
            : 'linear-gradient(180deg, rgba(10,8,6,0.88) 0%, rgba(10,8,6,0.72) 22%, rgba(10,8,6,0.38) 38%, rgba(10,8,6,0) 52%, rgba(10,8,6,0) 66%, rgba(10,8,6,0.45) 100%)',
        }}
      />
      <Label left={label} index={cur} count={scenes.length} />
      {/* With a talking head your own captions carry the words, so only the series line is shown. */}
      {scenes.map((sc, i) =>
        sc.text && !th ? (
          <Sequence
            key={`t${i}`}
            from={Math.round(sc.start * fps)}
            durationInFrames={Math.max(1, Math.round((sc.end - sc.start) * fps))}
            layout="none"
          >
            <HookLines text={sc.text} durFrames={Math.round((sc.end - sc.start) * fps)} compact={th} />
          </Sequence>
        ) : null,
      )}
      <Grain />
      <Sequence from={total} layout="none">
        <Outro
          brand={props.brand || props.series}
          cta={th ? '' : props.cta || 'Follow for the next one.'}
          sources={props.sources}
          top={th}
        />
      </Sequence>
    </AbsoluteFill>
  );
};
