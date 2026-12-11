// The six Herbarium Plate backgrounds. Each is one "department" of the same antique institution,
// drawn from the shared library (draw.tsx, botany.tsx, glyphs.tsx) and arranged by the speaker layout.
import React from 'react';
import {
  ArmillarySphere, CelestialGrid, ConstellationFigure, EngravedMoon, Motion, Orbit, PHASE_ANGLES, PlateBorder, ROMAN,
  Rule, StarField, StarMark, SvgLabel, TickRing, ZodiacWheel, pick, pointOnEllipse, polar, rng, signAngle,
} from './draw';
import {Plant, Seed} from './botany';
import {ALCHEMY, Glyph, PLANET_NAMES, SIGN_CONSTELLATION, SIGN_NAMES, ZODIAC} from './glyphs';
import {CONSTELLATIONS} from './assets/constellations';
import type {BgProps} from './types';
import {Layout, Rect, calmFactor, W, H} from './layout';
import type {MoonFact, PlanetFact} from './ephem';
import {INK, LINEN, OCHRE, PARCHMENT, ROSE, SAGE, FELL, alpha} from './theme';
import {STYLE, TOPIC} from './style';

export type Facts = {
  date: Date | null;
  stamp: string; // "11 Dec 2026, 12:00 UT"
  p1: PlanetFact | null;
  p2: PlanetFact | null;
  moon: MoonFact | null;
  aspect: {name: string; angle: number; separation: number; exactness: number} | null;
};
export type TplProps = {p: BgProps; L: Layout; m: Motion; facts: Facts; dark: boolean; topFree: boolean};

const center = (r: Rect) => ({x: r.x + r.w / 2, y: r.y + r.h / 2});
const fmtSep = (d: number) => `${Math.floor(d)}°${String(Math.floor((d % 1) * 60)).padStart(2, '0')}′`;
const signLabel = (s: string) => SIGN_NAMES[s as keyof typeof SIGN_NAMES] || s;

/* A figure caption: "FIG. III." + text, in small caps (sage) or mono (ink). */
const Caption: React.FC<{x: number; y: number; fig: string; text?: string; color?: string; anchor?: 'start' | 'middle' | 'end'; opacity?: number}> = ({x, y, fig, text, color = SAGE, anchor = 'middle', opacity = 1}) => (
  <g opacity={opacity}>
    <SvgLabel x={x} y={y} text={fig} size={22} color={color} anchor={anchor} />
    {text ? <SvgLabel x={x} y={y + 26} text={text} size={16} color={INK} font="mono" anchor={anchor} /> : null}
  </g>
);

/* A vertical column of small glyphs in a margin, e.g. the twelve signs. */
const GlyphColumn: React.FC<{x: number; y0: number; y1: number; names: readonly string[]; m: Motion; color?: string; highlight?: string; size?: number; start?: number}> = ({
  x, y0, y1, names, m, color = SAGE, highlight, size = 30, start = 1,
}) => (
  <g>
    {names.map((n, i) => {
      const y = y0 + ((y1 - y0) * i) / Math.max(1, names.length - 1);
      return <Glyph key={n + i} name={n} x={x} y={y} size={size} color={n === highlight ? ROSE : color} weight={n === highlight ? 2.2 : 1.4} progress={m.reveal(start + i * 0.12, 0.8)} />;
    })}
  </g>
);

/* ======================= 01 THE CELESTIAL ATLAS ======================= */

