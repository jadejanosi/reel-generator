import React, {useMemo} from 'react';
import {
  AbsoluteFill,
  Audio,
  Img,
  interpolate,
  Easing,
  Sequence,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import {loadFont as loadFell} from '@remotion/google-fonts/IMFellEnglishSC';
import {loadFont as loadFellItalic} from '@remotion/google-fonts/IMFellEnglish';
import {loadFont as loadGaramond} from '@remotion/google-fonts/EBGaramond';

const {fontFamily: FELL_SC} = loadFell('normal', {weights: ['400'], subsets: ['latin']});
const {fontFamily: FELL} = loadFellItalic('italic', {weights: ['400'], subsets: ['latin']});
const {fontFamily: GARAMOND} = loadGaramond('normal', {weights: ['400', '600'], subsets: ['latin']});
loadGaramond('italic', {weights: ['400', '600'], subsets: ['latin']});

export const FPS = 30;
export const OUTRO_SECONDS = 2.5;

// Palette: aged rag paper, iron-gall ink, oxblood accent.
const PAPER = '#e9dcc0';
const PAPER_DARK = '#cdb88f';
const INK = '#2a1f17';
const INK_SOFT = '#5a4634';
const OXBLOOD = '#7d1d17';

export type Scene = {
  start: number; // seconds
  end: number;
  image: string | null; // path relative to public/
  width: number;
  height: number;
  figure: string; // e.g. "Fig. III."
  caption: string; // short object title and date
  credit: string; // institution + license, shown small
};

export type Word = {text: string; start: number; end: number};

export type ReelProps = {
  brand?: string; // small line above the masthead, e.g. "Sapienne Seditiosa · The Articulate Woman"
  tags?: string; // small line under the subtitle, e.g. "Rhetoric · Verbal intelligence · Intellectual authority"
  series: string;
  issue: string;
  title: string;
  subtitle: string;
  audio: string | null;
  durationSeconds: number;
  scenes: Scene[];
  words: Word[];
  sources: string[];
};

/* ---------- Paper, grain and vignette ---------- */

const Paper: React.FC = () => (
  <AbsoluteFill
    style={{
      background: `radial-gradient(ellipse at 50% 40%, ${PAPER} 0%, #e2d2b1 55%, ${PAPER_DARK} 100%)`,
    }}
  >
    <svg width="1080" height="1920" style={{position: 'absolute', opacity: 0.55, mixBlendMode: 'multiply'}}>
      <filter id="fibers">
        <feTurbulence type="fractalNoise" baseFrequency="0.012 0.04" numOctaves={4} seed={3} />
        <feColorMatrix
          values="0 0 0 0 0.55  0 0 0 0 0.45  0 0 0 0 0.30  0 0 0 0.35 0"
        />
      </filter>
      <rect width="100%" height="100%" filter="url(#fibers)" />
    </svg>
    {/* foxing spots */}
    <svg width="1080" height="1920" style={{position: 'absolute', opacity: 0.12, mixBlendMode: 'multiply'}}>
      <filter id="foxing">
        <feTurbulence type="turbulence" baseFrequency="0.006" numOctaves={2} seed={11} />
        <feColorMatrix values="0 0 0 0 0.5  0 0 0 0 0.33  0 0 0 0 0.15  0 0 0 -2.2 1.05" />
      </filter>
      <rect width="100%" height="100%" filter="url(#foxing)" />
    </svg>
  </AbsoluteFill>
);

const Grain: React.FC = () => {
  const frame = useCurrentFrame();
  // A new grain pattern every 2 frames reads as film, not static.
  const seed = Math.floor(frame / 2) % 50;
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      <svg width="1080" height="1920" style={{position: 'absolute', opacity: 0.16, mixBlendMode: 'multiply'}}>
        <filter id={`grain-${seed}`}>
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={1} seed={seed} />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="100%" height="100%" filter={`url(#grain-${seed})`} />
      </svg>
      <AbsoluteFill
        style={{
          background: 'radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 55%, rgba(40,22,8,0.42) 100%)',
        }}
      />
    </AbsoluteFill>
  );
};

/* ---------- Typographic ornaments ---------- */

