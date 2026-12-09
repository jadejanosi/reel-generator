// Planetary positions for the transit template.
//
// Uses astronomy-engine (MIT license, pure JavaScript, https://github.com/cosinekitty/astronomy).
// Every position is the planet's apparent geocentric longitude on the tropical zodiac:
// seen from the center of the Earth, corrected for light travel time and aberration,
// measured along the true ecliptic from the true equinox of date (0° Aries).
// That is the same quantity JPL Horizons reports as "ObsEcLon" (quantity 31).

import * as Astronomy from 'astronomy-engine';

export const PLANETS = {
  sun: {name: 'Sun', body: Astronomy.Body.Sun, glyph: '☉', step: 2},
  moon: {name: 'Moon', body: Astronomy.Body.Moon, glyph: '☽', step: 0.1},
  mercury: {name: 'Mercury', body: Astronomy.Body.Mercury, glyph: '☿', step: 0.5},
  venus: {name: 'Venus', body: Astronomy.Body.Venus, glyph: '♀', step: 1},
  mars: {name: 'Mars', body: Astronomy.Body.Mars, glyph: '♂', step: 1},
  jupiter: {name: 'Jupiter', body: Astronomy.Body.Jupiter, glyph: '♃', step: 2},
  saturn: {name: 'Saturn', body: Astronomy.Body.Saturn, glyph: '♄', step: 2},
  uranus: {name: 'Uranus', body: Astronomy.Body.Uranus, glyph: '♅', step: 3},
  neptune: {name: 'Neptune', body: Astronomy.Body.Neptune, glyph: '♆', step: 3},
  pluto: {name: 'Pluto', body: Astronomy.Body.Pluto, glyph: '♇', step: 3},
};

export const SIGNS = [
  'Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo',
  'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces',
];
export const SIGN_GLYPHS = ['♈', '♉', '♊', '♋', '♌', '♍', '♎', '♏', '♐', '♑', '♒', '♓'];

export const ASPECTS = [
  {angle: 0, name: 'conjunction', glyph: '☌'},
  {angle: 60, name: 'sextile', glyph: '⚹'},
  {angle: 90, name: 'square', glyph: '□'},
  {angle: 120, name: 'trine', glyph: '△'},
  {angle: 180, name: 'opposition', glyph: '☍'},
];

const DAY = 86400000;
const norm360 = (x) => ((x % 360) + 360) % 360;
const wrap180 = (x) => ((((x + 180) % 360) + 360) % 360) - 180;

export function planetKey(name) {
  const k = String(name || '').trim().toLowerCase();
  if (!PLANETS[k]) throw new Error(`"${name}" is not a planet this template knows. Use one of: ${Object.values(PLANETS).map((p) => p.name).join(', ')}`);
  return k;
}

/** Apparent geocentric tropical ecliptic longitude in degrees [0, 360). */
export function longitude(key, date) {
  const vec = Astronomy.GeoVector(PLANETS[key].body, date, true);
  return norm360(Astronomy.Ecliptic(vec).elon);
}

/** Daily motion in degrees per day (negative = retrograde). */
export function speed(key, date) {
  const h = 0.25; // days
  const a = longitude(key, new Date(date.getTime() - h * DAY));
  const b = longitude(key, new Date(date.getTime() + h * DAY));
  return wrap180(b - a) / (2 * h);
}

// Bisection on a function that changes sign between t0 and t1 (milliseconds). Precise to ~10 seconds.
function bisect(f, t0, t1) {
  let f0 = f(t0);
  for (let i = 0; i < 60 && t1 - t0 > 10000; i++) {
    const tm = (t0 + t1) / 2;
    const fm = f(tm);
    if (Math.sign(fm) === Math.sign(f0)) {
      t0 = tm;
      f0 = fm;
    } else t1 = tm;
  }
  return new Date((t0 + t1) / 2);
}

/** Retrograde and direct stations between two dates. */
export function findStations(key, from, to) {
  const step = PLANETS[key].step * DAY;
  if (key === 'sun' || key === 'moon') return [];
  const out = [];
  let tPrev = from.getTime();
  let sPrev = speed(key, from);
  for (let t = tPrev + step; t <= to.getTime() + step; t += step) {
    const s = speed(key, new Date(t));
    if (Math.sign(s) !== Math.sign(sPrev) && sPrev !== 0) {
      const date = bisect((x) => speed(key, new Date(x)), tPrev, t);
      if (date >= from && date <= to) {
        out.push({type: sPrev > 0 ? 'station-retrograde' : 'station-direct', date, lon: longitude(key, date)});
      }
    }
    tPrev = t;
    sPrev = s;
  }
  return out;
}

