#!/usr/bin/env node
// All the text of an explainer as a Markdown file to review and edit, and the edits back into the explainer.
//   node storyline.mjs explainers/<name>.explainer.yaml            write <name>.storyline.md
//   node storyline.mjs explainers/<name>.explainer.yaml --apply    put its edits in the YAML
// Only texts that differ are replaced in the YAML. Edits by hand are never overwritten or undone without --force.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import path from 'node:path';
import YAML from 'yaml';
import {spoken} from '../lib/narration.mjs';
import {open, show, stop} from '../lib/project.mjs';

const args = process.argv.slice(2), P = open(args[0], 'storyline.mjs <name>.explainer.yaml [--apply | --force]');
process.on('uncaughtException', e => stop(e.message));
const yamlFile = P.file, mdFile = P.storyline, source = P.text, doc = YAML.parseDocument(source), L = doc.toJS(); L.nodes ??= {};
const CALLOUT = {key: 'Why it matters', good: 'Good to know', watch: 'Keep in mind'};  // same words as in player.js
const LABELS = '**Labels on the board**', FIGURES = '**Figures, top left**', BLOCK = 'On the block: ', END = '# Sources', PICTURE = '**Picture**', SCENE = '**Animation**';
const metricText = v => String(v?.value ?? v);

function write(x) {
  const out = [`# ${x.title}`, x.subtitle, '<!-- Edit any text below, then ask Claude to apply it. Keep the headings, the numbers and the "- Name:" beginnings; paragraphs may be added or removed. The voice reads each chapter\'s title and paragraphs, nothing else. The line in italics is the chapter\'s group and its short name in the chapter bar. -->'];
  x.steps.forEach((s, i) => {
    out.push('---', `## ${i + 1}. ${s.title}`, `*${s.tag} · ${s.nav}*`, ...s.body);
    if (s.callout) out.push(`> **${CALLOUT[s.callout.kind]}:** ${s.callout.text}`);
    if (s.picture) out.push(PICTURE, `- Caption: ${s.picture.caption}\n- For people who can't see it: ${s.picture.alt}`);
    if (s.scene) out.push(SCENE, `- For people who can't see it: ${s.scene.alt}`);
    if (s.labels?.length) out.push(LABELS, s.labels.map(l => `- ${l.on ? x.nodes[l.on].name : 'On the arrow'}: ${l.text}`).join('\n'));
    if (Object.keys(s.metrics ?? {}).length) out.push(FIGURES, Object.entries(s.metrics).map(([k, v]) => `- ${x.metrics.find(m => m.id === k).label}: ${metricText(v)}`).join('\n'));
  });
  out.push('---', '# Blocks', 'What appears when someone clicks a block.');
  for (const n of Object.values(x.nodes ?? {})) { out.push(`### ${n.name}`); if (n.label) out.push(BLOCK + n.label.replaceAll('\n', ' / ')); out.push(n.about); }
  out.push('---', '# Legend', 'The coloured dots, bottom left.', Object.keys((x.flows ?? {})).map((k, i) => `- Dot ${i + 1}: ${(x.flows ?? {})[k].label}`).join('\n'));
  out.push('---', END, 'For checking only: edits here are ignored.');
  x.steps.forEach((s, i) => out.push(`**${i + 1}. ${s.title}**`, (s.sources ?? []).map(q => `- \`${q.file}\`: “${q.quote}”`).join('\n')));
  return out.join('\n\n') + '\n';
}