export const CelestialAtlas: React.FC<TplProps> = ({p, L, m, facts, topFree}) => {
  const E = p.elements;
  const sign = p.constellation || p.sign;
  const cid = SIGN_CONSTELLATION[sign];
  const C = CONSTELLATIONS[cid];
  const r0 = rng(p.seed);
  const {cx, cy, r} = L.feature;
  const rock = m.osc(46) * 5 * m.k;
  const spin = m.spin(5, 24);
  const twinkle = (i: number) => (i % 7 === 0 ? 0.65 + 0.35 * (0.5 + 0.5 * m.osc(11 + (i % 4) * 3, i)) : 1);
  const calm = (x: number, y: number) => calmFactor(L, x, y);
  const cFade = TOPIC.neutral ? TOPIC.fade[sign] ?? 1 : 1;
  const cDraw = (start: number, dur: number) => (TOPIC.neutral ? Math.min(1, TOPIC.signT / 3.5) : m.reveal(start, dur));
  const coord = `RA ${Math.floor(((C.center[0] + 360) % 360) / 15)}h ${String(Math.round(((((C.center[0] + 360) % 360) / 15) % 1) * 60)).padStart(2, '0')}m · DEC ${C.center[1] >= 0 ? '+' : '−'}${Math.abs(Math.round(C.center[1]))}°`;
  const planetCaption = facts.p1 ? `${PLANET_NAMES[p.planet]} ${facts.p1.label}${facts.p1.retrograde ? ' Rx' : ''} · computed ${facts.stamp}` : '';

  // The featured planet rides a thin orbit (decorative position; the caption carries the computed one).
  const orbit = {rx: r * 0.86, ry: r * 0.3, tilt: -16 + (r0() - 0.5) * 18};
  const ang = 205 + r0() * 50 + m.osc(34) * 18 * m.k;

  const hourLabels = (R: number, rot: number) =>
    Array.from({length: 12}, (_, i) => {
      const a = i * 30 - 90 + rot;
      const q = polar(cx, cy, R, a);
      if (calm(q.x, q.y) < 0.4) return null;
      return <SvgLabel key={i} x={q.x} y={q.y + 6} text={`${i * 2}h`} size={17} color={SAGE} font="mono" />;
    });

  if (L.halo) {
    const [lp, rp] = L.panels;
    const lc = center(lp);
    const rc = center(rp);
    const pm = pointOnEllipse(rc.x, rc.y + 40, 105, 40, -14, ang);
    return (
      <g>
        {E.rings ? <TickRing cx={cx} cy={cy} r={r} ticks={120} every={10} len={8} major={18} rot={spin} progress={m.reveal(0, 2)} /> : null}
        {E.rings ? <circle cx={cx} cy={cy} r={r - 52} fill="none" stroke={SAGE} strokeWidth={0.8} strokeDasharray="2 7" /> : null}
        {E.labels ? <g opacity={m.reveal(1.2, 1)}>{hourLabels(r - 30, rock)}</g> : null}
        {STYLE.rich && E.illustration ? <circle cx={rc.x} cy={rc.y + 40} r={135} fill={alpha(ROSE, 0.1)} stroke={OCHRE} strokeWidth={1} /> : null}
        {E.illustration ? <g opacity={cFade}><ConstellationFigure id={cid} cx={lc.x} cy={lc.y - 40} size={250} progress={cDraw(0.6, 4)} twinkle={twinkle} clip={{cx: lc.x, cy: lc.y - 40, r: 150}} /></g> : null}
        {E.grid ? <circle cx={lc.x} cy={lc.y - 40} r={150} fill={STYLE.rich ? alpha(SAGE, 0.16) : 'none'} stroke={SAGE} strokeWidth={1.2} /> : null}
        {E.labels ? <Caption x={lc.x} y={lc.y + 150} fig={C.name} text={coord} /> : null}
        {E.rings ? <Orbit cx={rc.x} cy={rc.y + 40} rx={105} ry={40} tilt={-14} progress={m.reveal(1, 2)} /> : null}
        {E.glyphs ? (
          <g>
            <circle cx={rc.x} cy={rc.y + 40} r={7} fill={OCHRE} />
            <circle cx={pm.x} cy={pm.y} r={22} fill={STYLE.rich ? alpha(ROSE, 0.25) : PARCHMENT} stroke={ROSE} strokeWidth={1.6} />
            <Glyph name={p.planet} x={pm.x} y={pm.y} size={26} color={ROSE} weight={2.2} progress={m.reveal(1.5, 1)} />
            <Glyph name={sign} x={rc.x} y={rc.y - 110} size={58} color={INK} weight={1.8} progress={m.reveal(1.8, 1.4)} />
          </g>
        ) : null}
        {E.labels ? <Caption x={rc.x} y={rc.y + 150} fig={PLANET_NAMES[p.planet]} text={facts.p1 ? facts.p1.label : ''} /> : null}
        {topFree && E.illustration ? <g opacity={cFade}><ConstellationFigure id={cid} cx={W / 2} cy={300} size={340} progress={cDraw(0.4, 4)} twinkle={twinkle} fieldStars={false} /></g> : null}
        {E.stars ? <StarField seed={p.seed} count={46} avoid={calm} m={m} /> : null}
        {E.labels && facts.p1 ? <SvgLabel x={rc.x} y={rc.y + 200} text={`computed ${facts.stamp.split(',')[0]}`} size={14} color={INK} font="mono" opacity={0.75} spacing={0} /> : null}
      </g>
    );
  }

  const pm = pointOnEllipse(cx, cy, orbit.rx, orbit.ry, orbit.tilt, ang);
  const pan = L.panels[0];
  const pc = center(pan);
  return (
    <g>
      {E.grid ? <CelestialGrid cx={cx} cy={cy} r={r * 0.97} rot={rock} progress={m.reveal(0, 2.5)} /> : null}
      {E.rings ? <TickRing cx={cx} cy={cy} r={r} ticks={72} every={6} rot={spin} progress={m.reveal(0, 2)} /> : null}
      {E.rings ? <circle cx={cx} cy={cy} r={r + 56} fill="none" stroke={SAGE} strokeWidth={0.8} /> : null}
      {E.labels ? <g opacity={m.reveal(1.2, 1)}>{hourLabels(r + 30, rock)}</g> : null}
      {E.illustration ? <g opacity={cFade}><ConstellationFigure id={cid} cx={cx} cy={cy} size={r * 1.5} progress={cDraw(0.6, 4.5)} twinkle={twinkle} clip={{cx, cy, r: r * 0.96}} /></g> : null}
      {E.rings ? <Orbit cx={cx} cy={cy} rx={orbit.rx} ry={orbit.ry} tilt={orbit.tilt} dash="4 6" /> : null}
      {E.glyphs ? (
        <g opacity={m.reveal(1.6, 1)}>
          <circle cx={pm.x} cy={pm.y} r={26} fill={PARCHMENT} stroke={ROSE} strokeWidth={1.8} />
          <Glyph name={p.planet} x={pm.x} y={pm.y} size={30} color={ROSE} weight={2.4} />
        </g>
      ) : null}
      {E.glyphs ? <Glyph name={sign} x={pc.x} y={pan.y + 70} size={70} color={INK} weight={1.8} progress={m.reveal(1.8, 1.4)} /> : null}
      {E.labels ? <Caption x={pc.x} y={pan.y + 150} fig={`Fig. I. ${C.name}`} text={coord} /> : null}
      {E.labels && facts.p1 ? <SvgLabel x={pc.x} y={pan.y + 220} text={`${PLANET_NAMES[p.planet]} ${facts.p1.label}`} size={18} color={ROSE} font="mono" /> : null}
      {E.labels && facts.p1 ? <SvgLabel x={pc.x} y={pan.y + 244} text={`computed ${facts.stamp}`} size={14} color={INK} font="mono" opacity={0.75} /> : null}
      {E.stars ? <StarField seed={p.seed} count={40} avoid={calm} m={m} /> : null}
    </g>
  );
};

/* ======================= 02 THE PLANETARY HERBARIUM ======================= */

const SpecimenLabel: React.FC<{x: number; y: number; w: number; p: BgProps; m: Motion; at: number}> = ({x, y, w, p, m, at}) => {
  const pl = p.plant;
  const lines = [pl.specimen ? `SPECIMEN No. ${pl.specimen}` : '', pl.common, pl.botanical, pl.ritual].filter(Boolean);
  const h = 70 + (pl.common ? 38 : 0) + (pl.botanical ? 32 : 0) + (pl.ritual ? 30 : 0) + (pl.specimen ? 26 : 0) + 96;
  const o = m.reveal(at, 1);
  let yy = y + 40;
  return (
    <g opacity={o}>
      <rect x={x} y={y} width={w} height={h} fill={alpha(LINEN, 0.55)} stroke={INK} strokeWidth={1.4} />
      <rect x={x + 8} y={y + 8} width={w - 16} height={h - 16} fill="none" stroke={INK} strokeWidth={0.6} />
      {pl.specimen ? <SvgLabel x={x + w / 2} y={(yy += 0)} text={`Specimen No. ${pl.specimen}`} size={18} color={SAGE} /> : null}
      {pl.specimen ? <g>{(yy += 26) && null}</g> : null}
      {pl.common ? <text x={x + w / 2} y={(yy += 30)} textAnchor="middle" fontFamily={FELL} fontSize={w < 300 ? 27 : 32} fill={INK}>{pl.common}</text> : null}
      {pl.botanical ? <text x={x + w / 2} y={(yy += 36)} textAnchor="middle" fontFamily={FELL} fontStyle="italic" fontSize={w < 300 ? 22 : 26} fill={ROSE}>{pl.botanical}</text> : null}
      {pl.ritual ? <SvgLabel x={x + w / 2} y={(yy += 32)} text={pl.ritual} size={18} color={SAGE} /> : null}
      <line x1={x + 30} y1={(yy += 18)} x2={x + w - 30} y2={yy} stroke={OCHRE} strokeWidth={1} />
      <Glyph name={p.planet} x={x + w / 2 - 34} y={yy + 30} size={30} color={ROSE} weight={2} progress={m.reveal(at + 0.8, 0.8)} />
      <Glyph name={p.sign} x={x + w / 2 + 34} y={yy + 30} size={30} color={INK} weight={1.8} progress={m.reveal(at + 1.1, 0.8)} />
      <SvgLabel x={x + w / 2} y={yy + 70} text="Traditional correspondence," size={12} color={INK} font="mono" spacing={0} />
      <SvgLabel x={x + w / 2} y={yy + 86} text="not medical advice" size={12} color={INK} font="mono" spacing={0} />
      {lines.length === 0 ? null : null}
    </g>
  );
};

