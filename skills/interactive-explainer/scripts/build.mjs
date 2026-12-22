#!/usr/bin/env node
// Build an explainer: check it against its source, compile the board with isostate, write one self-contained HTML file next to the YAML.
//   node build.mjs explainers/<name>.explainer.yaml            -> explainers/<name>.html
//   node build.mjs explainers/<name>.explainer.yaml --check    only check the explainer against its source
// Fails when a chapter or block has no source, or when a quoted snippet is no longer in the explained project.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {fileURLToPath, pathToFileURL} from 'node:url';
import esbuild from 'esbuild';
import ffmpeg from 'ffmpeg-static';
import {compileScene, validateScene} from '@sebastianwessel/isostate/dsl';
import {isDark, nodeSvg} from '../lib/blocks.mjs';
import {spoken, take} from '../lib/narration.mjs';
import {cacheDir, ignoreOutputs, isPrivate, open, show, stop} from '../lib/project.mjs';
import {colour, cssVariables, theme} from '../lib/theme.mjs';
import {validate} from '../lib/validate.mjs';

const here = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const P = open(process.argv[2], 'build.mjs <name>.explainer.yaml [--check]'), {explainer, name, source: sourceDir} = P;
const problems = validate(explainer);
if (problems.length) { problems.forEach(p => console.error('ERROR:', p)); process.exit(1); }
const animated = !!explainer.animations;
explainer.metrics ??= []; explainer.flows ??= {}; explainer.nodes ??= {};
for (const s of explainer.steps) { if (animated) { s.nodes = {}; s.scene.still ??= 8; } s.metrics ??= {}; s.labels ??= []; s.links ??= {}; }
const errors = [], fail = m => { errors.push(m); };
let T; try { T = theme(explainer.theme, P.dir); } catch (e) { stop(e.message); }

