// The colours. `theme:` in the YAML changes them: a map, or the path of a YAML file with that map.
// `primary` alone is enough, the rest follows from it. Any colour below can also be set by itself.
import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';

const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
/** `a` with a share `k` of `b` in it. */
const mix = (a, b, k) => { const x = rgb(a), y = rgb(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
const HEX = /^#[0-9a-f]{6}$/i;

function derive(p) {
  const w = k => mix(p, '#ffffff', k), ink = mix(p, '#1c2430', 0.5);
  return {
    primary: p, ink, border: w(0.45), tint: w(0.91), surface: w(0.96), line: w(0.77), field: w(0.85), mark: w(0.76), progress: w(0.26),
    heading: '#24292d', text: '#393e43', muted: '#666f77',
    accent: '#ee9d52', good: '#3f9462', warn: '#d9942b', bad: '#c25546',
    blocks: {  // [top from, top to, left side, right side], light to dark
      white: ['#ffffff', w(0.96), w(0.88), w(0.8)], tint: [w(0.96), w(0.89), w(0.81), w(0.73)], soft: [w(0.87), w(0.78), w(0.69), w(0.6)],
      mid: [w(0.74), w(0.62), w(0.58), w(0.5)], deep: [w(0.42), w(0.22), ink, p],
    },
  };
}
export const DEFAULT = '#2b5872';

export function theme(value, dir) {
  if (typeof value === 'string') {
    const f = path.resolve(dir, value);
    if (!fs.existsSync(f)) throw new Error(`no theme file ${value}`);
    value = YAML.parse(fs.readFileSync(f, 'utf8'));
  }
  const {blocks = {}, ...own} = value ?? {}, base = derive(HEX.test(own.primary ?? '') ? own.primary : DEFAULT);
  for (const [k, v] of Object.entries(own)) if (!(k in base)) throw new Error(`theme: unknown colour "${k}" (known: ${Object.keys(base).join(', ')})`); else if (!HEX.test(v)) throw new Error(`theme: ${k} must look like "#2b5872"`);
  for (const [k, v] of Object.entries(blocks)) if (!base.blocks[k] || v?.length !== 4 || !v.every(c => HEX.test(c))) throw new Error(`theme: blocks.${k} must be one of ${Object.keys(base.blocks).join(', ')}, with 4 colours`);
  return {...base, ...own, blocks: {...base.blocks, ...blocks}};
}
/** Dots and other colours in the YAML: "#rrggbb", or the name of a theme colour. */
export const colour = (t, c) => (HEX.test(c) ? c : c === 'light' ? '#ffffff' : typeof t[c] === 'string' ? t[c] : null);
export const cssVariables = t => `:root{${Object.entries(t).filter(([, v]) => typeof v === 'string').map(([k, v]) => `--${k}:${v}`).join(';')}}`;
