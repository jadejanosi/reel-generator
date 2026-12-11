// Background Studio: a small local web app for the Jade in Retrograde talking-head backgrounds.
// Runs on this computer only (http://localhost:3210). No accounts, no paid services, no extra packages.
// It serves the app, saves uploaded footage into public/speaker, keeps your presets in stories/presets
// (so updates never overwrite them) and runs Remotion to render videos and stills into the out folder.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.STUDIO_PORT || 3210);
const PUBLIC = path.join(ROOT, 'public');
const SPEAKER = path.join(PUBLIC, 'speaker');
const PRESETS = path.join(ROOT, 'stories', 'presets');
const OUT = path.join(ROOT, 'out');
for (const d of [SPEAKER, PRESETS, OUT]) fs.mkdirSync(d, {recursive: true});

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.css': 'text/css',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.mp4': 'video/mp4', '.webm': 'video/webm',
  '.mov': 'video/quicktime', '.m4v': 'video/mp4', '.srt': 'text/plain', '.woff2': 'font/woff2',
};
const safeName = (n) => String(n || 'file').replace(/[^\w.\-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80) || 'file';
const slug = (n) => safeName(n).toLowerCase().replace(/\.+/g, '-');
const send = (res, code, body, type = 'application/json') => {
  res.writeHead(code, {'Content-Type': type, 'Cache-Control': 'no-store'});
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
};
const readBody = (req) => new Promise((resolve, reject) => {
  const chunks = [];
  req.on('data', (c) => chunks.push(c));
  req.on('end', () => resolve(Buffer.concat(chunks)));
  req.on('error', reject);
});

// Serve a file, with byte ranges so videos can be scrubbed in the preview.
const serveFile = (req, res, file) => {
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) return send(res, 404, {error: 'not found'});
  const size = fs.statSync(file).size;
  const type = TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream';
  const range = req.headers.range && /bytes=(\d*)-(\d*)/.exec(req.headers.range);
  if (range) {
    const start = range[1] ? Number(range[1]) : 0;
    const end = range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
    res.writeHead(206, {'Content-Type': type, 'Content-Range': `bytes ${start}-${end}/${size}`, 'Accept-Ranges': 'bytes', 'Content-Length': end - start + 1});
    return fs.createReadStream(file, {start, end}).pipe(res);
  }
  res.writeHead(200, {'Content-Type': type, 'Content-Length': size, 'Accept-Ranges': 'bytes'});
  fs.createReadStream(file).pipe(res);
};
const inside = (base, rel) => {
  const f = path.resolve(base, '.' + path.sep + decodeURIComponent(rel));
  return f.startsWith(base + path.sep) ? f : null;
};

/* ---------------- Render jobs ---------------- */

const jobs = new Map();
let queue = Promise.resolve();
const stamp = () => new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '');

const KINDS = {
  video: {ext: 'mp4', label: 'finished video', props: (p) => ({...p, exportMode: 'full', showGuides: false})},
  background: {ext: 'mp4', label: 'background only', props: (p) => ({...p, exportMode: 'background', showGuides: false})},
  overlay: {ext: 'mov', label: 'transparent overlay', props: (p) => ({...p, exportMode: 'overlay', showGuides: false})},
  still: {ext: 'png', label: 'still background', props: (p) => ({...p, exportMode: 'background', showGuides: false})},
  thumbnail: {ext: 'jpg', label: 'thumbnail', props: (p) => ({...p, showGuides: false})},
};

const startJob = (kind, props, name) => {
  const k = KINDS[kind];
  if (!k) throw new Error(`unknown kind ${kind}`);
  const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const base = `${slug(name || props.template || 'background')}-${kind}-${stamp()}`;
  const outRel = path.join('out', `${base}.${k.ext}`);
  const propsRel = path.join('out', `.props-${id}.json`);
  fs.writeFileSync(path.join(ROOT, propsRel), JSON.stringify(k.props(props)));
  const job = {id, kind, label: k.label, status: 'queued', progress: 0, out: outRel, log: ''};
  jobs.set(id, job);
  const fps = 30;
  // A still is taken after the drawings have finished and before the closing call to action.
  const total = Math.round((props.durationSeconds || 30) * fps);
  const stillFrame = Math.max(0, Math.min(total - 1, Math.round(6 * fps), total - Math.round(3.6 * fps)));
  const args = kind === 'still' || kind === 'thumbnail'
    ? ['remotion', 'still', 'src/index.ts', 'HerbariumTalkingHead', outRel, `--props=${propsRel}`, `--frame=${stillFrame}`]
    : ['remotion', 'render', 'src/index.ts', 'HerbariumTalkingHead', outRel, `--props=${propsRel}`, '--concurrency=1'];
  if (kind === 'video' || kind === 'background') args.push('--codec=h264');
  if (kind === 'overlay') args.push('--codec=prores', '--prores-profile=4444', '--pixel-format=yuva444p10le', '--image-format=png');
  if (kind === 'thumbnail') args.push('--scale=0.3', '--image-format=jpeg');
  if (process.env.REMOTION_BROWSER) args.push(`--browser-executable=${process.env.REMOTION_BROWSER}`);
  queue = queue.then(() => new Promise((resolve) => {
    job.status = 'rendering';
    const child = spawn(process.platform === 'win32' ? 'npx.cmd' : 'npx', args, {cwd: ROOT, shell: process.platform === 'win32'});
    const onData = (d) => {
      const s = d.toString();
      job.log = (job.log + s).slice(-4000);
      const m = [...s.matchAll(/(Rendered|Encoded)\s+(\d+)\s*\/\s*(\d+)/g)].pop();
      if (m) job.progress = Math.max(job.progress, (m[1] === 'Encoded' ? 0.5 : 0) + (Number(m[2]) / Number(m[3])) * (m[1] === 'Encoded' ? 0.5 : 0.5));
    };
    child.stdout.on('data', onData);
    child.stderr.on('data', onData);
    child.on('close', (code) => {
      job.status = code === 0 && fs.existsSync(path.join(ROOT, outRel)) ? 'done' : 'failed';
      job.progress = job.status === 'done' ? 1 : job.progress;
      fs.rmSync(path.join(ROOT, propsRel), {force: true});
      console.log(`${job.status === 'done' ? 'Finished' : 'FAILED'}: ${job.label} -> ${outRel}`);
      resolve();
    });
  }));
  return job;
};

