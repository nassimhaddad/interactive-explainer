#!/usr/bin/env node
// Prepare the tools: installs the pinned npm packages next to this script, and Chrome's headless shell for the tests. Safe to run again.
//   node setup.mjs            install what is missing
//   node setup.mjs --check    only report
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const here = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), check = process.argv.includes('--check');
const read = f => JSON.parse(fs.readFileSync(f, 'utf8'));
let ready = true;
const say = (ok, what, hint = '') => { if (!ok) ready = false; console.log(`${ok ? 'ok     ' : 'MISSING'} ${what}${ok || !hint ? '' : `: ${hint}`}`); };

const major = +process.versions.node.split('.')[0];
say(major >= 22, `Node.js 22 or newer (this is ${process.version})`, 'https://nodejs.org');
if (major < 22) process.exit(1);
const wanted = read(path.join(here, 'package.json')).dependencies;
const installed = () => Object.entries(wanted).every(([n, v]) => { const f = path.join(here, 'node_modules', n, 'package.json'); return fs.existsSync(f) && read(f).version === v; });
if (!installed() && !check) {
  console.log('installing the npm packages...');
  spawnSync('npm', ['ci', '--no-audit', '--no-fund', '--loglevel=error'], {cwd: here, stdio: 'inherit', shell: process.platform === 'win32'});
}
say(installed(), 'npm packages', 'npm ci failed, or run setup.mjs without --check');
if (!installed()) process.exit(1);

const {default: ffmpeg} = await import('ffmpeg-static');
say(ffmpeg && fs.existsSync(ffmpeg), 'ffmpeg (comes with the packages)', 'the download failed, or npm install scripts are turned off');
const {chromeCache, findChrome} = await import('../lib/browser.mjs');
if (!await findChrome() && !check) {
  console.log('downloading Chrome headless shell...');
  const b = await import('@puppeteer/browsers');
  try {
    const platform = b.detectBrowserPlatform(), buildId = await b.resolveBuildId(b.Browser.CHROMEHEADLESSSHELL, platform, 'stable');
    await b.install({browser: b.Browser.CHROMEHEADLESSSHELL, buildId, cacheDir: chromeCache, platform});
  } catch (e) { console.log(`could not download it: ${e.message}`); }
}
const chrome = await findChrome();
say(!!chrome, `Chrome for the tests${chrome ? ` (${chrome.path})` : ''}`, 'install Google Chrome, or set CHROME to the path of a Chrome or Chromium');
console.log(ready ? 'ready' : 'not ready');
process.exit(ready ? 0 : 1);
