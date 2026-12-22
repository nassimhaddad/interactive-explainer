// Headless Chrome for the two test scripts, and waiting until a chapter is completely on screen.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {Browser, computeSystemExecutablePath, getInstalledBrowsers} from '@puppeteer/browsers';
import puppeteer from 'puppeteer-core';

export const chromeCache = path.join(os.homedir(), '.cache/puppeteer');
/** $CHROME, else the headless shell that setup.mjs installs, else an installed Google Chrome. */
export async function findChrome() {
  if (process.env.CHROME) return fs.existsSync(process.env.CHROME) ? {path: process.env.CHROME} : null;
  const own = fs.existsSync(chromeCache) ? (await getInstalledBrowsers({cacheDir: chromeCache})).filter(b => b.browser === Browser.CHROMEHEADLESSSHELL && fs.existsSync(b.executablePath)) : [];
  own.sort((a, b) => a.buildId.localeCompare(b.buildId, 'en', {numeric: true}));
  if (own.length) return {path: own.at(-1).executablePath};
  try { const p = computeSystemExecutablePath({browser: Browser.CHROME, channel: 'stable'}); return fs.existsSync(p) ? {path: p} : null; } catch { return null; }
}
let chrome;
export async function launch() {
  chrome ??= await findChrome();
  if (!chrome) { console.error('ERROR: no Chrome found. Run scripts/setup.mjs, or set CHROME to the path of a Chrome or Chromium'); process.exit(1); }
  return puppeteer.launch({executablePath: chrome.path, headless: /headless[-_]shell/.test(chrome.path) ? 'shell' : true, args: ['--no-sandbox', '--autoplay-policy=user-gesture-required']});
}
export const wait = ms => new Promise(r => setTimeout(r, ms));
export const data = html => JSON.parse(fs.readFileSync(html, 'utf8').match(/window\.EXPLAINER=(.*?);<\/script>/s)[1]);

/** Resolves when chapter i (from 0) shows exactly its blocks, links and labels, and nothing moves any more. */
export async function settled(page, i, timeout = 20000) {
  await page.waitForFunction(i => {
    if (window.EXPLAINER.animated) return document.querySelector('#count')?.textContent.startsWith(`${i + 1} of `) && document.querySelector('.board canvas').dataset.scene === window.EXPLAINER.steps[i].scene.name && document.querySelector('.board canvas').dataset.time !== undefined;
    const s = window.EXPLAINER.steps[i], same = (a, b) => a.length === b.length && a.every(x => b.includes(x));
    const shown = sel => [...document.querySelectorAll(sel)].filter(e => e.style.visibility !== 'hidden').map(e => e.dataset.id);
    const links = Object.keys(s.links ?? {}).flatMap(k => [k, `${k}-back`]);
    const done = document.querySelector('#count')?.textContent.startsWith(`${i + 1} of `) && same(shown('.iso-element'), Object.keys(s.nodes)) && same(shown('.iso-connector'), links)
      && document.querySelectorAll('.pill').length === (s.labels ?? []).length && document.querySelectorAll('.pill.in').length === (s.labels ?? []).length;
    const now = document.querySelector('.iso-scene')?.getAttribute('viewBox') + [...document.querySelectorAll('.pill')].map(p => p.getAttribute('transform'));
    if (!done || now !== window.__view) { window.__view = now; window.__since = performance.now(); return false; }
    return performance.now() - window.__since > 450;
  }, {timeout, polling: 60}, i);
}