const Rule: React.FC<{y: number; progress: number; double?: boolean}> = ({y, progress, double}) => {
  const w = 900 * progress;
  return (
    <div style={{position: 'absolute', top: y, left: 540 - w / 2, width: w}}>
      <div style={{height: 2, background: INK}} />
      {double ? <div style={{height: 1, background: INK, marginTop: 5}} /> : null}
    </div>
  );
};

const Fleuron: React.FC<{y: number; opacity: number}> = ({y, opacity}) => (
  <div
    style={{
      position: 'absolute',
      top: y,
      width: '100%',
      textAlign: 'center',
      fontFamily: GARAMOND,
      fontSize: 40,
      color: OXBLOOD,
      opacity,
    }}
  >
    ❧
  </div>
);

const Masthead: React.FC<Pick<ReelProps, 'brand' | 'tags' | 'series' | 'issue' | 'title' | 'subtitle'>> = ({
  brand,
  tags,
  series,
  issue,
  title,
  subtitle,
}) => {
  const frame = useCurrentFrame();
  const draw = interpolate(frame, [0, 24], [0, 1], {
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });
  const fade = interpolate(frame, [6, 26], [0, 1], {extrapolateRight: 'clamp'});
  const titleSize = title.length > 34 ? 68 : title.length > 22 ? 78 : 92;
  const subtitleTop = titleSize > 80 && title.length <= 22 ? 432 : 478;
  return (
    <>
      {brand ? (
        <div
          style={{
            position: 'absolute',
            top: 196,
            width: '100%',
            textAlign: 'center',
            fontFamily: FELL_SC,
            fontSize: 26,
            letterSpacing: 5,
            color: OXBLOOD,
            opacity: fade,
          }}
        >
          {brand}
        </div>
      ) : null}
      <Rule y={238} progress={draw} double />
      <div
        style={{
          position: 'absolute',
          top: 256,
          width: '100%',
          display: 'flex',
          justifyContent: 'space-between',
          padding: '0 100px',
          boxSizing: 'border-box',
          fontFamily: FELL_SC,
          fontSize: 30,
          letterSpacing: 4,
          color: INK_SOFT,
          opacity: fade,
        }}
      >
        <span>{series}</span>
        <span>{issue}</span>
      </div>
      <Rule y={304} progress={draw} />
      <div
        style={{
          position: 'absolute',
          top: 320,
          width: '100%',
          padding: '0 80px',
          boxSizing: 'border-box',
          textAlign: 'center',
          fontFamily: FELL_SC,
          fontSize: titleSize,
          lineHeight: 1.02,
          color: INK,
          opacity: fade,
          transform: `translateY(${(1 - fade) * 14}px)`,
        }}
      >
        {title}
      </div>
      <div
        style={{
          position: 'absolute',
          top: subtitleTop,
          width: '100%',
          textAlign: 'center',
          fontFamily: FELL,
          fontStyle: 'italic',
          fontSize: 36,
          color: OXBLOOD,
          opacity: fade,
        }}
      >
        {subtitle}
      </div>
      {tags ? (
        <div
          style={{
            position: 'absolute',
            top: subtitleTop + 50,
            width: '100%',
            textAlign: 'center',
            fontFamily: FELL_SC,
            fontSize: 24,
            letterSpacing: 3,
            color: INK_SOFT,
            opacity: fade,
          }}
        >
          {tags}
        </div>
      ) : null}
    </>
  );
};

/* ---------- The plate (image with Ken Burns) ---------- */

const PLATE_BASE = {x: 110, y: 560, w: 860, h: 800};

// Deterministic per-scene camera moves so every plate drifts differently.
const MOVES = [
  {fromS: 1.0, toS: 1.12, fromX: 0, toX: -2, fromY: 2, toY: -2},
  {fromS: 1.14, toS: 1.02, fromX: -3, toX: 2, fromY: -2, toY: 1},
  {fromS: 1.04, toS: 1.16, fromX: 3, toX: 0, fromY: 0, toY: -3},
  {fromS: 1.12, toS: 1.0, fromX: 0, toX: 0, fromY: -3, toY: 2},
];

