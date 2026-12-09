import React, {useMemo} from 'react';
import {AbsoluteFill, Img, interpolate, Easing, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {loadFont as loadFell} from '@remotion/google-fonts/IMFellEnglishSC';
import {loadFont as loadFellItalic} from '@remotion/google-fonts/IMFellEnglish';
import {loadFont as loadGaramond} from '@remotion/google-fonts/EBGaramond';
import {loadFont as loadSymbols} from '@remotion/google-fonts/NotoSansSymbols';

const {fontFamily: FELL_SC} = loadFell('normal', {weights: ['400'], subsets: ['latin']});
const {fontFamily: FELL} = loadFellItalic('italic', {weights: ['400'], subsets: ['latin']});
const {fontFamily: GARAMOND} = loadGaramond('normal', {weights: ['400', '600'], subsets: ['latin']});
loadGaramond('italic', {weights: ['400'], subsets: ['latin']});
const {fontFamily: SYMBOLS} = loadSymbols('normal', {weights: ['400'], subsets: ['symbols']});
const SYM = `${SYMBOLS}, ${GARAMOND}, serif`;

export const TRANSIT_FPS = 30;
export const TRANSIT_OUTRO = 3;

/* ---------- palette: rag paper, iron-gall ink, vermilion, gold leaf, lapis ---------- */
const PAPER = '#ecdfc2';
const PAPER_DARK = '#cfb88c';
const INK = '#2a1f17';
const INK_SOFT = '#5a4634';
const VERMILION = '#a3372a';
const OXBLOOD = '#7d1d17';
const GOLD = '#b8892f';
const GOLD_LIGHT = '#e3c072';
const LAPIS = '#2c4f86';

const ELEMENT_WASH = ['#c8553d', '#7f9a5a', '#d9b44a', '#5b84a8']; // fire, earth, air, water
const SIGN_LATIN = ['ARIES', 'TAVRVS', 'GEMINI', 'CANCER', 'LEO', 'VIRGO', 'LIBRA', 'SCORPIO', 'SAGITTARIVS', 'CAPRICORNVS', 'AQVARIVS', 'PISCES'];
const SIGN_GLYPHS = ['♈', '♉', '♊', '♋', '♌', '♍', '♎', '♏', '♐', '♑', '♒', '♓'];
const SIGNS = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];
const TEXT = '︎'; // ask for the plain text glyph, never the emoji

const PLANET_COLOR: Record<string, string> = {
  sun: '#d9a425',
  moon: '#b9c3cf',
  mercury: '#9fb4bf',
  venus: '#6f9a6a',
  mars: '#b0412e',
  jupiter: '#4c6fa0',
  saturn: '#7a6f60',
  uranus: '#3f8f8a',
  neptune: '#3a6c96',
  pluto: '#6b3f5f',
};
// Below this daily motion (degrees per day) a planet reads as stationary.
const STATION_SPEED: Record<string, number> = {
  mercury: 0.12, venus: 0.06, mars: 0.04, jupiter: 0.012, saturn: 0.006, uranus: 0.003, neptune: 0.002, pluto: 0.0015, sun: 0, moon: 0,
};

export type TransitEvent = {
  time: number;
  bannerTime: number;
  kind: string;
  planet: string;
  title: string;
  glyph: string;
  lon: number;
  lon2: number | null;
  detail: string;
};

export type TransitProps = {
  series: string;
  title: string;
  subtitle: string;
  durationSeconds: number;
  tz: string;
  planet: {key: string; name: string; glyph: string};
  frames: {t: number[]; lon: number[]; speed: number[]};
  others: {key: string; name: string; glyph: string; lon: number[]}[];
  events: TransitEvent[];
  shadows: {low: number; high: number}[];
  from: number;
  to: number;
  background: string | null;
  captions?: {text: string; start: number}[];
  textStyle?: 'hook' | 'header';
  outro?: boolean;
};

/* ---------- geometry ---------- */
const W = 1080;
const H = 1920;
const CX = 540;
const CY = 905;
const R_OUT = 468; // gilt rim
const R_BAND_OUT = 452;
const R_BAND_IN = 374;
const R_DEG_IN = 350;
const R_SHADOW_OUT = 346;
const R_SHADOW_IN = 322;
const R_TRAIL_START = 305;
const R_TRAIL_END = 140;
const R_EARTH = 54;

const rad = (d: number) => (d * Math.PI) / 180;
const norm = (x: number) => ((x % 360) + 360) % 360;
const wrap180 = (x: number) => ((((x + 180) % 360) + 360) % 360) - 180;

function fmtLon(lon: number) {
  const l = norm(lon);
  const s = Math.floor(l / 30);
  const inSign = l - s * 30;
  const d = Math.floor(inSign);
  const m = Math.floor((inSign - d) * 60);
  return {deg: `${d}°${String(m).padStart(2, '0')}′`, sign: s};
}

/* ---------- paper, plate and grain ---------- */

const Paper: React.FC = () => (
  <AbsoluteFill style={{background: `radial-gradient(ellipse at 50% 42%, ${PAPER} 0%, #e3d3b0 58%, ${PAPER_DARK} 100%)`}}>
    <svg width={W} height={H} style={{position: 'absolute', opacity: 0.5, mixBlendMode: 'multiply'}}>
      <filter id="t-fibers">
        <feTurbulence type="fractalNoise" baseFrequency="0.012 0.04" numOctaves={4} seed={5} />
        <feColorMatrix values="0 0 0 0 0.55  0 0 0 0 0.45  0 0 0 0 0.30  0 0 0 0.35 0" />
      </filter>
      <rect width="100%" height="100%" filter="url(#t-fibers)" />
    </svg>
  </AbsoluteFill>
);

