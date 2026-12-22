#!/usr/bin/env node
// Open a built explainer in headless Chrome, walk through it, save a screenshot of every chapter and check the layout. Fails on a problem.
//   node shoot.mjs explainers/<name>.explainer.yaml [--size 1520x1000] [--steps 1,4] [--out dir]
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
const url = pathToFileURL(P.html).href, problems = new Set();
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
  await page.screenshot({path: path.join(out, `step-${String(i).padStart(2, '0')}.png`)});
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
execFileSync(ffmpeg, ['-v', 'error', '-y', ...steps.flatMap(i => ['-i', path.join(out, `step-${String(i).padStart(2, '0')}.png`)]), '-filter_complex',
  `${steps.map((_, k) => `[${k}]scale=1000:-2[s${k}]`).join(';')};${steps.map((_, k) => `[s${k}]`).join('')}concat=n=${steps.length}:v=1,tile=2x${Math.ceil(steps.length / 2)}[o]`, '-map', '[o]', '-frames:v', '1', path.join(out, 'all.png')]);
problems.forEach(p => console.log('PROBLEM:', p));
console.log(`${n} steps at ${width}x${height}, ${problems.size} problems -> ${show(out)}/`);
process.exit(problems.size ? 1 : 0);
