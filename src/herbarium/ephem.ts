// Real planetary data for the backgrounds, from the same engine as the transit template
// (pipeline/ephemeris.mjs, astronomy-engine, validated against JPL Horizons in validation/).
// Anything shown as a fact (a degree, a phase, an aspect) must come from here, never from decoration.
import * as Astronomy from 'astronomy-engine';
import {longitude, speed, formatLon, signOf, wrap180, ASPECTS} from '../../pipeline/ephemeris.mjs';
import {ZODIAC, Sign, Planet} from './glyphs';

export type PlanetFact = {planet: Planet; lon: number; label: string; sign: Sign; retrograde: boolean};
export type MoonFact = {phaseAngle: number; illuminated: number; waxing: boolean; phaseName: string; lon: number; label: string};

// "2026-12-11" or "2026-12-11T14:30" in the given UTC offset (hours). A bare date means 12:00 at that offset.
export const parseDate = (s: string, utcOffsetHours = 0): Date | null => {
  if (!s) return null;
  const m = s.trim().match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{1,2}):(\d{2}))?/);
  if (!m) return null;
  const [, y, mo, d, h, mi] = m;
  const utc = Date.UTC(+y, +mo - 1, +d, h ? +h : 12, mi ? +mi : 0) - utcOffsetHours * 3600000;
  const date = new Date(utc);
  return isNaN(date.getTime()) ? null : date;
};

export const planetFact = (planet: Planet, date: Date): PlanetFact => {
  const lon = longitude(planet, date);
  return {
    planet,
    lon,
    label: formatLon(lon),
    sign: ZODIAC[signOf(lon)],
    retrograde: planet !== 'sun' && planet !== 'moon' && speed(planet, date) < 0,
  };
};

export const moonFact = (date: Date): MoonFact => {
  const phaseAngle = Astronomy.MoonPhase(date); // 0 new, 90 first quarter, 180 full, 270 last quarter
  const illuminated = Astronomy.Illumination(Astronomy.Body.Moon, date).phase_fraction;
  const lon = longitude('moon', date);
  return {phaseAngle, illuminated, waxing: phaseAngle < 180, phaseName: phaseNameOf(phaseAngle), lon, label: formatLon(lon)};
};

export const phaseNameOf = (a: number): string => {
  const names = ['New Moon', 'Waxing Crescent', 'First Quarter', 'Waxing Gibbous', 'Full Moon', 'Waning Gibbous', 'Last Quarter', 'Waning Crescent'];
  return names[Math.round((((a % 360) + 360) % 360) / 45) % 8];
};

// The exact aspect (if any, within the orb) between two longitudes.
export const aspectBetween = (a: number, b: number, orb = 8): {name: string; angle: number; separation: number; exactness: number} | null => {
  const sep = Math.abs(wrap180(a - b));
  let best: {name: string; angle: number; separation: number; exactness: number} | null = null;
  for (const asp of ASPECTS) {
    const off = Math.abs(sep - asp.angle);
    if (off <= orb && (!best || off < best.exactness)) best = {name: asp.name, angle: asp.angle, separation: sep, exactness: off};
  }
  return best;
};

export {formatLon};
