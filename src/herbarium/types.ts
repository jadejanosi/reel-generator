// Settings for the Herbarium Plate talking-head backgrounds. Every field is optional in a preset;
// withDefaults() fills the rest. Text fields that are empty are never drawn.
import type {Planet, Sign} from './glyphs';

export const TEMPLATES = ['celestial-atlas', 'planetary-herbarium', 'observatory', 'lunar-archive', 'grimoire', 'dispatch'] as const;
export type TemplateId = (typeof TEMPLATES)[number];
export const TEMPLATE_NAMES: Record<TemplateId, string> = {
  'celestial-atlas': '01 The Celestial Atlas',
  'planetary-herbarium': '02 The Planetary Herbarium',
  observatory: '03 The Astrological Observatory',
  'lunar-archive': '04 The Lunar Archive',
  grimoire: '05 The Seditious Grimoire',
  dispatch: '06 The Astrological Dispatch',
};

export type Placement = 'center' | 'left' | 'right' | 'lower';
export type Intensity = 'static' | 'subtle' | 'editorial';
export type ExportMode = 'full' | 'background' | 'overlay';
export type MoonPhase = 'auto' | 'new' | 'waxing-crescent' | 'first-quarter' | 'waxing-gibbous' | 'full' | 'waning-gibbous' | 'last-quarter' | 'waning-crescent';
export type PlantForm = 'flowering-stem' | 'leafy-sprig' | 'fern' | 'umbel' | 'bulb' | 'berry-branch';
export type Motif = 'seal' | 'wheel' | 'vesica' | 'hexagram' | 'squared-circle';
export type SubtitleStyle = 'ink-on-parchment' | 'parchment-on-ink' | 'highlight';
export type SpeakerSource = 'none' | 'transparent' | 'greenscreen' | 'ordinary';

export type Cue = {start: number; end: number; text: string};

export type BgProps = {
  template: TemplateId;
  placement: Placement;
  intensity: Intensity;
  durationSeconds: number;
  seed: number; // the random variation: same number, same picture
  dark: boolean; // Seditious Grimoire dark version
  exportMode: ExportMode; // full video, background only, or transparent text/ornament overlay
  showGuides: boolean; // safe-zone and face-zone guides, preview only
  intro: boolean; // drawings draw themselves at the start (off = a seamless loop from the first frame)
  neutral: boolean; // no topic: no names, dates or labels; glyphs, constellations and Moon phases cycle
  palette: 'rich' | 'quiet'; // rich = color fills in Sage, Dried Rose, Ochre and Linen; quiet = mostly line work
  safe: {top: number; bottom: number; left: number; right: number}; // pixels kept clear of Instagram's interface
  backgroundOpacity: number; // 0..1, fades the illustration toward plain parchment
  backgroundBlur: number; // pixels
  elements: {border: boolean; rings: boolean; glyphs: boolean; stars: boolean; labels: boolean; illustration: boolean; grid: boolean};

  // Astrology
  planet: Planet;
  planet2: Planet;
  sign: Sign;
  sign2: Sign;
  aspect: '' | 'conjunction' | 'sextile' | 'square' | 'trine' | 'opposition';
  date: string; // YYYY-MM-DD or YYYY-MM-DDTHH:MM
  utcOffset: number; // hours, for the date above
  useEphemeris: boolean; // show computed positions for the date
  constellation: '' | Sign; // which zodiac constellation the atlas draws ('' = the sign)

  // Template 02
  plant: {form: PlantForm; common: string; botanical: string; specimen: string; ritual: string};
  // Template 04
  moon: {phase: MoonPhase; eclipse: 'none' | 'solar' | 'lunar'; illustration: 'engraving' | 'phases' | 'eclipse'};
  // Template 05
  motif: Motif;
  theme: string;
  // Template 06
  dispatch: {edition: string; illustration: 'celestial' | 'botanical' | 'moon' | 'instrument'; comparison: boolean; historicalYear: string; historicalEvent: string; date2: string};

  // Text overlays (empty = not shown)
  text: {hook: string; secondary: string; transit: string; date: string; degree: string; sign: string; figure: string; comparison: string; source: string; cta: string};
  subtitles: {enabled: boolean; style: SubtitleStyle; cues: Cue[]};

  speaker: {
    source: SpeakerSource;
    src: string; // file inside public/, e.g. speaker/me.mp4
    scale: number; // 1 = fills the frame height for its placement
    x: number; // pixels
    y: number;
    cropTop: number; // 0..0.5 of the footage
    cropBottom: number;
    cropLeft: number;
    cropRight: number;
    edgeSoftness: number; // pixels of feathering at the footage edges (ordinary video) or key edge (green screen)
    keyColor: string; // green screen color
    keyTolerance: number; // 0..1
    keySpill: number; // 0..1, removes green fringe
    plate: boolean; // ordinary video: show it inside a framed specimen plate
    volume: number;
  };
};

export const DEFAULTS: BgProps = {
  template: 'celestial-atlas',
  placement: 'center',
  intensity: 'subtle',
  durationSeconds: 30,
  seed: 1,
  dark: false,
  exportMode: 'full',
  showGuides: false,
  intro: true,
  neutral: false,
  palette: 'rich',
  safe: {top: 220, bottom: 420, left: 60, right: 140},
  backgroundOpacity: 1,
  backgroundBlur: 0,
  elements: {border: true, rings: true, glyphs: true, stars: true, labels: true, illustration: true, grid: true},
  planet: 'venus',
  planet2: 'mars',
  sign: 'capricorn',
  sign2: 'cancer',
  aspect: '',
  date: '',
  utcOffset: 0,
  useEphemeris: true,
  constellation: '',
  plant: {form: 'flowering-stem', common: '', botanical: '', specimen: '', ritual: ''},
  moon: {phase: 'auto', eclipse: 'none', illustration: 'engraving'},
  motif: 'seal',
  theme: '',
  dispatch: {edition: '', illustration: 'celestial', comparison: false, historicalYear: '', historicalEvent: '', date2: ''},
  text: {hook: '', secondary: '', transit: '', date: '', degree: '', sign: '', figure: '', comparison: '', source: '', cta: ''},
  subtitles: {enabled: false, style: 'ink-on-parchment', cues: []},
  speaker: {
    source: 'none', src: '', scale: 1, x: 0, y: 0, cropTop: 0, cropBottom: 0, cropLeft: 0, cropRight: 0,
    edgeSoftness: 24, keyColor: '#00b140', keyTolerance: 0.35, keySpill: 0.5, plate: true, volume: 1,
  },
};

type Deep<T> = {[K in keyof T]?: T[K] extends object ? (T[K] extends unknown[] ? T[K] : Deep<T[K]>) : T[K]};
export type BgPreset = Deep<BgProps>;

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
export const merge = <T,>(base: T, over: unknown): T => {
  if (!isObj(over)) return base;
  const out: Record<string, unknown> = {...(base as Record<string, unknown>)};
  for (const [k, v] of Object.entries(over)) {
    if (v === undefined) continue;
    out[k] = isObj(v) && isObj(out[k]) ? merge(out[k], v) : v;
  }
  return out as T;
};
export const withDefaults = (p: unknown): BgProps => merge(DEFAULTS, p);

export const DURATIONS = [15, 30, 45, 60, 90];