const Plate: React.FC<{src: string; frame: number; total: number}> = ({src, frame, total}) => {
  // Cellarius plate: its star-chart disc (center 792,669; radius 600 in the 1600-px file) sits behind the wheel.
  const s = 0.86;
  const drift = interpolate(frame, [0, total], [1, 1.035]);
  return (
    <AbsoluteFill style={{opacity: 0.62}}>
      <Img
        src={staticFile(src)}
        style={{
          position: 'absolute',
          width: 1600 * s,
          left: CX - 792 * s,
          top: CY - 669 * s,
          transform: `scale(${drift})`,
          transformOrigin: `${792 * s}px ${669 * s}px`,
          filter: 'sepia(0.35) saturate(0.9) contrast(0.95)',
          WebkitMaskImage:
            'linear-gradient(to bottom, rgba(0,0,0,0) 0%, rgba(0,0,0,1) 14%, rgba(0,0,0,1) 86%, rgba(0,0,0,0) 100%)',
        }}
      />
      <AbsoluteFill style={{background: PAPER, mixBlendMode: 'color', opacity: 0.25}} />
    </AbsoluteFill>
  );
};

const Grain: React.FC = () => {
  const frame = useCurrentFrame();
  const seed = Math.floor(frame / 2) % 40;
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      <svg width={W} height={H} style={{position: 'absolute', opacity: 0.13, mixBlendMode: 'multiply'}}>
        <filter id={`t-grain-${seed}`}>
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={1} seed={seed} />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="100%" height="100%" filter={`url(#t-grain-${seed})`} />
      </svg>
      <AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 46%, rgba(0,0,0,0) 58%, rgba(40,22,8,0.4) 100%)'}} />
    </AbsoluteFill>
  );
};

/* ---------- the wheel ---------- */

// The wheel's geometry. `mid` is the longitude placed at the top; `M` magnifies degrees around it
// (1 = the plain zodiac wheel). Only longitudes within `H` of `mid` are drawn, so nothing wraps over itself.
type Geo = {
  pt: (lon: number, r: number) => [number, number];
  mid: number;
  M: number;
  H: number;
  rel: (lon: number) => number; // signed degrees from mid
  screen: (lon: number) => number; // screen angle in degrees, counterclockwise from +x
};

function makeGeo(mid: number, M: number): Geo {
  const H = Math.min(180, 180 / M);
  const rel = (lon: number) => wrap180(lon - mid);
  const screen = (lon: number) => 90 + M * rel(lon);
  return {
    mid,
    M,
    H,
    rel,
    screen,
    pt: (lon, r) => {
      const a = rad(screen(lon));
      return [CX + r * Math.cos(a), CY - r * Math.sin(a)];
    },
  };
}

// Clip a longitude range [a0, a1] (a1 after a0, counterclockwise) to the visible window; relative degrees.
function clipRange(g: Geo, a0: number, a1: number): [number, number] | null {
  const len = norm(a1 - a0) || 360;
  let r0 = g.rel(a0);
  // choose the unwrapped start so the range overlaps the window if possible
  if (r0 > g.H) r0 -= 360;
  if (r0 + len < -g.H) r0 += 360;
  const lo = Math.max(r0, -g.H);
  const hi = Math.min(r0 + len, g.H);
  return hi > lo ? [lo, hi] : null;
}

function arcPoints(g: Geo, lo: number, hi: number, r: number) {
  const steps = Math.max(2, Math.ceil(((hi - lo) * g.M) / 1.5));
  const pts: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const [x, y] = g.pt(g.mid + lo + ((hi - lo) * i) / steps, r);
    pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }
  return pts;
}

function annulusSector(g: Geo, a0: number, a1: number, r0: number, r1: number) {
  const c = clipRange(g, a0, a1);
  if (!c) return '';
  const outer = arcPoints(g, c[0], c[1], r1);
  const inner = arcPoints(g, c[0], c[1], r0).reverse();
  return `M${outer.join(' L')} L${inner.join(' L')} Z`;
}

// A path for text, running left to right on screen whichever half of the wheel it is on.
function textArc(g: Geo, a0: number, a1: number, r: number) {
  const c = clipRange(g, a0, a1);
  if (!c) return null;
  const midScreen = 90 + g.M * ((c[0] + c[1]) / 2);
  const lower = Math.sin(rad(midScreen)) < -0.05;
  const pts = arcPoints(g, c[0], c[1], r);
  if (!lower) pts.reverse();
  return {d: `M${pts.join(' L')}`, screenLen: (c[1] - c[0]) * g.M};
}

