// Victorian Reel generator: story file in, silent vertical MP4 out.
//
//   node pipeline/make-reel.mjs stories/vesalius.txt
//
// Works on Windows, macOS and Linux with only Node.js installed.
// 1. Reads the story file (title, subtitle, scenes).
// 2. Finds a public-domain / openly licensed archival image for each scene
//    (Wikimedia Commons, The Met Open Access, Library of Congress) and records credits.
// 3. Times each plate to a natural reading pace, so you can record your own voiceover.
// 4. Renders the video with Remotion and writes a credits + voiceover cue sheet.

import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';
import {isTransitStory, makeTransitReel} from './transit.mjs';
import {isTypeStory, makeTypeReel} from './type-templates.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC = path.join(ROOT, 'public');
const OUT = path.join(ROOT, 'out');
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV'];

const cfgPath = path.join(ROOT, 'config.json');
const cfg = fs.existsSync(cfgPath) ? JSON.parse(fs.readFileSync(cfgPath, 'utf8')) : {};
const CONTACT = (cfg.contact || '').trim();
// Wikimedia asks automated tools to identify themselves with a descriptive User-Agent.
const USER_AGENT = `VictorianReelGenerator/0.2 (personal video tool${CONTACT ? '; ' + CONTACT : ''})`;
const SOURCE_ORDER = cfg.sources || ['wikimedia', 'met', 'loc'];
const MIN_SIDE = 700;
const MAX_SIDE = 2000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ------------------------------------------------------------ story file */

function parseStory(file) {
  const text = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  const blocks = text.split(/^\s*---\s*$/m).map((b) => b.trim());
  const meta = {series: 'Curiosities of Science', issue: 'No. I', search: '', subtitle: ''};
  for (const line of blocks[0].split('\n')) {
    const i = line.indexOf(':');
    if (i > 0) meta[line.slice(0, i).trim().toLowerCase()] = line.slice(i + 1).trim();
  }
  if (!meta.title) throw new Error('The story file needs a TITLE: line at the top.');
  meta.scenes = [];
  for (const b of blocks.slice(1)) {
    const m = b.match(/\[search:\s*(.+?)\]/i);
    const im = b.match(/\[image:\s*(.+?)\]/i);
    const tx = b.match(/\[text:\s*(.+?)\]/i);
    const narration = b.replace(/\[(search|image|text):.*?\]/gi, '').replace(/\s+/g, ' ').trim();
    if (narration)
      meta.scenes.push({
        text: narration,
        search: m ? m[1].trim() : '',
        image: im ? im[1].trim() : '',
        onscreen: tx ? tx[1].trim() : '',
      });
  }
  if (!meta.scenes.length) throw new Error('The story file has no scenes. Separate scenes with a line containing only ---');
  return meta;
}

/* ------------------------------------------------------------ archives */

const RETRIES = Number(process.env.REEL_RETRIES || 4);

// Archives sometimes answer "too many requests" (429) or drop a connection; wait and retry.
async function fetchRetry(url, timeoutMs = 30000) {
  let last;
  for (let attempt = 0; attempt <= RETRIES; attempt++) {
    try {
      const res = await fetch(url, {headers: {'User-Agent': USER_AGENT}, signal: AbortSignal.timeout(timeoutMs)});
      if (res.ok) return res;
      last = new Error(`HTTP ${res.status}`);
      if (!(res.status === 429 || res.status >= 500)) throw last;
      const ra = Number(res.headers.get('retry-after'));
      await sleep(Math.min(60, ra || 6 * (attempt + 1)) * 1000);
    } catch (e) {
      if (String(e.message).startsWith('HTTP 4') && !String(e.message).includes('429')) throw e;
      last = e;
      await sleep(6000 * (attempt + 1));
    }
  }
  throw last;
}

async function getJson(url, timeoutMs = 30000) {
  return (await fetchRetry(url, timeoutMs)).json();
}

const stripHtml = (s) =>
  (s || '')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .trim();