const openFolder = (dir) => {
  const cmd = process.platform === 'win32' ? 'explorer' : process.platform === 'darwin' ? 'open' : 'xdg-open';
  spawn(cmd, [dir], {detached: true, stdio: 'ignore'}).unref();
};

/* ---------------- HTTP ---------------- */

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://localhost:${PORT}`);
    const p = url.pathname;
    if (req.method === 'GET' && (p === '/' || p === '/index.html')) return serveFile(req, res, path.join(ROOT, 'studio', 'index.html'));
    if (req.method === 'GET' && p === '/app.js') return serveFile(req, res, path.join(ROOT, 'studio', 'dist', 'app.js'));
    if (req.method === 'GET' && p.startsWith('/thumbs/')) {
      const f = inside(path.join(ROOT, 'studio', 'thumbs'), p.slice(8));
      return f ? serveFile(req, res, f) : send(res, 403, {error: 'no'});
    }
    if (req.method === 'GET' && p.startsWith('/public/')) {
      const f = inside(PUBLIC, p.slice(8));
      return f ? serveFile(req, res, f) : send(res, 403, {error: 'no'});
    }
    if (req.method === 'GET' && p.startsWith('/out/')) {
      const f = inside(OUT, p.slice(5));
      return f ? serveFile(req, res, f) : send(res, 403, {error: 'no'});
    }
    if (req.method === 'POST' && p === '/api/upload') {
      const name = safeName(url.searchParams.get('name'));
      const body = await readBody(req);
      fs.writeFileSync(path.join(SPEAKER, name), body);
      return send(res, 200, {src: `speaker/${name}`});
    }
    if (req.method === 'GET' && p === '/api/footage') {
      return send(res, 200, fs.readdirSync(SPEAKER).filter((f) => /\.(mp4|webm|mov|m4v)$/i.test(f)).map((f) => `speaker/${f}`));
    }
    if (req.method === 'GET' && p === '/api/presets') {
      const list = fs.readdirSync(PRESETS).filter((f) => f.endsWith('.json')).map((f) => {
        try { return JSON.parse(fs.readFileSync(path.join(PRESETS, f), 'utf8')); } catch { return null; }
      }).filter(Boolean);
      return send(res, 200, list);
    }
    if (req.method === 'POST' && p === '/api/presets') {
      const {name, props} = JSON.parse((await readBody(req)).toString() || '{}');
      if (!name) return send(res, 400, {error: 'Give the preset a name.'});
      const file = path.join(PRESETS, `${slug(name)}.json`);
      fs.writeFileSync(file, JSON.stringify({id: slug(name), name, props}, null, 2));
      return send(res, 200, {ok: true});
    }
    if (req.method === 'POST' && p === '/api/render') {
      const {kind, props, name} = JSON.parse((await readBody(req)).toString() || '{}');
      return send(res, 200, startJob(kind, props, name));
    }
    if (req.method === 'GET' && p === '/api/jobs') return send(res, 200, [...jobs.values()].reverse());
    if (req.method === 'POST' && p === '/api/open') {
      openFolder(OUT);
      return send(res, 200, {ok: true});
    }
    send(res, 404, {error: 'not found'});
  } catch (e) {
    send(res, 500, {error: String(e && e.message || e)});
  }
});

server.listen(PORT, '127.0.0.1', () => {
  const link = `http://localhost:${PORT}`;
  console.log(`\nBackground Studio is running: ${link}`);
  console.log('Keep this window open while you work. Close it to stop the studio.\n');
  if (!process.env.STUDIO_NO_BROWSER) {
    const cmd = process.platform === 'win32' ? 'cmd' : process.platform === 'darwin' ? 'open' : 'xdg-open';
    const args = process.platform === 'win32' ? ['/c', 'start', '', link] : [link];
    try { spawn(cmd, args, {detached: true, stdio: 'ignore'}).unref(); } catch { /* open it by hand */ }
  }
});
