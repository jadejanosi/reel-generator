// Sapienne Seditiosa · Peacock Cabinet. The single source of truth for colours and fonts.
// Do not add colours or typefaces here without Jade's say-so.
import {loadFont as loadFellSC} from '@remotion/google-fonts/IMFellEnglishSC';
import {loadFont as loadFell} from '@remotion/google-fonts/IMFellEnglish';
import {loadFont as loadBaskerville} from '@remotion/google-fonts/LibreBaskerville';
import {loadFont as loadPlexMono} from '@remotion/google-fonts/IBMPlexMono';
import {loadFont as loadInter} from '@remotion/google-fonts/Inter';

export const PEACOCK = '#075B66';
export const VELLUM = '#F0E8D8';
export const OBSIDIAN = '#141817';
export const MIDNIGHT_INK = '#101D26';
export const ANTIQUE_BRASS = '#B89A5E';

// rgba() helpers for scrims and fades, from the same values.
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(',');
export const ink = (a: number) => `rgba(${rgb(MIDNIGHT_INK)},${a})`;
export const vellum = (a: number) => `rgba(${rgb(VELLUM)},${a})`;

// Primary headings
export const {fontFamily: FELL_SC} = loadFellSC('normal', {weights: ['400'], subsets: ['latin']});
// Secondary headings and quotations (IM Fell English Italic)
export const {fontFamily: FELL} = loadFell('italic', {weights: ['400'], subsets: ['latin']});
// Body text
export const {fontFamily: BASKERVILLE} = loadBaskerville('normal', {weights: ['400', '700'], subsets: ['latin']});
loadBaskerville('italic', {weights: ['400'], subsets: ['latin']});
// Editorial annotations and numbering
export const {fontFamily: PLEX_MONO} = loadPlexMono('normal', {weights: ['400', '500'], subsets: ['latin', 'latin-ext']});
// Video subtitles
export const {fontFamily: INTER} = loadInter('normal', {weights: ['500', '600'], subsets: ['latin']});
