// Astrological, alchemical and aspect glyphs, drawn as SVG strokes in a 100×100 box.
// Drawn by hand here (not taken from a font) so they match the engraved line work, can "draw themselves",
// and never fall back to a system emoji font. No external source, no license needed.
import React from 'react';
import {TOPIC} from './style';

const c = (cx: number, cy: number, r: number) => `M${cx - r} ${cy} a${r} ${r} 0 1 0 ${2 * r} 0 a${r} ${r} 0 1 0 ${-2 * r} 0`;

export const ZODIAC = ['aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces'] as const;
export type Sign = (typeof ZODIAC)[number];
export const SIGN_NAMES: Record<Sign, string> = {
  aries: 'Aries', taurus: 'Taurus', gemini: 'Gemini', cancer: 'Cancer', leo: 'Leo', virgo: 'Virgo',
  libra: 'Libra', scorpio: 'Scorpio', sagittarius: 'Sagittarius', capricorn: 'Capricorn', aquarius: 'Aquarius', pisces: 'Pisces',
};
// d3-celestial constellation ids for each sign
export const SIGN_CONSTELLATION: Record<Sign, string> = {
  aries: 'Ari', taurus: 'Tau', gemini: 'Gem', cancer: 'Cnc', leo: 'Leo', virgo: 'Vir',
  libra: 'Lib', scorpio: 'Sco', sagittarius: 'Sgr', capricorn: 'Cap', aquarius: 'Aqr', pisces: 'Psc',
};