const PlateImage: React.FC<{scene: Scene; index: number; durationFrames: number}> = ({
  scene,
  index,
  durationFrames,
}) => {
  const frame = useCurrentFrame();
  const m = MOVES[index % MOVES.length];
  const t = interpolate(frame, [0, durationFrames], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.sin),
  });
  const s = m.fromS + (m.toS - m.fromS) * t;
  const x = m.fromX + (m.toX - m.fromX) * t;
  const y = m.fromY + (m.toY - m.fromY) * t;
  const fadeIn = interpolate(frame, [0, 14], [0, 1], {extrapolateRight: 'clamp'});
  const fadeOut = interpolate(frame, [durationFrames - 8, durationFrames + 6], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  if (!scene.image) return null;
  return (
    <AbsoluteFill style={{opacity: Math.min(fadeIn, fadeOut)}}>
      <Img
        src={staticFile(scene.image)}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          transform: `scale(${s}) translate(${x}%, ${y}%)`,
          filter: 'sepia(0.45) contrast(1.08) brightness(0.98) saturate(0.85)',
          mixBlendMode: 'multiply',
        }}
      />
    </AbsoluteFill>
  );
};

const PlateFrame: React.FC<{scenes: Scene[]; shift?: number}> = ({scenes, shift = 0}) => {
  const PLATE = {...PLATE_BASE, y: PLATE_BASE.y + shift};
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const reveal = interpolate(frame, [8, 30], [0, 1], {extrapolateRight: 'clamp'});
  const current = scenes.findIndex((s) => t >= s.start && t < s.end);
  const scene = scenes[current === -1 ? scenes.length - 1 : current];
  const captionFade = scene
    ? interpolate(t, [scene.start, scene.start + 0.5], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})
    : 0;

  return (
    <>
      {/* outer double frame */}
      <div
        style={{
          position: 'absolute',
          left: PLATE.x - 22,
          top: PLATE.y - 22,
          width: PLATE.w + 44,
          height: PLATE.h + 44,
          border: `2px solid ${INK}`,
          opacity: reveal,
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: PLATE.x - 12,
          top: PLATE.y - 12,
          width: PLATE.w + 24,
          height: PLATE.h + 24,
          border: `1px solid ${INK}`,
          opacity: reveal,
        }}
      />
      {/* image window */}
      <div
        style={{
          position: 'absolute',
          left: PLATE.x,
          top: PLATE.y,
          width: PLATE.w,
          height: PLATE.h,
          overflow: 'hidden',
          background: '#d9c7a2',
          boxShadow: 'inset 0 0 60px rgba(60,35,10,0.45)',
          opacity: reveal,
        }}
      >
        {scenes.map((sc, i) => {
          const from = Math.round(sc.start * fps);
          const dur = Math.max(1, Math.round((sc.end - sc.start) * fps));
          return (
            <Sequence key={i} from={from} durationInFrames={dur + 8} layout="none">
              <PlateImage scene={sc} index={i} durationFrames={dur} />
            </Sequence>
          );
        })}
        <AbsoluteFill style={{boxShadow: 'inset 0 0 80px rgba(50,28,8,0.5)'}} />
      </div>
      {/* figure caption, set like a journal plate legend */}
      {scene ? (
        <div
          style={{
            position: 'absolute',
            top: PLATE.y + PLATE.h + 34,
            width: '100%',
            padding: '0 120px',
            boxSizing: 'border-box',
            textAlign: 'center',
            fontFamily: GARAMOND,
            fontSize: 27,
            lineHeight: 1.25,
            color: INK_SOFT,
            opacity: captionFade * reveal,
          }}
        >
          <span style={{fontFamily: FELL_SC, color: OXBLOOD, letterSpacing: 2}}>{scene.figure}</span>{' '}
          <span style={{fontStyle: 'italic'}}>{scene.caption}</span>
        </div>
      ) : null}
    </>
  );
};

/* ---------- Word-timed captions ---------- */

type Page = {start: number; end: number; words: Word[]};