export const PlanetaryHerbarium: React.FC<TplProps> = ({p, L, m, topFree}) => {
  const E = p.elements;
  const form = p.plant.form;
  const sway = (i: number) => m.osc(7 + (i % 3) * 2, i * 1.7) * 2.2 * m.k;
  const draw = m.reveal(0.2, 5.5);
  const seeds = (x: number, y: number, at: number) => (
    <g opacity={m.reveal(at, 1)}>
      <rect x={x - 70} y={y - 60} width={140} height={120} fill="none" stroke={INK} strokeWidth={1} />
      {[0, 1, 2].map((k) => <Seed key={k} x={x - 40 + k * 40} y={y - 6} s={13} kind={k + p.seed} p={m.reveal(at + k * 0.3, 1)} />)}
      <text x={x} y={y + 48} textAnchor="middle" fontFamily={FELL} fontStyle="italic" fontSize={18} fill={SAGE}>seed, enlarged</text>
    </g>
  );
  const correspondences = (x: number, y: number, at: number) => (
    <g>
      <Glyph name={p.planet} x={x - 40} y={y} size={34} color={ROSE} weight={2.2} progress={m.reveal(at, 1)} />
      <line x1={x - 14} y1={y} x2={x + 14} y2={y} stroke={OCHRE} strokeWidth={1.2} opacity={m.reveal(at + 0.5, 0.6)} />
      <Glyph name={p.sign} x={x + 40} y={y} size={34} color={INK} weight={1.8} progress={m.reveal(at + 0.6, 1)} />
    </g>
  );

  if (L.halo) {
    const [lp, rp] = L.panels;
    return (
      <g>
        {STYLE.rich ? <rect x={60} y={600} width={W - 120} height={1090} fill="none" stroke={SAGE} strokeWidth={26} opacity={0.35} /> : null}
        {STYLE.rich ? <rect x={86} y={626} width={W - 172} height={1038} fill="none" stroke={OCHRE} strokeWidth={1.4} /> : null}
        {E.illustration ? <Plant form={form} x={150} y={1660} height={980} seed={p.seed} progress={draw} sway={sway} /> : null}
        {E.illustration ? <Plant form={p.seed % 2 ? 'leafy-sprig' : 'fern'} x={950} y={1700} height={640} seed={p.seed + 3} progress={m.reveal(1.2, 5)} sway={sway} mirror /> : null}
        {E.labels ? <SpecimenLabel x={rp.x + 5} y={rp.y} w={rp.w - 10} p={p} m={m} at={2.5} /> : null}
        {E.glyphs && !E.labels ? correspondences(rp.x + rp.w / 2, rp.y + 60, 3) : null}
        {E.labels ? <SvgLabel x={rp.x + rp.w / 2} y={rp.y - 16} text="Plate II" size={22} color={SAGE} opacity={m.reveal(2, 1)} /> : null}
        {topFree && E.illustration ? <Plant form="umbel" x={W / 2} y={560} height={330} seed={p.seed + 9} progress={m.reveal(1, 4)} sway={sway} roots={false} /> : null}
      </g>
    );
  }
  if (L.placement === 'lower') {
    const {cx, cy, r} = L.feature;
    return (
      <g>
        {E.border ? <rect x={90} y={cy - r} width={W - 180} height={r * 2} fill="none" stroke={INK} strokeWidth={1} opacity={0.6} /> : null}
        {E.illustration ? <Plant form={form} x={cx} y={cy + r - 30} height={r * 1.6} seed={p.seed} progress={draw} sway={sway} /> : null}
        {E.illustration ? seeds(220, cy + r - 110, 3) : null}
        {E.labels ? <SpecimenLabel x={W - 360} y={cy - r + 30} w={250} p={p} m={m} at={2.5} /> : null}
        {E.glyphs && !E.labels ? correspondences(W - 220, cy - r + 80, 3) : null}
        {E.labels ? <SvgLabel x={120} y={cy - r + 50} text="Plate II" size={22} color={SAGE} anchor="start" opacity={m.reveal(2, 1)} /> : null}
      </g>
    );
  }
  // Left or right speaker: specimen label at the top of the free column, the plant below it.
  const side = L.side!;
  const sx = side.x + side.w / 2;
  const labelH = E.labels ? 300 : 80;
  return (
    <g>
      {E.border ? <rect x={side.x} y={side.y - 20} width={side.w} height={side.h + 20} fill="none" stroke={INK} strokeWidth={1} opacity={0.55} /> : null}
      {E.labels ? <SpecimenLabel x={side.x + 20} y={side.y} w={side.w - 40} p={p} m={m} at={2.5} /> : null}
      {E.glyphs && !E.labels ? correspondences(sx, side.y + 40, 3) : null}
      {E.illustration ? <Plant form={form} x={sx} y={side.y + side.h - 30} height={(side.h - labelH - 70) * 0.8} seed={p.seed} progress={draw} sway={sway} mirror={L.placement === 'right'} /> : null}
    </g>
  );
};

/* ======================= 03 THE ASTROLOGICAL OBSERVATORY ======================= */