const OK_LICENSE = /^(public domain|pd|cc0|cc[- ]by(-sa)?[- ]?\d|cc[- ]by(-sa)?$|no restrictions)/i;
const BAD_LICENSE = /(nc|nd|noncommercial|noderiv|fair use|copyrighted)/i;

async function searchWikimedia(query) {
  const params = new URLSearchParams({
    action: 'query',
    format: 'json',
    generator: 'search',
    gsrsearch: `${query} filetype:bitmap`,
    gsrnamespace: '6',
    gsrlimit: '20',
    prop: 'imageinfo',
    iiprop: 'url|size|mime|extmetadata',
    iiurlwidth: String(MAX_SIDE),
  });
  return wikimediaPages(await getJson(`https://commons.wikimedia.org/w/api.php?${params}`));
}

// A specific Commons file named in the story with [image: File:Name.jpg]. Its license is still checked.
async function wikimediaFile(title) {
  const params = new URLSearchParams({
    action: 'query',
    format: 'json',
    titles: title.startsWith('File:') ? title : `File:${title}`,
    prop: 'imageinfo',
    iiprop: 'url|size|mime|extmetadata',
    iiurlwidth: String(MAX_SIDE),
  });
  return wikimediaPages(await getJson(`https://commons.wikimedia.org/w/api.php?${params}`));
}

function wikimediaPages(data) {
  const pages = Object.values(data?.query?.pages || {}).sort((a, b) => (a.index || 0) - (b.index || 0));
  const out = [];
  for (const p of pages) {
    const ii = (p.imageinfo || [{}])[0];
    if (!['image/jpeg', 'image/png', 'image/tiff'].includes(ii.mime)) continue;
    const meta = ii.extmetadata || {};
    const lic = stripHtml(meta.LicenseShortName?.value);
    if (!lic || BAD_LICENSE.test(lic) || !OK_LICENSE.test(lic)) continue;
    out.push({
      id: `wikimedia:${p.pageid}`,
      source: 'Wikimedia Commons',
      title: stripHtml(meta.ObjectName?.value) || p.title.replace('File:', '').replace(/\.[^.]+$/, ''),
      creator: stripHtml(meta.Artist?.value).slice(0, 120),
      date: stripHtml(meta.DateTimeOriginal?.value).slice(0, 40),
      license: lic,
      page: ii.descriptionurl || '',
      url: ii.thumburl || ii.url,
      width: ii.width || 0,
      height: ii.height || 0,
    });
  }
  return out;
}

async function searchMet(query) {
  const q = new URLSearchParams({q: query, hasImages: 'true', limit: '25'});
  const ids = (await getJson(`https://collectionapi.metmuseum.org/public/collection/v1.1/search?${q}`)).objectIDs || [];
  const out = [];
  for (const id of ids.slice(0, 25)) {
    let d;
    try {
      d = await getJson(`https://collectionapi.metmuseum.org/public/collection/v1/objects/${id}`);
    } catch {
      continue;
    }
    if (!d.isPublicDomain || !d.primaryImage) continue;
    out.push({
      id: `met:${id}`,
      source: 'The Metropolitan Museum of Art',
      title: d.title || 'Untitled',
      creator: d.artistDisplayName || '',
      date: d.objectDate || '',
      license: 'Public domain (CC0, Met Open Access)',
      page: d.objectURL || '',
      url: d.primaryImage,
      width: 0,
      height: 0,
    });
    if (out.length >= 8) break;
  }
  return out;
}

