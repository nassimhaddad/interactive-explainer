#!/usr/bin/env node
// Use a built explainer the way a reader does: buttons, keys, voice, block details, pause and replay. Fails on a problem.
//   node try.mjs explainers/<name>.explainer.yaml
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {data, launch, settled, wait} from '../lib/browser.mjs';
import {open, show, stop} from '../lib/project.mjs';

const P = open(process.argv[2], 'try.mjs <name>.explainer.yaml');
if (!fs.existsSync(P.html)) stop(`no ${show(P.html)} yet: run build.mjs first`);
fs.mkdirSync(P.review, {recursive: true});
const url = pathToFileURL(P.html).href, {steps: n, animated} = data(P.html), N = n.length;
const spokenAll = n.every(s => s.clip?.src), short = spokenAll && n.slice(0, -1).reduce((m, s, i) => (s.clip.seconds < n[m].clip.seconds ? i : m), 0);
let bad = 0;
const ok = (what, pass, got = '') => { if (!pass) bad++; console.log(`${pass ? 'ok  ' : 'FAIL'} ${what}${pass ? '' : ` (${got})`}`); };
/** Waits for something that must happen, instead of guessing how long it takes. */
const until = (page, what, f, arg, timeout = 15000) => page.waitForFunction(f, {timeout, polling: 60}, arg).then(() => ok(what, true), () => ok(what, false, `not within ${timeout / 1000} s`));
async function run(name, work, {at = 0, reduced, size = [1520, 1000]} = {}) {
  const browser = await launch();
  try {
    const page = await browser.newPage();
    page.on('pageerror', e => ok('no page error', false, e.message.split('\n')[0]));
    await page.emulateMediaFeatures([{name: 'prefers-reduced-motion', value: reduced ? 'reduce' : 'no-preference'}]);  // whatever this computer is set to
    await page.setViewport({width: size[0], height: size[1]}); await page.goto(`${url}#step-${at + 1}`); await settled(page, at);
    await work(page);
  } catch (e) { ok(`${name}: ran to the end`, false, e.message.split('\n')[0]); } finally { await browser.close(); }
}
/** What the reader sees: chapter, visible blocks and links, labels, camera. */
const state = page => page.evaluate(() => JSON.stringify({step: document.querySelector('#count').textContent,
  shown: [...document.querySelectorAll('.iso-element,.iso-connector')].filter(e => e.style.visibility !== 'hidden').map(e => e.dataset.id + (e.getAttribute('transform') ?? '')).sort(),
  pills: [...document.querySelectorAll('.pill.in')].map(p => p.textContent.trim() + p.getAttribute('transform')).sort(), scene: document.querySelector('.board canvas')?.dataset.scene, tools: [...document.querySelectorAll('.tools :is(button, label > span)')].map(b => b.textContent), view: (document.querySelector('.iso-scene')?.getAttribute('viewBox') ?? '').split(' ').map(v => Math.round(v))}));
const text = (page, sel) => page.$eval(sel, e => e.textContent), sound = (page, f) => page.$eval('audio', f);
const now = page => page.$eval('.steps .now i', e => +e.textContent), isNow = i => document.querySelector('.steps .now i').textContent === String(i);
const nearEnd = page => page.waitForFunction(() => { const a = document.querySelector('audio'); if (!(a.duration > 0)) return false; a.currentTime = Math.max(0, a.duration - 0.4); return true; }, {timeout: 15000});

