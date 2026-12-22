#!/usr/bin/env node
// Record the voice of an explainer: one clip per chapter, title and main text only (OpenAI; only that text is sent, and it is billed).
//   node voice.mjs explainers/<name>.explainer.yaml               new or changed chapters
//   node voice.mjs explainers/<name>.explainer.yaml --only plan   another take of one chapter
//   node voice.mjs explainers/<name>.explainer.yaml --print       show the text, send nothing
// A take is kept only if the model's own transcript matches the text word for word.
import fs from 'node:fs';
import path from 'node:path';
import {RATE, speak, wav, words} from '../lib/realtime.mjs';
import {settings, spoken, take} from '../lib/narration.mjs';
import {apiKey, ignoreOutputs, open, stop} from '../lib/project.mjs';

const args = process.argv.slice(2), P = open(args[0], 'voice.mjs <name>.explainer.yaml [--print | --only <chapter id>]');
const {voice, steps} = P.explainer, dir = P.clips, failed = [];
if (!voice) stop('this explainer has no `voice` block, so it is silent');
if (args.includes('--print')) { steps.forEach(s => console.log(`[${s.id}] ${spoken(s, voice)}\n`)); process.exit(); }
const key = apiKey(P.dir); if (!key) stop('no OPENAI_API_KEY in the environment or in the project\'s .env. Without it the explainer works, without a voice');
const only = args.includes('--only') && args[args.indexOf('--only') + 1];
if (only && !steps.some(s => s.id === only)) stop(`no chapter with id "${only}"`);
ignoreOutputs(P.dir);
fs.mkdirSync(dir, {recursive: true});

/** Start and end of the speech in seconds, without the silence around it. */
function bounds(pcm) {
  const n = pcm.length >> 1, win = 240, loud = i => { let s = 0; for (let k = i; k < i + win && k < n; k++) s += Math.abs(pcm.readInt16LE(k * 2)); return s / win > 250; };
  let a = 0, b = n;
  while (a < n && !loud(a)) a += win;
  while (b > a + win && !loud(b - win)) b -= win;
  return [Math.max(0, a / RATE - 0.06), Math.min(n / RATE, b / RATE + 0.12)];
}
let takes = 0;
async function record(step) {
  const text = spoken(step, voice), file = path.join(dir, `${take(step, voice)}.wav`), old = fs.existsSync(file);
  if (old && only !== step.id) return;
  for (let i = 0; i < 5; i++) {
    takes++;
    try {
      const {pcm, transcript} = await speak(key, settings(voice), `Read the text inside the tags aloud, exactly as written. Do not say the tags and do not reply.\n<narration>${text}</narration>`);
      if (words(transcript).join(' ') !== words(text).join(' ')) { console.log(`${step.id}: not verbatim: "${transcript.trim()}"`); continue; }
      const pace = words(text).length / (pcm.length / 2 / RATE);
      if (pace < 1.7 || pace > 4) { console.log(`${step.id}: odd pace, ${pace.toFixed(1)} words/s`); continue; }
      for (const f of fs.readdirSync(dir)) if (f.startsWith(`${step.id}.`)) fs.unlinkSync(path.join(dir, f));
      return fs.writeFileSync(file, wav(pcm));
    } catch (e) { console.log(`${step.id}: ${e.message}`); }
  }
  failed.push(step.id);
}
const queue = only ? steps.filter(s => s.id === only) : [...steps];
await Promise.all(Array.from({length: 5}, async () => { while (queue.length) await record(queue.shift()); }));
const clips = {};
for (const s of steps) {
  const file = path.join(dir, `${take(s, voice)}.wav`);
  if (fs.existsSync(file)) { const [from, to] = bounds(fs.readFileSync(file).subarray(44)); clips[s.id] = {take: take(s, voice), from: +from.toFixed(3), to: +to.toFixed(3)}; }
}
fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify(clips, null, 1) + '\n');
for (const [id, c] of Object.entries(clips)) console.log(`${id}: ${(c.to - c.from).toFixed(1)} s`);
console.log(`${Object.keys(clips).length} of ${steps.length} chapters recorded, ${takes} takes`);
if (failed.length) { console.error('failed:', failed.join(', '), '(run again: good clips are kept)'); process.exit(1); }
