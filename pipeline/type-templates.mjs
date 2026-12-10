// The four Peacock Cabinet typography templates. A story file whose first lines include
//   TEMPLATE: Forbidden Vocabulary   (or Anatomy of a Thought, Literary Rebellion, Architecture of Language)
// becomes a silent typographic video, timed to your voiceover at a natural reading pace.
// See stories/TEMPLATE-*.txt for each template's fields.

import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';

const TEMPLATES = {
  'forbidden vocabulary': 'ForbiddenVocabulary',
  'anatomy of a thought': 'AnatomyOfAThought',
  'literary rebellion': 'LiteraryRebellion',
  'architecture of language': 'ArchitectureOfLanguage',
};
const OUTRO = 2.5;
const MIN_SCENE = 3.2;

const headerOf = (text) => text.replace(/\r\n/g, '\n').split(/^\s*---\s*$/m)[0];
const templateName = (text) => {
  const m = headerOf(text).match(/^\s*TEMPLATE\s*:\s*(.+)$/im);
  return m ? m[1].trim().toLowerCase().replace(/^\d+\.?\s*/, '') : '';
};

export function isTypeStory(text) {
  return Boolean(TEMPLATES[templateName(text)]);
}

function parse(file) {
  const text = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  const blocks = text.split(/^\s*---\s*$/m).map((b) => b.trim());
  const header = {};
  for (const line of blocks[0].split('\n')) {
    const i = line.indexOf(':');
    if (i > 0) header[line.slice(0, i).trim().toLowerCase()] = line.slice(i + 1).trim();
  }
  const scenes = [];
  for (const b of blocks.slice(1)) {
    const tags = {};
    for (const m of b.matchAll(/\[([a-z][a-z ]*?)\s*:\s*([^\]]*)\]/gi)) {
      const k = m[1].trim().toLowerCase();
      (tags[k] = tags[k] || []).push(m[2].trim());
    }
    const narration = b.replace(/\[[a-z][a-z ]*?\s*:[^\]]*\]/gi, '').replace(/\s+/g, ' ').trim();
    if (narration || Object.keys(tags).length) scenes.push({text: narration, tags});
  }
  if (!scenes.length) throw new Error('The story has no scenes. Separate scenes with a line containing only ---');
  return {header, scenes};
}

const fmt = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;
const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'reel';

export function makeTypeReel(storyFile, {root, cfg, args}) {
  const text = fs.readFileSync(path.resolve(storyFile), 'utf8');
  const comp = TEMPLATES[templateName(text)];
  const {header, scenes} = parse(path.resolve(storyFile));
  const wpmIdx = args.indexOf('--wpm');
  const wpm = wpmIdx >= 0 ? Number(args[wpmIdx + 1]) : cfg.words_per_minute || 150;

  // Each scene lasts as long as its voiceover line takes to read, with a minimum so the type can land.
  let t = 0;
  const timed = scenes.map((sc) => {
    const words = sc.text ? sc.text.split(' ').length : 0;
    const pauses = (sc.text.match(/[.!?]/g) || []).length * 0.35;
    const d = Math.max(MIN_SCENE, (words * 60) / wpm + pauses + 0.8);
    const out = {start: +t.toFixed(3), end: +(t + d).toFixed(3), text: sc.text, tags: sc.tags};
    t += d;
    return out;
  });
  const title = header.title || header.word || header.concept || header.by || header.author || 'Untitled';
  const props = {
    template: comp,
    brand: header.brand || 'Sapienne Seditiosa',
    series: header.series || '',
    issue: header.issue || '',
    title,
    cta: header.cta || 'Follow for more.',
    header,
    durationSeconds: +t.toFixed(3),
    scenes: timed,
  };
  const pub = path.join(root, 'public');
  const out = path.join(root, 'out');
  fs.mkdirSync(out, {recursive: true});
  fs.writeFileSync(path.join(pub, 'type.json'), JSON.stringify(props, null, 2));

  const slug = slugify(`${header.template || comp}-${title}`);
  const lines = [`${title} (${header.template})`, '', 'VOICEOVER CUE SHEET (read each line while its scene is on screen)', ''];
  timed.forEach((s, i) => lines.push(`${fmt(s.start)}  Scene ${i + 1}.  ${s.text || '(no voiceover)'}`, ''));
  lines.push(`Video length: ${fmt(t + OUTRO)} (includes a ${OUTRO}-second closing card).`);
  if (header.source) lines.push('', `SOURCE: ${header.source}`);
  const cues = path.join(out, `${slug}-cues.txt`);
  fs.writeFileSync(cues, lines.join('\n') + '\n');
  console.log(`1/2  ${comp}: ${timed.length} scenes, ${fmt(t)} long. Voiceover cues: ${cues}`);

  if (args.includes('--no-render')) return console.log('Skipping render (--no-render).');
  console.log('2/2  Rendering the video with Remotion (this takes a few minutes)');
  const cmd = ['remotion', 'render', 'src/index.ts', comp, `out/${slug}.mp4`, '--props=public/type.json'];
  cmd.push(`--concurrency=${cfg.type_concurrency || 1}`);
  if (process.env.REMOTION_BROWSER) cmd.push(`--browser-executable=${process.env.REMOTION_BROWSER}`);
  const r = spawnSync('npx', cmd, {cwd: root, stdio: 'inherit', shell: process.platform === 'win32'});
  if (r.status !== 0) process.exit(r.status || 1);
  console.log(`\nDone. Your Reel is at: ${path.join(out, slug + '.mp4')}`);
}