const Wheel: React.FC<{g: Geo; reveal: number; glow: {lon: number; amount: number}[]; activeSign: number}> = ({g, reveal, glow, activeSign}) => {
  const ticks = useMemo(() => {
    const out: React.ReactNode[] = [];
    for (let d = 0; d < 360; d++) {
      if (Math.abs(g.rel(d)) > g.H) continue;
      const len = d % 10 === 0 ? 16 : d % 5 === 0 ? 11 : 6;
      const [x0, y0] = g.pt(d, R_BAND_IN);
      const [x1, y1] = g.pt(d, R_BAND_IN - len);
      out.push(<line key={d} x1={x0} y1={y0} x2={x1} y2={y1} stroke={INK} strokeWidth={d % 10 === 0 ? 1.6 : 1} />);
      // When magnified, number every degree within its sign, as on an ephemeris scale.
      if (g.M >= 2.1 && Math.abs(g.rel(d)) < g.H - 1 && (g.M >= 4 || d % 5 === 0)) {
        const [tx, ty] = g.pt(d, R_BAND_IN - 32);
        out.push(
          <text key={`n${d}`} x={tx} y={ty + 6} fontFamily={FELL} fontSize={17} fill={INK_SOFT} textAnchor="middle">
            {d % 30}
          </text>,
        );
        for (let k = 1; k < 4; k++) {
          const [a0, b0] = g.pt(d + k / 4, R_BAND_IN);
          const [a1, b1] = g.pt(d + k / 4, R_BAND_IN - (k === 2 ? 5 : 3));
          out.push(<line key={`q${d}-${k}`} x1={a0} y1={b0} x2={a1} y2={b1} stroke={INK} strokeWidth={0.7} />);
        }
      }
    }
    return out;
  }, [g]);

  return (
    <g opacity={reveal}>
      <defs>
        <filter id="wash" x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves={3} seed={8} result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale={5} />
        </filter>
        <radialGradient id="rim" cx="50%" cy="50%" r="50%">
          <stop offset="94%" stopColor={GOLD_LIGHT} />
          <stop offset="100%" stopColor={GOLD} />
        </radialGradient>
        <radialGradient id="terra" cx="40%" cy="38%" r="65%">
          <stop offset="0%" stopColor="#dfe3c4" />
          <stop offset="60%" stopColor="#9fb39a" />
          <stop offset="100%" stopColor="#5f7f86" />
        </radialGradient>
      </defs>

      {/* gilt rim */}
      <circle cx={CX} cy={CY} r={R_OUT} fill="none" stroke={GOLD} strokeWidth={10} opacity={0.9} />
      <circle cx={CX} cy={CY} r={R_OUT} fill="none" stroke={GOLD_LIGHT} strokeWidth={3} opacity={0.9} />
      <circle cx={CX} cy={CY} r={R_OUT + 7} fill="none" stroke={INK} strokeWidth={1.4} />
      <circle cx={CX} cy={CY} r={R_OUT - 7} fill="none" stroke={INK} strokeWidth={1.4} />

      {/* inner parchment, so the plate shows through as a ghost */}
      <circle cx={CX} cy={CY} r={R_BAND_IN} fill={PAPER} opacity={0.8} />

      {/* zodiac band, washed by element like a hand-colored plate */}
      <g>
        {SIGNS.map((_, s) => (
          <path
            key={s}
            d={annulusSector(g, s * 30, s * 30 + 30, R_BAND_IN, R_BAND_OUT) || undefined}
            fill={ELEMENT_WASH[s % 4]}
            opacity={s === activeSign ? 0.62 : 0.34}
          />
        ))}
      </g>
      <circle cx={CX} cy={CY} r={R_BAND_OUT} fill="none" stroke={INK} strokeWidth={2} />
      <circle cx={CX} cy={CY} r={R_BAND_IN} fill="none" stroke={INK} strokeWidth={2} />
      <circle cx={CX} cy={CY} r={R_DEG_IN} fill="none" stroke={INK} strokeWidth={1} />

      {/* sign names and glyphs */}
      {SIGNS.map((_, s) => {
        const id = `sign-arc-${s}`;
        const c = clipRange(g, s * 30, s * 30 + 30);
        if (!c) return null;
        // Keep the name inside the part of the sign that is on screen (it may be magnified past the edges).
        const lo = Math.max(c[0], -38 / g.M);
        const hi = Math.min(c[1], 38 / g.M);
        if ((hi - lo) * g.M < 14) return null;
        const pad = Math.min(1, (hi - lo) * 0.04);
        const arc = textArc(g, g.mid + lo + pad, g.mid + hi - pad, R_BAND_OUT - 22);
        if (!arc) return null;
        const [gx, gy] = g.pt(g.mid + (lo + hi) / 2, (R_BAND_IN + R_BAND_OUT) / 2 - 16);
        return (
          <g key={s}>
            <path id={id} d={arc.d} fill="none" />
            <text fontFamily={FELL_SC} fontSize={23} fill={INK} letterSpacing={3}>
              <textPath href={`#${id}`} startOffset="50%" textAnchor="middle">
                {SIGN_LATIN[s]}
              </textPath>
            </text>
            <text x={gx} y={gy + 12} fontFamily={SYM} fontSize={30} fill={s === activeSign ? OXBLOOD : INK_SOFT} textAnchor="middle">
              {SIGN_GLYPHS[s] + TEXT}
            </text>
          </g>
        );
      })}

      {/* degree ticks */}
      {ticks}

      {/* sign boundaries in vermilion ink, as on the Cellarius plates */}
      {SIGNS.map((_, s) => {
        if (Math.abs(g.rel(s * 30)) > g.H) return null;
        const [x0, y0] = g.pt(s * 30, R_BAND_OUT);
        const [x1, y1] = g.pt(s * 30, R_EARTH + 18);
        return <line key={s} x1={x0} y1={y0} x2={x1} y2={y1} stroke={VERMILION} strokeWidth={1.3} opacity={0.42} />;
      })}
      {glow.map((gl, i) => {
        const [x0, y0] = g.pt(gl.lon, R_BAND_OUT);
        const [x1, y1] = g.pt(gl.lon, R_EARTH + 18);
        return (
          <g key={i} opacity={gl.amount}>
            <line x1={x0} y1={y0} x2={x1} y2={y1} stroke={GOLD_LIGHT} strokeWidth={12} opacity={0.6} />
            <line x1={x0} y1={y0} x2={x1} y2={y1} stroke={GOLD} strokeWidth={3} />
          </g>
        );
      })}

      {/* faint ruled circles of the spheres */}
      {[R_TRAIL_START + 4, (R_TRAIL_START + R_TRAIL_END) / 2, R_TRAIL_END - 4].map((r) => (
        <circle key={r} cx={CX} cy={CY} r={r} fill="none" stroke={INK_SOFT} strokeWidth={0.8} strokeDasharray="2 7" opacity={0.6} />
      ))}

      {/* Terra at the center: a geocentric view */}
      <circle cx={CX} cy={CY} r={R_EARTH} fill="url(#terra)" stroke={INK} strokeWidth={2} />
      {[0.35, 0.7].map((k) => (
        <ellipse key={k} cx={CX} cy={CY} rx={R_EARTH * k} ry={R_EARTH} fill="none" stroke={INK} strokeWidth={0.9} opacity={0.6} />
      ))}
      {[-0.5, 0, 0.5].map((k) => (
        <line key={k} x1={CX - R_EARTH * Math.sqrt(1 - k * k)} x2={CX + R_EARTH * Math.sqrt(1 - k * k)} y1={CY + k * R_EARTH} y2={CY + k * R_EARTH} stroke={INK} strokeWidth={0.9} opacity={0.6} />
      ))}
      <text x={CX} y={CY + R_EARTH + 26} fontFamily={FELL_SC} fontSize={20} letterSpacing={6} fill={INK_SOFT} textAnchor="middle">
        TERRA
      </text>
    </g>
  );
};

