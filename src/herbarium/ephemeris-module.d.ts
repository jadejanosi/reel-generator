// Types for the shared astrology engine (pipeline/ephemeris.mjs), which is plain JavaScript.
declare module '*ephemeris.mjs' {
  export const ASPECTS: {angle: number; name: string; glyph: string}[];
  export function longitude(key: string, date: Date): number;
  export function speed(key: string, date: Date): number;
  export function formatLon(lon: number, o?: {glyph?: boolean}): string;
  export function signOf(lon: number): number;
  export function norm360(x: number): number;
  export function wrap180(x: number): number;
}
