// Checks the shape of an explainer before anything is built, with messages that say what to change.
export function validate(x) {
  const bad = [], need = (o, keys, where) => keys.forEach(k => { if (o?.[k] === undefined || o[k] === null || o[k] === '') bad.push(`${where}: \`${k}\` is missing`); });
  const point = p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite);
  if (!x || typeof x !== 'object') return ['the YAML is empty'];
  need(x, ['title', 'crumbs', 'subtitle', 'version', ...(x.animations ? [] : ['nodes']), 'steps'], 'top level');
  if (bad.length) return bad;
  if (!Array.isArray(x.crumbs)) bad.push('top level: `crumbs` must be a list');
  if (!Array.isArray(x.steps) || x.steps.length < 3 || x.steps.length > 12) return [...bad, 'top level: `steps` must be a list of 3 to 12 chapters'];
  if (x.voice) need(x.voice, ['model', 'name', 'instructions'], 'voice');
  (x.metrics ?? []).forEach((m, i) => need(m, ['id', 'label', 'icon'], `metrics ${i + 1}`));
  for (const [id, f] of Object.entries(x.flows ?? {})) need(f, ['color', 'label'], `flow ${id}`);
  for (const [id, n] of Object.entries(x.nodes ?? {})) {
    need(n, ['name', 'about', 'color'], `block ${id}`);
    if (!n?.sprite && !n?.picture) bad.push(`block ${id}: give it a \`sprite\` or a \`picture\``);
    if (n?.sources && !Array.isArray(n.sources)) bad.push(`block ${id}: \`sources\` must be a list`);
    for (const s of Array.isArray(n?.sources) ? n.sources : []) need(s, ['file', 'quote'], `block ${id}, sources`);
  }
  const seen = new Set();
  x.steps.forEach((s, i) => {
    const at = `chapter ${s?.id ?? i + 1}`;
    need(s, ['id', 'nav', 'tag', 'title', 'body', x.animations ? 'scene' : 'nodes'], at);
    if (!s?.body || !(x.animations ? s.scene : s.nodes)) return;
    if (seen.has(s.id)) bad.push(`${at}: this id is used twice`); seen.add(s.id);
    if (!/^[\w-]+$/.test(s.id)) bad.push(`${at}: the id may only have letters, digits, - and _`);
    if (!Array.isArray(s.body) || !s.body.length || s.body.some(p => typeof p !== 'string')) bad.push(`${at}: \`body\` must be a list of texts (put quotes around a text with ": " in it)`);
    if (s.callout && (!['key', 'good', 'watch'].includes(s.callout.kind) || !s.callout.text)) bad.push(`${at}: \`callout\` needs a text, and a kind that is key, good or watch`);
    if (s.picture !== undefined) {
      const p = s.picture; need(p, ['file', 'caption', 'alt'], `${at}, picture`);
      if (p?.file && !/\.(png|jpe?g|webp|gif)$/i.test(p.file)) bad.push(`${at}, picture: ${p.file} must be a png, jpg, webp or gif (of a gif, only the first frame is shown)`);
      if (p?.crop !== undefined && !(Array.isArray(p.crop) && p.crop.length === 4 && p.crop.every(v => Number.isInteger(v) && v >= 0) && p.crop[2] && p.crop[3])) bad.push(`${at}, picture: \`crop\` must be [x, y, width, height] in pixels of the original`);
      if (p?.after !== undefined && !(Number.isFinite(p.after) && p.after >= 0)) bad.push(`${at}, picture: \`after\` must be a number of seconds`);
      if (p?.background !== undefined && !/^[0-9a-f]{6}$/i.test(p.background)) bad.push(`${at}, picture: \`background\` must be a hex colour without #, in quotes`);
    }
    if (x.animations) {  // animated chapters: no blocks, links, labels or figures
      need(s.scene, ['name', 'alt'], `${at}, scene`);
      if (s.scene.still !== undefined && !(Number.isFinite(s.scene.still) && s.scene.still >= 0)) bad.push(`${at}, scene: \`still\` must be a number of seconds`);
      for (const k of ['nodes', 'links', 'labels', 'metrics']) if (s[k]) bad.push(`${at}: \`${k}\` can't be used in an explainer with \`animations\``);
      for (const q of s.sources ?? []) need(q, ['file', 'quote'], `${at}, sources`);
      return;
    }
    if (s.scene) bad.push(`${at}: \`scene\` needs \`animations\` at the top level`);
    if (!Object.keys(s.nodes).length) bad.push(`${at}: \`nodes\` is empty`);
    for (const [id, v] of Object.entries(s.nodes)) {
      if (!x.nodes[id]) bad.push(`${at}: block "${id}" is not in the top-level \`nodes\``);
      if (!point(Array.isArray(v) ? v : v?.at)) bad.push(`${at}: block "${id}" needs a position [x, y]`);
    }
    for (const [id, l] of Object.entries(s.links ?? {})) {
      if (!Array.isArray(l?.route) || l.route.length < 2 || !l.route.every(point)) bad.push(`${at}: link "${id}" needs a \`route\` of two or more [x, y] points`);
      for (const f of [l?.out, l?.back]) if (f && !x.flows?.[f.kind]) bad.push(`${at}: link "${id}" uses the unknown flow "${f.kind}"`);
    }
    for (const l of s.labels ?? []) {
      if (!l.text) bad.push(`${at}: a label has no text`);
      if (l.on ? !s.nodes[l.on] : !point(l.at)) bad.push(`${at}: label "${l.text}" must be \`on\` a block of this chapter, or \`at\` [x, y]`);
    }
    for (const q of s.sources ?? []) need(q, ['file', 'quote'], `${at}, sources`);
  });
  return bad;
}