/* ---------- planet emblem: a disc with flame rays, as in the alchemical diagrams ---------- */

const Emblem: React.FC<{x: number; y: number; r: number; color: string; glyph: string; spin: number; retro?: boolean}> = ({x, y, r, color, glyph, spin, retro}) => {
  const rays = 14;
  const parts: string[] = [];
  for (let i = 0; i < rays; i++) {
    const a = rad((360 / rays) * i + spin);
    const w = rad(360 / rays / 2.6);
    const long = i % 2 === 0 ? 1.62 : 1.38;
    const b0 = [x + r * Math.cos(a - w), y + r * Math.sin(a - w)];
    const b1 = [x + r * Math.cos(a + w), y + r * Math.sin(a + w)];
    const tip = [x + r * long * Math.cos(a + w * 0.4), y + r * long * Math.sin(a + w * 0.4)];
    const c0 = [x + r * 1.3 * Math.cos(a - w * 0.2), y + r * 1.3 * Math.sin(a - w * 0.2)];
    parts.push(`M${b0[0]},${b0[1]} Q${c0[0]},${c0[1]} ${tip[0]},${tip[1]} L${b1[0]},${b1[1]} Z`);
  }
  return (
    <g>
      <path d={parts.join(' ')} fill={color} stroke={INK} strokeWidth={1.4} strokeLinejoin="round" />
      <circle cx={x} cy={y} r={r} fill={color} stroke={INK} strokeWidth={2} />
      <circle cx={x} cy={y} r={r * 0.82} fill="#f5ecd6" opacity={0.55} />
      <text x={x} y={y + r * 0.36} fontFamily={SYM} fontSize={r * 1.05} fill={INK} textAnchor="middle">
        {glyph + TEXT}
      </text>
      {retro ? (
        <text x={x + r * 1.25} y={y - r * 1.05} fontFamily={GARAMOND} fontStyle="italic" fontWeight={600} fontSize={r * 0.95} fill={LAPIS}>
          ℞
        </text>
      ) : null}
    </g>
  );
};

/* ---------- banner: a ribbon unfurling with the event ---------- */

const Banner: React.FC<{ev: TransitEvent; age: number; fps: number}> = ({ev, age, fps}) => {
  const inP = interpolate(age, [0, 0.5 * fps], [0, 1], {extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic)});
  const outP = interpolate(age, [2.7 * fps, 3.2 * fps], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const w = 900 * inP;
  const colour = ev.kind === 'station-retrograde' ? LAPIS : OXBLOOD;
  const L = 540 - w / 2;
  const R = 540 + w / 2;
  return (
    <div style={{position: 'absolute', left: 0, top: 1222, width: W, height: 170, opacity: outP}}>
      <svg width={W} height={170} style={{position: 'absolute'}}>
        {/* folded ribbon ends */}
        <path d={`M${L - 46},40 L${L + 12},40 L${L + 12},146 L${L - 46},146 L${L - 22},93 Z`} fill="#d8c398" stroke={INK} strokeWidth={1.5} />
        <path d={`M${R + 46},40 L${R - 12},40 L${R - 12},146 L${R + 46},146 L${R + 22},93 Z`} fill="#d8c398" stroke={INK} strokeWidth={1.5} />
        <path d={`M${L},22 Q540,8 ${R},22 L${R},134 Q540,120 ${L},134 Z`} fill="#f1e6cb" stroke={INK} strokeWidth={2} />
        <path d={`M${L + 14},32 Q540,19 ${R - 14},32`} fill="none" stroke={GOLD} strokeWidth={1.2} />
        <path d={`M${L + 14},124 Q540,111 ${R - 14},124`} fill="none" stroke={GOLD} strokeWidth={1.2} />
      </svg>
      <div style={{position: 'absolute', top: 28, width: W, textAlign: 'center', opacity: inP, fontFamily: FELL_SC, fontSize: 46, color: colour, letterSpacing: 2}}>
        {ev.glyph ? <span style={{fontFamily: SYM, marginRight: 14}}>{ev.glyph + TEXT}</span> : null}
        {ev.title}
      </div>
      <div style={{position: 'absolute', top: 84, width: W, textAlign: 'center', opacity: inP, fontFamily: FELL, fontSize: 28, color: INK}}>
        {ev.detail}
      </div>
    </div>
  );
};

