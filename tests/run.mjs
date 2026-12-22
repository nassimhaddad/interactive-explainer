#!/usr/bin/env node
// Tests the tools on the small fictional project in tests/project. No API key and no network needed.
//   node tests/run.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync, spawn} from 'node:child_process';
import {fileURLToPath, pathToFileURL} from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)), skill = path.resolve(here, '../skills/interactive-explainer');
const load = f => import(pathToFileURL(path.join(skill, f)).href);
const [{default: YAML}, {data}, {take, spoken}, {RATE, wav, words}] = [await import(pathToFileURL(path.join(skill, 'node_modules/yaml/dist/index.js')).href), await load('lib/browser.mjs'), await load('lib/narration.mjs'), await load('lib/realtime.mjs')];
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'explainer-test-'));
let count = 0;
/** A fresh copy of the project, in a git repo of its own. */
function copy() {
  const dir = path.join(temp, String(++count)); fs.cpSync(path.join(here, 'project'), dir, {recursive: true});
  execFileSync('git', ['init', '-q', dir]);
  const file = path.join(dir, 'explainers/parcels.explainer.yaml');
  return {dir, file, html: file.replace('.explainer.yaml', '.html'), md: file.replace('.explainer.yaml', '.storyline.md'), read: () => fs.readFileSync(file, 'utf8'),
    edit(from, to) { const s = this.read(); assert(s.includes(from), `the test project has no "${from}"`); fs.writeFileSync(file, s.replace(from, () => to)); }};
}
const tool = (name, ...args) => new Promise(done => {
  const env = {...process.env}; delete env.OPENAI_API_KEY;
  const p = spawn(process.execPath, [path.join(skill, 'scripts', `${name}.mjs`), ...args], {env}); let out = '';
  p.stdout.on('data', d => { out += d; }); p.stderr.on('data', d => { out += d; }); p.on('close', code => done({code, out}));
});
const good = async (...a) => { const r = await tool(...a); assert.equal(r.code, 0, `${a[0]} failed:\n${r.out}`); return r.out; };
const fails = async (pattern, ...a) => { const r = await tool(...a); assert.notEqual(r.code, 0, `${a[0]} should have failed`); assert.match(r.out, pattern); };
/** The same project with an animation in every chapter instead of the board. */
function animate(p) {
  const x = YAML.parse(p.read()); x.animations = 'dots.scenes.js'; for (const k of ['nodes', 'flows', 'metrics']) delete x[k];
  for (const s of x.steps) { for (const k of ['nodes', 'links', 'labels', 'metrics']) delete s[k]; s.scene = {name: 'dot', alt: 'A dot grows.', still: 2}; }
  fs.writeFileSync(p.file, YAML.stringify(x, {lineWidth: 0, collectionStyle: 'any'}).replace(/scene:\n\s+name: dot\n\s+alt: A dot grows\.\n\s+still: 2/g, 'scene: {name: dot, alt: A dot grows., still: 2}'));
  fs.writeFileSync(path.join(p.dir, 'explainers/dots.scenes.js'), `export const scenes = {dot(s) { let r = 0; const big = s.toggle('Big', false), x = s.slider('Place', {min: 0, max: 800, value: 400}); s.choice('Colour', [['a', 'A'], ['b', 'B']], 'a'); s.button('Again', () => { r = 0; });
    return {step(dt, t) { r += dt * (big.value ? 9 : 3); if (t > 1) x.set(300); }, draw(c) { c.beginPath(); c.arc(x.value, 200, r, 0, 7); c.fill(); s.label('a dot', x.value, 60, {color: '#000'}); }}; }};`);
  return p;
}
let bad = 0;
async function test(name, work) { try { await work(); console.log(`ok   ${name}`); } catch (e) { bad++; console.log(`FAIL ${name}\n${String(e.message).replace(/^/gm, '     ')}`); } }