const buildPages = (words: Word[]): Page[] => {
  const pages: Page[] = [];
  let cur: Word[] = [];
  const flush = () => {
    if (cur.length) pages.push({start: cur[0].start, end: cur[cur.length - 1].end, words: cur});
    cur = [];
  };
  for (const w of words) {
    const chars = cur.reduce((n, x) => n + x.text.length + 1, 0);
    if (cur.length && (cur.length >= 5 || chars + w.text.length > 30)) flush();
    cur.push(w);
    if (/[.!?;:]$/.test(w.text) || (/,$/.test(w.text) && cur.length >= 3)) flush();
  }
  flush();
  // Hold each page until the next begins, so captions never blink off mid-sentence.
  for (let i = 0; i < pages.length - 1; i++) {
    const gap = pages[i + 1].start - pages[i].end;
    if (gap < 0.6) pages[i].end = pages[i + 1].start;
  }
  return pages;
};

const Captions: React.FC<{words: Word[]}> = ({words}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const pages = useMemo(() => buildPages(words), [words]);
  const page = pages.find((p) => t >= p.start - 0.05 && t < p.end + 0.15);
  if (!page) return null;
  let activeIdx = -1;
  page.words.forEach((w, i) => {
    if (t >= w.start - 0.03) activeIdx = i;
  });
  const appear = interpolate(t, [page.start - 0.05, page.start + 0.12], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  return (
    <div
      style={{
        position: 'absolute',
        top: 1470,
        left: 90,
        right: 150, // keep clear of Instagram's right-hand buttons
        textAlign: 'center',
        fontFamily: GARAMOND,
        fontWeight: 600,
        fontSize: 66,
        lineHeight: 1.12,
        color: INK,
        opacity: appear,
        transform: `translateY(${(1 - appear) * 10}px)`,
      }}
    >
      {page.words.map((w, i) => {
        const active = i === activeIdx;
        const spoken = i <= activeIdx;
        return (
          <span
            key={i}
            style={{
              color: active ? OXBLOOD : spoken ? INK : 'rgba(42,31,23,0.55)',
              fontStyle: active ? 'italic' : 'normal',
            }}
          >
            {w.text}
            {i < page.words.length - 1 ? ' ' : ''}
          </span>
        );
      })}
    </div>
  );
};

/* ---------- Closing card ---------- */

const Finis: React.FC<{sources: string[]}> = ({sources}) => {
  const frame = useCurrentFrame();
  const fade = interpolate(frame, [0, 15], [0, 1], {extrapolateRight: 'clamp'});
  return (
    <AbsoluteFill style={{opacity: fade}}>
      <AbsoluteFill style={{background: PAPER, opacity: 0.92}} />
      <div
        style={{
          position: 'absolute',
          top: 780,
          width: '100%',
          textAlign: 'center',
          fontFamily: FELL_SC,
          fontSize: 120,
          letterSpacing: 10,
          color: INK,
        }}
      >
        Finis
      </div>
      <Fleuron y={930} opacity={1} />
      <div
        style={{
          position: 'absolute',
          top: 1010,
          width: '100%',
          padding: '0 140px',
          boxSizing: 'border-box',
          textAlign: 'center',
          fontFamily: GARAMOND,
          fontStyle: 'italic',
          fontSize: 28,
          lineHeight: 1.4,
          color: INK_SOFT,
        }}
      >
        Plates courtesy of {sources.join(', ')}.
        <br />
        Public domain and open-access images.
      </div>
    </AbsoluteFill>
  );
};

/* ---------- Composition ---------- */

export const VictorianReel: React.FC<ReelProps> = (props) => {
  const {fps} = useVideoConfig();
  const narrationFrames = Math.round(props.durationSeconds * fps);
  return (
    <AbsoluteFill style={{background: PAPER}}>
      <Paper />
      <Masthead
        brand={props.brand}
        tags={props.tags}
        series={props.series}
        issue={props.issue}
        title={props.title}
        subtitle={props.subtitle}
      />
      <PlateFrame scenes={props.scenes} shift={props.tags ? 40 : 0} />
      <Captions words={props.words} />
      <Fleuron y={1700} opacity={0.8} />
      <Rule y={1760} progress={1} double />
      <Sequence from={narrationFrames} layout="none">
        <Finis sources={props.sources} />
      </Sequence>
      <Grain />
      {props.audio ? <Audio src={staticFile(props.audio)} /> : null}
    </AbsoluteFill>
  );
};