// ---- sources: every quote must still be in the target repo ----
function locate(where, list) {
  return (list ?? []).map(({file, quote}) => {
    const f = path.join(sourceDir, file);
    if (!fs.existsSync(f)) { fail(`${where}: no file ${file} in the project`); return {file, line: 0, quote}; }
    if (isPrivate(sourceDir, file)) { fail(`${where}: ${file} is private (ignored by git, or a .env file); don't quote it`); return {file, line: 0, quote}; }
    const text = fs.readFileSync(f, 'utf8');
    const m = text.match(new RegExp(quote.trim().split(/\s+/).map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s+')));
    if (!m) fail(`${where}: STALE, not found in ${file}: "${quote.slice(0, 70)}"`);
    return {file, line: m ? text.slice(0, m.index).split('\n').length : 0, quote: quote.trim()};
  });
}
for (const s of explainer.steps) {
  if (!s.sources?.length && !s.framing) fail(`${s.id}: no sources (or mark it framing: true)`);
  s.sources = locate(s.id, s.sources);
}
for (const [id, n] of Object.entries(explainer.nodes)) { if (!n.sources?.length) fail(`node ${id}: no sources`); n.sources = locate(`node ${id}`, n.sources); }

// ---- icons, sprites and blocks ----
const icons = {};
function icon(id) {
  if (!id || icons[id]) return;
  const f = path.join(here, 'node_modules/lucide-static/icons', `${id}.svg`);
  if (!fs.existsSync(f)) return fail(`no Lucide icon "${id}"`);
  icons[id] = fs.readFileSync(f, 'utf8').replace(/<!--[\s\S]*?-->/, '').replace(/\n\s*/g, ' ').replace(/class="[^"]*"/, 'class="icon"').trim();
}
['rotate-ccw', 'volume-2', 'volume-x', 'pause', 'play', 'arrow-left', 'arrow-right', 'clock', 'git-commit-horizontal', 'keyboard', 'sparkles', 'lightbulb', 'triangle-alert', 'x', 'file-code', 'mouse-pointer-click', 'image'].forEach(icon);
explainer.metrics.forEach(m => icon(m.icon));
for (const [id, f] of Object.entries(explainer.flows)) { const c = colour(T, f.color); if (!c) fail(`flow ${id}: unknown colour ${f.color}`); f.color = c; }
for (const s of explainer.steps) for (const l of s.labels ?? []) icon(l.icon);

const catalog = path.join(here, 'node_modules/@sebastianwessel/isostate/dist/assets/software-architecture');
const sprites = Object.assign({}, ...JSON.parse(fs.readFileSync(path.join(catalog, 'manifest.json'), 'utf8')).assets
  .map(a => Object.fromEntries(Object.entries(a.sprites ?? {}).map(([id, s]) => [id, {file: a.path, rect: s.rect}]))));
const cache = cacheDir();
function sprite(id) {
  const own = path.join(here, 'lib/sprites', `${id}.svg`);
  if (fs.existsSync(own)) return `data:image/svg+xml;base64,${fs.readFileSync(own).toString('base64')}`;
  const s = sprites[id];
  if (!s) { fail(`no sprite "${id}"`); return; }
  const out = path.join(cache, `${id}.webp`), [x, y, w, h] = s.rect;
  if (!fs.existsSync(out)) execFileSync(ffmpeg, ['-v', 'error', '-y', '-i', path.join(catalog, s.file), '-vf', `crop=${w}:${h}:${x}:${y}`, '-c:v', 'libwebp', '-quality', '86', '-frames:v', '1', out]);
  return `data:image/webp;base64,${fs.readFileSync(out).toString('base64')}`;
}
/** A picture of the thing itself, from the target repo: a render on a plain background, which becomes transparent. */
function picture({file, background, margin = 0}) {
  const f = path.join(sourceDir, file);
  if (!fs.existsSync(f)) { fail(`no picture ${file} in the project`); return; }
  const key = createHash('sha256').update(fs.readFileSync(f)).update(`${background}|${margin}`).digest('hex').slice(0, 12), out = path.join(cache, `picture-${key}.webp`);
  const filter = [`crop=iw-${2 * margin}:ih-${2 * margin}`, 'scale=-2:min(ih\\,560)', 'format=rgba', background && `colorkey=0x${background}:0.02:0.03`].filter(Boolean).join(',');
  if (!fs.existsSync(out)) execFileSync(ffmpeg, ['-v', 'error', '-y', '-i', f, '-vf', filter, '-c:v', 'libwebp', '-quality', '90', '-frames:v', '1', out]);
  return `data:image/webp;base64,${fs.readFileSync(out).toString('base64')}`;
}
/** The picture of a chapter: large, over the board. Drawn smaller when it is bigger than any screen shows it. */
function chapterPicture(where, {file, crop, caption, alt, background, after = 5}) {
  const f = path.join(sourceDir, file);
  if (!fs.existsSync(f)) { fail(`${where}: no picture ${file} in the project`); return; }
  if (isPrivate(sourceDir, file)) { fail(`${where}: ${file} is private (ignored by git, or a .env file); don't show it`); return; }
  const key = createHash('sha256').update(fs.readFileSync(f)).update(`chapter|${crop}`).digest('hex').slice(0, 12), out = path.join(cache, `picture-${key}.webp`);
  const filter = [crop && `crop=${crop[2]}:${crop[3]}:${crop[0]}:${crop[1]}:exact=1`, 'scale=min(iw\\,1800):min(ih\\,1400):force_original_aspect_ratio=decrease'].filter(Boolean).join(',');
  if (!fs.existsSync(out)) try { execFileSync(ffmpeg, ['-v', 'error', '-y', '-i', f, '-vf', filter, '-c:v', 'libwebp', '-quality', '88', '-frames:v', '1', out], {stdio: ['ignore', 'ignore', 'pipe']}); }
    catch (e) { fs.rmSync(out, {force: true}); fail(`${where}: can't use picture ${file}${crop ? ` with crop [${crop.join(', ')}]` : ''}: ${String(e.stderr).trim().split('\n')[0]}`); return; }
  return {src: `data:image/webp;base64,${fs.readFileSync(out).toString('base64')}`, caption, alt, background, after};
}
for (const s of explainer.steps) if (s.picture) s.picture = chapterPicture(s.id, s.picture);
const assets = {};
for (const [id, n] of Object.entries(explainer.nodes)) {
  n.light = isDark(n.color);
  n.size ??= n.shape === 'tile' ? 6 : 4;
  assets[id] = `data:image/svg+xml;base64,${Buffer.from(nodeSvg({...n, sprite: n.picture ? picture(n.picture) : n.sprite && sprite(n.sprite)}, T)).toString('base64')}`;
}

// ---- advice: worth a look, but no reason to stop ----
const advice = [], rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
for (const [id, n] of Object.entries(explainer.nodes)) if (n.label && n.shape !== 'tile') { const [a, b = ''] = n.label.split('\n'); if (a.length > 13 || b.length > 11) advice.push(`block ${id}: "${a.length > 13 ? a : b}" is long for a block, so it is drawn smaller (13 characters fit on the first line, 11 on the second)`); }
Object.entries(explainer.flows).forEach(([a, f], i, all) => all.slice(i + 1).forEach(([b, g]) => { if (Math.hypot(...rgb(f.color).map((v, k) => v - rgb(g.color)[k])) < 70) advice.push(`flows ${a} and ${b}: their dots look almost the same`); }));

// ---- animations: the project's own module, one function per scene ----
const scenesFile = animated && path.resolve(P.dir, explainer.animations);
if (animated) {
  if (!fs.existsSync(scenesFile)) stop(`no animations file ${explainer.animations}`);
  let known; try { known = (await import(pathToFileURL(scenesFile).href)).scenes; } catch (e) { stop(`${explainer.animations}: ${e.message}`); }
  if (!known) stop(`${explainer.animations} must export \`scenes\``);
  for (const s of explainer.steps) if (typeof known[s.scene.name] !== 'function') fail(`${s.id}: no scene "${s.scene.name}" in ${explainer.animations}`);
}

// ---- board: each step lists all it shows; isostate wants the differences ----
const LINK = {hidden: {stroke: 'transparent', strokeWidth: 3}, live: {stroke: T.ink, strokeWidth: 3.5}, done: {stroke: T.border, strokeWidth: 3, pattern: 'dashed', dash: [9, 9]}, bad: {stroke: T.bad, strokeWidth: 3.5, pattern: 'dashed', dash: [9, 9]}};
const none = {enabled: false};
function board(step) {
  const elements = new Map(), connections = new Map();
  for (const [id, v] of Object.entries(step.nodes)) {
    const n = explainer.nodes[id], at = Array.isArray(v) ? v : v.at;
    if (!n) { fail(`${step.id}: unknown node ${id}`); continue; }
    elements.set(id, {id, asset: id, layer: 'main', size: n.size, at: at.map(c => c - n.size / 2), enter: 'fall-in', exit: 'fade-out-shrink'});
  }
  for (const [id, l] of Object.entries(step.links ?? {})) {
    const style = {pattern: 'solid', ...(LINK[l.look ?? 'live'] ?? fail(`${step.id}: unknown link look ${l.look}`)), cornerRadius: 26};
    const message = f => !f ? none : {kind: 'orb', color: explainer.flows[f.kind]?.color ?? fail(`${step.id}: unknown flow ${f.kind}`), size: 15, duration: f.ms ?? 2200, count: f.count ?? 1};
    const base = {route: l.route, layer: 'main', enter: 'fade-in', exit: 'fade-out'};
    connections.set(id, {id, ...base, style, start: l.arrows === 'end' || l.look === 'hidden' ? 'none' : 'arrow', end: l.arrows === 'start' || l.look === 'hidden' ? 'none' : 'arrow', message: message(l.out)});
    // A link carries one stream in isostate, so the way back is a second, invisible link on the same route.
    connections.set(`${id}-back`, {id: `${id}-back`, ...base, style: {...style, pattern: 'solid', stroke: 'transparent'}, start: 'none', end: 'none', direction: 'reverse', message: message(l.back)});
  }
  return {elements, connections};
}
function delta(prev, next) {
  const add = {}, update = {}, remove = {};
  for (const k of ['elements', 'connections']) {
    const put = (o, v) => (o[k] ??= []).push(v);
    for (const [id, v] of next[k]) {
      const old = prev[k].get(id);
      if (!old) put(add, v);
      else {
        const patch = Object.fromEntries(Object.entries(v).filter(([f, x]) => JSON.stringify(x) !== JSON.stringify(old[f])));
        if (Object.keys(patch).length) put(update, {id, ...patch});
      }
    }
    for (const id of prev[k].keys()) if (!next[k].has(id)) put(remove, {id});
  }
  return Object.fromEntries(Object.entries({add, update, remove}).filter(([, v]) => Object.keys(v).length));
}
/** A camera square on the grid that contains all nodes and labels, computed in projected pixels. */
function camera(step) {
  let [x0, y0, x1, y1] = [1e9, 1e9, -1e9, -1e9];
  const grow = (x, y, w, up, down) => { x0 = Math.min(x0, x - w); x1 = Math.max(x1, x + w); y0 = Math.min(y0, y - up); y1 = Math.max(y1, y + down); };
  const px = ([gx, gy]) => [(gx - gy) * 32, (gx + gy) * 16];
  for (const [id, v] of Object.entries(step.nodes)) { const n = explainer.nodes[id], [x, y] = px(Array.isArray(v) ? v : v.at); grow(x, y, n.size * 30, n.size * 48 - 10, n.size * 16 + 34); }
  for (const l of Object.values(step.links ?? {})) for (const p of l.route) grow(...px(p), 10, 10, 10);
  for (const l of step.labels ?? []) {  // a rough width: 10.4 px per character
    const w = l.text.length * 5.2 + 18 + (l.icon ? 13 : 0);
    if (l.at) { const [x, y] = px(l.at); grow(x + (l.dx ?? 0), y + (l.dy ?? 0), w, 22, 26); }
    else { const v = step.nodes[l.on], n = explainer.nodes[l.on], [x, y] = px(Array.isArray(v) ? v : v.at); grow(x + (l.dx ?? 0), y, w, l.side === 'bottom' ? 0 : n.size * 48 + 22, n.size * 16 + 48); }
  }
  // A square of s cells shows 64 s by 32 s pixels. The stylesheet keeps that area between the metrics and the legend.
  const s = Math.max((x1 - x0) / (64 * 0.96), (y1 - y0) / (32 * 0.98), 13) / (step.zoom ?? 1);
  const cx = step.align === 'left' ? x0 + 31 * s : (x0 + x1) / 2, cy = (y0 + y1) / 2, gx = (cx / 32 + cy / 16) / 2, gy = (cy / 16 - cx / 32) / 2;
  const at = [gx - s / 2, gy - s / 2];
  if (at.some(v => v < 0)) fail(`${step.id}: the board is too close to the grid's edge, move it by ${Math.ceil(-Math.min(...at))}`);
  return {target: {area: {at, size: [s, s]}}, padding: 0};
}
const empty = {elements: new Map(), connections: new Map()};
let prev = empty;
const scenes = animated ? [] : [{id: 'empty-board', elements: [], connections: [], camera: camera(explainer.steps[0])}];
if (!animated) for (const s of explainer.steps) { const next = board(s); scenes.push({id: s.id, ...delta(prev, next), camera: camera(s)}); prev = next; }
const doc = {header: {version: '1', name, assetBaseUrl: 'x', grid: {cellSize: 64}, floor: {visible: true, layer: 'ground', origin: [0, 0], size: [64, 64]},
  layers: [{name: 'ground'}, {name: 'main'}], assets: Object.keys(assets).map(id => ({id, path: id}))}, scenes};
if (!animated) for (const e of validateScene(doc).errors) fail(`isostate ${e.code}: ${e.message} ${JSON.stringify(e.details ?? '')}`);

// ---- rules for the text ----
const words = explainer.steps.map(s => [s.title, ...s.body, s.callout?.text ?? ''].join(' ').split(/\s+/).length);
explainer.steps.forEach((s, i) => { if (words[i] > 125) fail(`${s.id}: ${words[i]} words, more than fits beside the board (125)`); });
for (const s of explainer.steps) for (const k of Object.keys(s.metrics)) if (!explainer.metrics.some(m => m.id === k)) fail(`${s.id}: unknown metric ${k}`);
if (errors.length) { errors.forEach(e => console.error('ERROR:', e)); process.exit(1); }

if (process.argv.includes('--check')) { console.log(`${name}: ${explainer.steps.length} chapters, all quotes found in ${show(sourceDir)}`); process.exit(); }

// ---- voice: one clip per chapter, trimmed to the speech and packed as MP3 ----
const silent = [], recorded = {};
if (explainer.voice) {
  const list = path.join(P.clips, 'manifest.json'), clips = fs.existsSync(list) ? JSON.parse(fs.readFileSync(list, 'utf8')) : {};
  for (const s of explainer.steps) {
    const c = clips[s.id], wav = c && path.join(P.clips, `${c.take}.wav`);
    if (c && c.take === take(s, explainer.voice) && fs.existsSync(wav)) recorded[s.id] = {...c, wav}; else silent.push(s.id);
  }
}
const voiced = Object.keys(recorded).length > 0;
let seconds = 0;
for (const s of explainer.steps) {
  const c = recorded[s.id], guess = +(spoken(s, explainer.voice ?? {}).split(/\s+/).length / 2.9).toFixed(1);
  if (c) {
    const mp3 = path.join(cache, `${createHash('sha256').update(fs.readFileSync(c.wav)).update(`${c.from}|${c.to}`).digest('hex').slice(0, 16)}.mp3`);
    if (!fs.existsSync(mp3)) execFileSync(ffmpeg, ['-v', 'error', '-y', '-ss', c.from, '-to', c.to, '-i', c.wav, '-af', 'loudnorm=I=-18:TP=-2', '-ar', '24000', '-ac', '1', '-b:a', '64k', mp3].map(String));
    s.clip = {seconds: +(c.to - c.from).toFixed(2), src: `data:audio/mpeg;base64,${fs.readFileSync(mp3).toString('base64')}`};
  } else if (voiced) s.clip = {seconds: guess};  // without any recording there is no clock: the reader moves on by hand
  seconds += (s.clip?.seconds ?? guess) + 4;
}
explainer.minutes ??= Math.max(1, Math.round(seconds / 60));
const {voice: _v, source: _s, theme: _t, status: _u, animations: _a, ...shown} = explainer;  // stay out of the page

// ---- one HTML file; the blocks are inlined, so the bundle's digest is taken again ----
function compiled() {
  const {_digest, ...bundle} = compileScene(doc);
  for (const [id, a] of Object.entries(bundle.assets)) a.url = assets[id];
  const sorted = v => Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().filter(k => v[k] !== undefined).map(k => [k, sorted(v[k])])) : v;
  return {...bundle, _digest: createHash('sha256').update(JSON.stringify(sorted(bundle))).digest('hex')};
}
// An animated explainer has no board; its chapters are numbered the way the player expects: 0 is empty, 1 is the first.
const scene = animated ? {scenes: [{progress: 0, connectors: []}, ...explainer.steps.map((_, i) => ({progress: i + 1, connectors: []}))]} : compiled();
const ownScenes = {name: 'scenes', setup(b) {
  b.onResolve({filter: /^explainer:scenes$/}, () => (animated ? {path: scenesFile} : {path: 'none', namespace: 'none'}));
  b.onLoad({filter: /.*/, namespace: 'none'}, () => ({contents: 'export const scenes = {};'}));
}};
const js = (await esbuild.build({entryPoints: [path.join(here, 'lib/player.js')], bundle: true, minify: true, write: false, format: 'iife', plugins: [ownScenes], logLevel: 'error'})).outputFiles[0].text;
const font = s => fs.readFileSync(path.join(here, `node_modules/@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-${s}.woff2`)).toString('base64');
const css = fs.readFileSync(path.join(here, 'lib/player.css'), 'utf8').replace('/* THEME', () => `${cssVariables(T)}\n/* THEME`).replace('NORMAL_FONT', () => font('normal')).replace('ITALIC_FONT', () => font('italic'));
const licence = f => fs.readFileSync(path.join(here, 'node_modules', f), 'utf8').trim().replace(/--+/g, '- -');
const notices = [['Diagram: isostate 0.6.1, including its object images, which its maker generated with OpenAI image models', '@sebastianwessel/isostate/dist/assets/software-architecture/LICENSE'],
  ['Icons: Lucide', 'lucide-static/LICENSE'], ['Font: JetBrains Mono', '@fontsource-variable/jetbrains-mono/LICENSE']].map(([t, f]) => `${t}\n\n${licence(f)}`).join('\n\n\n');
const text = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const json = v => JSON.stringify(v).replace(/</g, '\\u003c');
const html = `<!DOCTYPE html>
<html lang="${explainer.language ?? 'en'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${text(explainer.title)}</title>
<!-- Made with interactive-explainer: https://github.com/nassimhaddad/interactive-explainer (MIT) -->
<style>${css}</style></head><body><div id="app"></div>
<script>window.EXPLAINER=${json({...shown, animated, icons, scene})};</script><script>${js.replace(/<\/script/g, '<\\/script')}</script>
<!-- Third-party parts of this file

${notices}
-->
</body></html>`;
advice.forEach(a => console.log('NOTE:', a));
ignoreOutputs(P.dir);
fs.writeFileSync(P.html, html);
console.log(`${name}: ${explainer.steps.length} chapters, ${words.reduce((a, b) => a + b)} words, ${explainer.steps.reduce((n, s) => n + s.sources.length, 0)} quotes found -> ${show(P.html)} (${(html.length / 1024).toFixed(0)} KB)`);
if (silent.length) console.log(voiced ? `NO CURRENT RECORDING for ${silent.join(', ')}: silent there. Run voice.mjs` : 'No recordings yet: this build has no voice. voice.mjs records it');
