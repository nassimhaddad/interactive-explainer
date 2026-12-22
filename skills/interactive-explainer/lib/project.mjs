// One explainer on disk: its YAML, the source it explains, and where its outputs go.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync, spawnSync} from 'node:child_process';
import YAML from 'yaml';

const git = (dir, ...args) => { try { return execFileSync('git', ['-C', dir, ...args], {encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore']}).trim(); } catch { return null; } };

/** The path given on the command line -> everything the scripts need. */
export function open(arg, usage) {
  if (!arg || arg.startsWith('--')) stop(`usage: ${usage}`);
  const file = path.resolve(arg);
  if (!file.endsWith('.explainer.yaml')) stop(`expected a file named <name>.explainer.yaml, got ${arg}`);
  if (!fs.existsSync(file)) stop(`no such file: ${arg}`);
  const dir = path.dirname(file), name = path.basename(file, '.explainer.yaml'), text = fs.readFileSync(file, 'utf8');
  let explainer; try { explainer = YAML.parse(text); } catch (e) { stop(`${arg} is not valid YAML: ${e.message}`); }
  // The explained source is the git repo around the explainer, unless the YAML has a `source:` path (relative to the YAML).
  const source = explainer?.source ? path.resolve(dir, explainer.source) : git(dir, 'rev-parse', '--show-toplevel');
  if (!source) stop(`${arg} is not in a git repo: add "source: <path to the project>" to it`);
  if (!fs.existsSync(source)) stop(`the source folder does not exist: ${source}`);
  return {file, dir, name, text, explainer, source, html: path.join(dir, `${name}.html`), storyline: path.join(dir, `${name}.storyline.md`), clips: path.join(dir, 'narration', name), review: path.join(dir, '.review', name)};
}
export function stop(message) { console.error('ERROR:', message); process.exit(1); }
export const show = f => path.relative(process.cwd(), f) || '.';

/** Private files must not end up as quotes in the HTML. */
export function isPrivate(source, file) {
  if (/^\.env(\.|$)/.test(path.basename(file)) && !/(example|sample|template)$/.test(file)) return true;
  return spawnSync('git', ['-C', source, 'check-ignore', '-q', '--', file], {stdio: 'ignore'}).status === 0;
}
/** Keeps screenshots and recordings out of the user's commits. */
export function ignoreOutputs(dir) {
  const f = path.join(dir, '.gitignore');
  if (!fs.existsSync(f)) fs.writeFileSync(f, '.review/\nnarration/**/*.wav\n');
}
export function cacheDir() {
  const d = path.join(os.tmpdir(), `interactive-explainer-${os.userInfo().username}`);
  fs.mkdirSync(d, {recursive: true}); return d;
}
/** OPENAI_API_KEY from the environment, or from a .env next to the explainer or above it, up to the repo's root. Never printed. */
export function apiKey(dir) {
  if (process.env.OPENAI_API_KEY) return process.env.OPENAI_API_KEY;
  const top = git(dir, 'rev-parse', '--show-toplevel') ?? dir;
  for (let d = dir; ; d = path.dirname(d)) {
    const f = path.join(d, '.env'), m = fs.existsSync(f) && fs.readFileSync(f, 'utf8').match(/^\s*(?:export\s+)?OPENAI_API_KEY\s*=\s*["']?([^"'\s]+)/m);
    if (m) return m[1];
    if (path.relative(top, d) === '' || d === path.dirname(d)) return null;
  }
}
