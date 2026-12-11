// Background Studio UI: pick a background, place yourself, preview live, save presets, render.
import React, {useEffect, useMemo, useRef, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Player, PlayerRef} from '@remotion/player';
import {HerbariumTalkingHead} from '../../src/herbarium/HerbariumTalkingHead';
import {BgProps, DEFAULTS, DURATIONS, TEMPLATES, TEMPLATE_NAMES, TemplateId, merge, withDefaults, Cue} from '../../src/herbarium/types';
import {PRESETS, Preset} from '../../src/herbarium/presets';
import {PLANETS, PLANET_NAMES, ZODIAC, SIGN_NAMES} from '../../src/herbarium/glyphs';
import {PARCHMENT, LINEN, INK, SAGE, ROSE, FELL, FELL_SC, MONO, SANS} from '../../src/herbarium/theme';

const FPS = 30;

/* ---------- small helpers ---------- */
type Path = (string | number)[];
const setIn = <T,>(obj: T, path: Path, value: unknown): T => {
  if (!path.length) return value as T;
  const [k, ...rest] = path;
  const o = (obj ?? {}) as Record<string | number, unknown>;
  return {...o, [k]: setIn(o[k], rest, value)} as T;
};
const getIn = (obj: unknown, path: Path): unknown => path.reduce((o: unknown, k) => (o as Record<string | number, unknown>)?.[k], obj);

const parseTime = (t: string) => {
  const m = t.trim().match(/(\d+):(\d+):(\d+)[,.](\d+)/);
  return m ? +m[1] * 3600 + +m[2] * 60 + +m[3] + +m[4] / 1000 : 0;
};
// SubRip (.srt) captions, for example exported from CapCut.
export const parseSrt = (text: string): Cue[] =>
  text.replace(/\r/g, '').split(/\n\n+/).map((block) => {
    const lines = block.split('\n').filter(Boolean);
    const i = lines.findIndex((l) => l.includes('-->'));
    if (i < 0) return null;
    const [a, b] = lines[i].split('-->');
    return {start: parseTime(a), end: parseTime(b), text: lines.slice(i + 1).join(' ').trim()};
  }).filter((c): c is Cue => !!c && !!c.text);

const api = async (url: string, body?: unknown) => {
  const res = await fetch(url, body === undefined ? undefined : {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)});
  return res.json();
};

/* ---------- styles ---------- */
const S = {
  label: {fontFamily: FELL_SC, fontSize: 15, letterSpacing: '0.12em', color: SAGE, display: 'block', margin: '10px 0 4px'} as React.CSSProperties,
  input: {width: '100%', boxSizing: 'border-box', fontFamily: SANS, fontSize: 14, padding: '7px 9px', border: `1px solid ${LINEN}`, background: '#fffaf1', color: INK, borderRadius: 3} as React.CSSProperties,
  section: {borderTop: `1px solid ${LINEN}`, padding: '12px 0 6px'} as React.CSSProperties,
  h2: {fontFamily: FELL, fontSize: 22, margin: '0 0 4px', fontWeight: 400} as React.CSSProperties,
  btn: (active = false, primary = false): React.CSSProperties => ({
    fontFamily: SANS, fontSize: 14, padding: '8px 12px', margin: '0 6px 6px 0', borderRadius: 3, cursor: 'pointer',
    border: `1px solid ${primary ? ROSE : active ? INK : LINEN}`, background: primary ? ROSE : active ? INK : '#fffaf1', color: primary || active ? PARCHMENT : INK,
  }),
  hint: {fontFamily: SANS, fontSize: 12.5, color: '#5d5a52', margin: '4px 0'} as React.CSSProperties,
};

