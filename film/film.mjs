// npm run film -- <film> stills [seconds ...]   a contact sheet, to check the pictures
// npm run film -- <film> cover [seconds]        one sharp frame
// npm run film -- <film> sound                  voice + music + effects
// npm run film -- <film> make                   the finished video
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { delimiter, dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const [name, task = 'stills', ...rest] = process.argv.slice(2);
const films = readdirSync(join(here, 'films'));
const stop = (message) => {
  console.error(message);
  process.exit(1);
};
if (!films.includes(name)) stop(`usage: npm run film -- <film> stills|cover|sound|make\nfilms: ${films.join(', ')}`);
if (!['stills', 'cover', 'sound', 'make'].includes(task)) stop(`unknown task "${task}": use stills, cover, sound or make`);

const film = join(here, 'films', name);
const out = join(here, 'build', name);
const FFMPEG = process.env.FFMPEG || 'ffmpeg';
const PYTHON = process.env.PYTHON || 'python3';
const FPS = 30;

if (!existsSync(join(out, 'timing.json')) || !existsSync(join(out, 'story.wav')))
  stop(
    `First make the voice, from the main folder:\n  storyvoice film/films/${name}/story.txt --voice my-voice.m4a --i-have-permission --out film/build/${name}`,
  );
if (spawnSync(FFMPEG, ['-version']).error) stop('ffmpeg is missing. Install it with: brew install ffmpeg');

const ffmpeg = (...args) => execFileSync(FFMPEG, ['-y', '-v', 'error', ...args], { stdio: 'inherit' });

async function bundle() {
  const captions = join(film, 'captions.js');
  const paths = {
    'current-film': join(film, 'scenes.js'),
    'current-timing': join(out, 'timing.json'),
    'current-captions': existsSync(captions) ? captions : join(here, 'engine', 'auto.js'),
  };
  await build({
    entryPoints: [join(here, 'engine', 'main.js')],
    bundle: true,
    minify: true,
    outfile: join(out, 'film.js'),
    logLevel: 'error',
    alias: paths,
  });
  writeFileSync(
    join(out, 'film.html'),
    '<!doctype html><meta charset="utf-8"><style>html,body{margin:0;background:#000}canvas{display:block}</style><canvas id="c" width="1080" height="1920"></canvas><script src="film.js"></script>',
  );
}

async function open() {
  const args = process.platform === 'darwin' ? ['--use-angle=metal', '--enable-gpu'] : ['--enable-gpu'];
  const browser = await chromium.launch({ args });
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && console.error(m.text().slice(0, 400)));
  await page.goto(pathToFileURL(join(out, 'film.html')).href);
  try {
    await page.waitForFunction('window.READY', null, { timeout: 30000 });
  } catch {
    await browser.close();
    stop(`The film did not start: ${errors.join('; ') || 'no reason given'}`);
  }
  return { browser, page };
}

const frame = async (page, t, samples = 24, type = 'image/jpeg', quality = 0.96) => {
  const url = await page.evaluate(
    ([t, samples, type, quality]) => {
      window.render(t, samples);
      return document.getElementById('c').toDataURL(type, quality);
    },
    [t, samples, type, quality],
  );
  return Buffer.from(url.split(',')[1], 'base64');
};

async function stills(times) {
  const { browser, page } = await open();
  if (!times.length) {
    const s = await page.evaluate(() => [...SHOTS, END]);
    times = s.slice(0, -1).map((v, i) => v + (s[i + 1] - v) * 0.6);
  }
  const folder = join(out, 'stills');
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
  for (const [i, t] of times.entries()) writeFileSync(join(folder, `${String(i).padStart(3, '0')}.jpg`), await frame(page, t));
  await browser.close();
  const across = Math.min(6, times.length);
  const grid = `scale=${times.length < 4 ? 540 : 330}:-1,tile=${across}x${Math.ceil(times.length / across)}:padding=6`;
  ffmpeg('-i', join(folder, '%03d.jpg'), '-vf', grid, '-frames:v', '1', '-update', '1', join(out, 'stills.jpg'));
  console.log(`${times.length} frames at ${times.map((t) => t.toFixed(2)).join(' ')}\n${join(out, 'stills.jpg')}`);
}

async function cover(t = 1.2) {
  const { browser, page } = await open();
  writeFileSync(join(out, 'cover.png'), await frame(page, +t, 64, 'image/png'));
  await browser.close();
  console.log(join(out, 'cover.png'));
}

function sound() {
  const PYTHONPATH = [join(here, 'engine'), process.env.PYTHONPATH].filter(Boolean).join(delimiter);
  const env = { ...process.env, FILM_BUILD: out, PYTHONPATH, PYTHONDONTWRITEBYTECODE: '1' };
  const run = spawnSync(PYTHON, [join(film, 'sound.py')], { env, stdio: 'inherit' });
  if (run.status !== 0) stop('The sound failed. Is the StoryVoice Python environment active?');
  console.log(join(out, 'mix.wav'));
}

async function part(k, n) {
  const { browser, page } = await open();
  const total = Math.round((await page.evaluate(() => END)) * FPS);
  const from = Math.round((total * k) / n);
  const to = Math.round((total * (k + 1)) / n);
  const file = join(out, `part${k}.mp4`);
  const bt709 = ['-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv'];
  const input = ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', `${FPS}`, '-c:v', 'mjpeg', '-i', '-'];
  const code = ['-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-threads', '3'];
  const convert = 'scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p';
  const encoder = spawn(FFMPEG, [...input, '-vf', convert, ...code, ...bt709, file], { stdio: ['pipe', 'inherit', 'inherit'] });
  const closed = once(encoder, 'close');
  for (let i = from; i < to; i++) {
    if (!encoder.stdin.write(await frame(page, i / FPS))) await once(encoder.stdin, 'drain');
    if (k === 0 && (i - from) % 60 === 59) console.log(`about ${Math.round(((i - from) / (to - from)) * 100)}%`);
  }
  encoder.stdin.end();
  if ((await closed)[0] !== 0) stop(`part ${k} failed`);
  await browser.close();
  return file;
}

function join_(parts) {
  const list = join(out, 'parts.txt');
  writeFileSync(list, parts.map((p) => `file '${p.replaceAll("'", "'\\''")}'\n`).join(''));
  const target = 'loudnorm=I=-15:TP=-1.5:LRA=11';
  const mix = join(out, 'mix.wav');
  const heard = spawnSync(FFMPEG, ['-hide_banner', '-nostats', '-i', mix, '-af', `${target}:print_format=json`, '-f', 'null', '-'], {
    encoding: 'utf8',
  }).stderr;
  const m = JSON.parse(heard.slice(heard.lastIndexOf('{'), heard.lastIndexOf('}') + 1));
  const level = `${target}:linear=true:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}`;
  const video = join(out, `${name}.mp4`);
  ffmpeg(
    '-f',
    'concat',
    '-safe',
    '0',
    '-i',
    list,
    '-i',
    mix,
    '-c:v',
    'copy',
    '-af',
    level,
    '-c:a',
    'aac',
    '-b:a',
    '192k',
    '-ar',
    '48000',
    '-movflags',
    '+faststart',
    video,
  );
  for (const p of [...parts, list]) rmSync(p);
  console.log(video);
}

if (task === 'sound') sound();
else {
  await bundle();
  if (task === 'stills') await stills(rest.map(Number));
  if (task === 'cover') await cover(rest[0]);
  if (task === 'make') {
    sound();
    const n = Math.max(1, +(process.env.PARTS || 3));
    join_(await Promise.all([...Array(n).keys()].map((k) => part(k, n))));
  }
}