const jobs = [
  () => run('moving around', async page => {  // forwards, backwards and a jump must all end in the same picture
    const seen = [await state(page)];
    for (let i = 1; i < N; i++) { await page.click('#next'); await settled(page, i); seen.push(await state(page)); }
    ok('last chapter: Next is off', await page.$eval('#next', b => b.disabled));
    for (let i = N - 2; i >= Math.max(1, N - 4); i--) { await page.click('#back'); await settled(page, i); const s = await state(page); ok(`back to chapter ${i + 1} looks the same`, s === seen[i], `${s}\n     ${seen[i]}`); }
    await page.click('.steps [data-i="0"]'); await settled(page, 0); ok('a jump to chapter 1 looks the same', await state(page) === seen[0], `${await state(page)}\n     ${seen[0]}`);
    const to = Math.min(4, N - 1); for (let i = 0; i < to; i++) await page.keyboard.press('ArrowRight');
    await settled(page, to); ok(`${to} quick key presses land on chapter ${to + 1}`, await state(page) === seen[to], `${await state(page)}\n     ${seen[to]}`);
    await page.keyboard.press('r'); await wait(700); await settled(page, to); ok('replay ends in the same picture', await state(page) === seen[to], await state(page));
  }),
  () => run('jumps', async page => {  // to the first chapter, from every other one
    const from = [];
    for (let i = 1; i < N; i++) for (const k of [i, 0]) { await page.click(`.steps [data-i="${k}"]`); await settled(page, k, 6000).catch(() => from.push(`${i + 1}: chapter ${k + 1} is incomplete`)); }
    ok('jumps between chapter 1 and every other one are complete', !from.length, from.join(', '));
  }),
  animated ? () => run('animation', async page => {
    const time = () => page.evaluate(() => document.querySelector('.board').stage.time());
    if (await page.$eval('#begin', b => !b.hidden)) { const a = await time(); await wait(500); ok('animation: waits for the first Play', a === await time()); await page.click('#begin'); }
    await wait(400); const a = await time(); await wait(400); ok('the animation runs', await time() > a);
    await page.click('#pause'); const b = await time(); await wait(500); ok('Pause stops it', b === await time()); ok('the button says Play', (await text(page, '#pause')).includes('Play'));
    await page.keyboard.press('Space'); await wait(400); ok('Space goes on from there', await time() > b);
    await page.keyboard.press('r'); await wait(900); ok('R starts it again', await time() < b + 0.8 && await time() > 0, await time());
    const broken = []; page.on('pageerror', e => broken.push(e.message));
    for (let i = 0; i < N; i++) {  // every button and slider of every chapter, in both directions
      await page.click(`.steps [data-i="${i}"]`); await settled(page, i);
      if (n[i].picture) await page.evaluate(() => { const b = document.querySelector('#picture'); if (document.querySelector('.picture').hidden) b.click(); b.click(); });
      for (let round = 0; round < 2; round++) for (const b of await page.$$('.tools button')) { await b.click(); await wait(60); }
      await page.$$eval('.tools input', l => l.forEach(e => { for (const v of [e.max, e.min]) { e.value = v; e.dispatchEvent(new Event('input')); } })); await wait(150);
    }
    ok('every button and slider works', !broken.length, broken[0]);
  }) : () => run('pause and details', async page => {
    await page.click('#next'); await wait(350); await page.click('#pause'); const a = await state(page); await wait(700);
    ok('pause stops a transition', JSON.parse(await state(page)).view.join() === JSON.parse(a).view.join());
    ok('the button says Play', (await text(page, '#pause')).includes('Play'));
    await page.keyboard.press('Space'); await settled(page, 1); ok('Play finishes the chapter', true);
    if (n[1].picture) await page.evaluate(() => { const b = document.querySelector('#picture'); if (document.querySelector('.picture').hidden) b.click(); b.click(); });  // out of the way
    const id = Object.keys(n[1].nodes)[0], b = await (await page.$(`.iso-element[data-id="${id}"] image`)).boundingBox();
    await page.mouse.click(b.x + b.width / 2, b.y + b.height * 0.6); await until(page, 'a click on a block shows its details', () => !document.querySelector('.about').hidden);
    await page.keyboard.press('Escape'); await until(page, 'Escape closes them', () => document.querySelector('.about').hidden);
    await page.$eval(`.iso-element[data-id="${id}"]`, e => e.focus()); await page.keyboard.press('Enter'); await until(page, 'Enter opens them from the keyboard', () => !document.querySelector('.about').hidden);
  }),
  () => run('reduced motion', async page => { await page.keyboard.press('ArrowRight'); await until(page, 'reduced motion: the chapter is there at once', k => document.querySelectorAll('.pill.in').length === k && (!window.EXPLAINER.animated || document.querySelector('.board').stage.time() > 0), (n[1].labels ?? []).length, 1500);
    const from = []; for (const i of [...n.keys()].slice(1).concat(0)) { await page.click(`.steps [data-i="${i}"]`); await settled(page, i, 6000).catch(() => from.push(i + 1)); }
    ok('reduced motion: every chapter shows only its own blocks', !from.length, `not chapter ${from.join(', ')}`); }, {reduced: true}),
  () => run('phone', async page => { ok('phone width: no sideways scroll', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await page.screenshot({path: path.join(P.review, 'phone.png'), fullPage: true}); }, {at: Math.min(4, N - 1), size: [400, 850]}),
];
const pic = n.findIndex(s => s.picture), closed = () => document.querySelector('.picture').hidden;
if (pic >= 0) jobs.push(() => run('picture', async page => {
  if (await page.$eval('#begin', b => !b.hidden)) { await wait(n[pic].picture.after * 1000 + 500); ok('picture: waits for the first Play', await page.evaluate(closed)); await page.click('#begin'); }
  await until(page, 'picture: opens by itself', () => { const f = document.querySelector('.picture'); return !f.hidden && f.querySelector('img').naturalWidth > 0; }, null, n[pic].picture.after * 1000 + 5000);
  await page.keyboard.press('Escape'); await until(page, 'picture: Escape closes it', closed);
  await wait(1500); ok('picture: stays closed', await page.evaluate(closed));
  await page.click('#picture'); await until(page, 'picture: its button brings it back', () => !document.querySelector('.picture').hidden);
  const to = pic < N - 1 ? pic + 1 : pic - 1; await page.click(`.steps [data-i="${to}"]`); await wait(300); ok('picture: gone in another chapter', await page.evaluate(closed));
  ok('picture: the button is there only when there is one', await page.$eval('#picture', b => b.hidden) === !n[to].picture);
  await page.click(`.steps [data-i="${pic}"]`); await until(page, 'picture: opens again on return', () => !document.querySelector('.picture').hidden, null, n[pic].picture.after * 1000 + 5000);
}, {at: pic}));
if (spokenAll) jobs.push(  // in real time, on the shortest chapter
  () => run('voice timing', async page => {
    ok('voice: waits for a click, then offers Play', await page.$eval('#begin', b => !b.hidden) && (await text(page, '#pause')).includes('Play') && await sound(page, a => a.paused));
    const t = Date.now(); await page.click('#begin'); await until(page, 'voice: Play starts the recording', () => { const a = document.querySelector('audio'); return !a.paused && !a.error && a.currentTime > 0; });
    await page.waitForFunction(isNow, {timeout: 90000, polling: 60}, short + 2);
    const took = (Date.now() - t) / 1000, want = n[short].clip.seconds + 4;
    ok(`voice: next chapter after the recording + 4 s (${took.toFixed(1)} s, expected ${want.toFixed(1)} s)`, took > want - 0.3 && took < want + 2);
    await until(page, 'voice: the next chapter speaks by itself', () => { const a = document.querySelector('audio'); return !a.paused && a.currentTime > 0; });
  }, {at: short}),
  () => run('voice pause', async page => {
    const plays = () => { const a = document.querySelector('audio'); return !a.paused && a.currentTime > 0; };
    await page.click('#begin'); await page.waitForFunction(() => document.querySelector('audio').currentTime > 0.5, {timeout: 15000}); await page.click('#pause'); const a = await sound(page, x => x.currentTime); await wait(1200);
    ok('voice: Pause holds the recording', a === await sound(page, x => x.currentTime));
    await page.click('#next'); await wait(700); ok('voice: Next while paused stays quiet', await now(page) === 2 && await sound(page, x => x.paused));
    await page.keyboard.press('Space'); await until(page, 'voice: Space goes on', plays);
    await nearEnd(page); await page.waitForFunction(() => document.querySelector('audio').ended, {timeout: 15000}); await wait(1000); await page.keyboard.press('Space'); await wait(5000);
    ok('voice: Pause also holds the 4 s before the next chapter', await now(page) === 2, await now(page));
    await page.keyboard.press('Space'); await until(page, 'voice: and then it moves on', isNow, 3);
    await page.click('#mute'); await until(page, 'voice: off keeps the chapters going', () => { const a = document.querySelector('audio'); return a.muted && !a.paused; });
  }),
  () => run('voice and sources', async page => {
    if (!await page.$('.text summary')) return;
    await page.click('#begin'); await page.click('.text summary'); await nearEnd(page); await wait(5500);
    ok('voice: open sources hold the chapter', await now(page) === 1, await now(page));
    await page.click('.text summary'); await until(page, 'voice: closing them moves on', isNow, 2);
  }),
  () => run('voice end', async page => {
    await page.click('#begin'); await nearEnd(page); await until(page, 'voice: the last chapter ends and offers Again', () => document.querySelector('#pause').textContent.includes('Again'));
    await page.click('#pause'); await until(page, 'voice: Again starts from chapter 1', () => document.querySelector('.steps .now i').textContent === '1' && !document.querySelector('audio').paused);
  }, {at: N - 1}),
); else console.log('no (complete) recording: the voice is not tested');
await Promise.all(Array.from({length: 4}, async () => { while (jobs.length) await jobs.shift()(); }));
console.log(bad ? `${bad} failed` : 'all passed'); process.exit(bad ? 1 : 0);