async function searchLoc(query) {
  const q = new URLSearchParams({q: query, fo: 'json', c: '25'});
  const data = await getJson(`https://www.loc.gov/pictures/search/?${q}`, 45000);
  const out = [];
  for (const r of data.results || []) {
    const full = r.image?.full || '';
    const item = r.links?.item;
    if (!full.includes('tile.loc.gov') || !item) continue;
    let it;
    try {
      it = (await getJson(item.replace(/\/$/, '') + '/?fo=json', 45000)).item || {};
    } catch {
      continue;
    }
    if (!(it.rights_information || '').toLowerCase().includes('no known restrictions')) continue;
    const c0 = (it.creators || [])[0];
    out.push({
      id: `loc:${it.id || item}`,
      source: 'Library of Congress',
      title: r.title || 'Untitled',
      creator: c0 && typeof c0 === 'object' ? c0.title || '' : '',
      date: it.date || it.created_published_date || '',
      license: 'No known restrictions on publication (Library of Congress)',
      page: item,
      url: full.replace(/r\.jpg$/, 'v.jpg'),
      fallback: full,
      width: 0,
      height: 0,
    });
    if (out.length >= 6) break;
  }
  return out;
}

const SEARCHERS = {wikimedia: searchWikimedia, met: searchMet, loc: searchLoc};
const STOP = new Set(['the', 'and', 'for', 'with', 'from', 'of', 'a', 'an', 'in', 'on', 'to']);
// Accents are dropped so "Inés" matches "Ines".
const words = (t) =>
  new Set((t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().match(/[a-z]+/g) || []).filter((w) => w.length > 2 && !STOP.has(w)));

let ARCHIVE_GRADE = false;

async function download(c, dir, name) {
  for (const url of [c.url, c.fallback].filter(Boolean)) {
    try {
      const res = await fetchRetry(url, 90000);
      const buf = Buffer.from(await res.arrayBuffer());
      const img = sharp(buf, {limitInputPixels: false}).rotate();
      const m = await img.metadata();
      if (Math.min(m.width, m.height) < MIN_SIDE * 0.7) continue;
      const file = `${name}.jpg`;
      let pipe = img
        .resize({width: MAX_SIDE, height: MAX_SIDE, fit: 'inside', withoutEnlargement: true})
        .flatten({background: '#ffffff'});
      // The look is baked into the file. Doing it with live CSS filters and
      // blend modes made Chrome drop or mis-draw single frames during crossfades.
      if (ARCHIVE_GRADE) {
        // Archive look: warm black-and-cream with deep blacks, so the red accents pop.
        // Tinted toward Vellum (#F0E8D8), the brand's paper colour.
        pipe = pipe.normalise({lower: 2, upper: 98}).modulate({saturation: 0.25}).linear(1.22, -26).tint({r: 240, g: 232, b: 216});
      } else {
        // Victorian look: sepia "printed plate".
        pipe = pipe.modulate({brightness: 0.97, saturation: 0.55}).tint({r: 150, g: 118, b: 78}).linear(0.92, 14);
      }
      const info = await pipe.jpeg({quality: 90}).toFile(path.join(dir, file));
      const focus = ARCHIVE_GRADE ? await findFocus(path.join(dir, file)) : null;
      return {...c, file, width: info.width, height: info.height, focus};
    } catch {
      // try the next URL or candidate
    }
  }
  return null;
}

// The busiest area of fine detail (a face, a figure, an inscription), as fractions of width and height.
// The archive look zooms into it and circles it in red ink.
async function findFocus(file) {
  try {
    const N = 64;
    const {data, info} = await sharp(file).greyscale().resize(N, N, {fit: 'fill'}).raw().toBuffer({resolveWithObject: true});
    const w = info.width;
    const at = (x, y) => data[y * w + x];
    const edge = new Float64Array(N * N);
    for (let y = 1; y < N - 1; y++)
      for (let x = 1; x < N - 1; x++)
        edge[y * N + x] = Math.abs(4 * at(x, y) - at(x - 1, y) - at(x + 1, y) - at(x, y - 1) - at(x, y + 1));
    const win = 16;
    let best = {s: -1, x: 0.5, y: 0.5};
    for (let y = 8; y + win <= N - 8; y += 2)
      for (let x = 8; x + win <= N - 8; x += 2) {
        let s = 0;
        for (let j = 0; j < win; j++) for (let i = 0; i < win; i++) s += edge[(y + j) * N + x + i];
        // Prefer the middle of the picture slightly; edges of prints are often borders and lettering.
        const cx = (x + win / 2) / N, cy = (y + win / 2) / N;
        s *= 1 - 0.6 * Math.hypot(cx - 0.5, cy - 0.45);
        if (s > best.s) best = {s, x: cx, y: cy};
      }
    return {x: +best.x.toFixed(3), y: +best.y.toFixed(3)};
  } catch {
    return {x: 0.5, y: 0.45};
  }
}