export const PLANETS = ['sun', 'moon', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto'] as const;
export type Planet = (typeof PLANETS)[number];
export const PLANET_NAMES: Record<Planet, string> = {
  sun: 'Sun', moon: 'Moon', mercury: 'Mercury', venus: 'Venus', mars: 'Mars', jupiter: 'Jupiter',
  saturn: 'Saturn', uranus: 'Uranus', neptune: 'Neptune', pluto: 'Pluto',
};

export const GLYPHS: Record<string, string[]> = {
  // Zodiac
  aries: ['M50 88 L50 40 C50 18 30 10 20 20 C10 30 18 46 30 44', 'M50 40 C50 18 70 10 80 20 C90 30 82 46 70 44'],
  taurus: ['M16 16 C24 36 38 42 50 42 C62 42 76 36 84 16', c(50, 64, 22)],
  gemini: ['M20 16 C40 24 60 24 80 16', 'M20 84 C40 76 60 76 80 84', 'M38 21 L38 79', 'M62 21 L62 79'],
  cancer: ['M82 36 C70 18 40 14 22 30', c(32, 38, 10), 'M18 64 C30 82 60 86 78 70', c(68, 62, 10)],
  leo: [c(28, 62, 12), 'M38 56 C34 30 48 16 62 18 C78 20 82 40 72 56 C64 70 64 84 78 86 C86 87 90 82 90 76'],
  virgo: ['M12 30 C18 24 24 28 24 36 L24 80', 'M24 40 C24 26 42 26 42 40 L42 80', 'M42 40 C42 26 60 26 60 40 L60 72 C60 86 74 88 82 76 C88 66 80 56 70 62 C62 68 60 80 64 92'],
  libra: ['M14 84 L86 84', 'M14 66 L34 66 C26 56 26 40 38 30 C46 24 54 24 62 30 C74 40 74 56 66 66 L86 66'],
  scorpio: ['M12 30 C18 24 24 28 24 36 L24 78', 'M24 40 C24 26 42 26 42 40 L42 78', 'M42 40 C42 26 60 26 60 40 L60 76 C60 84 66 86 76 86 L88 86', 'M80 78 L88 86 L80 94'],
  sagittarius: ['M18 82 L82 18', 'M54 18 L82 18 L82 46', 'M30 46 L54 70'],
  capricorn: ['M12 26 C18 22 26 26 28 34 L36 74 L50 30 C54 20 62 22 62 34 L62 64 C62 80 74 88 84 80 C92 72 86 58 74 60 C64 62 60 76 52 88 C48 94 40 94 36 90'],
  aquarius: ['M12 44 L28 32 L44 44 L60 32 L76 44 L88 36', 'M12 70 L28 58 L44 70 L60 58 L76 70 L88 62'],
  pisces: ['M24 14 C44 34 44 66 24 86', 'M76 14 C56 34 56 66 76 86', 'M28 50 L72 50'],
  // Planets
  sun: [c(50, 50, 34), c(50, 50, 4)],
  moon: ['M62 14 A38 38 0 1 0 62 86 A30 30 0 1 1 62 14 Z'],
  mercury: ['M32 10 C36 26 64 26 68 10', c(50, 40, 16), 'M50 56 L50 92', 'M36 76 L64 76'],
  venus: [c(50, 34, 22), 'M50 56 L50 92', 'M34 76 L66 76'],
  mars: [c(40, 60, 24), 'M57 43 L84 16', 'M60 16 L84 16 L84 40'],
  jupiter: ['M22 28 C28 14 46 14 46 28 C46 42 30 56 20 66 L84 66', 'M66 18 L66 90'],
  saturn: ['M30 12 L30 70', 'M18 24 L44 24', 'M30 46 C38 36 58 36 60 50 C62 62 48 70 50 82 C52 90 62 90 68 84'],
  uranus: ['M24 14 L24 50', 'M76 14 L76 50', 'M24 32 L76 32', 'M50 14 L50 66', c(50, 78, 10)],
  neptune: ['M20 24 C20 50 34 60 50 60 C66 60 80 50 80 24', 'M50 14 L50 92', 'M36 78 L64 78', 'M14 32 L20 20 L26 32', 'M74 32 L80 20 L86 32', 'M44 26 L50 14 L56 26'],
  pluto: ['M20 22 C20 62 80 62 80 22', c(50, 28, 12), 'M50 54 L50 92', 'M34 76 L66 76'],
  // Aspects
  conjunction: [c(42, 58, 20), 'M56 44 L82 16'],
  opposition: [c(26, 74, 12), c(74, 26, 12), 'M35 65 L65 35'],
  square: ['M22 22 L78 22 L78 78 L22 78 Z'],
  trine: ['M50 16 L86 80 L14 80 Z'],
  sextile: ['M50 14 L50 86', 'M19 32 L81 68', 'M19 68 L81 32'],
  // Alchemical (classical elements and principles)
  fire: ['M50 14 L86 80 L14 80 Z'],
  water: ['M14 20 L86 20 L50 86 Z'],
  air: ['M50 14 L86 80 L14 80 Z', 'M24 54 L76 54'],
  earth: ['M14 20 L86 20 L50 86 Z', 'M24 46 L76 46'],
  salt: [c(50, 50, 34), 'M16 50 L84 50'],
  sulfur: ['M50 10 L78 56 L22 56 Z', 'M50 56 L50 92', 'M34 76 L66 76'],
  quintessence: [c(50, 50, 34), c(50, 50, 18), 'M50 16 L50 84', 'M16 50 L84 50'],
  // Small ornaments
  star: ['M50 8 L56 44 L92 50 L56 56 L50 92 L44 56 L8 50 L44 44 Z'],
};

export const ALCHEMY = ['fire', 'water', 'air', 'earth', 'salt', 'sulfur', 'quintessence', 'mercury'] as const;

export type GlyphProps = {
  name: string;
  x: number; // center
  y: number;
  size: number;
  color: string;
  weight?: number; // stroke width in output pixels
  progress?: number; // 0..1, how much of the glyph is drawn
  opacity?: number;
  fill?: string;
};

// A glyph as an SVG <g>, for use inside a larger <svg>.
export const Glyph: React.FC<GlyphProps> = ({name, x, y, size, color, weight = 2, progress = 1, opacity = 1, fill}) => {
  const paths = GLYPHS[name] || GLYPHS.star;
  const s = size / 100;
  if (progress <= 0) return null;
  const fade = TOPIC.neutral ? TOPIC.fade[name] ?? 1 : 1;
  return (
    <g transform={`translate(${x - size / 2} ${y - size / 2}) scale(${s})`} opacity={opacity * fade}>
      {paths.map((d, i) => (
        <path
          key={i}
          d={d}
          fill={fill && progress >= 1 ? fill : 'none'}
          stroke={color}
          strokeWidth={weight / s}
          strokeLinecap="round"
          strokeLinejoin="round"
          pathLength={1}
          strokeDasharray={progress < 1 ? `${progress} 1` : undefined}
        />
      ))}
    </g>
  );
};