const quick = [
  test('words: letters of any script count', () => {
    assert.deepEqual(words('Één vraag: “klaar”?'), ['één', 'vraag', 'klaar']);
    assert.notDeepEqual(words('Привет мир'), words('Привет дом'));
  }),
  test('refuses a quote that is gone', async () => { const p = copy(); p.edit('RETRY_MINUTES = 10"', 'RETRY_MINUTES = 11"'); await fails(/STALE.*orders\.py/, 'build', p.file, '--check'); }),
  test('refuses a chapter without sources', async () => { const p = copy(); p.edit('      - {file: server/orders.py, quote: "RETRY_MINUTES = 10"}\n', ''); await fails(/retry: no sources/, 'build', p.file); }),
  test('refuses quotes from private files', async () => {
    const p = copy(); fs.writeFileSync(path.join(p.dir, '.env'), 'KEY=abc\n'); fs.writeFileSync(path.join(p.dir, 'private.txt'), 'KEY=abc\n'); fs.writeFileSync(path.join(p.dir, '.gitignore'), 'private.txt\n');
    for (const f of ['.env', 'private.txt']) { const q = copy(); fs.cpSync(p.dir, q.dir, {recursive: true}); q.edit('{file: server/orders.py, quote: "RETRY_MINUTES = 10"}', `{file: ${f}, quote: "KEY=abc"}`); await fails(/is private/, 'build', q.file); }
  }),
  test('refuses a missing source folder', async () => { const p = copy(); p.edit('version: test', 'version: test\nsource: ../nowhere'); await fails(/source folder does not exist/, 'build', p.file); }),
  test('takes the source folder from `source:`', async () => { const p = copy(); fs.mkdirSync(path.join(p.dir, 'app')); for (const f of ['web', 'server', 'README.md']) fs.renameSync(path.join(p.dir, f), path.join(p.dir, 'app', f)); await fails(/no file/, 'build', p.file, '--check'); p.edit('version: test', 'version: test\nsource: ../app'); await good('build', p.file, '--check'); }),
  test('says what is wrong in the YAML', async () => { const p = copy(); p.edit('{on: db, side: bottom, text: 1. save', '{on: dbx, side: bottom, text: 1. save'); p.edit('look: bad', 'look: bad, out: {kind: letters}'); await fails(/label "1\. save"[\s\S]*unknown flow "letters"/, 'build', p.file); }),
  test('refuses a chapter with too much text', async () => { const p = copy(); p.edit('The waiting time is one number at the top of a file.', 'word '.repeat(130)); await fails(/more than fits/, 'build', p.file); }),
  test('the theme can be changed, by value and by file', async () => {
    const p = copy(); p.edit('version: test', 'version: test\ntheme: {primary: "#7a3b5d"}'); await good('build', p.file); assert.match(fs.readFileSync(p.html, 'utf8'), /--primary:#7a3b5d/);
    fs.writeFileSync(path.join(p.dir, 'colours.yaml'), 'primary: "#123456"\nink: "#010203"\n'); p.edit('theme: {primary: "#7a3b5d"}', 'theme: ../colours.yaml'); await good('build', p.file); assert.match(fs.readFileSync(p.html, 'utf8'), /--primary:#123456;--ink:#010203/);
    p.edit('theme: ../colours.yaml', 'theme: {primry: "#123456"}'); await fails(/unknown colour "primry"/, 'build', p.file);
  }),
  test('refuses a picture that is missing, private, cropped outside itself or without a description', async () => {
    let p = copy(); p.edit('file: web/shop.png', 'file: web/gone.png'); await fails(/save: no picture web\/gone\.png/, 'build', p.file);
    p = copy(); fs.writeFileSync(path.join(p.dir, '.gitignore'), 'web/shop.png\n'); await fails(/shop\.png is private/, 'build', p.file);
    p = copy(); p.edit('crop: [0, 0, 640, 360]', 'crop: [0, 0, 9000, 360]'); await fails(/can't use picture web\/shop\.png with crop/, 'build', p.file);
    p = copy(); p.edit(', alt: A page with a bar at the top and three products.', ''); await fails(/chapter save, picture: `alt` is missing/, 'build', p.file);
  }),
  test('animations: says what is wrong', async () => {
    let p = animate(copy()); p.edit('name: dot', 'name: dog'); await fails(/no scene "dog" in dots\.scenes\.js/, 'build', p.file);
    p = animate(copy()); p.edit(', alt: A dot grows.', ''); await fails(/scene: `alt` is missing/, 'build', p.file);
    p = animate(copy()); p.edit('animations: dots.scenes.js', 'animations: gone.js'); await fails(/no animations file gone\.js/, 'build', p.file);
  }),
  test('animations: the description can be edited in the storyline', async () => {
    const p = animate(copy()); await good('storyline', p.file); fs.writeFileSync(p.md, fs.readFileSync(p.md, 'utf8').replace('A dot grows.', 'A dot gets bigger.')); await good('storyline', p.file, '--apply');
    assert.equal(YAML.parse(p.read()).steps.filter(s => s.scene.alt === 'A dot gets bigger.').length, 1);
  }),
  test('a picture that fails keeps failing', async () => { const p = copy(); p.edit('crop: [0, 0, 640, 360]', 'crop: [0, 0, 9001, 360]'); for (let i = 0; i < 2; i++) await fails(/can't use picture/, 'build', p.file); }),
  test('storyline: a picture caption can be edited', async () => {
    const p = copy(); await good('storyline', p.file); fs.writeFileSync(p.md, fs.readFileSync(p.md, 'utf8').replace("- Caption: The shop's page.", '- Caption: Where people order.')); await good('storyline', p.file, '--apply');
    assert.equal(YAML.parse(p.read()).steps[1].picture.caption, 'Where people order.');
  }),
  test('storyline: only edited texts change in the YAML', async () => {
    const p = copy(), before = p.read(); await good('storyline', p.file); await good('storyline', p.file, '--apply'); assert.equal(p.read(), before);
    const md = fs.readFileSync(p.md, 'utf8').replace('## 3. A failed request is tried again', '## 3. It asks: again').replace('- Courier: no answer', '- Courier: silence').replace('Where orders are saved.', 'Orders live here.');
    fs.writeFileSync(p.md, md); await fails(/has edits that are not in the explainer \(3\)/, 'storyline', p.file); await good('storyline', p.file, '--apply');
    const want = YAML.parse(before); want.steps[2].title = 'It asks: again'; want.steps[2].labels[1].text = 'silence'; want.nodes.db.about = 'Orders live here.';
    assert.deepEqual(YAML.parse(p.read()), want); assert(p.read().startsWith(before.split('\n')[0])); assert.equal(p.read().split('\n').filter((l, i) => l !== before.split('\n')[i]).length, 3);
    fs.writeFileSync(p.md, fs.readFileSync(p.md, 'utf8').replace(/## 4\.[\s\S]*?(?=\n---)/, '')); await fails(/3 chapters, the explainer has 4/, 'storyline', p.file, '--apply');
  }),
  test('storyline: keeps track of who changed what', async () => {
    const p = copy(); await good('storyline', p.file); p.edit('title: A shop that ships', 'title: A shop that sends');  // only the YAML changed
    assert.match(await good('storyline', p.file, '--apply'), /no edits/); assert(p.read().includes('A shop that sends')); await good('storyline', p.file); assert(fs.readFileSync(p.md, 'utf8').includes('## 1. A shop that sends'));
    fs.writeFileSync(p.md, fs.readFileSync(p.md, 'utf8').replace('Orders are saved first', 'Saving comes first')); p.edit('title: A shop that sends', 'title: A web shop');  // both changed
    const yaml = p.read(), md = fs.readFileSync(p.md, 'utf8'); await fails(/both changed/, 'storyline', p.file); await fails(/Saving comes first[\s\S]*both changed/, 'storyline', p.file, '--apply');
    assert.equal(p.read(), yaml); assert.equal(fs.readFileSync(p.md, 'utf8'), md);
  }),
  test('voice: silent explainers and missing keys are explained', async () => { const p = copy(); await fails(/no `voice` block/, 'voice', p.file); p.edit('version: test', VOICE); await fails(/no OPENAI_API_KEY/, 'voice', p.file); assert.match(await good('voice', p.file, '--print'), /in ten minutes|10 minutes/); }),
];
const VOICE = 'version: test\nvoice: {model: none, name: none, instructions: none}';
await Promise.all(quick);

const silent = copy(), voiced = copy(), animated = animate(copy());
await test('builds without a voice', async () => {
  silent.edit('version: test', VOICE); assert.match(await good('build', silent.file), /no voice/);
  const x = data(silent.html), html = fs.readFileSync(silent.html, 'utf8'); assert(x.steps.every(s => !s.clip)); assert(!('voice' in x) && !('source' in x) && !html.includes(temp)); assert.match(html, /Copyright \(c\) 2026 Sebastian Wessel/);
});
await test('builds with a voice (test tones)', async () => {
  voiced.edit('version: test', VOICE); const x = YAML.parse(voiced.read()), dir = path.join(voiced.dir, 'explainers/narration/parcels'), clips = {};
  fs.mkdirSync(dir, {recursive: true});
  x.steps.forEach((s, i) => { const n = RATE * 2.5, pcm = Buffer.alloc(n * 2); for (let k = 0; k < n; k++) pcm.writeInt16LE(Math.round(4000 * Math.sin(k * (0.05 + i * 0.01))), k * 2); const t = take(s, x.voice); fs.writeFileSync(path.join(dir, `${t}.wav`), wav(pcm)); clips[s.id] = {take: t, from: 0, to: 2.5}; });
  fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify(clips)); await good('build', voiced.file); assert(data(voiced.html).steps.every(s => s.clip.src));
  const old = copy(); fs.cpSync(voiced.dir, old.dir, {recursive: true}); old.edit('one number at the top', 'a number at the top'); assert.match(await good('build', old.file), /NO CURRENT RECORDING for change/); assert(spoken(x.steps[0], x.voice).startsWith('A shop that ships.'));
});
await Promise.all([
  test('layout at 1520x1000', () => good('shoot', silent.file)), test('layout at 1280x720', () => good('shoot', silent.file, '--size', '1280x720')),
  test('animations: layout and reader test', async () => { await good('build', animated.file); await good('shoot', animated.file); await good('shoot', animated.file, '--size', '400x850', '--at', '1'); const out = await good('try', animated.file); assert.match(out, /ok {3}every button and slider works/); assert.match(out, /ok {3}Pause stops it/); }),
  test('reader test, silent', async () => { const out = await good('try', silent.file); assert.match(out, /voice is not tested/); assert.match(out, /ok {3}picture: opens by itself/); }),
]);
await test('reader test, with a voice', async () => assert.match(await good('try', voiced.file), /ok {3}voice: Again starts from chapter 1/));
if (bad) console.log(`${bad} failed; files are in ${temp}`); else { fs.rmSync(temp, {recursive: true, force: true}); console.log('all passed'); }
process.exit(bad ? 1 : 0);