const titleKey = (c) => 'title:' + c.title.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

async function findImage(queries, used, dir, name) {
  return (await findImages(queries, used, dir, name, 1))[0] || null;
}

// Up to `count` different on-topic pictures, searching each archive only once.
async function findImages(queries, used, dir, name, count) {
  const found = [];
  const fileName = () => (count > 1 ? `${name}_${found.length}` : name);
  const leftovers = [];
  for (const [qi, q] of queries.entries()) {
    const isLast = qi === queries.length - 1;
    let cands = [];
    for (const src of SOURCE_ORDER) {
      try {
        cands = cands.concat(await SEARCHERS[src](q));
      } catch (e) {
        console.log(`     (${src} search failed for "${q}": ${String(e.message).slice(0, 80)})`);
      }
      await sleep(300);
    }
    const qw = words(q);
    const scored = cands
      .filter((c) => !used.has(c.id) && !(c.width && c.height && Math.min(c.width, c.height) < MIN_SIDE))
      .filter((c) => !used.has(titleKey(c)))
      .map((c) => {
        const tw = words(c.title);
        const score = [...tw].filter((w) => qw.has(w)).length;
        // A short title fully made of search words ("Cicero") counts as a full match.
        return {c, score: score && score === tw.size ? Math.max(score, 2) : score};
      })
      .sort((a, b) => b.score - a.score);
    // The archive look wants on-topic pictures: at least two words of the search must be in the title.
    const need = ARCHIVE_GRADE ? Math.min(2, qw.size) : 1;
    for (const {c, score} of scored) {
      if (score < need) {
        // Unrelated-looking results are only a last resort, and only for the Victorian look.
        // The archive look reuses an earlier picture instead (see main), so nothing off-topic appears.
        if (isLast && !ARCHIVE_GRADE) leftovers.push(c);
        continue;
      }
      if (used.has(c.id) || used.has(titleKey(c))) continue;
      const got = await download(c, dir, fileName());
      if (got) {
        used.add(c.id);
        // Museums often hold several prints of the same picture; never show two of them.
        used.add(titleKey(c));
        found.push(got);
        if (found.length >= count) return found;
      }
    }
  }
  for (const c of leftovers) {
    if (found.length || used.has(c.id)) continue;
    const got = await download(c, dir, fileName());
    if (got) {
      used.add(c.id);
      found.push(got);
    }
  }
  return found;
}

function shortCaption(p) {
  let title = p.title.replace(/\s+/g, ' ').trim();
  if (title.length > 70) title = title.slice(0, 67).replace(/\s+\S*$/, '') + '…';
  const date = (p.date || '').replace(/\s+/g, ' ').trim();
  return `${title}${date && date.length < 30 ? ', ' + date : ''}. ${p.source}.`;
}

/* ------------------------------------------------------------ timing */

function pacedTiming(scenes, wpm) {
  const perWord = 60 / wpm;
  let t = 0.4;
  const spans = [];
  const timed = [];
  for (const sc of scenes) {
    const start = t;
    for (const tok of sc.text.split(' ')) {
      const d = perWord * (1 + 0.04 * Math.max(0, tok.length - 6));
      timed.push({text: tok, start: +t.toFixed(3), end: +(t + d).toFixed(3)});
      t += d;
      if (/[.!?]$/.test(tok)) t += 0.35;
      else if (/[,;:]$/.test(tok)) t += 0.15;
    }
    spans.push([start, t]);
    t += 0.6;
  }
  return {spans, timed};
}