const AspectWheel: React.FC<{cx: number; cy: number; r: number; p: BgProps; m: Motion; facts: Facts; band?: number; showAspect?: boolean; rot?: number}> = ({cx, cy, r, p, m, facts, band = 54, showAspect = true, rot = 0}) => {
  const real = !!(facts.p1 && facts.p2);
  // Decorative markers sit mid-sign when there is no date; real ones sit at computed longitudes.
  const travel = TOPIC.neutral ? (360 * m.f) / m.total : 0;
  const lon1 = real ? facts.p1!.lon : TOPIC.neutral ? 15 + travel : ZODIAC.indexOf(p.sign) * 30 + 15;
  const lon2 = real ? facts.p2!.lon : TOPIC.neutral ? 135 + travel * 2 : ZODIAC.indexOf(p.sign2) * 30 + 15;
  const inner = r - band;
  const a1 = signAngle(lon1);
  const a2 = signAngle(lon2);
  const q1 = polar(cx, cy, inner - 30, a1);
  const q2 = polar(cx, cy, inner - 30, a2);
  const lineP = m.reveal(3, 1.6);
  const hl = facts.aspect || (!real && p.aspect);
  return (
    <g>
      <ZodiacWheel cx={cx} cy={cy} r={r} band={band} rot={rot} progress={m.reveal(0.3, 2.4)} highlight={TOPIC.neutral ? '' : real ? facts.p1!.sign : p.sign} />
      {[a1, a2].map((a, i) => {
        const t1 = polar(cx, cy, inner, a);
        const t2 = polar(cx, cy, inner - 16, a);
        return <line key={i} x1={t1.x} y1={t1.y} x2={t2.x} y2={t2.y} stroke={ROSE} strokeWidth={2.4} opacity={m.reveal(2, 0.6)} />;
      })}
      {showAspect && hl ? (
        <line x1={q1.x} y1={q1.y} x2={q1.x + (q2.x - q1.x) * lineP} y2={q1.y + (q2.y - q1.y) * lineP} stroke={ROSE} strokeWidth={2} strokeDasharray={real ? undefined : '6 6'} />
      ) : null}
      {[[q1, p.planet], [q2, p.planet2]].map(([q, pl], i) => (
        <g key={i} opacity={m.reveal(2.2 + i * 0.3, 0.8)}>
          <circle cx={(q as {x: number}).x} cy={(q as {y: number}).y} r={22} fill={PARCHMENT} stroke={ROSE} strokeWidth={1.6} />
          <Glyph name={pl as string} x={(q as {x: number}).x} y={(q as {y: number}).y} size={26} color={ROSE} weight={2.2} />
        </g>
      ))}
    </g>
  );
};

export const AstrologicalObservatory: React.FC<TplProps> = ({p, L, m, facts, topFree}) => {
  const E = p.elements;
  const real = !!(facts.p1 && facts.p2);
  const rock = m.osc(50) * 4 * m.k;
  const spin = m.spin(10, 20);
  const armAngle = m.k ? m.osc(60) * 40 * m.k + 20 : 20;
  const aspectName = facts.aspect ? `${facts.aspect.name} · separation ${fmtSep(facts.aspect.separation)}` : real ? `separation ${fmtSep(Math.abs(((facts.p1!.lon - facts.p2!.lon + 540) % 360) - 180))}` : p.aspect ? `${p.aspect} (schematic)` : '';
  const calc = real
    ? [`λ ${PLANET_NAMES[p.planet]} = ${facts.p1!.label}${facts.p1!.retrograde ? ' Rx' : ''}`, `λ ${PLANET_NAMES[p.planet2]} = ${facts.p2!.label}${facts.p2!.retrograde ? ' Rx' : ''}`, aspectName, `computed ${facts.stamp}`]
    : ['Schematic: positions not computed', aspectName];
  const calcBlock = (x: number, y: number, anchor: 'start' | 'middle' | 'end' = 'middle', size = 17) => (
    <g opacity={m.reveal(3.2, 1)}>
      {calc.filter(Boolean).flatMap((t) => (t.length * size * 0.6 > 250 && t.includes(' · ') ? t.split(' · ') : [t])).map((t, i, all) => (
        <SvgLabel key={i} x={x} y={y + i * (size + 7)} text={t} size={i === all.length - 1 && real ? size - 3 : size} color={/sextile|square|trine|opposition|conjunction/.test(t) ? ROSE : INK} font="mono" anchor={anchor} opacity={i === all.length - 1 && real ? 0.75 : 1} spacing={0} />
      ))}
    </g>
  );
  const calm = (x: number, y: number) => calmFactor(L, x, y);
  const {cx, cy, r} = L.feature;

  if (L.halo) {
    const [lp, rp] = L.panels;
    const lc = center(lp);
    const rc = center(rp);
    return (
      <g>
        {E.rings ? <ZodiacWheel cx={cx} cy={cy} r={r} band={60} rot={rock} progress={m.reveal(0.2, 2.6)} highlight={TOPIC.neutral ? '' : real ? facts.p1!.sign : p.sign} degreeTicks /> : null}
        {E.rings ? <TickRing cx={cx} cy={cy} r={r - 74} ticks={72} every={6} len={6} major={12} rot={spin} progress={m.reveal(0.8, 2)} /> : null}
        {E.illustration ? <ArmillarySphere cx={lc.x} cy={lc.y - 80} r={105} angle={armAngle} progress={m.reveal(0.6, 1.6)} /> : null}
        {E.labels ? <Caption x={lc.x + 20} y={lc.y + 130} fig="Fig. II." /> : null}
        {E.labels ? <SvgLabel x={lc.x + 20} y={lc.y + 156} text="Armillary sphere" size={18} color={SAGE} /> : null}
        {E.glyphs ? <AspectWheel cx={rc.x} cy={rc.y - 110} r={115} band={30} p={p} m={m} facts={facts} rot={0} /> : null}
        {E.labels ? calcBlock(rc.x, rc.y + 50, 'middle', 15) : null}
        {topFree && E.illustration ? <ArmillarySphere cx={W / 2} cy={270} r={120} angle={armAngle} progress={m.reveal(0.4, 2)} /> : null}
        {E.stars ? <StarField seed={p.seed} count={24} avoid={calm} m={m} /> : null}
      </g>
    );
  }
  const pan = L.panels[0];
  const pc = center(pan);
  return (
    <g>
      {E.rings ? <TickRing cx={cx} cy={cy} r={r + 40} ticks={360} every={10} len={5} major={12} rot={spin} weight={0.7} progress={m.reveal(0, 2)} /> : null}
      {E.rings ? <circle cx={cx} cy={cy} r={r + 60} fill="none" stroke={INK} strokeWidth={1.4} /> : null}
      {E.grid ? [0.3, 0.5].map((k, i) => <Orbit key={i} cx={cx} cy={cy} rx={r * (0.9 - k * 0.6)} ry={r * (0.9 - k * 0.6)} dash="3 7" />) : null}
      {E.glyphs || E.illustration ? <AspectWheel cx={cx} cy={cy} r={r} p={p} m={m} facts={facts} rot={0} /> : null}
      {E.illustration ? <ArmillarySphere cx={pc.x} cy={pan.y + (L.placement === 'lower' ? 140 : 110)} r={L.placement === 'lower' ? 95 : 90} angle={armAngle} progress={m.reveal(0.6, 1.6)} /> : null}
      {E.labels ? calcBlock(L.placement === 'lower' ? L.panels[1].x + L.panels[1].w / 2 : pc.x, L.placement === 'lower' ? L.panels[1].y + 60 : pan.y + 285) : null}
      {E.stars ? <StarField seed={p.seed} count={26} avoid={calm} m={m} /> : null}
    </g>
  );
};

