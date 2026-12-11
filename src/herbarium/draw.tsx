// Shared, programmatically drawn illustration library for the Herbarium Plate backgrounds:
// motion helpers, borders and rules, rings, the zodiac wheel, celestial grids, constellations,
// stars, orbits, an armillary sphere, aspect geometry and an engraved Moon.
// Everything is SVG, deterministic, and drawn from the six brand colors only.
import React from 'react';
import {Easing, interpolate} from 'remotion';
import {Glyph, ZODIAC, Sign} from './glyphs';
import {CONSTELLATIONS} from './assets/constellations';
import {INK, LINEN, OCHRE, PARCHMENT, SAGE, FELL_SC, MONO, alpha} from './theme';
import type {Intensity} from './types';
import {STYLE} from './style';
import {ROSE} from './theme';

/* ---------------- Randomness and motion ---------------- */

// Small seeded random generator: the same seed always gives the same picture.
export const rng = (seed: number) => {
  let a = (Math.floor(seed * 9973) ^ 0x9e3779b9) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
export const pick = <T,>(r: () => number, list: readonly T[]): T => list[Math.floor(r() * list.length) % list.length];

export type Motion = {
  f: number;
  fps: number;
  total: number; // frames
  k: number; // 0 static, 1 subtle, 1.6 editorial
  editorial: boolean;
  // 0..1 reveal that starts at `start` seconds and lasts `dur` seconds (always 1 when static)
  reveal: (start: number, dur: number) => number;
  // A seamless loop: sin wave with a whole number of cycles over the video, period near `seconds`
  osc: (seconds: number, phase?: number) => number;
  // Continuous rotation by whole steps of `symmetry` degrees over the video (loops seamlessly for symmetric rings)
  spin: (symmetry: number, secondsPerStep: number) => number;
};

export const makeMotion = (f: number, fps: number, total: number, intensity: Intensity, intro = true): Motion => {
  const k = intensity === 'static' ? 0 : intensity === 'editorial' ? 1.6 : 1;
  const T = total / fps;
  const stretch = intensity === 'editorial' ? 1.25 : 0.85;
  return {
    f, fps, total, k, editorial: intensity === 'editorial',
    reveal: (start, dur) => {
      if (k === 0 || !intro) return 1;
      return interpolate(f / fps, [start * stretch, (start + dur) * stretch], [0, 1], {
        extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.inOut(Easing.cubic),
      });
    },
    osc: (seconds, phase = 0) => {
      if (k === 0) return 0;
      const cycles = Math.max(1, Math.round(T / seconds));
      return Math.sin((2 * Math.PI * cycles * f) / total + phase);
    },
    spin: (symmetry, secondsPerStep) => {
      if (k === 0) return 0;
      const steps = Math.max(1, Math.round((T * k) / secondsPerStep));
      return (symmetry * steps * f) / total;
    },
  };
};

const rad = (d: number) => (d * Math.PI) / 180;
export const polar = (cx: number, cy: number, r: number, deg: number) => ({x: cx + r * Math.cos(rad(deg)), y: cy + r * Math.sin(rad(deg))});

/* ---------------- Borders, rules, labels ---------------- */

export const PlateBorder: React.FC<{inset?: number; color?: string; progress?: number; double?: boolean; W?: number; H?: number}> = ({
  inset = 34, color = INK, progress = 1, double = true, W = 1080, H = 1920,
}) => {
  const rect = (i: number, sw: number) => (
    <rect x={i} y={i} width={W - 2 * i} height={H - 2 * i} fill="none" stroke={color} strokeWidth={sw}
      pathLength={1} strokeDasharray={progress < 1 ? `${progress} 1` : undefined} />
  );
  const c = inset + 18;
  return (
    <g opacity={0.85}>
      {rect(inset, 2.2)}
      {double ? rect(inset + 10, 0.9) : null}
      {progress >= 1
        ? [[c, c], [W - c, c], [c, H - c], [W - c, H - c]].map(([x, y], i) => (
            <g key={i}>
              <rect x={x - 5} y={y - 5} width={10} height={10} transform={`rotate(45 ${x} ${y})`} fill="none" stroke={OCHRE} strokeWidth={1.4} />
            </g>
          ))
        : null}
    </g>
  );
};

export const Rule: React.FC<{x: number; y: number; w: number; color?: string; progress?: number; weight?: number; center?: boolean}> = ({
  x, y, w, color = OCHRE, progress = 1, weight = 1.4, center = true,
}) => {
  const len = w * progress;
  const x0 = center ? x + (w - len) / 2 : x;
  return <line x1={x0} y1={y} x2={x0 + len} y2={y} stroke={color} strokeWidth={weight} />;
};

export const SvgLabel: React.FC<{
  x: number; y: number; text: string; size?: number; color?: string; font?: 'sc' | 'mono'; anchor?: 'start' | 'middle' | 'end'; opacity?: number; spacing?: number; rotate?: number;
}> = ({x, y, text, size = 22, color = SAGE, font = 'sc', anchor = 'middle', opacity = 1, spacing, rotate}) => {
  if (!text) return null;
  return (
    <text x={x} y={y} fontFamily={font === 'mono' ? MONO : FELL_SC} fontSize={size} fill={color} textAnchor={anchor} opacity={opacity}
      letterSpacing={spacing ?? (font === 'mono' ? 1 : 2)} transform={rotate ? `rotate(${rotate} ${x} ${y})` : undefined}>
      {text}
    </text>
  );
};

export const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX'];

/* ---------------- Rings and wheels ---------------- */

export const TickRing: React.FC<{
  cx: number; cy: number; r: number; ticks?: number; every?: number; len?: number; major?: number; color?: string; weight?: number; rot?: number; progress?: number; circle?: boolean;
}> = ({cx, cy, r, ticks = 72, every = 6, len = 10, major = 20, color = SAGE, weight = 1.1, rot = 0, progress = 1, circle = true}) => {
  const n = Math.floor(ticks * progress);
  return (
    <g transform={`rotate(${rot} ${cx} ${cy})`}>
      {circle ? (
        <circle cx={cx} cy={cy} r={r} fill="none" stroke={color} strokeWidth={weight} pathLength={1}
          strokeDasharray={progress < 1 ? `${progress} 1` : undefined} transform={`rotate(-90 ${cx} ${cy})`} />
      ) : null}
      {Array.from({length: n}, (_, i) => {
        const a = (i / ticks) * 360 - 90;
        const L = i % every === 0 ? major : len;
        const p1 = polar(cx, cy, r, a);
        const p2 = polar(cx, cy, r - L, a);
        return <line key={i} x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke={color} strokeWidth={i % every === 0 ? weight * 1.3 : weight * 0.8} />;
      })}
    </g>
  );
};

// A zodiac wheel: 0° Aries on the left (as in a chart), signs counter-clockwise.
export const signAngle = (lon: number) => 180 - lon; // screen angle (degrees) for an ecliptic longitude
export const ZodiacWheel: React.FC<{
  cx: number; cy: number; r: number; band?: number; rot?: number; color?: string; glyphColor?: string; highlight?: Sign | ''; highlightColor?: string; progress?: number; degreeTicks?: boolean;
}> = ({cx, cy, r, band = 70, rot = 0, color = SAGE, glyphColor = INK, highlight = '', highlightColor = OCHRE, progress = 1, degreeTicks = true}) => {
  const inner = r - band;
  return (
    <g transform={`rotate(${rot} ${cx} ${cy})`}>
      <circle cx={cx} cy={cy} r={r} fill="none" stroke={color} strokeWidth={1.6} pathLength={1} strokeDasharray={progress < 1 ? `${progress} 1` : undefined} />
      <circle cx={cx} cy={cy} r={inner} fill="none" stroke={color} strokeWidth={1.1} pathLength={1} strokeDasharray={progress < 1 ? `${progress} 1` : undefined} />
      {degreeTicks ? <TickRing cx={cx} cy={cy} r={inner} ticks={360} every={10} len={6} major={12} weight={0.7} color={color} circle={false} progress={progress} /> : null}
      {ZODIAC.map((s, i) => {
        const a0 = signAngle(i * 30);
        const p1 = polar(cx, cy, r, a0);
        const p2 = polar(cx, cy, inner, a0);
        const mid = polar(cx, cy, r - band / 2, signAngle(i * 30 + 15));
        const on = progress >= (i + 1) / 12;
        const isHi = highlight === s;
        // Rich palette: the band is tinted by element (fire Dried Rose, earth Sage, air Ochre, water Linen).
        const elementFill = [ROSE, SAGE, OCHRE, LINEN][i % 4];
        const elementA = [0.42, 0.42, 0.44, 0.95][i % 4];
        const seg = `M${polar(cx, cy, r, a0).x} ${polar(cx, cy, r, a0).y} A${r} ${r} 0 0 0 ${polar(cx, cy, r, a0 - 30).x} ${polar(cx, cy, r, a0 - 30).y} L${polar(cx, cy, inner, a0 - 30).x} ${polar(cx, cy, inner, a0 - 30).y} A${inner} ${inner} 0 0 1 ${p2.x} ${p2.y} Z`;
        return (
          <g key={s}>
            {STYLE.rich && on ? <path d={seg} fill={alpha(elementFill, elementA)} stroke="none" /> : null}
            {isHi && on ? (
              <path
                d={`M${polar(cx, cy, r, a0).x} ${polar(cx, cy, r, a0).y} A${r} ${r} 0 0 0 ${polar(cx, cy, r, a0 - 30).x} ${polar(cx, cy, r, a0 - 30).y} L${polar(cx, cy, inner, a0 - 30).x} ${polar(cx, cy, inner, a0 - 30).y} A${inner} ${inner} 0 0 1 ${p2.x} ${p2.y} Z`}
                fill={alpha(highlightColor, 0.18)} stroke="none"
              />
            ) : null}
            <line x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke={color} strokeWidth={1.1} opacity={on ? 1 : 0} />
            {on ? (
              <g transform={`rotate(${-rot} ${mid.x} ${mid.y})`}>
                <Glyph name={s} x={mid.x} y={mid.y} size={band * 0.46} color={isHi ? INK : glyphColor} weight={isHi ? 2.4 : 1.7} />
              </g>
            ) : null}
          </g>
        );
      })}
    </g>
  );
};

// Planisphere-style grid: declination circles and hour lines.
export const CelestialGrid: React.FC<{cx: number; cy: number; r: number; color?: string; rot?: number; progress?: number; rings?: number; spokes?: number}> = ({
  cx, cy, r, color = SAGE, rot = 0, progress = 1, rings = 5, spokes = 24,
}) => (
  <g transform={`rotate(${rot} ${cx} ${cy})`} opacity={0.75}>
    {Array.from({length: rings}, (_, i) => {
      const rr = (r * (i + 1)) / rings;
      return <circle key={i} cx={cx} cy={cy} r={rr} fill="none" stroke={color} strokeWidth={i === rings - 1 ? 1.2 : 0.7}
        strokeDasharray={i % 2 ? '3 6' : undefined} pathLength={i % 2 ? undefined : 1} opacity={progress} />;
    })}
    {Array.from({length: Math.floor(spokes * progress)}, (_, i) => {
      const a = (i / spokes) * 360;
      const p = polar(cx, cy, r, a);
      const q = polar(cx, cy, r / rings, a);
      return <line key={i} x1={q.x} y1={q.y} x2={p.x} y2={p.y} stroke={color} strokeWidth={i % 6 === 0 ? 0.9 : 0.5} />;
    })}
  </g>
);

/* ---------------- Stars and constellations ---------------- */

export const StarMark: React.FC<{x: number; y: number; size: number; color?: string; opacity?: number}> = ({x, y, size, color = OCHRE, opacity = 1}) => (
  <path
    d={`M${x} ${y - size} L${x + size * 0.22} ${y - size * 0.22} L${x + size} ${y} L${x + size * 0.22} ${y + size * 0.22} L${x} ${y + size} L${x - size * 0.22} ${y + size * 0.22} L${x - size} ${y} L${x - size * 0.22} ${y - size * 0.22} Z`}
    fill={color} opacity={opacity}
  />
);

// Project the zodiac constellation into a square box (gnomonic projection, east to the left as on sky maps).
export const projectConstellation = (id: string, cx: number, cy: number, size: number) => {
  const c = CONSTELLATIONS[id];
  const [ra0, dec0] = c.center.map(rad);
  const scale = size / 2 / Math.tan(rad(c.span));
  const proj = (ra: number, dec: number) => {
    const a = rad(ra);
    const d = rad(dec);
    const cosc = Math.sin(dec0) * Math.sin(d) + Math.cos(dec0) * Math.cos(d) * Math.cos(a - ra0);
    const x = (Math.cos(d) * Math.sin(a - ra0)) / cosc;
    const y = (Math.cos(dec0) * Math.sin(d) - Math.sin(dec0) * Math.cos(d) * Math.cos(a - ra0)) / cosc;
    return {x: cx - x * scale, y: cy - y * scale};
  };
  return {c, proj};
};

export const ConstellationFigure: React.FC<{
  id: string; cx: number; cy: number; size: number; progress?: number; lineColor?: string; starColor?: string; twinkle?: (i: number) => number; fieldStars?: boolean; clip?: {cx: number; cy: number; r: number};
}> = ({id, cx, cy, size, progress = 1, lineColor = SAGE, starColor = INK, twinkle, fieldStars = true, clip}) => {
  const {c, proj} = projectConstellation(id, cx, cy, size);
  const inClip = (p: {x: number; y: number}) => !clip || Math.hypot(p.x - clip.cx, p.y - clip.cy) < clip.r;
  const figureStars = new Set<string>();
  c.lines.forEach((l) => l.forEach(([ra, dec]) => figureStars.add(`${ra},${dec}`)));
  return (
    <g>
      {fieldStars
        ? c.stars.map(([ra, dec, mag], i) => {
            const p = proj(ra, dec);
            if (!inClip(p)) return null;
            const s = Math.max(1.2, (5.6 - mag) * 2.1);
            const tw = twinkle ? twinkle(i) : 1;
            return mag < 3.2 ? (
              <StarMark key={i} x={p.x} y={p.y} size={s * 1.5} color={OCHRE} opacity={0.9 * tw} />
            ) : (
              <circle key={i} cx={p.x} cy={p.y} r={s * 0.5} fill={starColor} opacity={0.55 * tw} />
            );
          })
        : null}
      {c.lines.map((l, i) => {
        const d = l.map(([ra, dec], j) => {
          const p = proj(ra, dec);
          return `${j ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
        }).join(' ');
        const lp = Math.min(1, Math.max(0, progress * c.lines.length - i));
        return lp > 0 ? <path key={i} d={d} fill="none" stroke={lineColor} strokeWidth={1.6} strokeLinecap="round" pathLength={1} strokeDasharray={lp < 1 ? `${lp} 1` : undefined} /> : null;
      })}
      {c.lines.flat().map(([ra, dec], i) => {
        const p = proj(ra, dec);
        return <circle key={`f${i}`} cx={p.x} cy={p.y} r={3.4} fill={PARCHMENT} stroke={INK} strokeWidth={1.3} opacity={progress > 0 ? 1 : 0} />;
      })}
    </g>
  );
};

export const StarField: React.FC<{seed: number; count: number; avoid: (x: number, y: number) => number; m: Motion; area?: {x: number; y: number; w: number; h: number}; color?: string}> = ({
  seed, count, avoid, m, area = {x: 50, y: 50, w: 980, h: 1820}, color = OCHRE,
}) => {
  const r = rng(seed + 77);
  const stars = Array.from({length: count}, () => ({x: area.x + r() * area.w, y: area.y + r() * area.h, s: 3 + r() * 6, ph: r() * Math.PI * 2, big: r() > 0.86}));
  return (
    <g>
      {stars.map((s, i) => {
        const calm = avoid(s.x, s.y);
        if (calm <= 0.05) return null;
        // Occasional illumination: a slow swell, never a flash.
        const glow = 0.55 + 0.45 * Math.max(0, m.osc(9 + (i % 5) * 2, s.ph)) * (m.k > 0 ? 1 : 0);
        return s.big ? <StarMark key={i} x={s.x} y={s.y} size={s.s * 1.6} color={color} opacity={calm * glow} /> : <circle key={i} cx={s.x} cy={s.y} r={s.s * 0.28} fill={color} opacity={calm * glow * 0.9} />;
      })}
    </g>
  );
};

/* ---------------- Orbits, aspects, armillary sphere ---------------- */

export const Orbit: React.FC<{cx: number; cy: number; rx: number; ry: number; tilt?: number; color?: string; dash?: string; progress?: number; weight?: number}> = ({
  cx, cy, rx, ry, tilt = 0, color = SAGE, dash, progress = 1, weight = 1,
}) => (
  <ellipse cx={cx} cy={cy} rx={rx} ry={ry} transform={`rotate(${tilt} ${cx} ${cy})`} fill="none" stroke={color} strokeWidth={weight}
    strokeDasharray={dash ?? (progress < 1 ? `${progress} 1` : undefined)} pathLength={dash ? undefined : 1} />
);

export const pointOnEllipse = (cx: number, cy: number, rx: number, ry: number, tilt: number, deg: number) => {
  const a = rad(deg);
  const x = rx * Math.cos(a);
  const y = ry * Math.sin(a);
  const t = rad(tilt);
  return {x: cx + x * Math.cos(t) - y * Math.sin(t), y: cy + x * Math.sin(t) + y * Math.cos(t)};
};

export const ArmillarySphere: React.FC<{cx: number; cy: number; r: number; angle: number; color?: string; accent?: string; progress?: number}> = ({
  cx, cy, r, angle, color = INK, accent = SAGE, progress = 1,
}) => {
  const p = progress;
  // Meridian rings turning around the vertical axis: their width follows cos(angle).
  const meridians = [0, 45, 90, 135].map((a) => Math.abs(Math.cos(rad(a + angle))) * r);
  return (
    <g opacity={p}>
      <circle cx={cx} cy={cy} r={r} fill="none" stroke={color} strokeWidth={2.2} />
      <circle cx={cx} cy={cy} r={r - 9} fill="none" stroke={color} strokeWidth={0.8} />
      {meridians.map((rx, i) => <ellipse key={i} cx={cx} cy={cy} rx={Math.max(1, rx)} ry={r} fill="none" stroke={accent} strokeWidth={1} />)}
      {/* equator, tropics, polar circles */}
      {[0, -0.4, 0.4, -0.92, 0.92].map((k, i) => {
        const y = cy + k * r;
        const rx = r * Math.sqrt(1 - k * k);
        return <ellipse key={i} cx={cx} cy={y} rx={rx} ry={rx * 0.22} fill="none" stroke={i === 0 ? color : accent} strokeWidth={i === 0 ? 1.6 : 0.8} />;
      })}
      {/* the ecliptic band, tilted 23.4° */}
      <g transform={`rotate(-23.4 ${cx} ${cy})`}>
        <ellipse cx={cx} cy={cy} rx={r} ry={r * 0.24} fill="none" stroke={color} strokeWidth={1.4} />
        <ellipse cx={cx} cy={cy} rx={r} ry={r * 0.3} fill="none" stroke={color} strokeWidth={0.7} />
      </g>
      {/* axis and stand */}
      <line x1={cx} y1={cy - r - 40} x2={cx} y2={cy + r + 30} stroke={color} strokeWidth={1.4} transform={`rotate(-23.4 ${cx} ${cy})`} />
      <circle cx={cx} cy={cy} r={10} fill={PARCHMENT} stroke={color} strokeWidth={1.4} />
      <path d={`M${cx} ${cy + r} L${cx} ${cy + r + 60} M${cx - 70} ${cy + r + 72} Q${cx} ${cy + r + 48} ${cx + 70} ${cy + r + 72}`} fill="none" stroke={color} strokeWidth={1.6} />
    </g>
  );
};

/* ---------------- The Moon ---------------- */

// Shadow over the unlit part of the disc, for a phase angle (0 new, 180 full).
export const moonShadowPath = (cx: number, cy: number, r: number, phase: number) => {
  const a = ((phase % 360) + 360) % 360;
  const rx = Math.abs(r * Math.cos(rad(a)));
  const top = `${cx} ${cy - r}`;
  const bottom = `${cx} ${cy + r}`;
  if (a < 180) {
    // waxing: shadow on the left
    const sweep = a < 90 ? 0 : 1;
    return `M${top} A${r} ${r} 0 0 0 ${bottom} A${rx} ${r} 0 0 ${sweep} ${top} Z`;
  }
  const sweep = a > 270 ? 1 : 0;
  return `M${top} A${r} ${r} 0 0 1 ${bottom} A${rx} ${r} 0 0 ${sweep} ${top} Z`;
};

export const EngravedMoon: React.FC<{cx: number; cy: number; r: number; phase: number; seed?: number; id: string; detail?: number; shadowTint?: string; shadowAlpha?: number}> = ({
  cx, cy, r, phase, seed = 3, id, detail = 1, shadowTint = INK, shadowAlpha = 0.78,
}) => {
  const rand = rng(seed);
  const craters = Array.from({length: Math.round(46 * detail)}, () => {
    const a = rand() * Math.PI * 2;
    const d = Math.sqrt(rand()) * r * 0.9;
    return {x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d, s: r * (0.015 + rand() * rand() * 0.09)};
  });
  const maria = Array.from({length: 6}, () => {
    const a = rand() * Math.PI * 2;
    const d = rand() * r * 0.55;
    const x = cx + Math.cos(a) * d;
    const y = cy + Math.sin(a) * d;
    const s = r * (0.14 + rand() * 0.16);
    const pts = Array.from({length: 9}, (_, i) => {
      const t = (i / 9) * Math.PI * 2;
      const rr = s * (0.7 + rand() * 0.5);
      return `${(x + Math.cos(t) * rr).toFixed(1)} ${(y + Math.sin(t) * rr * 0.8).toFixed(1)}`;
    });
    return `M${pts.join(' L')} Z`;
  });
  return (
    <g>
      <defs>
        <clipPath id={`${id}-disc`}><circle cx={cx} cy={cy} r={r} /></clipPath>
        <pattern id={`${id}-hatch`} width={7} height={7} patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
          <line x1={0} y1={0} x2={0} y2={7} stroke={INK} strokeWidth={1.6} />
        </pattern>
        <pattern id={`${id}-maria`} width={5} height={5} patternUnits="userSpaceOnUse" patternTransform="rotate(-20)">
          <line x1={0} y1={0} x2={0} y2={5} stroke={INK} strokeWidth={0.6} opacity={0.6} />
        </pattern>
      </defs>
      <circle cx={cx} cy={cy} r={r} fill={PARCHMENT} />
      <g clipPath={`url(#${id}-disc)`}>
        {maria.map((d, i) => <path key={i} d={d} fill={alpha(LINEN, 0.85)} />)}
        {maria.map((d, i) => <path key={`h${i}`} d={d} fill={`url(#${id}-maria)`} />)}
        {craters.map((c, i) => (
          <g key={i}>
            <circle cx={c.x} cy={c.y} r={c.s} fill="none" stroke={INK} strokeWidth={0.9} opacity={0.75} />
            <path d={`M${c.x - c.s * 0.8} ${c.y + c.s * 0.3} A${c.s} ${c.s} 0 0 0 ${c.x + c.s * 0.8} ${c.y + c.s * 0.3}`} fill="none" stroke={INK} strokeWidth={1.4} opacity={0.5} />
          </g>
        ))}
        <path d={moonShadowPath(cx, cy, r, phase)} fill={alpha(shadowTint, shadowAlpha)} />
        <path d={moonShadowPath(cx, cy, r, phase)} fill={`url(#${id}-hatch)`} opacity={0.5} />
      </g>
      <circle cx={cx} cy={cy} r={r} fill="none" stroke={INK} strokeWidth={2} />
    </g>
  );
};

export const PHASE_ANGLES: Record<string, number> = {
  new: 0, 'waxing-crescent': 45, 'first-quarter': 90, 'waxing-gibbous': 135, full: 180, 'waning-gibbous': 225, 'last-quarter': 270, 'waning-crescent': 315,
};
