// Transit template: a story file with a PLANET: line becomes an animated zodiac wheel
// whose planets move to their computed positions, frame by frame.
//
//   node pipeline/make-reel.mjs stories/mercury-retrograde-2027.txt
//
// Story file format (see stories/TRANSIT-TEMPLATE.txt):
//   TITLE: Mercury Stations Retrograde
//   SUBTITLE: In the Waters of Pisces, February 2027
//   PLANET: Mercury
//   WITH: Venus, Saturn          (optional: other planets to show; their aspects to PLANET are marked)
//   FROM: 2027-01-20             (optional; leave FROM and TO out to show the planet's next retrograde)
//   TO: 2027-03-28
//   TIME ZONE: America/New_York  (optional; defaults to this computer's time zone)
//   ---
//   [date: 2027-01-20]           (optional: the date the wheel shows when this scene begins)
//   Narration for the first scene.
//   ---
//   ...

import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import * as E from './ephemeris.mjs';

const DAY = 86400000;
const FPS = 30;
export const OUTRO_SECONDS = 3;
const MIN_SECONDS = 14;

const BACKGROUND = {
  file: 'atlas/transit-background.jpg', // paper with the Cellarius plate baked in (see atlas/cellarius-stellatum-australe.jpg)
  credit:
    'Andreas Cellarius, "Haemisphaerium Stellatum Australe Antiquum," plate 27 of Harmonia Macrocosmica ' +
    '(Amsterdam: Gerard Valk and Petrus Schenk, 1708). Library of Congress, Geography and Map Division, ' +
    'https://www.loc.gov/item/2011589506/. Public domain; the Library of Congress lists its Geography and Map ' +
    'Division scans as free to use and reuse.',
};

/* ------------------------------------------------------------ parsing */

function parseDate(s, label) {
  const t = String(s || '').trim();
  if (!t) return null;
  const iso = /^\d{4}-\d{2}-\d{2}$/.test(t) ? `${t}T12:00:00Z` : t;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) throw new Error(`${label} "${s}" is not a date. Write dates like 2027-02-09.`);
  return d;
}

export function isTransitStory(text) {
  const header = text.replace(/\r\n/g, '\n').split(/^\s*---\s*$/m)[0];
  return /^\s*PLANET\s*:/im.test(header);
}