/* ======================= 04 THE LUNAR ARCHIVE ======================= */

export const LunarArchive: React.FC<TplProps> = ({p, L, m, facts, topFree}) => {
  const E = p.elements;
  const factual = p.moon.phase === 'auto' && !!facts.moon;
  const base = factual ? facts.moon!.phaseAngle : PHASE_ANGLES[p.moon.phase] ?? 45;
  // A factual phase is never animated; a chosen one drifts a few degrees (gradually changing illumination).
  const phase = TOPIC.neutral ? (360 * m.f) / m.total : factual ? base : base + m.osc(30) * 6 * m.k;
  const libration = m.osc(40) * 3 * m.k;
  const spin = m.spin(15, 30);
  const current = Math.round((((phase % 360) + 360) % 360) / 45) % 8;
  const names = ['New', 'Wax. cres.', 'First qtr', 'Wax. gib.', 'Full', 'Wan. gib.', 'Last qtr', 'Wan. cres.'];
  const caption = factual
    ? `${facts.moon!.phaseName} · ${Math.round(facts.moon!.illuminated * 100)}% lit · Moon ${facts.moon!.label} · computed ${facts.stamp}`
    : p.moon.eclipse !== 'none' ? `${p.moon.eclipse === 'solar' ? 'Solar' : 'Lunar'} eclipse diagram (schematic)` : '';

  const bigMoon = (cx: number, cy: number, r: number, id: string) => {
    if (p.moon.eclipse === 'solar' || p.moon.illustration === 'eclipse' && p.moon.eclipse !== 'lunar') {
      const slide = m.k ? m.osc(40) * r * 0.08 : 0;
      return (
        <g>
          {Array.from({length: 36}, (_, i) => {
            const a = i * 10 + spin;
            const q1 = polar(cx, cy, r * 1.08, a);
            const q2 = polar(cx, cy, r * (i % 2 ? 1.3 : 1.45), a);
            return <line key={i} x1={q1.x} y1={q1.y} x2={q2.x} y2={q2.y} stroke={OCHRE} strokeWidth={1.4} />;
          })}
          <circle cx={cx} cy={cy} r={r} fill="none" stroke={OCHRE} strokeWidth={2} />
          <circle cx={cx + slide} cy={cy} r={r * 0.98} fill={INK} />
        </g>
      );
    }
    return (
      <g transform={`rotate(${libration} ${cx} ${cy})`}>
        {STYLE.rich ? <circle cx={cx} cy={cy} r={r * 1.22} fill={alpha(OCHRE, 0.16)} stroke={OCHRE} strokeWidth={1.2} /> : null}
        {STYLE.rich ? <circle cx={cx} cy={cy} r={r * 1.1} fill={alpha(LINEN, 0.6)} /> : null}
        <EngravedMoon cx={cx} cy={cy} r={r} phase={p.moon.eclipse === 'lunar' ? 180 : phase} seed={p.seed} id={id} />
        {p.moon.eclipse === 'lunar' ? <circle cx={cx + r * 0.25} cy={cy - r * 0.1} r={r * 1.05} fill={alpha(ROSE, 0.35)} clipPath={`url(#${id}-disc)`} /> : null}
      </g>
    );
  };
  const phaseStrip = (x: number, y: number, vertical: boolean, count = 8, offset = 0, size = 34) =>
    Array.from({length: count}, (_, k) => {
      const i = k + offset;
      const px = vertical ? x : x + k * size * 2.6;
      const py = vertical ? y + k * size * 3.4 : y;
      const on = i === current;
      return (
        <g key={i} opacity={m.reveal(1.4 + k * 0.18, 0.7)}>
          {STYLE.rich ? <circle cx={px} cy={py} r={size + 14} fill={alpha(i % 2 ? SAGE : OCHRE, 0.18)} /> : null}
          <EngravedMoon cx={px} cy={py} r={size} phase={i * 45} seed={p.seed + i} id={`ph${i}`} detail={0.4} />
          {on ? <circle cx={px} cy={py} r={size + 9} fill="none" stroke={OCHRE} strokeWidth={2} /> : null}
          {E.labels ? <SvgLabel x={px} y={py + size + 26} text={names[i]} size={14} color={on ? INK : SAGE} font="mono" /> : null}
        </g>
      );
    });
  const calm = (x: number, y: number) => calmFactor(L, x, y);
  const {cx, cy, r} = L.feature;

  if (L.halo) {
    const [lp, rp] = L.panels;
    return (
      <g>
        {E.rings ? <TickRing cx={cx} cy={cy} r={r} ticks={120} every={10} len={6} major={14} rot={spin} color={SAGE} progress={m.reveal(0, 2)} /> : null}
        {E.rings ? <circle cx={cx} cy={cy} r={r - 24} fill="none" stroke={OCHRE} strokeWidth={0.9} /> : null}
        {E.illustration ? phaseStrip(lp.x + lp.w / 2, lp.y + 40, true, 4, 0) : null}
        {E.illustration ? phaseStrip(rp.x + rp.w / 2, rp.y + 40, true, 4, 4) : null}
        {topFree && E.illustration ? bigMoon(W / 2, 290, 150, 'bigmoon') : null}
        {E.labels && caption ? caption.split(' · ').map((t, i) => <SvgLabel key={i} x={lp.x + lp.w / 2} y={lp.y + 560 + i * 22} text={t} size={14} color={INK} font="mono" opacity={0.85} spacing={0} />) : null}
        {E.stars ? <StarField seed={p.seed} count={20} avoid={calm} m={m} color={OCHRE} /> : null}
      </g>
    );
  }
  const lower = L.placement === 'lower';
  return (
    <g>
      {E.rings ? <TickRing cx={cx} cy={cy} r={r + 30} ticks={180} every={15} len={6} major={16} rot={spin} progress={m.reveal(0, 2)} /> : null}
      {E.rings && lower ? <circle cx={cx} cy={cy} r={r + 52} fill="none" stroke={INK} strokeWidth={1.2} /> : null}
      {E.grid ? <g opacity={0.6}>{[0, 60, 120].map((a) => <Orbit key={a} cx={cx} cy={cy} rx={r + 30} ry={(r + 30) * 0.3} tilt={a + m.osc(60) * 4 * m.k} dash="2 8" />)}</g> : null}
      {E.illustration ? bigMoon(cx, cy, r * 0.78, 'bigmoon') : null}
      {E.illustration && lower ? phaseStrip(140, 1180, true, 4, 0, 30) : null}
      {E.illustration && lower ? phaseStrip(W - 140, 1180, true, 4, 4, 30) : null}
      {E.illustration && !lower ? (
        <g>
          {Array.from({length: 8}, (_, i) => {
            const px = L.panels[0].x + 26 + i * ((L.panels[0].w - 52) / 7);
            const py = L.panels[0].y + 90;
            return (
              <g key={i} opacity={m.reveal(1.4 + i * 0.15, 0.7)}>
                <EngravedMoon cx={px} cy={py} r={16} phase={i * 45} seed={p.seed + i} id={`sp${i}`} detail={0.25} />
                {i === current ? <circle cx={px} cy={py} r={23} fill="none" stroke={OCHRE} strokeWidth={1.8} /> : null}
              </g>
            );
          })}
        </g>
      ) : null}
      {E.labels && caption ? (lower
        ? <SvgLabel x={W / 2} y={cy + r + 64} text={caption} size={15} color={INK} font="mono" opacity={0.8} />
        : caption.split(' · ').map((t, i) => <SvgLabel key={i} x={L.panels[0].x + L.panels[0].w / 2} y={L.panels[0].y + 150 + i * 22} text={t} size={15} color={INK} font="mono" opacity={0.85} spacing={0} />)) : null}
      {E.labels ? <Caption x={cx} y={cy - r - 70} fig={`Fig. ${ROMAN[(p.seed + 3) % 12]}. Selenographia`} /> : null}
      {E.stars ? <StarField seed={p.seed} count={22} avoid={calm} m={m} /> : null}
    </g>
  );
};

