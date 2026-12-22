// Isometric blocks with a 3D object on top, drawn as SVG assets for isostate.
// An asset is a square of 64 px per grid cell; its bottom centre is the front corner of the node's footprint.
/** Whether a block needs light text. */
export const isDark = color => color === 'deep';

/** Closed polygon with rounded corners. */
function rounded(points, r) {
  const at = (a, b) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.min(r, d / 2) / d; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; };
  const n = points.length;
  return points.map((p, i) => {
    const a = at(p, points[(i + n - 1) % n]), b = at(p, points[(i + 1) % n]);
    return `${i ? 'L' : 'M'}${a.map(v => v.toFixed(1))} Q${p} ${b.map(v => v.toFixed(1))}`;
  }).join(' ') + 'Z';
}

const SHAPES = {tile: {fill: 0.44, height: 26, r: 26}, block: {fill: 0.405, height: 66, r: 20}, cylinder: {fill: 0.3, height: 74}};

/** SVG for one node. `sprite` is a data URI. */
export function nodeSvg({shape = 'block', size, color = 'white', sprite, spriteWidth}, theme) {
  const s = SHAPES[shape], tones = theme.blocks[color], c = tones && {top: tones.slice(0, 2), left: tones[2], right: tones[3]}, INK = theme.ink;
  if (!s || !c) throw new Error(`unknown shape or colour: ${shape}, ${color}`);
  const box = size * 64, w = box * s.fill, d = w / 2, cx = box / 2, base = box - size * 16, top = base - s.height;
  const sw = spriteWidth ?? w * (shape === 'tile' ? 1.15 : shape === 'cylinder' ? 0.95 : 1.3), sy = top + d * 0.5;
  const defs = `<defs><linearGradient id="t" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${c.top[0]}"/><stop offset="1" stop-color="${c.top[1]}"/></linearGradient>
    <linearGradient id="s"><stop stop-color="${c.left}"/><stop offset=".35" stop-color="${c.top[0]}"/><stop offset="1" stop-color="${c.right}"/></linearGradient>
    <filter id="b" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="9"/></filter></defs>`;
  let body;
  if (shape === 'cylinder') {
    const ry = w * 0.42;
    body = `<ellipse cx="${cx}" cy="${base + 8}" rx="${w * 1.12}" ry="${ry * 1.15}" fill="${INK}" opacity=".22" filter="url(#b)"/>
      <path d="M${cx - w} ${top}V${base}A${w} ${ry} 0 0 0 ${cx + w} ${base}V${top}" fill="url(#s)" stroke="${INK}" stroke-width="3"/>
      <ellipse cx="${cx}" cy="${top}" rx="${w}" ry="${ry}" fill="url(#t)" stroke="${INK}" stroke-width="3"/>`;
  } else {
    const diamond = y => [[cx, y - d], [cx + w, y], [cx, y + d], [cx - w, y]];
    const hull = rounded([[cx, top - d], [cx + w, top], [cx + w, base], [cx, base + d], [cx - w, base], [cx - w, top]], s.r);
    body = `<path d="${rounded(diamond(base + 9), 20)}" fill="${INK}" opacity=".26" filter="url(#b)"/>
      <clipPath id="h"><path d="${hull}"/></clipPath>
      <g clip-path="url(#h)"><rect width="${cx}" height="${box}" fill="${c.left}"/><rect x="${cx}" width="${cx}" height="${box}" fill="${c.right}"/>
      <path d="${rounded(diamond(top), s.r * 0.8)}" fill="url(#t)" stroke="#fff" stroke-opacity=".75" stroke-width="3.5"/></g>
      <path d="${hull}" fill="none" stroke="${INK}" stroke-width="3"/>`;
  }
  const image = sprite ? `<image href="${sprite}" x="${cx - sw / 2}" y="${sy - sw}" width="${sw}" height="${sw}" preserveAspectRatio="xMidYMax meet"/>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${box} ${box}" width="${box * 2}" height="${box * 2}">${defs}${body}${image}</svg>`;
}
