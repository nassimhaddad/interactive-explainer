#!/usr/bin/env node
// Open a built explainer in headless Chrome, walk through it, save a screenshot of every chapter (and of its picture) and check the layout. Fails on a problem.
//   node shoot.mjs explainers/<name>.explainer.yaml [--size 1520x1000] [--steps 1,4] [--out dir]
//   an explainer with animations is shown at the `still` moment of each scene; --at 2,8,16 adds other moments, in seconds
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import ffmpeg from 'ffmpeg-static';
import {launch, settled} from '../lib/browser.mjs';
import {open as project, show, stop} from '../lib/project.mjs';
const args = process.argv.slice(2), P = project(args[0], 'shoot.mjs <name>.explainer.yaml [--size 1520x1000] [--steps 1,4] [--out dir]');
const opt = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d), size = opt('--size', '1520x1000');
const out = path.resolve(opt('--out', path.join(P.review, size))), [width, height] = size.split('x').map(Number);
if (!fs.existsSync(P.html)) stop(`no ${show(P.html)} yet: run build.mjs first`);
fs.mkdirSync(out, {recursive: true});
const url = pathToFileURL(P.html).href, problems = new Set(), shots = [];
async function open(hash, i) {
  const browser = await launch(), page = await browser.newPage();
  page.on('pageerror', e => problems.add(`page error: ${e.message.split('\n')[0]}`)); page.on('console', m => m.type() === 'error' && problems.add(m.text()));
  page.on('request', r => /^https?:/.test(r.url()) && problems.add(`asks the network for ${r.url()}`));
  await page.emulateMediaFeatures([{name: 'prefers-reduced-motion', value: 'no-preference'}]);
  await page.setViewport({width, height}); await page.goto(url + hash); await arrive(page, i);
  return {browser, page};
}
const arrive = (page, i) => settled(page, i - 1).catch(e => problems.add(`step ${i}: ${/exceeded/.test(e.message) ? 'the board never shows exactly its blocks, links and labels' : e.message}`));
/** Arrive at step i from the step before it, as a reader does, and check what is on screen. */
async function look(page, i) {
  if (await page.$('#picture:not([hidden])')) {  // open it by hand, so that it can't open by itself in the middle of a check
    await page.evaluate(() => { if (document.querySelector('.picture').hidden) document.querySelector('#picture').click(); });
    await page.waitForFunction(() => { const m = document.querySelector('.picture img'); return m.complete && document.querySelector('.picture').getAnimations().every(a => a.playState === 'finished'); }, {timeout: 10000}).catch(() => problems.add(`step ${i}: the picture does not load`));
    const file = `step-${String(i).padStart(2, '0')}-picture.png`; await page.screenshot({path: path.join(out, file)}); shots.push(file);
    (await page.evaluate(() => {
      const r = e => document.querySelector(e).getBoundingClientRect(), f = r('.picture'), m = document.querySelector('.picture img'), b = m.getBoundingClientRect(), s = r('.stage'), bad = [];
      if (!m.naturalWidth) bad.push('the picture does not load');
      if (f.left < s.left || f.top < s.top || f.right > s.right || f.bottom > s.bottom) bad.push('the picture leaves the stage');
      if (b.height < 150) bad.push('the caption leaves too little room for the picture: shorten it');
      return bad;
    })).forEach(p => problems.add(`step ${i}: ${p}`));
    await page.click('#picture');
  }
  const moments = await page.evaluate(i => window.EXPLAINER.animated && window.EXPLAINER.steps[i - 1].scene.still, i);
  if (moments !== false) for (const at of [...(opt('--at')?.split(',').map(Number) ?? []), moments]) {
    await page.evaluate(at => document.querySelector('.board').stage.seek(at), at);
    if (at !== moments) { const file = `step-${String(i).padStart(2, '0')}-at-${String(at).padStart(3, '0')}.png`; await page.screenshot({path: path.join(out, file)}); shots.push(file); }
    (await page.evaluate(() => {  // labels on the canvas: all of them inside it, none over another; and the buttons below stay on the stage
      const l = document.querySelector('.board').stage.labels(), bad = [], s = document.querySelector('.stage').getBoundingClientRect(), b = document.querySelector('.tools').getBoundingClientRect();
      l.forEach(([t, x0, y0, x1, y1], i) => { if (x0 < 0 || y0 < 0 || x1 > 800 || y1 > 460) bad.push(`"${t}" leaves the animation`); l.slice(i + 1).forEach(([u, a0, b0, a1, b1]) => { if (x0 < a1 - 2 && a0 < x1 - 2 && y0 < b1 - 2 && b0 < y1 - 2) bad.push(`"${t}" and "${u}" overlap`); }); });
      if (innerWidth > 900 && (b.bottom > s.bottom || b.right > s.right || b.left < s.left)) bad.push('the buttons leave the stage');
      return bad;
    })).forEach(p => problems.add(`step ${i} at ${at} s: ${p}`));
  }
  const shot = `step-${String(i).padStart(2, '0')}.png`; await page.screenshot({path: path.join(out, shot)}); shots.push(shot);
  // Labels must not cover each other, a control, or run off the stage; the text must fit its panel.
  (await page.evaluate(() => {
    const box = e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }, hit = (a, b) => a[0] < b[2] - 2 && b[0] < a[2] - 2 && a[1] < b[3] - 2 && b[1] < a[3] - 2;
    const pills = [...document.querySelectorAll('.pill')].map(p => [p.textContent, box(p.querySelector('.over'))]), stage = box(document.querySelector('.stage'));
    const over = [...document.querySelectorAll('.metrics li:not([hidden]), .controls, .legend li, .face')].filter(e => e.closest('.iso-element')?.style.visibility !== 'hidden').map(e => [e.textContent.slice(0, 24), box(e)]), bad = [];
    pills.forEach(([t, b], i) => {
      if (b[0] < stage[0] || b[1] < stage[1] || b[2] > stage[2] || b[3] > stage[3]) bad.push(`label "${t}" leaves the stage`);
      pills.slice(i + 1).forEach(([u, c]) => hit(b, c) && bad.push(`labels "${t}" and "${u}" overlap`)); over.forEach(([u, c]) => hit(b, c) && bad.push(`label "${t}" covers "${u}"`));
    });
    const last = document.querySelector('.text').lastElementChild, nav = box(document.querySelector('.panel .nav'));
    if (innerWidth > 900 && box(last)[3] > nav[1] + 2) bad.push('the text runs under the buttons: shorten it');
    if (document.documentElement.scrollWidth > innerWidth) bad.push('the page scrolls sideways');
    if (document.querySelector('.steps .now i').textContent !== document.querySelector('#count').textContent.match(/\d+/)[0]) bad.push('stepper and counter disagree');
    return bad;
  })).forEach(p => problems.add(`step ${i}: ${p}`));
}
const first = await open('', 1), n = await first.page.$$eval('.steps li', l => l.length);
const steps = opt('--steps')?.split(',').map(Number) ?? Array.from({length: n}, (_, i) => i + 1), queue = steps.filter(i => i > 1);
if (steps.includes(1)) await look(first.page, 1);
await first.browser.close();
await Promise.all(Array.from({length: 4}, async () => {  // four browsers, each step reached from the one before it
  while (queue.length) {
    const i = queue.shift(), {browser, page} = await open(`#step-${i - 1}`, i - 1);
    await page.keyboard.press('ArrowRight'); await arrive(page, i); await look(page, i); await browser.close();
  }
}));
// All chapters in one picture, for a first look.
shots.sort((a, b) => a.replace('.png', '').localeCompare(b.replace('.png', '')));
execFileSync(ffmpeg, ['-v', 'error', '-y', ...shots.flatMap(f => ['-i', path.join(out, f)]), '-filter_complex',
  `${shots.map((_, k) => `[${k}]scale=1000:-2[s${k}]`).join(';')};${shots.map((_, k) => `[s${k}]`).join('')}concat=n=${shots.length}:v=1,tile=2x${Math.ceil(shots.length / 2)}[o]`, '-map', '[o]', '-frames:v', '1', path.join(out, 'all.png')]);
problems.forEach(p => console.log('PROBLEM:', p));
console.log(`${n} steps at ${width}x${height}, ${problems.size} problems -> ${show(out)}/`);
process.exit(problems.size ? 1 : 0);