const fmt = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;
const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'reel';

/* ------------------------------------------------------------ main */

async function main() {
  const args = process.argv.slice(2);
  const storyFile = args.find((a) => !a.startsWith('--'));
  if (!storyFile) {
    console.log('Usage: make-reel stories\\your-story.txt   [--captions] [--wpm 140] [--no-render]');
    process.exit(1);
  }
  const flag = (n) => args.includes(n);
  const wpmIdx = args.indexOf('--wpm');
  const wpm = wpmIdx >= 0 ? Number(args[wpmIdx + 1]) : cfg.words_per_minute || 150;
  const useCaptions = flag('--captions') || cfg.captions === true;

  // Story files with a PLANET: line use the planetary transit template.
  if (isTransitStory(fs.readFileSync(path.resolve(storyFile), 'utf8'))) {
    return makeTransitReel(storyFile, {root: ROOT, cfg, args});
  }

  // Story files with a TEMPLATE: line use one of the four Peacock Cabinet typography templates.
  if (isTypeStory(fs.readFileSync(path.resolve(storyFile), 'utf8'))) {
    return makeTypeReel(storyFile, {root: ROOT, cfg, args});
  }

  const story = parseStory(path.resolve(storyFile));
  const archive = /^archive/i.test(story.style || '');
  ARCHIVE_GRADE = archive;
  const slug = slugify(story.title);
  const assetDir = path.join(PUBLIC, 'reel');
  fs.rmSync(assetDir, {recursive: true, force: true});
  fs.mkdirSync(assetDir, {recursive: true});
  fs.mkdirSync(OUT, {recursive: true});

  // Timing first: the archive look gives each ~3-second shot its own picture.
  const {spans, timed} = pacedTiming(story.scenes, wpm);
  console.log('1/3  Finding archival images');
  const used = new Set();
  const picks = []; // one list of pictures per scene
  for (const [i, sc] of story.scenes.entries()) {
    const name = `plate_${String(i).padStart(2, '0')}`;
    const dur = (i + 1 < spans.length ? spans[i + 1][0] : spans[i][1] + 0.6) - spans[i][0];
    const want = archive ? Math.max(1, Math.min(4, Math.round(dur / 3))) : 1;
    const got = [];
    if (sc.image) {
      try {
        const [c] = await wikimediaFile(sc.image);
        const d = c ? await download(c, assetDir, `${name}_pin`) : null;
        if (d) {
          used.add(d.id);
          got.push(d);
        } else console.log(`     ("${sc.image}" was not found or its license is not reusable; searching instead)`);
      } catch (e) {
        console.log(`     (could not fetch "${sc.image}": ${String(e.message).slice(0, 80)})`);
      }
    }
    const queries = [sc.search, story.search].filter(Boolean);
    if (got.length < want) got.push(...(await findImages(queries, used, assetDir, name, want - got.length)));
    if (!got.length && archive) {
      // Borrow a picture from an earlier scene, but never the one just before, so no picture repeats back to back.
      const earlier = picks.slice(0, Math.max(0, i - 1)).flat();
      if (earlier.length) {
        got.push(earlier[i % earlier.length]);
        console.log(`  scene ${i + 1}: nothing on-topic found, borrowing an earlier picture (try a different [search: ...])`);
        picks.push(got);
        continue;
      }
    }
    if (got.length) for (const g of got) console.log(`  scene ${i + 1}: ${g.title.slice(0, 70)}  [${g.source}, ${g.license}]`);
    else console.log(`  scene ${i + 1}: no image found, the plate will stay blank`);
    picks.push(got);
  }

  console.log(`2/3  Timing each plate to a reading pace of ${wpm} words per minute`);
  const total = spans[spans.length - 1][1] + 0.6;
  const scenes = story.scenes.map((sc, i) => {
    const p = picks[i][0];
    return {
      start: i === 0 ? 0 : +(spans[i][0] - 0.2).toFixed(3),
      end: i === spans.length - 1 ? +total.toFixed(3) : +(spans[i + 1][0] - 0.2).toFixed(3),
      image: p ? `reel/${p.file}` : null,
      width: p ? p.width : 0,
      height: p ? p.height : 0,
      figure: `Fig. ${ROMAN[i % ROMAN.length]}.`,
      caption: p ? shortCaption(p) : '',
      credit: p ? `${p.source} · ${p.license}` : '',
      text: sc.onscreen || '',
      focus: p && p.focus ? p.focus : {x: 0.5, y: 0.45},
      shots: picks[i].map((q) => ({
        image: `reel/${q.file}`,
        width: q.width,
        height: q.height,
        focus: q.focus || {x: 0.5, y: 0.45},
      })),
    };
  });
  const sources = [...new Set(picks.flat().map((p) => p.source))].sort();
  const props = {
    series: story.series,
    issue: story.issue,
    title: story.title,
    subtitle: story.subtitle || '',
    audio: null,
    durationSeconds: +total.toFixed(3),
    scenes,
    words: useCaptions ? timed : [],
    sources: sources.length ? sources : ['public archives'],
    brand: story.brand || '',
    tags: story.tags || '',
    cta: story.cta || '',
    talkingHead: /^(yes|y|true|on)$/i.test(story['talking head'] || ''),
  };
  fs.writeFileSync(path.join(PUBLIC, 'reel.json'), JSON.stringify(props, null, 2));

  const lines = [story.title, '', 'IMAGE CREDITS (paste into your Instagram caption or keep for your records)', ''];
  const credited = new Set();
  picks.forEach((list, i) => list.forEach((p, k) => {
    if (credited.has(p.id)) return;
    credited.add(p.id);
    lines.push(
      `Fig. ${ROMAN[i % ROMAN.length]}${list.length > 1 ? String.fromCharCode(97 + k) : ''}. ${p.title}${p.creator ? ', ' + p.creator : ''}${p.date ? ', ' + p.date : ''}. ` +
        `${p.source}. License: ${p.license}. ${p.page}`,
    );
  }));
  lines.push('', 'VOICEOVER CUE SHEET (when each plate appears; read its lines while it is on screen)', '');
  story.scenes.forEach((sc, i) => {
    lines.push(`${fmt(scenes[i].start)}  Fig. ${ROMAN[i % ROMAN.length]}.  ${sc.text}`);
    if (sc.onscreen) lines.push(`        (on screen: ${sc.onscreen.replace(/\*/g, '')})`);
    lines.push('');
  });
  lines.push(`Video length: ${fmt(total + 2.5)} (includes a 2.5-second closing card).`);
  const credits = path.join(OUT, `${slug}-credits-and-cues.txt`);
  fs.writeFileSync(credits, lines.join('\n') + '\n');
  console.log(`     credits and voiceover cues: ${credits}`);

  if (flag('--no-render')) return console.log('Skipping render (--no-render).');

  console.log('3/3  Rendering the video with Remotion (this takes a few minutes)');
  const outFile = path.join(OUT, `${slug}.mp4`);
  const comp = archive ? 'ArchiveReel' : 'VictorianReel';
  const cmd = ['remotion', 'render', 'src/index.ts', comp, `out/${slug}.mp4`, '--props=public/reel.json'];
  // One browser tab at a time for the archive look: with several, Chrome sometimes drew a tiled frame.
  if (archive) cmd.push(`--concurrency=${cfg.archive_concurrency || 1}`);
  if (process.env.REMOTION_BROWSER) cmd.push(`--browser-executable=${process.env.REMOTION_BROWSER}`);
  const r = spawnSync('npx', cmd, {cwd: ROOT, stdio: 'inherit', shell: process.platform === 'win32'});
  if (r.status !== 0) process.exit(r.status || 1);
  console.log(`\nDone. Your Reel is at: ${outFile}`);
}

main().catch((e) => {
  console.error('\nSomething went wrong: ' + e.message);
  process.exit(1);
});