/* ======================= 05 THE SEDITIOUS GRIMOIRE ======================= */

const Motif: React.FC<{cx: number; cy: number; r: number; p: BgProps; m: Motion; line: string; accent: string; orn: string}> = ({cx, cy, r, p, m, line, accent, orn}) => {
  const rot = m.osc(56) * 8 * m.k;
  const draw = (i: number, n: number) => m.reveal(0.4 + (i / n) * 3, 1.2);
  const poly = (n: number, step: number, rr: number, start = -90) => {
    const pts = Array.from({length: n}, (_, i) => polar(cx, cy, rr, start + ((i * step) % n) * (360 / n)));
    return `M${pts.map((q) => `${q.x.toFixed(1)} ${q.y.toFixed(1)}`).join(' L')} Z`;
  };
  const path = (d: string, prog: number, color = line, w = 1.6) => <path d={d} fill="none" stroke={color} strokeWidth={w} pathLength={1} strokeDasharray={prog < 1 ? `${prog} 1` : undefined} />;
  const circle = (x: number, y: number, rr: number, prog: number, color = line, w = 1.4) =>
    path(`M${x - rr} ${y} a${rr} ${rr} 0 1 0 ${2 * rr} 0 a${rr} ${rr} 0 1 0 ${-2 * rr} 0`, prog, color, w);
  const seven = ['saturn', 'jupiter', 'mars', 'sun', 'venus', 'mercury', 'moon'];
  let body: React.ReactNode;
  switch (p.motif) {
    case 'vesica':
      body = <g>{circle(cx - r * 0.3, cy, r * 0.62, draw(0, 4))}{circle(cx + r * 0.3, cy, r * 0.62, draw(1, 4))}{path(poly(3, 1, r * 0.55), draw(2, 4), accent)}{circle(cx, cy, r, draw(3, 4))}</g>;
      break;
    case 'hexagram':
      body = <g>{circle(cx, cy, r, draw(0, 4))}{path(poly(3, 1, r * 0.92), draw(1, 4))}{path(poly(3, 1, r * 0.92, 90), draw(2, 4))}{circle(cx, cy, r * 0.46, draw(3, 4), accent)}</g>;
      break;
    case 'squared-circle':
      body = <g>{circle(cx, cy, r, draw(0, 4))}{path(poly(4, 1, r, -45), draw(1, 4))}{path(poly(3, 1, r * 0.7), draw(2, 4), accent)}{circle(cx, cy, r * 0.35, draw(3, 4))}</g>;
      break;
    case 'wheel':
      body = <ZodiacWheel cx={cx} cy={cy} r={r} band={r * 0.2} color={line} glyphColor={line} highlight={p.sign} highlightColor={accent} progress={m.reveal(0.4, 3)} degreeTicks={false} />;
      break;
    default:
      // Planetary seal: a heptagram of the seven classical planets.
      body = (
        <g>
          {STYLE.rich ? <circle cx={cx} cy={cy} r={r} fill={alpha(accent, 0.12)} /> : null}
          {STYLE.rich ? <circle cx={cx} cy={cy} r={r * 0.86} fill={alpha(orn, 0.1)} /> : null}
          {circle(cx, cy, r, draw(0, 4))}
          {circle(cx, cy, r * 0.86, draw(0, 4), line, 0.7)}
          {path(poly(7, 3, r * 0.74), draw(1, 4))}
          {path(poly(7, 2, r * 0.74), draw(2, 4), line, 0.8)}
          {seven.map((g, i) => {
            const q = polar(cx, cy, r * 0.93, -90 + i * (360 / 7));
            return <g key={g} transform={`rotate(${-rot} ${q.x} ${q.y})`}><Glyph name={g} x={q.x} y={q.y} size={r * 0.11} color={g === p.planet ? accent : line} weight={g === p.planet ? 2.2 : 1.3} progress={draw(3, 4)} /></g>;
          })}
        </g>
      );
  }
  return (
    <g>
      <g transform={`rotate(${rot} ${cx} ${cy})`}>{body}</g>
      <circle cx={cx} cy={cy} r={r * 0.2} fill="none" stroke={orn} strokeWidth={1} opacity={m.reveal(3, 1)} />
      <Glyph name={p.planet} x={cx} y={cy} size={r * 0.24} color={accent} weight={2.6} progress={m.reveal(3.4, 1.2)} />
    </g>
  );
};