/** Times the planet crosses a given longitude (in either direction). */
export function findCrossings(key, lon, from, to, stepDays) {
  const step = (stepDays || PLANETS[key].step) * DAY;
  const f = (t) => wrap180(longitude(key, new Date(t)) - lon);
  const out = [];
  let tPrev = from.getTime();
  let fPrev = f(tPrev);
  for (let t = tPrev + step; t <= to.getTime(); t += step) {
    const v = f(t);
    // A real crossing, not the jump from +180 to -180 on the far side of the zodiac.
    if (Math.sign(v) !== Math.sign(fPrev) && Math.abs(v - fPrev) < 90) {
      const date = bisect(f, tPrev, t);
      out.push({date, direction: v > fPrev ? 'forward' : 'backward'});
    }
    tPrev = t;
    fPrev = v;
  }
  return out;
}

/** Sign changes (ingresses), including re-entries caused by retrograde motion. */
export function findIngresses(key, from, to) {
  const out = [];
  for (let s = 0; s < 12; s++) {
    for (const c of findCrossings(key, s * 30, from, to)) {
      const into = c.direction === 'forward' ? s : (s + 11) % 12;
      out.push({type: 'ingress', date: c.date, lon: s * 30, sign: into, direction: c.direction});
    }
  }
  return out.sort((a, b) => a.date - b.date);
}

/**
 * Retrograde shadow: the stretch of zodiac between the direct station (low end) and the
 * retrograde station (high end). Pre-shadow begins when the planet first reaches the
 * direct-station degree; post-shadow ends when it returns to the retrograde-station degree.
 */
export function findShadows(key, stations) {
  const out = [];
  for (let i = 0; i < stations.length - 1; i++) {
    const sr = stations[i];
    const sd = stations[i + 1];
    if (sr.type !== 'station-retrograde' || sd.type !== 'station-direct') continue;
    const span = (key === 'mercury' ? 60 : key === 'venus' ? 90 : 200) * DAY;
    const before = findCrossings(key, sd.lon, new Date(sr.date.getTime() - span), sr.date).filter((c) => c.direction === 'forward');
    const after = findCrossings(key, sr.lon, sd.date, new Date(sd.date.getTime() + span)).filter((c) => c.direction === 'forward');
    out.push({
      preShadowStart: before.length ? before[before.length - 1].date : null,
      stationRetrograde: sr,
      stationDirect: sd,
      postShadowEnd: after.length ? after[0].date : null,
      lowLon: sd.lon,
      highLon: sr.lon,
    });
  }
  return out;
}

/** Exact aspects between two planets in a date range. */
export function findAspects(a, b, from, to) {
  const step = Math.min(PLANETS[a].step, PLANETS[b].step) * DAY;
  const out = [];
  const diff = (t) => wrap180(longitude(a, new Date(t)) - longitude(b, new Date(t)));
  for (const asp of ASPECTS) {
    const targets = asp.angle === 0 || asp.angle === 180 ? [asp.angle] : [asp.angle, -asp.angle];
    for (const target of targets) {
      const f = (t) => wrap180(diff(t) - target);
      let tPrev = from.getTime();
      let fPrev = f(tPrev);
      for (let t = tPrev + step; t <= to.getTime(); t += step) {
        const v = f(t);
        if (Math.sign(v) !== Math.sign(fPrev) && Math.abs(v - fPrev) < 90) {
          const date = bisect(f, tPrev, t);
          out.push({type: 'aspect', aspect: asp.name, glyph: asp.glyph, angle: asp.angle, date, lon: longitude(a, date), lon2: longitude(b, date)});
        }
        tPrev = t;
        fPrev = v;
      }
    }
  }
  return out.sort((x, y) => x.date - y.date);
}

/** "15°56′ Pisces" style label. Degrees within the sign are truncated, as ephemerides print them. */
export function formatLon(lon, {glyph = false} = {}) {
  const l = norm360(lon);
  const sign = Math.floor(l / 30);
  const inSign = l - sign * 30;
  let deg = Math.floor(inSign);
  let min = Math.floor((inSign - deg) * 60);
  return `${deg}°${String(min).padStart(2, '0')}′ ${glyph ? SIGN_GLYPHS[sign] : SIGNS[sign]}`;
}

export const signOf = (lon) => Math.floor(norm360(lon) / 30);
export {norm360, wrap180};