/* ---------- hook text: large cream lines, the way professional Reels set their on-screen text ---------- */

// Degrees, signs and planets are picked out in gold; wrap any other words in *asterisks* to highlight them.
const HIGHLIGHT = /(\*[^*]+\*|\d+°(?:\s?\d+′)?\s+(?:Aries|Taurus|Gemini|Cancer|Leo|Virgo|Libra|Scorpio|Sagittarius|Capricorn|Aquarius|Pisces)|New Moon|Full Moon|retrograde)/gi;

const HookText: React.FC<{text: string; age: number; left: number; last: boolean; fps: number}> = ({text, age, left, last, fps}) => {
  const inP = interpolate(age, [0, 0.35 * fps], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic)});
  const outP = last ? 1 : interpolate(left, [0, 0.25 * fps], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const parts = text.split(HIGHLIGHT); // odd positions are the highlighted matches
  const size = text.length > 80 ? 62 : text.length > 55 ? 70 : text.length > 40 ? 78 : 88;
  return (
    <>
      {/* a soft band of shade so cream type reads over the engraving */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: W,
          height: 640,
          opacity: Math.min(inP, outP) * 0.92,
          background: 'linear-gradient(to bottom, rgba(26,17,10,0.5) 0%, rgba(26,17,10,0.72) 30%, rgba(26,17,10,0.62) 62%, rgba(26,17,10,0) 100%)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: 70,
          width: W - 140,
          top: 285,
          transform: `translateY(-50%) translateY(${(1 - inP) * 26}px) scale(${0.97 + 0.03 * inP})`,
          opacity: Math.min(inP, outP),
          textAlign: 'center',
          textWrap: 'balance',
          fontFamily: GARAMOND,
          fontWeight: 600,
          fontSize: size,
          lineHeight: 1.12,
          letterSpacing: -0.5,
          color: '#f7eed8',
          textShadow: '0 3px 14px rgba(0,0,0,0.75), 0 1px 2px rgba(0,0,0,0.9)',
        }}
      >
        {parts.map((t, i) =>
          i % 2 === 1 ? (
            <span key={i} style={{color: GOLD_LIGHT, fontStyle: 'italic'}}>{t.replace(/\*/g, '')}</span>
          ) : (
            <span key={i}>{t}</span>
          ),
        )}
      </div>
    </>
  );
};

/* ---------- main composition ---------- */