export const SeditiousGrimoire: React.FC<TplProps> = ({p, L, m, dark, topFree}) => {
  const E = p.elements;
  const line = dark ? alpha(PARCHMENT, 0.85) : INK;
  const accent = ROSE;
  const orn = OCHRE;
  const r0 = rng(p.seed + 5);
  const alch = [...ALCHEMY].sort(() => r0() - 0.5).slice(0, 4);
  const calm = (x: number, y: number) => calmFactor(L, x, y);
  const spin = m.spin(30, 36);
  const {cx, cy, r} = L.feature;
  const marginNotes = (x: number, y: number, anchor: 'start' | 'end' | 'middle') =>
    p.theme ? <text x={x} y={y} textAnchor={anchor} fontFamily={FELL} fontStyle="italic" fontSize={26} fill={accent} opacity={m.reveal(3.5, 1)}>{p.theme}</text> : null;

  if (L.halo) {
    const [lp, rp] = L.panels;
    const lc = center(lp);
    const rc = center(rp);
    return (
      <g>
        {E.rings ? <TickRing cx={cx} cy={cy} r={r} ticks={84} every={12} len={10} major={22} rot={spin} color={line} progress={m.reveal(0, 2.4)} /> : null}
        {E.rings ? <circle cx={cx} cy={cy} r={r - 34} fill="none" stroke={orn} strokeWidth={0.9} strokeDasharray="1 9" /> : null}
        {E.illustration ? <Motif cx={lc.x} cy={lc.y - 70} r={115} p={p} m={m} line={line} accent={accent} orn={orn} /> : null}
        {E.glyphs ? <GlyphColumn x={rc.x} y0={rp.y + 30} y1={rp.y + 380} names={alch} m={m} color={line} size={42} start={1.5} /> : null}
        {E.glyphs ? <Glyph name={p.sign} x={rc.x} y={rp.y + 500} size={64} color={accent} weight={2} progress={m.reveal(3, 1.2)} /> : null}
        {E.labels ? marginNotes(lc.x, lc.y + 110, 'middle') : null}
        {E.labels ? <SvgLabel x={lc.x} y={lc.y + 150} text={`Sigillum ${ROMAN[p.seed % 12]}`} size={20} color={dark ? alpha(PARCHMENT, 0.75) : SAGE} /> : null}
        {topFree && E.illustration ? <Motif cx={W / 2} cy={290} r={150} p={p} m={m} line={line} accent={accent} orn={orn} /> : null}
        {E.stars ? <StarField seed={p.seed} count={30} avoid={calm} m={m} color={orn} /> : null}
      </g>
    );
  }
  const pan = L.panels[0];
  const pc = center(pan);
  return (
    <g>
      {E.rings ? <TickRing cx={cx} cy={cy} r={r + 50} ticks={84} every={12} len={8} major={18} rot={spin} color={line} progress={m.reveal(0, 2.4)} /> : null}
      {E.illustration ? <Motif cx={cx} cy={cy} r={r} p={p} m={m} line={line} accent={accent} orn={orn} /> : null}
      {E.glyphs ? (
        L.placement === 'lower'
          ? <><GlyphColumn x={140} y0={1120} y1={1460} names={alch.slice(0, 3)} m={m} color={line} size={40} /><GlyphColumn x={W - 140} y0={1120} y1={1460} names={alch.slice(1)} m={m} color={line} size={40} /></>
          : <g>{alch.map((g, i) => <Glyph key={g} name={g} x={pan.x + 50 + i * ((pan.w - 100) / 3)} y={pan.y + 60} size={40} color={line} weight={1.5} progress={m.reveal(1.6 + i * 0.2, 0.8)} />)}</g>
      ) : null}
      {E.glyphs ? <Glyph name={p.sign} x={L.placement === 'lower' ? W / 2 : pc.x} y={L.placement === 'lower' ? cy - r - 90 : pan.y + 180} size={60} color={accent} weight={2} progress={m.reveal(3, 1.2)} /> : null}
      {E.labels ? marginNotes(L.placement === 'lower' ? W / 2 : pc.x, L.placement === 'lower' ? cy + r + 90 : pan.y + 270, 'middle') : null}
      {E.stars ? <StarField seed={p.seed} count={30} avoid={calm} m={m} color={orn} /> : null}
    </g>
  );
};

/* ======================= 06 THE ASTROLOGICAL DISPATCH ======================= */