function parseTransitStory(file) {
  const text = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  const blocks = text.split(/^\s*---\s*$/m).map((b) => b.trim());
  const meta = {series: 'The Celestial Ephemeris', subtitle: '', with: ''};
  for (const line of blocks[0].split('\n')) {
    const i = line.indexOf(':');
    if (i > 0) meta[line.slice(0, i).trim().toLowerCase().replace(/\s+/g, ' ')] = line.slice(i + 1).trim();
  }
  meta.planet = E.planetKey(meta.planet);
  meta.others = (meta.with || meta['show also'] || '')
    .split(/[,;]/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map(E.planetKey)
    .filter((k) => k !== meta.planet);
  meta.from = parseDate(meta.from || meta.start, 'FROM');
  meta.to = parseDate(meta.to || meta.end, 'TO');
  meta.tz = meta['time zone'] || meta.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  try {
    new Intl.DateTimeFormat('en-US', {timeZone: meta.tz});
  } catch {
    throw new Error(`TIME ZONE "${meta.tz}" is not recognized. Use a name like America/New_York or Europe/London.`);
  }
  meta.scenes = [];
  for (const b of blocks.slice(1)) {
    const dm = b.match(/\[date:\s*(.+?)\]/i);
    const narration = b.replace(/\[(date|search|image):.*?\]/gi, '').replace(/\s+/g, ' ').trim();
    if (narration) meta.scenes.push({text: narration, date: dm ? parseDate(dm[1], '[date:]') : null});
  }
  return meta;
}

/* ------------------------------------------------------------ formatting */

const dateFmt = (tz) => new Intl.DateTimeFormat('en-US', {timeZone: tz, weekday: 'long', month: 'long', day: 'numeric', year: 'numeric'});
const timeFmt = (tz) => new Intl.DateTimeFormat('en-US', {timeZone: tz, hour: 'numeric', minute: '2-digit', timeZoneName: 'short'});
const utcFmt = new Intl.DateTimeFormat('en-US', {timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'});
const fmtClock = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;
const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'transit';

/* ------------------------------------------------------------ events */

function collectEvents(meta) {
  const {planet, others, from, to} = meta;
  const P = E.PLANETS[planet];
  // Look a little beyond the range so shadows that began earlier are still found.
  const pad = (planet === 'mercury' ? 70 : planet === 'venus' ? 100 : 220) * DAY;
  const stationsWide = E.findStations(planet, new Date(from.getTime() - pad), new Date(to.getTime() + pad));
  const shadows = E.findShadows(planet, stationsWide);
  const inRange = (d) => d && d >= from && d <= to;
  const events = [];
  for (const s of stationsWide.filter((x) => inRange(x.date))) {
    events.push({
      date: s.date,
      planet,
      kind: s.type,
      title: s.type === 'station-retrograde' ? 'Stations Retrograde' : 'Stations Direct',
      lon: s.lon,
      fact: `${P.name} stations ${s.type === 'station-retrograde' ? 'retrograde' : 'direct'} at ${E.formatLon(s.lon)}`,
    });
  }
  for (const sh of shadows) {
    if (inRange(sh.preShadowStart)) {
      events.push({date: sh.preShadowStart, planet, kind: 'shadow-start', title: 'Enters the Shadow', lon: sh.lowLon,
        fact: `${P.name} enters its retrograde shadow (pre-shadow) at ${E.formatLon(sh.lowLon)}`});
    }
    if (inRange(sh.postShadowEnd)) {
      events.push({date: sh.postShadowEnd, planet, kind: 'shadow-end', title: 'Leaves the Shadow', lon: sh.highLon,
        fact: `${P.name} leaves its retrograde shadow (post-shadow ends) at ${E.formatLon(sh.highLon)}`});
    }
  }
  for (const key of [planet]) {
    for (const ing of E.findIngresses(key, from, to)) {
      events.push({
        date: ing.date,
        planet: key,
        kind: 'ingress',
        title: `${key === planet ? '' : E.PLANETS[key].name + ' '}${ing.direction === 'backward' ? 'Retreats into' : 'Enters'} ${E.SIGNS[ing.sign]}`,
        lon: ing.lon,
        sign: ing.sign,
        fact: `${E.PLANETS[key].name} ${ing.direction === 'backward' ? 'moves back (retrograde) into' : 'enters'} ${E.SIGNS[ing.sign]}`,
      });
    }
  }
  for (const o of others) {
    for (const a of E.findAspects(planet, o, from, to)) {
      const name = a.aspect[0].toUpperCase() + a.aspect.slice(1);
      // Mercury or Venus meeting the Sun: retrograde = inferior conjunction, direct = superior conjunction.
      let note = '';
      if (a.angle === 0 && o === 'sun' && (planet === 'mercury' || planet === 'venus')) {
        note = E.speed(planet, a.date) < 0 ? ' (inferior conjunction, the midpoint of the retrograde)' : ' (superior conjunction)';
      }
      events.push({
        date: a.date,
        planet,
        other: o,
        kind: 'aspect',
        // The Moon meeting or opposing the Sun is a lunation: say New Moon / Full Moon.
        title: planet === 'moon' && o === 'sun' && a.angle === 0 ? 'New Moon'
          : planet === 'moon' && o === 'sun' && a.angle === 180 ? 'Full Moon'
          : `${name} ${E.PLANETS[o].name}`,
        glyph: planet === 'moon' && o === 'sun' && (a.angle === 0 || a.angle === 180) ? '' : a.glyph,
        lon: a.lon,
        lon2: a.lon2,
        fact: planet === 'moon' && o === 'sun' && a.angle === 0 ? `New Moon at ${E.formatLon(a.lon)}`
          : planet === 'moon' && o === 'sun' && a.angle === 180 ? `Full Moon: the Moon at ${E.formatLon(a.lon)}, opposite the Sun at ${E.formatLon(a.lon2)}`
          : a.angle === 0
          ? `${P.name} and ${o === 'sun' || o === 'moon' ? 'the ' : ''}${E.PLANETS[o].name} meet in exact conjunction at ${E.formatLon(a.lon)}${note}`
          : `${P.name} forms an exact ${a.aspect} to ${E.PLANETS[o].name}: ${P.name} at ${E.formatLon(a.lon)}, ${E.PLANETS[o].name} at ${E.formatLon(a.lon2)}`,
      });
    }
  }
  events.sort((a, b) => a.date - b.date);
  const visibleShadows = shadows.filter((sh) => {
    const start = sh.preShadowStart || sh.stationRetrograde.date;
    const end = sh.postShadowEnd || sh.stationDirect.date;
    return start <= to && end >= from;
  });
  return {events, shadows: visibleShadows};
}

/** With no FROM/TO, show the planet's next retrograde from its pre-shadow to the end of its post-shadow. */
function defaultRange(meta) {
  const now = new Date();
  if (meta.planet === 'sun' || meta.planet === 'moon') {
    return [now, new Date(now.getTime() + (meta.planet === 'moon' ? 30 : 365) * DAY)];
  }
  const st = E.findStations(meta.planet, new Date(now.getTime() - 400 * DAY), new Date(now.getTime() + 800 * DAY));
  const sh = E.findShadows(meta.planet, st).find((s) => s.stationDirect.date > now);
  if (!sh) throw new Error('Could not find an upcoming retrograde. Add FROM: and TO: dates to the story file.');
  const a = (sh.preShadowStart || sh.stationRetrograde.date).getTime();
  const b = (sh.postShadowEnd || sh.stationDirect.date).getTime();
  const margin = Math.max(3 * DAY, (b - a) * 0.05);
  return [new Date(a - margin), new Date(b + margin)];
}

function suggestedScenes(meta, events) {
  const P = E.PLANETS[meta.planet];
  const df = dateFmt(meta.tz);
  const scenes = [{text: `${meta.title}. Here is ${P.name}'s path through the zodiac, computed day by day.`, date: null}];
  const spoken = (f) => f.replace(/ at (\d+)°(\d+)′ (\w+)/g, ' at $1 degrees $3').replace(/ \(pre-shadow\)| \(post-shadow ends\)/, '');
  for (const ev of events) {
    const md = df.format(ev.date).replace(/^\w+, /, '').replace(/, \d{4}$/, '');
    const last = scenes[scenes.length - 1];
    // Events within two days of each other share one scene.
    if (last.date && ev.date - last.date < 2 * DAY) last.text += ` Then ${spoken(ev.fact)}.`;
    else scenes.push({text: `On ${md}, ${spoken(ev.fact)}.`, date: ev.date});
  }
  return scenes;
}

/* ------------------------------------------------------------ timing */

function pacedTiming(scenes, wpm) {
  const perWord = 60 / wpm;
  let t = 0.8;
  const spans = [];
  for (const sc of scenes) {
    const start = t;
    for (const tok of sc.text.split(' ')) {
      t += perWord * (1 + 0.04 * Math.max(0, tok.length - 6));
      if (/[.!?]$/.test(tok)) t += 0.35;
      else if (/[,;:]$/.test(tok)) t += 0.15;
    }
    spans.push([start, t]);
    t += 0.7;
  }
  return {spans, total: t + 0.6};
}

// Piecewise-linear clock: video seconds -> date, through anchor points.
function makeClock(anchors) {
  const toDate = (s) => {
    if (s <= anchors[0][0]) return anchors[0][1];
    for (let i = 1; i < anchors.length; i++) {
      const [s0, d0] = anchors[i - 1];
      const [s1, d1] = anchors[i];
      if (s <= s1) return d0 + ((s - s0) / (s1 - s0 || 1)) * (d1 - d0);
    }
    return anchors[anchors.length - 1][1];
  };
  const toSeconds = (d) => {
    if (d <= anchors[0][1]) return anchors[0][0];
    for (let i = 1; i < anchors.length; i++) {
      const [s0, d0] = anchors[i - 1];
      const [s1, d1] = anchors[i];
      if (d <= d1) return s0 + ((d - d0) / (d1 - d0 || 1)) * (s1 - s0);
    }
    return anchors[anchors.length - 1][0];
  };
  return {toDate, toSeconds};
}

/* ------------------------------------------------------------ main */

export async function makeTransitReel(storyFile, {root, cfg = {}, args = []}) {
  const PUBLIC = path.join(root, 'public');
  const OUT = path.join(root, 'out');
  const wpmIdx = args.indexOf('--wpm');
  const wpm = wpmIdx >= 0 ? Number(args[wpmIdx + 1]) : cfg.words_per_minute || 150;

  const meta = parseTransitStory(path.resolve(storyFile));
  if (!meta.title) throw new Error('The story file needs a TITLE: line at the top.');
  if (!meta.from || !meta.to) {
    [meta.from, meta.to] = defaultRange(meta);
    console.log(`     No FROM/TO dates given; showing ${E.PLANETS[meta.planet].name}'s next retrograde with its shadow.`);
  }
  if (meta.to <= meta.from) throw new Error('TO must be later than FROM.');
  const P = E.PLANETS[meta.planet];
  console.log(`1/3  Computing ${P.name}'s positions from ${meta.from.toISOString().slice(0, 10)} to ${meta.to.toISOString().slice(0, 10)}`);

  const {events, shadows} = collectEvents(meta);
  const df = dateFmt(meta.tz);
  const tf = timeFmt(meta.tz);
  for (const ev of events) console.log(`     ${df.format(ev.date)}, ${tf.format(ev.date)}: ${ev.fact}`);

  let scenes = meta.scenes;
  let suggested = false;
  if (!scenes.length) {
    scenes = suggestedScenes(meta, events);
    suggested = true;
  }

  console.log(`2/3  Timing the animation to a reading pace of ${wpm} words per minute`);
  const {spans, total: spoken} = pacedTiming(scenes, wpm);
  // LENGTH: 12 sets the video length in seconds; otherwise it follows the narration.
  const fixedLength = Number(meta.length || 0);
  const duration = fixedLength > 0 ? fixedLength : Math.max(MIN_SECONDS, spoken);
  // Anchors: FROM at 0 s, each scene's [date:] at that scene's start, TO at the end.
  const anchors = [[0, meta.from.getTime()]];
  scenes.forEach((sc, i) => {
    if (!sc.date || i === 0) return;
    const t = sc.date.getTime();
    const s = Math.max(0, spans[i][0] - 0.4);
    const [ls, ld] = anchors[anchors.length - 1];
    if (t > ld && t < meta.to.getTime() && s > ls + 0.5 && s < duration - 0.5) anchors.push([s, t]);
    else console.log(`     (scene ${i + 1}'s [date:] is out of order or outside FROM/TO, so it was ignored)`);
  });
  anchors.push([duration, meta.to.getTime()]);
  const clock = makeClock(anchors);

  const nFrames = Math.ceil(duration * FPS);
  const frames = {t: [], lon: [], speed: []};
  const others = meta.others.map((k) => ({key: k, name: E.PLANETS[k].name, glyph: E.PLANETS[k].glyph, lon: []}));
  for (let f = 0; f <= nFrames; f++) {
    const d = new Date(clock.toDate(f / FPS));
    frames.t.push(d.getTime());
    frames.lon.push(+E.longitude(meta.planet, d).toFixed(4));
    frames.speed.push(+E.speed(meta.planet, d).toFixed(4));
    for (const o of others) o.lon.push(+E.longitude(o.key, d).toFixed(4));
  }

  const evOut = events.map((ev) => ({
    time: +clock.toSeconds(ev.date.getTime()).toFixed(3),
    kind: ev.kind,
    planet: ev.planet,
    title: ev.title,
    glyph: ev.glyph || '',
    lon: +ev.lon.toFixed(4),
    lon2: ev.lon2 != null ? +ev.lon2.toFixed(4) : null,
    detail: `${ev.kind === 'ingress' ? '' : E.formatLon(ev.lon) + '  ·  '}${df.format(ev.date).replace(/, \d{4}$/, '')}, ${tf.format(ev.date)}`,
  }));

  // Banners: events close together are shown one after another, each for at least 2.4 seconds.
  let lastBanner = -10;
  for (const ev of evOut) {
    ev.bannerTime = +Math.max(ev.time, lastBanner + 2.4).toFixed(3);
    lastBanner = ev.bannerTime;
  }

  const props = {
    series: meta.series,
    // ON-SCREEN TEXT: yes  -> each scene's words appear in the header while the scene plays.
    // TEXT STYLE: hook -> large cream lines over the wheel, like a professional Reel; otherwise small text in the header.
    textStyle: /hook/i.test(meta['text style'] || meta['on-screen text'] || '') ? 'hook' : 'header',
    captions: /^(yes|true|on|hook)$/i.test(meta['on-screen text'] || '')
      ? scenes.map((sc, i) => ({text: sc.text, start: +Math.max(0, spans[i][0] - 0.4).toFixed(3)}))
      : [],
    outro: !/^(no|false|off)$/i.test(meta['closing card'] || ''),
    title: meta.title,
    subtitle: meta.subtitle || '',
    durationSeconds: +duration.toFixed(3),
    tz: meta.tz,
    planet: {key: meta.planet, name: P.name, glyph: P.glyph},
    frames,
    others,
    events: evOut,
    shadows: shadows.map((s) => ({low: +s.lowLon.toFixed(4), high: +s.highLon.toFixed(4)})),
    from: meta.from.getTime(),
    to: meta.to.getTime(),
    background: BACKGROUND.file,
  };
  fs.mkdirSync(OUT, {recursive: true});
  fs.writeFileSync(path.join(PUBLIC, 'transit.json'), JSON.stringify(props));

  /* ---------- cue sheet ---------- */
  const slug = slugify(meta.title);
  const L = [meta.title, meta.subtitle, ''];
  L.push(`ASTRONOMICAL FACTS (times in ${meta.tz}; Universal Time in brackets)`, '');
  if (!events.length) L.push('No stations, ingresses, shadow points or exact aspects fall inside these dates.');
  for (const ev of events) {
    L.push(`${df.format(ev.date)}, ${tf.format(ev.date)}  [${utcFmt.format(ev.date)} UT]`, `   ${ev.fact}`);
  }
  for (const sh of shadows) {
    L.push('', `Retrograde shadow zone: ${E.formatLon(sh.lowLon)} to ${E.formatLon(sh.highLon)}` +
      (sh.preShadowStart ? `; pre-shadow begins ${df.format(sh.preShadowStart)}` : '') +
      (sh.postShadowEnd ? `; post-shadow ends ${df.format(sh.postShadowEnd)}` : '') + '.');
  }
  L.push('', 'WHEN EACH EVENT APPEARS IN THE VIDEO', '');
  evOut.forEach((ev, i) => L.push(`${fmtClock(ev.time)}  ${ev.title}  (${events[i].fact})`));
  L.push('', suggested
    ? 'VOICEOVER CUE SHEET (suggested lines: the story file had no scenes, so these were written from the facts above)'
    : 'VOICEOVER CUE SHEET (read each scene\'s lines starting at its time)', '');
  scenes.forEach((sc, i) => L.push(`${fmtClock(Math.max(0, spans[i][0] - 0.4))}  ${sc.text}`, ''));
  const hasOutro = !/^(no|false|off)$/i.test(meta['closing card'] || '');
  L.push(hasOutro ? `Video length: ${fmtClock(duration + OUTRO_SECONDS)} (includes a ${OUTRO_SECONDS}-second closing card).` : `Video length: ${fmtClock(duration)}.`, '');
  L.push('HOW THE POSITIONS WERE CALCULATED', '',
    'Apparent geocentric longitudes on the tropical zodiac (true equinox of date), computed with',
    'astronomy-engine 2.1.19 by Don Cross (MIT license, https://github.com/cosinekitty/astronomy).',
    'Checked against NASA JPL Horizons (https://ssd.jpl.nasa.gov/horizons/): every planet agreed within',
    '18 arcseconds (less than a third of one arcminute) from 1990 to 2029; see validation/validation-report.txt.',
    'Degrees are printed the way ephemerides print them: whole degrees and minutes, not rounded up.',
    'On the wheel, angle shows zodiac longitude exactly; the path spirals inward as time passes so that',
    'retrograde loops stay visible instead of overlapping.', '',
    'IMAGE CREDIT (paste into your caption)', '', BACKGROUND.credit, '');
  const credits = path.join(OUT, `${slug}-credits-and-cues.txt`);
  fs.writeFileSync(credits, L.join('\n'));
  console.log(`     facts, credits and voiceover cues: ${credits}`);

  if (args.includes('--no-render')) return console.log('Skipping render (--no-render).');
  console.log('3/3  Rendering the video with Remotion (this takes a few minutes)');
  // Two frames at a time: more parallel tabs made Chrome drop parts of this layered wheel in testing.
  const concurrency = String(cfg.transit_concurrency || 2);
  const cmd = ['remotion', 'render', 'src/index.ts', 'TransitReel', `out/${slug}.mp4`, '--props=public/transit.json', `--concurrency=${concurrency}`];
  if (process.env.REMOTION_BROWSER) cmd.push(`--browser-executable=${process.env.REMOTION_BROWSER}`);
  const r = spawnSync('npx', cmd, {cwd: root, stdio: 'inherit', shell: process.platform === 'win32'});
  if (r.status !== 0) process.exit(r.status || 1);
  console.log(`\nDone. Your Reel is at: ${path.join(OUT, slug + '.mp4')}`);
}