/* ---------- form controls bound to props ---------- */
type Bind = {p: BgProps; set: (path: Path, v: unknown) => void};
const Text: React.FC<Bind & {path: Path; label: string; placeholder?: string; hint?: string}> = ({p, set, path, label, placeholder, hint}) => (
  <div>
    <label style={S.label}>{label}</label>
    <input style={S.input} value={String(getIn(p, path) ?? '')} placeholder={placeholder} onChange={(e) => set(path, e.target.value)} />
    {hint ? <div style={S.hint}>{hint}</div> : null}
  </div>
);
const Select: React.FC<Bind & {path: Path; label: string; options: [string, string][]}> = ({p, set, path, label, options}) => (
  <div>
    <label style={S.label}>{label}</label>
    <select style={S.input} value={String(getIn(p, path))} onChange={(e) => set(path, e.target.value)}>
      {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </select>
  </div>
);
const Slider: React.FC<Bind & {path: Path; label: string; min: number; max: number; step: number; fmt?: (v: number) => string}> = ({p, set, path, label, min, max, step, fmt}) => {
  const v = Number(getIn(p, path));
  return (
    <div>
      <label style={S.label}>{label}: <span style={{fontFamily: MONO, color: INK}}>{fmt ? fmt(v) : v}</span></label>
      <input type="range" min={min} max={max} step={step} value={v} style={{width: '100%', accentColor: ROSE}} onChange={(e) => set(path, Number(e.target.value))} />
    </div>
  );
};
const Check: React.FC<Bind & {path: Path; label: string}> = ({p, set, path, label}) => (
  <label style={{fontFamily: SANS, fontSize: 14, display: 'inline-flex', alignItems: 'center', gap: 6, margin: '4px 14px 4px 0', cursor: 'pointer'}}>
    <input type="checkbox" checked={!!getIn(p, path)} onChange={(e) => set(path, e.target.checked)} style={{accentColor: ROSE}} />
    {label}
  </label>
);
const Choice: React.FC<Bind & {path: Path; options: [string, string][]}> = ({p, set, path, options}) => (
  <div>{options.map(([v, l]) => <button key={v} style={S.btn(getIn(p, path) === v)} onClick={() => set(path, v)}>{l}</button>)}</div>
);

const planetOpts: [string, string][] = PLANETS.map((x) => [x, PLANET_NAMES[x]]);
const signOpts: [string, string][] = ZODIAC.map((x) => [x, SIGN_NAMES[x]]);

/* ---------- the app ---------- */
type Job = {id: string; kind: string; label: string; status: string; progress: number; out: string};

const App: React.FC = () => {
  const [p, setP] = useState<BgProps>(() => {
    try {
      const saved = localStorage.getItem('herbarium-current');
      return saved ? withDefaults(JSON.parse(saved)) : withDefaults({showGuides: true});
    } catch {
      return withDefaults({showGuides: true});
    }
  });
  const [userPresets, setUserPresets] = useState<Preset[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [footage, setFootage] = useState<string[]>([]);
  const [footageSeconds, setFootageSeconds] = useState<number | null>(null);
  const [matchFootage, setMatchFootage] = useState(false);
  const [presetName, setPresetName] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState('');
  const player = useRef<PlayerRef>(null);

  const set = (path: Path, v: unknown) => setP((old) => setIn(old, path, v));
  useEffect(() => { localStorage.setItem('herbarium-current', JSON.stringify(p)); }, [p]);
  useEffect(() => {
    api('/api/presets').then(setUserPresets).catch(() => {});
    api('/api/footage').then(setFootage).catch(() => {});
    const t = setInterval(() => api('/api/jobs').then(setJobs).catch(() => {}), 1500);
    return () => clearInterval(t);
  }, []);

  // Read the footage length so the background can match it.
  useEffect(() => {
    if (!p.speaker.src) { setFootageSeconds(null); return; }
    const v = document.createElement('video');
    v.preload = 'metadata';
    v.src = `/public/${p.speaker.src}`;
    v.onloadedmetadata = () => setFootageSeconds(isFinite(v.duration) ? v.duration : null);
  }, [p.speaker.src]);
  useEffect(() => {
    if (matchFootage && footageSeconds) set(['durationSeconds'], Math.round(footageSeconds * 10) / 10);
  }, [matchFootage, footageSeconds]);

  const applyPreset = (pr: Preset, keepMine: boolean) => {
    setP((old) => {
      const fresh = merge(DEFAULTS, pr.props) as BgProps;
      // Built-in presets change the look only: your text, footage, subtitles and duration stay.
      return keepMine ? {...fresh, text: old.text, speaker: old.speaker, subtitles: old.subtitles, durationSeconds: old.durationSeconds, placement: pr.props.placement ?? old.placement, date: old.date, utcOffset: old.utcOffset, showGuides: old.showGuides} : {...fresh, speaker: old.speaker, showGuides: old.showGuides};
    });
    setMsg(`Preset applied: ${pr.name}`);
  };

  const upload = async (file: File) => {
    setBusy(`Uploading ${file.name}…`);
    const res = await fetch(`/api/upload?name=${encodeURIComponent(file.name)}`, {method: 'POST', body: file});
    const {src} = await res.json();
    setBusy('');
    set(['speaker', 'src'], src);
    if (p.speaker.source === 'none') set(['speaker', 'source'], 'ordinary');
    setMatchFootage(true);
    api('/api/footage').then(setFootage);
    setMsg('Footage added. Choose what kind of footage it is below.');
  };

  const render = async (kind: string) => {
    const props = kind === 'video' && !p.speaker.src ? {...p, exportMode: 'background'} : p;
    if (kind === 'video' && !p.speaker.src) setMsg('No footage uploaded, so this renders the background with your text.');
    await api('/api/render', {kind, props, name: presetName || TEMPLATE_NAMES[p.template].slice(3)});
    api('/api/jobs').then(setJobs);
  };

  const savePreset = async () => {
    if (!presetName.trim()) { setMsg('Type a name for the preset first.'); return; }
    const props = {...p, speaker: {...p.speaker, src: ''}, subtitles: {...p.subtitles, cues: []}};
    const r = await api('/api/presets', {name: presetName.trim(), props});
    if (r.ok) { setMsg(`Saved preset "${presetName.trim()}" in stories/presets.`); api('/api/presets').then(setUserPresets); }
  };

  const random = () => setP((old) => ({...old, seed: 1 + Math.floor(Math.random() * 9999)}));
  const frames = Math.max(1, Math.round(p.durationSeconds * FPS));
  const inputProps = useMemo(() => p as unknown as Record<string, unknown>, [p]);
  const tpl = p.template;
  const b = {p, set};

  return (
    <div style={{display: 'grid', gridTemplateColumns: '300px minmax(320px, 420px) 1fr', gap: 22, padding: 18, fontFamily: SANS, color: INK, background: PARCHMENT, minHeight: '100vh', boxSizing: 'border-box'}}>
      {/* Column 1: backgrounds and presets */}
      <div>
        <div style={{fontFamily: FELL_SC, letterSpacing: '0.2em', color: SAGE, fontSize: 14}}>Jade in Retrograde</div>
        <h1 style={{fontFamily: FELL, fontWeight: 400, fontSize: 30, margin: '2px 0 12px'}}>Background Studio</h1>
        <div style={S.label}>1 · Choose a background</div>
        <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8}}>
          {TEMPLATES.map((t: TemplateId) => (
            <button key={t} onClick={() => set(['template'], t)} style={{padding: 4, border: `2px solid ${tpl === t ? ROSE : LINEN}`, background: '#fffaf1', cursor: 'pointer', borderRadius: 3}}>
              <img src={`/thumbs/${t}.jpg`} alt="" style={{width: '100%', display: 'block', aspectRatio: '9 / 16', objectFit: 'cover', background: PARCHMENT}} />
              <div style={{fontFamily: FELL, fontSize: 13.5, marginTop: 4, color: INK}}>{TEMPLATE_NAMES[t]}</div>
            </button>
          ))}
        </div>
        <div style={S.section}>
          <div style={S.label}>Presets</div>
          <select style={S.input} value="" onChange={(e) => {
            const all = [...PRESETS.map((x) => ({...x, mine: false})), ...userPresets.map((x) => ({...x, mine: true}))];
            const pr = all.find((x) => `${x.mine ? 'u' : 'b'}:${x.id}` === e.target.value);
            if (pr) applyPreset(pr, !pr.mine);
          }}>
            <option value="">Apply a preset…</option>
            <optgroup label="Built in">{PRESETS.map((x) => <option key={x.id} value={`b:${x.id}`}>{x.name}</option>)}</optgroup>
            {userPresets.length ? <optgroup label="My presets">{userPresets.map((x) => <option key={x.id} value={`u:${x.id}`}>{x.name}</option>)}</optgroup> : null}
          </select>
          <div style={{display: 'flex', gap: 6, marginTop: 8}}>
            <input style={S.input} placeholder="Name for this setup" value={presetName} onChange={(e) => setPresetName(e.target.value)} />
            <button style={S.btn()} onClick={savePreset}>Save</button>
          </div>
          <button style={{...S.btn(), marginTop: 8}} onClick={random}>Random variation</button>
          <div style={S.hint}>Random variation reshuffles stars, plant shapes and ornament placement. Your colors, text and settings stay.</div>
        </div>
      </div>

      {/* Column 2: live preview and render */}
      <div>
        <div style={{border: `1px solid ${LINEN}`, background: '#fffaf1', padding: 8}}>
          <Player ref={player} component={HerbariumTalkingHead} inputProps={inputProps} durationInFrames={frames} fps={FPS}
            compositionWidth={1080} compositionHeight={1920} style={{width: '100%', aspectRatio: '9 / 16'}} controls loop acknowledgeRemotionLicense />
        </div>
        <div style={{marginTop: 8}}>
          <Check {...b} path={['showGuides']} label="Show safe-zone guides (preview only)" />
        </div>
        <div style={S.section}>
          <div style={S.label}>Render into the out folder</div>
          <button style={S.btn(false, true)} onClick={() => render('video')}>Finished video (MP4)</button>
          <button style={S.btn()} onClick={() => render('background')}>Background only (MP4)</button>
          <button style={S.btn()} onClick={() => render('still')}>Still background (PNG)</button>
          <button style={S.btn()} onClick={() => render('overlay')}>Transparent overlay (MOV)</button>
          <button style={S.btn()} onClick={() => render('thumbnail')}>Thumbnail (JPG)</button>
          <button style={S.btn()} onClick={() => api('/api/open', {})}>Open out folder</button>
          <div style={S.hint}>Background only has no speaker and no sound: put it under your footage in CapCut. The transparent overlay holds just the text and border.</div>
          {jobs.slice(0, 6).map((j) => (
            <div key={j.id} style={{fontFamily: MONO, fontSize: 12.5, margin: '6px 0'}}>
              {j.status === 'done' ? '✓' : j.status === 'failed' ? '✗' : '…'} {j.label}: {j.status === 'rendering' ? `${Math.round(j.progress * 100)}%` : j.status}
              {j.status === 'done' ? <> · <a href={`/${j.out.replace(/\\/g, '/')}`} target="_blank" rel="noreferrer" style={{color: ROSE}}>open</a></> : null}
              {j.status === 'failed' ? <span style={{color: ROSE}}> · the black window shows why</span> : null}
            </div>
          ))}
        </div>
        {msg ? <div style={{...S.hint, color: ROSE}}>{msg}</div> : null}
        {busy ? <div style={{...S.hint, color: SAGE}}>{busy}</div> : null}
      </div>

      {/* Column 3: settings */}
      <div style={{maxHeight: 'calc(100vh - 36px)', overflowY: 'auto', paddingRight: 8}}>
        <div style={{...S.section, borderTop: 'none', paddingTop: 0}}>
          <h2 style={S.h2}>2 · You</h2>
          <label style={S.label}>Where you stand</label>
          <Choice {...b} path={['placement']} options={[['center', 'Center'], ['left', 'Left'], ['right', 'Right'], ['lower', 'Lower, with illustration above']]} />
          <label style={S.label}>Your talking-head video</label>
          <input type="file" accept="video/*" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
          {footage.length ? (
            <select style={{...S.input, marginTop: 6}} value={p.speaker.src} onChange={(e) => set(['speaker', 'src'], e.target.value)}>
              <option value="">No footage (background only)</option>
              {footage.map((f) => <option key={f} value={f}>{f.replace('speaker/', '')}</option>)}
            </select>
          ) : null}
          <Select {...b} path={['speaker', 'source']} label="What kind of footage" options={[['none', 'Hide footage'], ['ordinary', 'Ordinary video (keeps its own background)'], ['greenscreen', 'Green screen (remove the green)'], ['transparent', 'Already transparent (WebM or ProRes 4444)']]} />
          <div style={S.hint}>No green screen? Render "Background only" and use CapCut's free Remove Background on your clip on top of it.</div>
          {p.speaker.source !== 'none' ? (
            <>
              <Slider {...b} path={['speaker', 'scale']} label="Size" min={0.4} max={1.6} step={0.01} fmt={(v) => `${Math.round(v * 100)}%`} />
              <Slider {...b} path={['speaker', 'x']} label="Left / right" min={-500} max={500} step={2} fmt={(v) => `${v}px`} />
              <Slider {...b} path={['speaker', 'y']} label="Up / down" min={-600} max={600} step={2} fmt={(v) => `${v}px`} />
              <Slider {...b} path={['speaker', 'cropTop']} label="Crop top" min={0} max={0.5} step={0.005} fmt={(v) => `${Math.round(v * 100)}%`} />
              <Slider {...b} path={['speaker', 'cropBottom']} label="Crop bottom" min={0} max={0.5} step={0.005} fmt={(v) => `${Math.round(v * 100)}%`} />
              <Slider {...b} path={['speaker', 'cropLeft']} label="Crop left" min={0} max={0.5} step={0.005} fmt={(v) => `${Math.round(v * 100)}%`} />
              <Slider {...b} path={['speaker', 'cropRight']} label="Crop right" min={0} max={0.5} step={0.005} fmt={(v) => `${Math.round(v * 100)}%`} />
              <Slider {...b} path={['speaker', 'edgeSoftness']} label="Edge softness" min={0} max={120} step={1} fmt={(v) => `${v}px`} />
              {p.speaker.source === 'greenscreen' ? (
                <>
                  <label style={S.label}>Screen color</label>
                  <input type="color" value={p.speaker.keyColor} onChange={(e) => set(['speaker', 'keyColor'], e.target.value)} />
                  <Slider {...b} path={['speaker', 'keyTolerance']} label="How much green to remove" min={0.05} max={0.8} step={0.01} />
                  <Slider {...b} path={['speaker', 'keySpill']} label="Remove green edges" min={0} max={1} step={0.05} />
                </>
              ) : null}
              {p.speaker.source === 'ordinary' ? <Check {...b} path={['speaker', 'plate']} label="Frame it as a specimen plate" /> : null}
              <Slider {...b} path={['speaker', 'volume']} label="Your voice volume" min={0} max={2} step={0.05} fmt={(v) => `${Math.round(v * 100)}%`} />
            </>
          ) : null}
        </div>

        <div style={S.section}>
          <h2 style={S.h2}>3 · The sky</h2>
          <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10}}>
            <Select {...b} path={['planet']} label="Featured planet" options={planetOpts} />
            <Select {...b} path={['sign']} label="Zodiac sign" options={signOpts} />
            {tpl === 'observatory' ? <Select {...b} path={['planet2']} label="Second planet" options={planetOpts} /> : null}
            {tpl === 'observatory' ? <Select {...b} path={['sign2']} label="Second sign" options={signOpts} /> : null}
            {tpl === 'observatory' ? <Select {...b} path={['aspect']} label="Aspect (when no date)" options={[['', 'None'], ['conjunction', 'Conjunction'], ['sextile', 'Sextile'], ['square', 'Square'], ['trine', 'Trine'], ['opposition', 'Opposition']]} /> : null}
            {tpl === 'celestial-atlas' ? <Select {...b} path={['constellation']} label="Constellation" options={[['', 'Same as sign'], ...signOpts]} /> : null}
          </div>
          <div style={{display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 10}}>
            <Text {...b} path={['date']} label="Transit date" placeholder="2026-12-11 or 2026-12-11T14:30" />
            <Slider {...b} path={['utcOffset']} label="Time zone (UTC±)" min={-12} max={14} step={0.5} />
          </div>
          <Check {...b} path={['useEphemeris']} label="Show computed positions for this date" />
          <div style={S.hint}>Degrees, phases and aspects shown on the plate are computed for this date by the same engine as the transit videos (checked against NASA JPL Horizons). Without a date, planet markers are decorative and labeled schematic.</div>
          {tpl === 'planetary-herbarium' || (tpl === 'dispatch' && p.dispatch.illustration === 'botanical') ? (
            <>
              <Select {...b} path={['plant', 'form']} label="Plant drawing" options={[['flowering-stem', 'Flowering stem'], ['leafy-sprig', 'Leafy sprig'], ['fern', 'Fern'], ['umbel', 'Umbel (yarrow, fennel type)'], ['bulb', 'Bulb with flower'], ['berry-branch', 'Berry branch']]} />
              <Text {...b} path={['plant', 'common']} label="Featured plant" placeholder="e.g. Common Yarrow" />
              <Text {...b} path={['plant', 'botanical']} label="Botanical name" placeholder="e.g. Achillea millefolium" />
              <Text {...b} path={['plant', 'specimen']} label="Specimen number" placeholder="e.g. 014" />
              <Text {...b} path={['plant', 'ritual']} label="Ritual theme" placeholder="e.g. Venus ritual" hint="The plate always says the correspondence is traditional, not medical advice." />
            </>
          ) : null}
          {tpl === 'lunar-archive' ? (
            <>
              <Select {...b} path={['moon', 'phase']} label="Moon phase" options={[['auto', 'From the transit date (exact)'], ['new', 'New Moon'], ['waxing-crescent', 'Waxing crescent'], ['first-quarter', 'First quarter'], ['waxing-gibbous', 'Waxing gibbous'], ['full', 'Full Moon'], ['waning-gibbous', 'Waning gibbous'], ['last-quarter', 'Last quarter'], ['waning-crescent', 'Waning crescent']]} />
              <Select {...b} path={['moon', 'eclipse']} label="Eclipse" options={[['none', 'No eclipse'], ['solar', 'Solar eclipse'], ['lunar', 'Lunar eclipse']]} />
              <Select {...b} path={['moon', 'illustration']} label="Featured illustration" options={[['engraving', 'Engraved Moon'], ['eclipse', 'Eclipse diagram']]} />
            </>
          ) : null}
          {tpl === 'grimoire' ? (
            <>
              <Check {...b} path={['dark']} label="Dark version" />
              <Select {...b} path={['motif']} label="Geometric motif" options={[['seal', 'Planetary seal'], ['wheel', 'Zodiac wheel'], ['vesica', 'Vesica piscis'], ['hexagram', 'Hexagram'], ['squared-circle', 'Squared circle']]} />
              <Text {...b} path={['theme']} label="Theme (margin note)" placeholder="e.g. Money" />
            </>
          ) : null}
          {tpl === 'dispatch' ? (
            <>
              <Text {...b} path={['dispatch', 'edition']} label="Edition number" placeholder="e.g. 12" />
              <Select {...b} path={['dispatch', 'illustration']} label="Illustration" options={[['celestial', 'Constellation'], ['botanical', 'Botanical'], ['moon', 'Moon'], ['instrument', 'Armillary sphere']]} />
              <Check {...b} path={['dispatch', 'comparison']} label="Historical comparison timeline" />
              {p.dispatch.comparison ? (
                <>
                  <Text {...b} path={['dispatch', 'historicalYear']} label="Historical year" placeholder="e.g. 1781" />
                  <Text {...b} path={['dispatch', 'historicalEvent']} label="Historical event" placeholder="Type only what you have checked" />
                  <Text {...b} path={['dispatch', 'date2']} label="Present year or date" placeholder="e.g. 2026" />
                </>
              ) : null}
            </>
          ) : null}
        </div>

        <div style={S.section}>
          <h2 style={S.h2}>4 · Words</h2>
          <div style={S.hint}>Empty boxes show nothing. Put *stars* around a word to set it in Dried Rose italics.</div>
          <Text {...b} path={['text', 'hook']} label="Main hook" />
          <Text {...b} path={['text', 'secondary']} label="Secondary headline" />
          <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10}}>
            <Text {...b} path={['text', 'transit']} label="Transit name" />
            <Text {...b} path={['text', 'figure']} label="Figure label" placeholder="e.g. Fig. IV" />
            <Text {...b} path={['text', 'date']} label="Date" />
            <Text {...b} path={['text', 'degree']} label="Planetary degree" />
            <Text {...b} path={['text', 'sign']} label="Zodiac sign" />
            <Text {...b} path={['text', 'source']} label="Source" />
          </div>
          <Text {...b} path={['text', 'comparison']} label="Historical comparison line" />
          <Text {...b} path={['text', 'cta']} label="Closing call to action (last 3.5 seconds)" />
          <label style={S.label}>Subtitles</label>
          <Check {...b} path={['subtitles', 'enabled']} label="Show subtitles" />
          <Choice {...b} path={['subtitles', 'style']} options={[['ink-on-parchment', 'Ink on parchment'], ['parchment-on-ink', 'Parchment on ink'], ['highlight', 'Ink with rose keywords']]} />
          <input type="file" accept=".srt" onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            const cues = parseSrt(await f.text());
            set(['subtitles', 'cues'], cues);
            set(['subtitles', 'enabled'], true);
            setMsg(`${cues.length} subtitle lines loaded.`);
          }} />
          <div style={S.hint}>Load an .srt captions file (CapCut can export one). For the rose-keyword style, put *stars* around words in the file.</div>
        </div>

        <div style={S.section}>
          <h2 style={S.h2}>5 · Motion, length and details</h2>
          <label style={S.label}>Animation</label>
          <Choice {...b} path={['intensity']} options={[['static', 'Static'], ['subtle', 'Subtle'], ['editorial', 'Editorial']]} />
          <label style={S.label}>Length</label>
          <div>
            {[...DURATIONS, 180].map((d) => <button key={d} style={S.btn(!matchFootage && p.durationSeconds === d)} onClick={() => { setMatchFootage(false); set(['durationSeconds'], d); }}>{d}s</button>)}
            <button style={S.btn(matchFootage)} disabled={!footageSeconds} onClick={() => setMatchFootage(true)}>Match my video{footageSeconds ? ` (${footageSeconds.toFixed(1)}s)` : ''}</button>
          </div>
          <div style={{display: 'flex', alignItems: 'center', gap: 8}}>
            <span style={S.hint}>Custom seconds:</span>
            <input style={{...S.input, width: 90}} type="number" min={2} max={600} value={p.durationSeconds} onChange={(e) => { setMatchFootage(false); set(['durationSeconds'], Math.max(1, Number(e.target.value) || 1)); }} />
          </div>
          <Check {...b} path={['neutral']} label="No topic (no names or dates; signs and planets cycle)" />
          <Check {...b} path={['intro']} label="Drawings draw themselves at the start (off = seamless loop)" />
          <label style={S.label}>Color</label>
          <Choice {...b} path={['palette']} options={[['rich', 'Rich color'], ['quiet', 'Quiet line work']]} />
          <label style={S.label}>Show</label>
          {(['border', 'rings', 'grid', 'illustration', 'glyphs', 'stars', 'labels'] as const).map((k) => <Check key={k} {...b} path={['elements', k]} label={{border: 'Border', rings: 'Rings', grid: 'Grids and orbits', illustration: 'Main illustration', glyphs: 'Glyphs', stars: 'Stars', labels: 'Labels and captions'}[k]} />)}
          <Slider {...b} path={['backgroundOpacity']} label="Background strength" min={0} max={1} step={0.05} fmt={(v) => `${Math.round(v * 100)}%`} />
          <Slider {...b} path={['backgroundBlur']} label="Background blur" min={0} max={12} step={0.5} fmt={(v) => `${v}px`} />
          <label style={S.label}>Instagram safe zones (pixels kept clear)</label>
          <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10}}>
            <Slider {...b} path={['safe', 'top']} label="Top" min={0} max={400} step={10} />
            <Slider {...b} path={['safe', 'bottom']} label="Bottom" min={0} max={700} step={10} />
            <Slider {...b} path={['safe', 'left']} label="Left" min={0} max={200} step={10} />
            <Slider {...b} path={['safe', 'right']} label="Right" min={0} max={240} step={10} />
          </div>
          <button style={{...S.btn(), marginTop: 10}} onClick={() => setP((old) => ({...withDefaults({}), speaker: old.speaker, showGuides: old.showGuides}))}>Reset everything else to default</button>
        </div>
      </div>
    </div>
  );
};

createRoot(document.getElementById('root')!).render(<App />);
