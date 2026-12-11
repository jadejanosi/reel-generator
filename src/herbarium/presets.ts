// Built-in presets: saved settings for the same six templates (no duplicated compositions).
// Presets set the look only. They never add headlines, plant properties or claims:
// you type your own text, and dates are computed by the ephemeris engine.
import type {BgPreset} from './types';

export type Preset = {id: string; name: string; props: BgPreset};

export const PRESETS: Preset[] = [
  {id: 'venus-love', name: 'Venus and Love', props: {template: 'planetary-herbarium', planet: 'venus', sign: 'libra', plant: {form: 'flowering-stem'}}},
  {id: 'jupiter-abundance', name: 'Jupiter and Abundance', props: {template: 'celestial-atlas', planet: 'jupiter', sign: 'sagittarius'}},
  {id: 'saturn-discipline', name: 'Saturn and Discipline', props: {template: 'observatory', planet: 'saturn', planet2: 'sun', sign: 'capricorn', sign2: 'aries', aspect: 'square'}},
  {id: 'pluto-collective', name: 'Pluto and Collective Transformation', props: {template: 'grimoire', dark: true, planet: 'pluto', sign: 'aquarius', motif: 'squared-circle'}},
  {id: 'mercury-communication', name: 'Mercury and Communication', props: {template: 'dispatch', planet: 'mercury', sign: 'gemini', dispatch: {illustration: 'instrument'}}},
  {id: 'mars-conflict', name: 'Mars and Conflict', props: {template: 'observatory', planet: 'mars', planet2: 'saturn', sign: 'aries', sign2: 'capricorn', aspect: 'square'}},
  {id: 'uranus-revolution', name: 'Uranus and Revolution', props: {template: 'grimoire', dark: true, planet: 'uranus', sign: 'gemini', motif: 'hexagram'}},
  {id: 'neptune-spirituality', name: 'Neptune and Spirituality', props: {template: 'celestial-atlas', planet: 'neptune', sign: 'pisces'}},
  {id: 'full-moon', name: 'Full Moon', props: {template: 'lunar-archive', planet: 'moon', moon: {phase: 'full', eclipse: 'none', illustration: 'engraving'}}},
  {id: 'new-moon', name: 'New Moon', props: {template: 'lunar-archive', planet: 'moon', moon: {phase: 'new', eclipse: 'none', illustration: 'engraving'}}},
  {id: 'eclipse-season', name: 'Eclipse Season', props: {template: 'lunar-archive', planet: 'moon', moon: {phase: 'new', eclipse: 'solar', illustration: 'eclipse'}}},
  {id: 'retrograde-season', name: 'Retrograde Season', props: {template: 'observatory', planet: 'mercury', planet2: 'sun', aspect: 'conjunction'}},
  {id: 'historical-comparison', name: 'Historical Transit Comparison', props: {template: 'dispatch', planet: 'pluto', sign: 'aquarius', dispatch: {comparison: true, illustration: 'celestial'}}},
  {id: 'weekly-forecast', name: 'Weekly Astrology Forecast', props: {template: 'celestial-atlas', placement: 'lower', planet: 'sun', sign: 'sagittarius'}},
  {id: 'money-days', name: 'Money Days', props: {template: 'grimoire', planet: 'jupiter', sign: 'taurus', motif: 'seal'}},
  {id: 'capcut-loop', name: 'CapCut background loop (no topic, 3 min)', props: {neutral: true, intro: false, durationSeconds: 180, palette: 'rich'}},
  {id: 'relationship', name: 'Relationship Astrology', props: {template: 'grimoire', planet: 'venus', sign: 'libra', motif: 'vesica'}},
];