/** Compare the Markdown with the explainer: a list of [path in the YAML, new value]. */
function edits(md) {
  const found = [], put = (p, now, was) => { if (now !== was) found.push([p, now]); };
  const bad = m => { throw new Error(`${path.basename(mdFile)}: ${m}`); };
  const text = md.replace(/\r/g, '').replace(/<!--[\s\S]*?-->/g, ''), cut = text.indexOf(`\n${END}\n`);
  const blocks = (cut < 0 ? text : text.slice(0, cut)).split(/\n\s*\n/).map(b => b.trim()).filter(b => b && !/^-{3,}$/.test(b));
  const flat = b => b.split('\n').map(l => l.trim()).join(' ');
  const items = (b, n, where) => { const l = (b ?? '').split('\n').filter(t => t.trim()); if (l.length !== n || l.some(t => !/^\s*- [^:]+: *\S/.test(t))) bad(`${where}: expected ${n} lines like "- Name: text"`); return l.map(t => t.replace(/^\s*- [^:]+: */, '').trim()); };
  const head = blocks.findIndex(b => b.startsWith('## ')), nodesAt = blocks.indexOf('# Blocks'), legendAt = blocks.indexOf('# Legend');
  if (head !== 2 || nodesAt < 0 || legendAt < 0) bad('the title, subtitle, "# Blocks" or "# Legend" is missing');
  put(['title'], blocks[0].replace(/^# /, ''), L.title); put(['subtitle'], flat(blocks[1]), L.subtitle);
  const group = (list, mark) => list.reduce((g, b) => { if (b.startsWith(mark)) g.push([b]); else g.at(-1)?.push(b); return g; }, []);
  const chapters = group(blocks.slice(head, nodesAt), '## ');
  if (chapters.length !== L.steps.length) bad(`${chapters.length} chapters, the explainer has ${L.steps.length}. Adding or removing one needs a board too: do that in the YAML`);
  chapters.forEach((c, i) => {
    const s = L.steps[i], at = ['steps', i], where = `chapter ${i + 1}`, title = c[0].match(/^## (\d+)\. (.+)$/), meta = c[1]?.match(/^\*(.+?) · (.+)\*$/);
    if (!title || +title[1] !== i + 1) bad(`${where}: the heading must be "## ${i + 1}. title"`);
    if (!meta) bad(`${where}: the line "*${s.tag} · ${s.nav}*" is missing`);
    put([...at, 'title'], title[2].trim(), s.title); put([...at, 'tag'], meta[1], s.tag); put([...at, 'nav'], meta[2], s.nav);
    const rest = c.slice(2), list = m => { const k = rest.indexOf(m); return k < 0 ? undefined : rest.splice(k, 2)[1]; };
    const labels = list(LABELS), figures = list(FIGURES), picture = list(PICTURE), scene = list(SCENE);
    items(scene, s.scene ? 1 : 0, `${where}, animation`).forEach(t => put([...at, 'scene', 'alt'], t, s.scene.alt));
    items(picture, s.picture ? 2 : 0, `${where}, picture`).forEach((t, k) => put([...at, 'picture', ['caption', 'alt'][k]], t, s.picture[['caption', 'alt'][k]]));
    items(labels, s.labels?.length ?? 0, `${where}, labels`).forEach((t, k) => put([...at, 'labels', k, 'text'], t, s.labels[k].text));
    const keys = Object.keys(s.metrics ?? {});
    items(figures, keys.length, `${where}, figures`).forEach((t, k) => put([...at, 'metrics', keys[k], ...(s.metrics[keys[k]]?.value !== undefined ? ['value'] : [])], t, metricText(s.metrics[keys[k]])));
    const note = rest.filter(b => b.startsWith('>')), body = rest.filter(b => !b.startsWith('>')).map(flat);
    if (note.length !== (s.callout ? 1 : 0)) bad(`${where}: expected ${s.callout ? 'one' : 'no'} "> **...:**" note`);
    if (s.callout) {
      const m = flat(note[0].replace(/^> ?/gm, '')).match(/^\*\*(.+?):\*\* (.+)$/), kind = m && Object.keys(CALLOUT).find(k => CALLOUT[k] === m[1]);
      if (!kind) bad(`${where}: the note must start with **${Object.values(CALLOUT).join(':**, **')}:**`);
      put([...at, 'callout', 'kind'], kind, s.callout.kind); put([...at, 'callout', 'text'], m[2], s.callout.text);
    }
    if (!body.length) bad(`${where}: no text`);
    if (JSON.stringify(body) !== JSON.stringify(s.body)) found.push([[...at, 'body'], body]);
  });
  const nodes = group(blocks.slice(nodesAt + 1, legendAt), '### '), ids = Object.keys(L.nodes);
  if (nodes.length !== ids.length) bad(`${nodes.length} blocks, the explainer has ${ids.length}`);
  nodes.forEach((b, i) => {
    const n = L.nodes[ids[i]], at = ['nodes', ids[i]], label = n.label && b.splice(1, 1)[0];
    if (n.label && !label?.startsWith(BLOCK)) bad(`block ${n.name}: the line "${BLOCK}..." is missing`);
    put([...at, 'name'], b[0].replace(/^### /, ''), n.name); if (n.label) put([...at, 'label'], label.slice(BLOCK.length).split(' / ').join('\n'), n.label);
    if (b.length < 2) bad(`block ${n.name}: no text`);
    put([...at, 'about'], b.slice(1).map(flat).join(' '), n.about);
  });
  const flows = Object.keys((L.flows ?? {}));
  if (flows.length) items(blocks[legendAt + 2], flows.length, 'legend').forEach((t, i) => put(['flows', flows[i], 'label'], t, (L.flows ?? {})[flows[i]].label));
  return found;
}

// The file ends with a fingerprint of the text as it was written. It shows which side changed since: the Markdown, the YAML or both.
const print = md => createHash('sha256').update(md.replace(/\r/g, '').replace(/\n*<!-- fingerprint: \w+ -->\s*$/, '').trimEnd()).digest('hex').slice(0, 16);
const save = x => { const md = write(x); fs.writeFileSync(mdFile, `${md}\n<!-- fingerprint: ${print(md)} -->\n`); };
const md = fs.existsSync(mdFile) ? fs.readFileSync(mdFile, 'utf8') : null, written = md?.match(/<!-- fingerprint: (\w+) -->\s*$/)?.[1];
const mdEdited = md !== null && print(md) !== written, yamlEdited = written !== undefined && print(write(L)) !== written, force = args.includes('--force');
const both = `${show(mdFile)} and ${path.basename(yamlFile)} were both changed since the storyline was written`;

if (args.includes('--apply')) {
  if (md === null) stop(`no ${show(mdFile)} yet: run storyline.mjs without --apply first`);
  if (!mdEdited) { console.log(`no edits in ${show(mdFile)}${yamlEdited ? '. The YAML did change: run storyline.mjs without --apply to update the storyline' : ''}`); process.exit(); }
  const list = edits(md);
  if (yamlEdited && !force) {
    console.error(`These texts differ:\n${list.map(([p, v]) => `  ${p.join('.')}: storyline has ${JSON.stringify(v)}`).join('\n')}`);
    stop(`${both}. Put the storyline's edits in the YAML by hand and write it again with --force, or use --apply --force if the storyline is right everywhere`);
  }
  // Replace each text where it stands, from the end, so that comments and layout of the YAML stay as they are.
  const places = list.map(([p, value]) => {
    const [from, to] = doc.getIn(p, true).range, old = source.slice(from, to), indent = ' '.repeat(from - source.lastIndexOf('\n', from - 1) - 1);
    return {p, from, to, text: Array.isArray(value) ? value.map(v => `- ${JSON.stringify(v)}`).join(`\n${indent}`) + old.match(/\s*$/)[0] : JSON.stringify(value)};
  }).sort((a, b) => b.from - a.from);
  let next = source; for (const e of places) next = next.slice(0, e.from) + e.text + next.slice(e.to);
  const after = YAML.parse(next), same = v => JSON.stringify(v);
  for (const [p, value] of list) if (same(p.reduce((o, k) => o[k], after)) !== same(value)) throw new Error(`could not apply ${p.join('.')}; nothing was written`);
  fs.writeFileSync(yamlFile, next); save(after);
  list.forEach(([p]) => console.log(`changed: ${p[0] === 'steps' ? `chapter ${p[1] + 1} ${p.slice(2).join('.')}` : p.join('.')}`));
  const revoice = L.voice ? after.steps.filter((s, i) => spoken(s, after.voice) !== spoken(L.steps[i], L.voice)).map(s => s.id) : [];
  console.log(`${list.length} texts changed.${revoice.length ? ` New voice needed for: ${revoice.join(', ')} (voice.mjs), then run build.mjs` : list.length ? ' Run build.mjs' : ''}`);
} else {
  if (mdEdited && !force) {  // text that someone edited is only overwritten when nothing gets lost
    let left; try { left = edits(md).length; } catch (e) { left = e.message; }
    if (left) stop(yamlEdited ? `${both} (${left}). Run it with --apply to see the differences` : `${show(mdFile)} has edits that are not in the explainer (${left}). Put them in with --apply, or drop them with --force`);
  }
  save(L); console.log(`-> ${show(mdFile)}`);
}