export const AstrologicalDispatch: React.FC<TplProps> = ({p, L, m, facts}) => {
  const E = p.elements;
  const s = p.safe;
  const d = p.dispatch;
  const top = s.top + 6;
  const ruleP = m.reveal(0.2, 1.4);
  const calm = (x: number, y: number) => calmFactor(L, x, y);
  const illoAt = (x: number, y: number, size: number) => {
    const o = m.reveal(2.2, 1.6);
    const sway = (i: number) => m.osc(8, i) * 1.5 * m.k;
    return (
      <g opacity={o}>
        <rect x={x - size / 2 - 14} y={y - size / 2 - 14} width={size + 28} height={size + 28} fill={STYLE.rich ? alpha(SAGE, 0.14) : 'none'} stroke={INK} strokeWidth={1} />
        {d.illustration === 'botanical' ? <Plant form={p.plant.form} x={x} y={y + size / 2 - 6} height={size * 0.95} seed={p.seed} progress={1} sway={sway} roots={false} /> : null}
        {d.illustration === 'moon' ? <EngravedMoon cx={x} cy={y} r={size * 0.42} phase={facts.moon ? facts.moon.phaseAngle : 120} seed={p.seed} id="dmoon" detail={0.6} /> : null}
        {d.illustration === 'instrument' ? <ArmillarySphere cx={x} cy={y - 10} r={size * 0.33} angle={20 + m.osc(50) * 30 * m.k} /> : null}
        {d.illustration === 'celestial' ? (
          <g>
            <ConstellationFigure id={SIGN_CONSTELLATION[p.sign]} cx={x} cy={y} size={size * 0.9} progress={1} clip={{cx: x, cy: y, r: size * 0.48}} />
            <circle cx={x} cy={y} r={size * 0.48} fill="none" stroke={SAGE} strokeWidth={1} />
          </g>
        ) : null}
      </g>
    );
  };
  const masthead = (
    <g>
      {STYLE.rich ? <rect x={70} y={top} width={W - 140} height={138} fill={alpha(LINEN, 0.6)} /> : null}
      <Rule x={70} y={top} w={W - 140} color={INK} weight={2.4} progress={ruleP} />
      <Rule x={70} y={top + 7} w={W - 140} color={INK} weight={0.8} progress={ruleP} />
      <text x={W / 2} y={top + 74} textAnchor="middle" fontFamily={FELL} fontSize={62} fill={INK} opacity={m.reveal(0.3, 1)}>The Astrological Dispatch</text>
      <Rule x={70} y={top + 98} w={W - 140} color={INK} weight={0.8} progress={ruleP} />
      <g opacity={m.reveal(0.8, 1)}>
        <SvgLabel x={80} y={top + 124} text={d.edition ? `No. ${d.edition}` : ''} size={18} color={SAGE} anchor="start" />
        <SvgLabel x={W / 2} y={top + 124} text="Celestial intelligence · Botanical correspondence" size={16} color={SAGE} />
        <SvgLabel x={W - 80} y={top + 124} text={p.text.date || ''} size={16} color={INK} font="mono" anchor="end" />
      </g>
      <Rule x={70} y={top + 138} w={W - 140} color={INK} weight={2.4} progress={ruleP} />
    </g>
  );
  // Date stamp: only for a real date the user entered.
  const stampText = p.text.date || (facts.date ? facts.stamp.split(',')[0] : '');
  const stamp = (x: number, y: number) =>
    stampText ? (
      <g transform={`rotate(-7 ${x} ${y})`} opacity={m.reveal(1.6, 0.5)}>
        <rect x={x - 120} y={y - 30} width={240} height={60} fill="none" stroke={ROSE} strokeWidth={2} />
        <rect x={x - 112} y={y - 22} width={224} height={44} fill="none" stroke={ROSE} strokeWidth={0.8} />
        <SvgLabel x={x} y={y + 8} text={stampText.toUpperCase()} size={20} color={ROSE} font="mono" />
      </g>
    ) : null;
  const timeline = d.comparison && (d.historicalYear || d.date2) ? (
    <g opacity={m.reveal(2.6, 1)}>
      {(() => {
        const y = L.placement === 'lower' ? L.feature.cy + L.feature.r + 40 : 1420;
        const x1 = 140;
        const x2 = W - 140;
        const lp = m.reveal(2.6, 1.6);
        return (
          <g>
            <line x1={x1} y1={y} x2={x1 + (x2 - x1) * lp} y2={y} stroke={SAGE} strokeWidth={1.6} strokeDasharray="6 6" />
            <circle cx={x1} cy={y} r={11} fill={PARCHMENT} stroke={INK} strokeWidth={1.8} />
            <circle cx={x2} cy={y} r={11} fill={ROSE} opacity={lp >= 1 ? 1 : 0} />
            <SvgLabel x={x1} y={y - 26} text={d.historicalYear} size={26} color={INK} font="mono" anchor="start" />
            {d.historicalEvent ? <text x={x1} y={y + 40} fontFamily={FELL} fontStyle="italic" fontSize={22} fill={INK}>{d.historicalEvent}</text> : null}
            <SvgLabel x={x2} y={y - 26} text={d.date2 || p.date.slice(0, 4)} size={26} color={ROSE} font="mono" anchor="end" />
          </g>
        );
      })()}
    </g>
  ) : null;
  const factLine = facts.p1 ? `${PLANET_NAMES[p.planet]} ${facts.p1.label}${facts.p1.retrograde ? ' Rx' : ''} · computed ${facts.stamp}` : '';
  const [p0, p1] = L.halo ? L.panels : [L.panels[0], L.panels[1] || L.panels[0]];
  return (
    <g>
      {E.labels || p.neutral ? masthead : null}
      {E.illustration ? (L.halo ? illoAt(p0.x + p0.w / 2, p0.y + 330, 200) : L.placement === 'lower' ? illoAt(W / 2, L.feature.cy + 40, 320) : illoAt(L.side!.x + L.side!.w / 2, L.side!.y + 300, 260)) : null}
      {E.labels ? <Caption x={L.halo ? p0.x + p0.w / 2 : L.placement === 'lower' ? W / 2 : L.side!.x + L.side!.w / 2} y={L.halo ? p0.y + 480 : L.placement === 'lower' ? L.feature.cy + 240 : L.side!.y + 470} fig={`Fig. ${ROMAN[p.seed % 12]}`} opacity={m.reveal(2.6, 1)} /> : null}
      {E.glyphs ? <Glyph name={p.planet} x={L.halo ? p1.x + p1.w / 2 : L.placement === 'lower' ? W - 150 : (L.side!.x + L.side!.w / 2)} y={L.halo ? p1.y + 330 : L.placement === 'lower' ? L.feature.cy - 150 : L.side!.y + 600} size={70} color={ROSE} weight={2.2} progress={m.reveal(2.4, 1.2)} /> : null}
      {E.labels ? stamp(L.halo ? p1.x + p1.w / 2 : L.placement === 'lower' ? 190 : L.side!.x + L.side!.w / 2, L.halo ? p1.y + 480 : L.placement === 'lower' ? L.feature.cy + 160 : L.side!.y + 720) : null}
      {E.rings ? <g opacity={0.8}>{[0.33, 0.66].map((k) => <Rule key={k} x={70} y={H - s.bottom + 10 + k * 40} w={W - 140} color={INK} weight={0.6} progress={ruleP} />)}</g> : null}
      {STYLE.rich ? (
        <g>
          <rect x={46} y={top + 160} width={26} height={H - top - 160 - s.bottom} fill={alpha(ROSE, 0.55)} />
          <rect x={W - 72} y={top + 160} width={26} height={H - top - 160 - s.bottom} fill={alpha(SAGE, 0.5)} />
          <rect x={80} y={top + 160} width={4} height={H - top - 160 - s.bottom} fill={OCHRE} />
          <rect x={W - 84} y={top + 160} width={4} height={H - top - 160 - s.bottom} fill={OCHRE} />
        </g>
      ) : null}
      {timeline}
      {E.labels && factLine ? factLine.split(' · ').map((t, i) => (
        <SvgLabel key={i} x={L.halo ? p1.x + p1.w / 2 : L.placement === 'lower' ? W / 2 : L.side!.x + L.side!.w / 2} y={(L.halo ? p1.y + 560 : L.placement === 'lower' ? L.feature.cy + 280 : L.side!.y + 800) + i * 22} text={t} size={15} color={INK} font="mono" opacity={0.85} spacing={0} />
      )) : null}
      {E.stars ? <StarField seed={p.seed} count={10} avoid={calm} m={m} /> : null}
    </g>
  );
};

export const TEMPLATE_COMPONENTS: Record<string, React.FC<TplProps>> = {
  'celestial-atlas': CelestialAtlas,
  'planetary-herbarium': PlanetaryHerbarium,
  observatory: AstrologicalObservatory,
  'lunar-archive': LunarArchive,
  grimoire: SeditiousGrimoire,
  dispatch: AstrologicalDispatch,
};

export {PlateBorder, StarMark, pick};