export const TransitReel: React.FC<TransitProps> = (p) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const n = p.frames.lon.length;
  const fi = Math.min(frame, n - 1);
  const mainEnd = Math.round(p.durationSeconds * fps);
  const t = frame / fps;

  // Rotate the wheel so the middle of the planet's path sits at the top, then zoom toward it.
  const view = useMemo(() => {
    let s = 0;
    let c = 0;
    let minU = Infinity;
    let maxU = -Infinity;
    let u = p.frames.lon[0] || 0;
    let prev = u;
    for (const l of p.frames.lon) {
      s += Math.sin(rad(l));
      c += Math.cos(rad(l));
      u += wrap180(l - prev);
      prev = l;
      minU = Math.min(minU, u);
      maxU = Math.max(maxU, u);
    }
    const mid = norm((Math.atan2(s, c) * 180) / Math.PI);
    const span = maxU - minU;
    const zoom = interpolate(span, [8, 40, 90, 160], [2.35, 2.1, 1.5, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
    const mag = span > 70 ? 1 : interpolate(span, [3, 8, 20, 45, 70], [9, 6, 2.6, 1.25, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
    return {mid, zoom, mag};
  }, [p.frames.lon]);

  // Camera: establish the whole wheel, push in toward the path, pull back out before the end.
  const zoomP = interpolate(frame, [1.4 * fps, 4.2 * fps, mainEnd - 2.8 * fps, mainEnd - 0.6 * fps], [0, 1, 1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.cubic),
  });
  const z = 1 + (view.zoom - 1) * zoomP;
  const g = makeGeo(view.mid, 1 + (view.mag - 1) * zoomP);
  const focus = g.pt(view.mid, (R_BAND_OUT + R_TRAIL_END) / 2);
  const tx = focus[0] + (540 - focus[0]) * zoomP;
  const ty = focus[1] + (805 - focus[1]) * zoomP;
  const span = p.to - p.from || 1;
  const radiusAt = (ms: number) => R_TRAIL_START - ((ms - p.from) / span) * (R_TRAIL_START - R_TRAIL_END);

  // Trail segments, colored by direction of motion.
  const trail = useMemo(() => {
    const segs: {d: string; retro: boolean}[] = [];
    let cur: string[] = [];
    let curRetro = (p.frames.speed[0] || 0) < 0;
    for (let i = 0; i <= fi; i++) {
      const [x, y] = g.pt(p.frames.lon[i], radiusAt(p.frames.t[i]));
      const retro = p.frames.speed[i] < 0;
      if (retro !== curRetro && cur.length) {
        cur.push(`${x},${y}`);
        segs.push({d: 'M' + cur.join(' L'), retro: curRetro});
        cur = [];
        curRetro = retro;
      }
      cur.push(`${x},${y}`);
    }
    if (cur.length > 1) segs.push({d: 'M' + cur.join(' L'), retro: curRetro});
    return segs;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fi, g.M]);

  // Day dots along the trail show speed: they crowd together at a station.
  const dots = useMemo(() => {
    const days = span / 86400000;
    const stepDays = Math.max(1, Math.ceil(days / 75));
    const out: [number, number][] = [];
    let j = 0;
    for (let ms = p.from; ms <= p.frames.t[fi]; ms += stepDays * 86400000) {
      while (j < n - 1 && p.frames.t[j + 1] < ms) j++;
      const t0 = p.frames.t[j];
      const t1 = p.frames.t[Math.min(j + 1, n - 1)];
      const k = t1 > t0 ? (ms - t0) / (t1 - t0) : 0;
      const l = p.frames.lon[j] + wrap180(p.frames.lon[Math.min(j + 1, n - 1)] - p.frames.lon[j]) * Math.min(1, Math.max(0, k));
      out.push(g.pt(l, radiusAt(ms)));
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fi, g.M]);

  const lon = p.frames.lon[fi];
  const speed = p.frames.speed[fi];
  const ms = p.frames.t[fi];
  const stationary = Math.abs(speed) < (STATION_SPEED[p.planet.key] ?? 0);
  const retro = speed < 0;
  const [px, py] = g.pt(lon, radiusAt(ms));
  const color = PLANET_COLOR[p.planet.key] || GOLD;

  const camera = `translate(${tx} ${ty}) scale(${z}) translate(${-focus[0]} ${-focus[1]})`;
  const ks = Math.pow(z, -0.65); // keeps emblems, labels and lines from ballooning when zoomed in

  const reveal = interpolate(frame, [0, 1.1 * fps], [0, 1], {extrapolateRight: 'clamp', easing: Easing.out(Easing.quad)});
  const planetIn = interpolate(frame, [0.6 * fps, 1.4 * fps], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});

  const passed = p.events.filter((e) => e.time * fps <= frame);
  const bannered = p.events.filter((e) => (e.bannerTime ?? e.time) * fps <= frame);
  const active = bannered.length ? bannered[bannered.length - 1] : null;
  const next = active ? p.events[p.events.indexOf(active) + 1] : null;
  const activeAge = active ? frame - (active.bannerTime ?? active.time) * fps : 0;
  // If the next banner is due, cut this one short instead of overlapping.
  const activeLimit = next ? Math.min(3.2, (next.bannerTime ?? next.time) - (active?.bannerTime ?? 0)) : 3.2;
  const glow = p.events
    .filter((e) => e.kind === 'ingress')
    .map((e) => ({lon: e.lon, amount: interpolate(frame - e.time * fps, [0, 0.3 * fps, 2.5 * fps, 4 * fps], [0, 1, 1, 0.25], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}))
    .filter((x) => frame >= 0 && x.amount > 0);

  const pos = fmtLon(lon);
  const dateLine = new Intl.DateTimeFormat('en-US', {timeZone: p.tz, weekday: 'long', month: 'long', day: 'numeric', year: 'numeric'}).format(new Date(ms));
  const motion = stationary ? 'stationary' : retro ? 'retrograde' : 'direct';

  const outro = p.outro === false ? 0 : interpolate(frame, [mainEnd, mainEnd + 0.8 * fps], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const caps = p.captions || [];
  const capIdx = caps.reduce((acc, c, i) => (c.start * fps <= frame ? i : acc), 0);
  const cap = caps[capIdx];
  const capStart = cap ? cap.start * fps : 0;
  const capEnd = caps[capIdx + 1] ? caps[capIdx + 1].start * fps : durationInFrames;
  const capOpacity = cap
    ? interpolate(frame, [capStart, capStart + 0.45 * fps, capEnd - 0.35 * fps, capEnd], [0, 1, 1, capIdx === caps.length - 1 ? 1 : 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})
    : 0;
  const luminary = p.planet.key === 'sun' || p.planet.key === 'moon';
  const headerIn = interpolate(frame, [0.2 * fps, 1.2 * fps], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});

  return (
    <AbsoluteFill style={{backgroundColor: PAPER}}>
      <Paper />
      {p.background ? <Plate src={p.background} frame={frame} total={durationInFrames} /> : null}

      {/* the wheel, clipped to its own window between header and readout */}
      <div style={{position: 'absolute', left: 0, top: 360, width: W, height: 1040, overflow: 'hidden'}}>
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{position: 'absolute', top: -360}}>
          <defs>
            <pattern id="hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
              <line x1="0" y1="0" x2="0" y2="7" stroke={LAPIS} strokeWidth={2} />
            </pattern>
          </defs>
          <g transform={camera}>
            <Wheel g={g} reveal={reveal} glow={glow} activeSign={pos.sign} />

            {/* retrograde shadow zone */}
            {p.shadows.map((sh, i) => {
              const id = `umbra-${i}`;
              const off = i * 30 * ks;
              const centre = sh.low + wrap180(sh.high - sh.low) / 2;
              const half = 40 / g.M;
              const arc = textArc(g, centre - half, centre + half, R_SHADOW_IN - off - 6 - 14 * ks);
              return (
                <g key={i} opacity={reveal * 0.9}>
                  <path d={annulusSector(g, sh.low, sh.high, R_SHADOW_IN - off, R_SHADOW_OUT - off)} fill="url(#hatch)" opacity={0.45} stroke={LAPIS} strokeWidth={1.2} />
                  {arc ? <path id={id} d={arc.d} fill="none" /> : null}
                  <text fontFamily={FELL_SC} fontSize={20 * ks} letterSpacing={4 * ks} fill={LAPIS}>
                    <textPath href={`#${id}`} startOffset="50%" textAnchor="middle">
                      UMBRA
                    </textPath>
                  </text>
                </g>
              );
            })}

            {/* the path so far */}
            <g opacity={planetIn}>
              {trail.map((s, i) => (
                <g key={i}>
                  <path d={s.d} fill="none" stroke={GOLD_LIGHT} strokeWidth={7 * ks} strokeLinecap="round" strokeLinejoin="round" opacity={0.55} />
                  <path d={s.d} fill="none" stroke={s.retro ? LAPIS : OXBLOOD} strokeWidth={4.2 * ks} strokeLinecap="round" strokeLinejoin="round" />
                </g>
              ))}
              {dots.map(([x, y], i) => (
                <circle key={i} cx={x} cy={y} r={2 * ks} fill={INK_SOFT} opacity={0.8} />
              ))}
            </g>

            {/* a lunation leaves a gilt ray at its exact degree, so viewers can find it in their own chart */}
            {passed
              .filter((e) => e.title === 'New Moon' || e.title === 'Full Moon')
              .map((e, i) => {
                const k = interpolate(frame - e.time * fps, [0, 0.8 * fps], [0, 1], {extrapolateRight: 'clamp'});
                const [x0, y0] = g.pt(e.lon, R_BAND_OUT + 6);
                const [x1, y1] = g.pt(e.lon, R_BAND_OUT - (R_BAND_OUT - R_TRAIL_END) * k);
                const [lx, ly] = g.pt(e.lon, R_BAND_OUT + 34 * ks);
                const f = fmtLon(e.lon);
                return (
                  <g key={`lun${i}`} opacity={k}>
                    <line x1={x0} y1={y0} x2={x1} y2={y1} stroke={GOLD_LIGHT} strokeWidth={14 * ks} opacity={0.55} strokeLinecap="round" />
                    <line x1={x0} y1={y0} x2={x1} y2={y1} stroke={GOLD} strokeWidth={3.2 * ks} strokeLinecap="round" />
                    <text x={lx} y={ly + 10 * ks} fontFamily={FELL_SC} fontSize={30 * ks} fill={OXBLOOD} textAnchor="middle" stroke={PAPER} strokeWidth={5 * ks} paintOrder="stroke">
                      {f.deg} {SIGNS[f.sign]}
                    </text>
                  </g>
                );
              })}

            {/* event marks left on the path */}
            {passed.map((e, i) => {
              if (e.planet !== p.planet.key) return null;
              const idx = Math.min(n - 1, Math.max(0, Math.round(e.time * fps)));
              const [ex, ey] = g.pt(e.lon, radiusAt(p.frames.t[idx]));
              const label =
                e.kind === 'station-retrograde' ? 'S℞' : e.kind === 'station-direct' ? 'SD' : e.kind === 'ingress' ? SIGN_GLYPHS[Math.floor(norm(e.lon + (e.title.includes('Retreats') ? -1 : 1)) / 30) % 12] + TEXT : e.kind === 'aspect' ? e.glyph + TEXT : '✶';
              const pop = interpolate(frame - e.time * fps, [0, 0.4 * fps], [0, 1], {extrapolateRight: 'clamp'});
              const outward = g.pt(e.lon, radiusAt(p.frames.t[idx]) + 30 * ks);
              return (
                <g key={i} opacity={pop}>
                  <circle cx={ex} cy={ey} r={7 * ks} fill={PAPER} stroke={OXBLOOD} strokeWidth={2.2 * ks} />
                  <circle cx={ex} cy={ey} r={2.5 * ks} fill={OXBLOOD} />
                  <text x={outward[0]} y={outward[1] + 8 * ks} fontFamily={e.kind === 'ingress' || e.kind === 'aspect' ? SYM : FELL} fontSize={26 * ks} fill={OXBLOOD} textAnchor="middle">
                    {label}
                  </text>
                </g>
              );
            })}

            {/* other planets, on the ring just inside the degree scale */}
            {p.others.map((o) => {
              const ol = o.lon[fi];
              // Same time-spiral as the main planet, so a conjunction is two emblems meeting.
              const [ox, oy] = g.pt(ol, radiusAt(ms));
              const step = Math.max(1, Math.floor(fi / 160));
              const pts: string[] = [];
              for (let i = 0; i <= fi; i += step) {
                const [x, y] = g.pt(o.lon[i], radiusAt(p.frames.t[i]));
                pts.push(`${x},${y}`);
              }
              pts.push(`${ox},${oy}`);
              const sep = Math.abs(wrap180(ol - lon));
              const near = interpolate(sep, [0, 10], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
              return (
                <g key={o.key} opacity={planetIn}>
                  <path d={'M' + pts.join(' L')} fill="none" stroke={INK_SOFT} strokeWidth={1.6 * ks} strokeDasharray={`${2 * ks} ${4 * ks}`} opacity={0.7} />
                  {near > 0 ? <line x1={ox} y1={oy} x2={px} y2={py} stroke={GOLD} strokeWidth={2 * ks} strokeDasharray={`${4 * ks} ${5 * ks}`} opacity={near} /> : null}
                  <Emblem x={ox} y={oy} r={20 * ks} color={PLANET_COLOR[o.key] || GOLD} glyph={o.glyph} spin={frame * 0.6} />
                </g>
              );
            })}

            {/* line of sight from Terra to the planet */}
            <g opacity={planetIn}>
              <line x1={CX} y1={CY} x2={px} y2={py} stroke={GOLD_LIGHT} strokeWidth={5 * ks} opacity={0.5} />
              <line x1={CX} y1={CY} x2={px} y2={py} stroke={INK} strokeWidth={1.4 * ks} />
              {(() => {
                const [mx, my] = g.pt(lon, R_BAND_IN - 2);
                return <circle cx={mx} cy={my} r={6 * ks} fill={OXBLOOD} stroke={PAPER} strokeWidth={2 * ks} />;
              })()}
              <Emblem x={px} y={py} r={36 * ks} color={color} glyph={p.planet.glyph} spin={frame * (retro ? -0.8 : 0.8)} retro={retro && !stationary} />
            </g>
          </g>
        </svg>
      </div>

      {/* masthead */}
      <div style={{position: 'absolute', top: 96, width: W, textAlign: 'center', opacity: p.textStyle === 'hook' && caps.length ? 0 : headerIn}}>
        <div style={{fontFamily: FELL_SC, fontSize: 28, letterSpacing: 8, color: OXBLOOD}}>{p.series}</div>
        <div style={{margin: '14px auto 0', width: 820, height: 2, background: INK}} />
        <div style={{margin: '5px auto 0', width: 820, height: 1, background: INK}} />
        {cap && p.textStyle !== 'hook' ? (
          <div style={{fontFamily: FELL, fontSize: 54, lineHeight: 1.12, color: INK, marginTop: 22, padding: '0 80px', opacity: capOpacity}}>{cap.text}</div>
        ) : (
          <>
            <div style={{fontFamily: FELL_SC, fontSize: 74, lineHeight: 1.02, color: INK, marginTop: 18, padding: '0 60px'}}>{p.title}</div>
            {p.subtitle ? <div style={{fontFamily: FELL, fontSize: 38, color: INK_SOFT, marginTop: 8}}>{p.subtitle}</div> : null}
          </>
        )}
      </div>

      {cap && p.textStyle === 'hook' ? <HookText text={cap.text} age={capIdx === 0 ? 99 * fps : frame - capStart} left={capEnd - frame} last={capIdx === caps.length - 1} fps={fps} /> : null}

      {active && activeAge < activeLimit * fps ? <Banner ev={active} age={activeAge} fps={fps} /> : null}

      {/* readout: where the planet is today */}
      <div style={{position: 'absolute', top: 1414, width: W, textAlign: 'center', opacity: planetIn}}>
        <div style={{fontFamily: FELL_SC, fontSize: 56, color: INK, whiteSpace: 'nowrap'}}>
          <span style={{fontFamily: SYM, marginRight: 12}}>{p.planet.glyph + TEXT}</span>
          {p.planet.name}
          <span style={{color: INK_SOFT, margin: '0 18px'}}>·</span>
          <span style={{fontVariantNumeric: 'tabular-nums'}}>{pos.deg}</span>{' '}
          <span style={{fontFamily: SYM, margin: '0 8px', color: OXBLOOD}}>{SIGN_GLYPHS[pos.sign] + TEXT}</span>
          {SIGNS[pos.sign]}
        </div>
        <div style={{fontFamily: FELL, fontSize: 36, color: INK_SOFT, marginTop: 4}}>
          {dateLine}
          {luminary ? null : (
            <>
              <span style={{margin: '0 14px'}}>·</span>
              <span style={{color: retro ? LAPIS : OXBLOOD}}>{motion}</span>
            </>
          )}
        </div>
      </div>

      <Grain />

      {/* closing card */}
      {outro > 0 ? (
        <AbsoluteFill style={{opacity: outro, background: `radial-gradient(ellipse at 50% 45%, ${PAPER} 0%, #e3d3b0 60%, ${PAPER_DARK} 100%)`, alignItems: 'center', justifyContent: 'center'}}>
          <div style={{textAlign: 'center', padding: '0 110px'}}>
            <div style={{fontFamily: GARAMOND, fontSize: 56, color: OXBLOOD}}>❧</div>
            <div style={{fontFamily: FELL_SC, fontSize: 58, color: INK, marginTop: 10}}>{p.title}</div>
            <div style={{margin: '26px auto', width: 520, height: 1.5, background: INK}} />
            <div style={{fontFamily: FELL, fontSize: 32, color: INK_SOFT, lineHeight: 1.4}}>
              Positions computed from planetary theory and checked against NASA JPL Horizons.
            </div>
            <div style={{fontFamily: FELL, fontSize: 26, color: INK_SOFT, lineHeight: 1.4, marginTop: 30}}>
              Plate: Andreas Cellarius, Harmonia Macrocosmica, 1708. Library of Congress.
            </div>
          </div>
        </AbsoluteFill>
      ) : null}
    </AbsoluteFill>
  );
};
