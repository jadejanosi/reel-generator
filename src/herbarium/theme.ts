// Jade in Retrograde · Herbarium Plate. The single source of truth for this brand's colors and fonts.
// This is the astrology page's brand. It is separate from Sapienne Seditiosa (src/brand.ts): never mix them.
import {loadFont as loadFell} from '@remotion/google-fonts/IMFellEnglish';
import {loadFont as loadFellSC} from '@remotion/google-fonts/IMFellEnglishSC';
import {loadFont as loadPlexMono} from '@remotion/google-fonts/IBMPlexMono';
import {loadFont as loadInstrument} from '@remotion/google-fonts/InstrumentSans';

export const PARCHMENT = '#F4EDE0'; // primary backgrounds
export const LINEN = '#D8C9A6'; // cards, dividers, secondary bands
export const INK = '#2B2A26'; // headings, body text, detailed illustration
export const SAGE = '#5E6B4F'; // botanicals, small-caps labels, orbital lines, secondary info
export const ROSE = '#A8584F'; // Dried Rose: italic emphasis, highlighted planets, key aspects
export const OCHRE = '#C9973B'; // stars, moons, thin rules. Never small text on parchment.

export const HERBARIUM_COLORS = {PARCHMENT, LINEN, INK, SAGE, ROSE, OCHRE};

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(',');
export const alpha = (hex: string, a: number) => `rgba(${rgb(hex)},${a})`;

// Headings (IM Fell English) and italic emphasis (IM Fell English Italic)
export const {fontFamily: FELL} = loadFell('normal', {weights: ['400'], subsets: ['latin']});
loadFell('italic', {weights: ['400'], subsets: ['latin']});
// Labels and classifications
export const {fontFamily: FELL_SC} = loadFellSC('normal', {weights: ['400'], subsets: ['latin']});
// Scientific annotations, dates, degrees, metadata
export const {fontFamily: MONO} = loadPlexMono('normal', {weights: ['400', '500'], subsets: ['latin', 'latin-ext']});
// Body text and subtitles
export const {fontFamily: SANS} = loadInstrument('normal', {weights: ['400', '500', '600'], subsets: ['latin']});
