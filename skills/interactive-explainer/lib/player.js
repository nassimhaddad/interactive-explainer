// The explainer player: text panel, metrics, stepper and labels around an isostate board.
import {mountScene} from '@sebastianwessel/isostate/runtime';
import {scenes} from 'explainer:scenes';  // the project's own animations, or nothing: see build.mjs
import {mountStage} from './stage.js';

const L = window.EXPLAINER, NS = 'http://www.w3.org/2000/svg', N = L.steps.length;
const TRAVEL = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1100;
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
/** **strong**, *emphasis*, `code`, ==new term== */
const rich = s => esc(s).replace(/(\d) (s|ms|h|minutes|hours|seconds|words)\b/g, '$1\u00a0$2').replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
  .replace(/==([^=]+)==/g, '<dfn>$1</dfn>').replace(/\*([^*]+)\*/g, '<em>$1</em>');
const icon = id => L.icons[id] ?? '';
const $ = (sel, root = document) => root.querySelector(sel);
const html = s => { const t = document.createElement('template'); t.innerHTML = s.trim(); return t.content.firstChild; };

$('#app').innerHTML = `
<main class="card">
  <header><div><p class="crumbs">${L.crumbs.map(esc).join(' <i>/</i> ')}</p><h1>${esc(L.title)}</h1><p class="sub">${esc(L.subtitle)}</p></div>
    <ul class="facts"><li>${icon('clock')}${esc(L.minutes)} min</li><li>${icon('git-commit-horizontal')}${esc(L.version)}</li></ul></header>
  <section class="stage" aria-label="Diagram">
    <div class="board"></div>
    <ul class="metrics">${L.metrics.map(m => `<li data-id="${m.id}"><span>${icon(m.icon)}${esc(m.label)}</span><b>–</b></li>`).join('')}</ul>
    <div class="controls">${L.steps[0].clip ? '<button class="btn" id="mute"></button>' : ''}${L.steps.some(s => s.picture) ? `<button class="btn" id="picture" hidden>${icon('image')}Picture</button>` : ''}<button class="btn" id="replay">${icon('rotate-ccw')}Replay</button><button class="btn" id="pause"></button></div>
    <button class="begin" id="begin" hidden><i>${icon('play')}</i><b>Play</b><span>${esc(L.minutes)} min, with an AI-generated voice</span></button>
    <figure class="picture" hidden><img alt=""><figcaption></figcaption><button aria-label="Close the picture">${icon('x')}</button></figure>
    <div class="about" role="status" hidden></div>
    <ul class="legend">${Object.entries(L.flows).map(([id, f]) => `<li data-flow="${id}"><i style="background:${f.color}"></i>${esc(f.label)}</li>`).join('')}${L.animated ? '' : `<li class="tip">${icon('mouse-pointer-click')}click a block for details</li>`}</ul>
  </section>
  <nav class="steps card" aria-label="Chapters"><p><b>Chapters</b><span id="count"></span></p>
    <ol>${L.steps.map((s, i) => `<li><button data-i="${i}"><i>${i + 1}</i><span>${esc(s.nav)}</span></button></li>`).join('')}</ol></nav>
</main>
<aside><section class="card panel"><div class="text" aria-live="polite"></div>
    <div class="nav"><button class="btn" id="back">${icon('arrow-left')}Back</button><button class="btn go" id="next"><u></u><span></span>${icon('arrow-right')}</button></div>
    <p class="keys">${icon('keyboard')}<kbd>←</kbd><kbd>→</kbd> chapter · <kbd>R</kbd> replay · <kbd>Space</kbd> pause</p></section></aside>`;

// ---- board ----
/** Animated chapters have no blocks, links or labels: the code for those then works on an empty drawing that is never shown. */
const emptyDrawing = () => { const s = document.createElementNS(NS, 'svg'); s.innerHTML = '<g class="iso-floor-grid"></g>'; return s; };
const mounted = L.animated
  ? {controller: mountStage($('.board'), scenes, L.steps, {reduced: !TRAVEL, held: () => !$('#begin').hidden}), svg: emptyDrawing(), on() {}}
  : mountScene($('.board'), L.scene, {interactive: true, label: L.subtitle, controller: {transitionDuration: TRAVEL}});
const board = mounted.controller, svg = mounted.svg;
const add = (tag, attrs, parent) => { const n = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); parent?.append(n); return n; };
const nodeEl = id => svg.querySelector(`.iso-element[data-id="${id}"]`);
/** Where isostate put a node: the front corner of its footprint, in SVG units. */
const place = id => { const m = nodeEl(id).getAttribute('transform').match(/translate\(([-\d.e]+) ([-\d.e]+)\)/); return [+m[1], +m[2]]; };
const at = s => Object.entries(s.nodes)[0], pos = v => (Array.isArray(v) ? v : v.at);

for (const [id, n] of Object.entries(L.nodes)) {
  const g = nodeEl(id);
  g.setAttribute('role', 'button'); g.setAttribute('tabindex', '0'); g.setAttribute('aria-label', `${n.name}: details`);
  if (!n.label) continue;
  const t = add('text', {class: n.light ? 'face light' : 'face', transform: `scale(${1 / n.size})`, 'text-anchor': 'middle'}, g);
  n.label.split('\n').forEach((line, i, all) => { add('tspan', {x: 0, y: all.length > 1 ? -57 + i * 18 : -48, class: i ? 'small' : ''}, t).textContent = line; });
  // A block gets narrower towards its front corner: text that would stick out is drawn smaller.
  document.fonts.ready.then(() => [...t.children].forEach((s, i) => { const room = i ? 104 : 164, w = s.getComputedTextLength(); if (w > room) s.style.fontSize = `${parseFloat(getComputedStyle(s).fontSize) * room / w}px`; }));
}
// The floor grid fades out towards the edges of what the camera shows.
const defs = add('defs', {}, svg);
defs.innerHTML = '<radialGradient id="fade"><stop stop-color="#fff"/><stop offset=".45" stop-color="#fff" stop-opacity=".75"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient><mask id="floor" maskUnits="userSpaceOnUse" x="-4000" y="-4000" width="12000" height="12000"><ellipse fill="url(#fade)"/></mask>';
// isostate draws arrowheads flat on the floor, where they get thin. These replace them (one marker per colour).
const strokes = new Set(L.scene.scenes.flatMap(s => s.connectors.map(c => c.style.stroke)).filter(c => c.startsWith('#')));
defs.innerHTML += [...strokes].map(c => `<marker id="a${c.slice(1)}" viewBox="0 0 20 16" refX="17" refY="8" markerWidth="20" markerHeight="16" markerUnits="userSpaceOnUse" orient="auto-start-reverse"><path d="M1 1 19 8 1 15Z" fill="${c}"/></marker>`).join('');
add('style', {}, svg).textContent = '.iso-connector-start,.iso-connector-end{display:none}' + [...strokes].map(c => ['start', 'end'].map(e => `.iso-connector:has(>.iso-connector-${e})>.iso-connector-shaft[stroke="${c}"]{marker-${e}:url(#a${c.slice(1)})}`).join('')).join('');
const spot = $('ellipse', defs);
$('.iso-floor-grid', svg).setAttribute('mask', 'url(#floor)');
const follow = ({viewBox: v}) => { spot.setAttribute('cx', v.minX + v.width / 2); spot.setAttribute('cy', v.minY + v.height / 2); spot.setAttribute('rx', v.width * 0.62); spot.setAttribute('ry', v.width * 0.5); };
board.on('camera-change', follow);

// ---- labels: rounded pills that stay attached to a node, or to a point on the grid ----
const layer = add('g', {class: 'pills'}, svg);
const pills = new Map();
let origin;  // SVG position of grid point (0, 0)
function gridPoint([x, y]) {
  if (!origin) {
    const [id, v] = at(L.steps[0]), half = L.nodes[id].size / 2, [px, py] = place(id), [gx, gy] = pos(v);
    origin = [px - (gx - gy) * 32, py - (gx + gy + 2 * half) * 16];
  }
  return [origin[0] + (x - y) * 32, origin[1] + (x + y) * 16];
}
function pillPoint(l) {
  if (!l.on) return gridPoint(l.at);
  const [x, y] = place(l.on), s = L.nodes[l.on].size * 64, tile = L.nodes[l.on].shape === 'tile';
  return {top: [x, y - s * (tile ? 0.76 : 0.94)], bottom: [x, y + (tile ? 14 : 22)], right: [x + s * 0.42, y - s * 0.4], left: [x - s * 0.42, y - s * 0.4]}[l.side ?? 'top'];
}
const setPill = p => { const [x, y] = pillPoint(p.l); p.g.setAttribute('transform', `translate(${x + (p.l.dx ?? 0)} ${y + (p.l.dy ?? 0)})`); };
function showPills(step) {
  const want = new Map((step.labels ?? []).map(l => [`${l.on ?? l.at}|${l.side ?? 'top'}|${l.text}|${l.tone ?? ''}`, l]));
  for (const [k, p] of pills) if (!want.has(k)) { pills.delete(k); p.g.classList.remove('in'); setTimeout(() => p.g.remove(), 250); }
  let delay = 0;
  for (const [k, l] of want) {
    if (pills.has(k)) { const p = pills.get(k); p.l = l; setPill(p); continue; }
    const g = add('g', {class: `pill ${l.tone ?? ''}`}, layer), inner = add('g', {class: 'inner'}, g);
    const text = add('text', {'text-anchor': 'middle', y: 6}, inner); text.textContent = l.text;
    const ic = l.icon ? 26 : 0, w = text.getComputedTextLength() + 36 + ic;
    text.setAttribute('x', ic / 2);
    const rect = (y, cls) => { const r = add('rect', {x: -w / 2, y: -19 + y, width: w, height: 38, rx: 19, class: cls}); inner.insertBefore(r, text); };
    rect(3.5, 'under'); rect(0, 'over');
    if (l.icon) { const i = add('g', {transform: `translate(${-w / 2 + 15} -10)`, class: 'pi'}, inner); i.innerHTML = icon(l.icon); $('svg', i).setAttribute('width', 20); $('svg', i).setAttribute('height', 20); }
    const p = {g, l}; pills.set(k, p); setPill(p);
    setTimeout(() => g.classList.add('in'), TRAVEL ? 60 + 110 * delay++ : 0);
  }
}
board.on('progress-change', () => pills.forEach(setPill));
// isostate's animation can end a rounding error away from the chapter, and then leaves out blocks that appear exactly there. Land on it.
board.on('progress-change', p => { const to = L.scene.scenes[step + 1].progress; if (p !== to && Math.abs(p - to) < 1e-6 && !board.isPaused()) board.setProgress(to); });

// ---- steps ----
function metric(id, v) {
  const li = $(`.metrics [data-id="${id}"]`); li.hidden = v == null;
  const b = $('b', li), value = v?.value ?? v ?? '–', tone = v?.tone ?? '';
  if (li.className !== tone) li.className = tone;
  if (b.textContent === String(value)) return;
  b.textContent = value;
  b.getAnimations().forEach(a => a.cancel());
  if (TRAVEL) b.animate([{opacity: 0, translate: '0 5px'}, {opacity: 1, translate: '0 0'}], 260);
}
const CALLOUT = {key: ['sparkles', 'Why it matters'], good: ['lightbulb', 'Good to know'], watch: ['triangle-alert', 'Keep in mind']};
let step = 0, swap;
function paint() {
  const s = L.steps[step], c = s.callout && CALLOUT[s.callout.kind];
  const text = $('.text');
  text.innerHTML = `<p class="head"><span>Chapter ${step + 1} / ${N}</span><b class="tag ${esc(s.tag.toLowerCase())}">${esc(s.tag)}</b></p><h2>${esc(s.title)}</h2>${s.body.map(p => `<p>${rich(p)}</p>`).join('')}
    ${c ? `<div class="callout ${s.callout.kind}"><i>${icon(c[0])}</i><div><b>${c[1]}</b><p>${rich(s.callout.text)}</p></div></div>` : ''}
    ${s.sources.length ? `<details><summary>${icon('file-code')}Where this comes from</summary>${sourceList(s.sources)}</details>` : ''}`;
  text.scrollTop = 0;
  if (TRAVEL) text.animate([{opacity: 0, translate: '0 6px'}, {opacity: 1, translate: '0 0'}], {duration: 280, easing: 'ease-out'});
  L.metrics.forEach(m => metric(m.id, s.metrics?.[m.id]));
  const used = Object.values(s.links ?? {}).flatMap(l => [l.out?.kind, l.back?.kind]);
  document.querySelectorAll('[data-flow]').forEach(li => { li.hidden = !used.includes(li.dataset.flow); });
  $('#count').textContent = `${step + 1} of ${N}`;
  document.querySelectorAll('.steps button').forEach((b, i) => { b.className = i < step ? 'done' : i === step ? 'now' : ''; b.toggleAttribute('aria-current', i === step); });
  $('#back').disabled = !step;
  $('#next').disabled = step === N - 1;
  $('#next span').textContent = step === N - 1 ? 'The end' : `Next: ${L.steps[step + 1].nav}`;
  hideAbout(); cuePicture();
}
const sourceList = list => `<ul class="sources">${list.map(s => `<li><code>${esc(s.file)}:${s.line}</code><q>${esc(s.quote)}</q></li>`).join('')}</ul>`;
// ---- picture of a chapter: opens by itself once the board has been seen, and stays until the reader closes it or moves on ----
const figure = $('.picture');
let wait = 0, seen = 0;  // wait: ms until the picture opens, 0 when it has nothing left to do by itself
function showPicture(on) {
  wait = 0; figure.hidden = !on;
  $('#picture')?.setAttribute('aria-pressed', on);
}
/** Closed again, with the clock at zero: for a new chapter or a replay. */
function cuePicture() {
  const p = L.steps[step].picture;
  showPicture(false); if ($('#picture')) $('#picture').hidden = !p;
  if (!p) return;
  const img = $('img', figure); img.src = p.src; img.alt = p.alt; img.style.background = p.background ? `#${p.background}` : '';
  $('figcaption', figure).textContent = p.caption;
  wait = Math.max(1, p.after * 1000); seen = performance.now();
}
function pictureTick() {
  const now = performance.now(), dt = now - seen; seen = now;
  // Not while the board is paused, before the first click on Play, or over details that someone is reading.
  if (!wait || board.isPaused() || !$('#begin').hidden || !about.hidden) return;
  wait -= dt; if (wait <= 0) showPicture(true);
}

// ---- voice: each chapter speaks as it opens; the next one follows by itself GAP ms after the last word ----
const VOICE = !!L.steps[0].clip, GAP = 4000;
const audio = $('#app').appendChild(document.createElement('audio'));
audio.preload = 'auto';
let playing = false, spokenMs = 0, restMs = 0, last = 0;  // restMs: how much of the pause after the voice has passed
/** From the top of the current chapter. */
function cue() {
  spokenMs = restMs = 0; last = performance.now();
  audio.pause(); audio.dataset.gone = '';
  const {src} = L.steps[step].clip;
  if (src) { audio.src = src; audio.dataset.gone = 'no'; } else audio.removeAttribute('src');
  if (playing) speak();
  progress();
}
function speak() {
  if (audio.dataset.gone === 'no' && !audio.ended) audio.play().catch(e => {
    if (e.name === 'NotAllowedError') { setPlaying(false); $('#begin').hidden = false; }   // the browser wants a click first
    else if (e.name !== 'AbortError') audio.dataset.gone = '';                              // can't play it: keep the timing, silently
  });
}
audio.onerror = () => { audio.dataset.gone = ''; };
function setPlaying(on) {
  playing = on; last = performance.now();
  if (on) { $('#begin').hidden = true; speak(); } else audio.pause();
  $('.text').setAttribute('aria-live', on ? 'off' : 'polite');
  pauseButton();
}
const total = () => L.steps[step].clip.seconds * 1000;
const finished = () => step === N - 1 && spokenMs >= total();
function progress() { $('#next u').style.width = step === N - 1 ? 0 : `${Math.min(1, (spokenMs + restMs) / (total() + GAP)) * 100}%`; }
function tick() {
  const now = performance.now(), dt = now - last; last = now;
  if (!playing) return;
  if (audio.dataset.gone === 'no') spokenMs = audio.ended ? total() : Math.min(audio.currentTime * 1000, total() - 1); else spokenMs = Math.min(total(), spokenMs + dt);
  if (finished()) return setPlaying(false);
  // Someone reading a block's details or the sources isn't pulled away.
  if (spokenMs >= total() && about.hidden && !$('.text details[open]')) restMs += dt;
  progress();
  if (restMs >= GAP) go(step + 1);
}
function setMuted(on) { audio.muted = on; $('#mute').innerHTML = icon(on ? 'volume-x' : 'volume-2'); $('#mute').setAttribute('aria-label', on ? 'Voice on' : 'Voice off'); $('#mute').title = on ? 'Voice on' : 'Voice off'; }

/** Scene 0 is the empty board, so step i is scene i + 1. */
function go(i, {instant = false} = {}) {
  if (i < 0 || i >= N) return;
  const from = step; step = i;
  if (board.isPaused()) board.resume();
  history.replaceState(null, '', `#step-${i + 1}`);
  paint(); clearTimeout(swap);
  if (VOICE) cue(); pauseButton();
  const s = L.steps[i], dim = () => { for (const id in L.nodes) nodeEl(id).classList.toggle('dim', !!s.nodes[id]?.dim); };
  // Labels of the old step leave first; the new ones arrive when their blocks are in place.
  if (from !== i) for (const [k, p] of pills) if (!(s.labels ?? []).some(l => l.text === p.l.text && String(l.on ?? l.at) === String(p.l.on ?? p.l.at))) { pills.delete(k); p.g.classList.remove('in'); setTimeout(() => p.g.remove(), 250); }
  if (instant || !TRAVEL) board.setProgress(L.scene.scenes[i + 1].progress); else board.setSceneIndex(i + 1);
  pauseButton();  // an animation with reduced motion starts as a still
  dim(); links(s); swap = setTimeout(() => showPills(s), instant || !TRAVEL ? 60 : TRAVEL * 0.8);
}
/** Arrows that the step doesn't have fade out at once, before the blocks they touch start to move. */
function links(s) {
  svg.querySelectorAll('.iso-connector').forEach(c => c.classList.toggle('leaving', !s?.links?.[c.dataset.id.replace(/-back$/, '')]));
}
function replay() {
  if (board.isPaused()) board.resume();
  if (VOICE) { audio.pause(); setPlaying(true); audio.pause(); }
  showPicture(false);
  clearTimeout(swap); pills.forEach(p => p.g.remove()); pills.clear();
  board.setProgress(L.scene.scenes[step].progress); links(L.steps[step - 1]);
  setTimeout(() => go(step), TRAVEL ? 450 : 30);
}
/** The picture, the voice and the move to the next chapter stop and go together. */
function setPaused(on) {
  if (on) board.pause(); else if (board.isPaused()) { board.resume(); board.setSceneIndex(step + 1); }  // finish a step that was paused half-way
  if (VOICE) setPlaying(!on);
  pauseButton();
}
function toggle() {
  if (VOICE && finished() && !playing) { playing = true; go(0); setPlaying(true); }
  else setPaused(VOICE ? playing : !board.isPaused());
}
function pauseButton() {
  const on = VOICE ? playing : !board.isPaused();
  $('#pause').innerHTML = on ? `${icon('pause')}Pause` : VOICE && finished() ? `${icon('rotate-ccw')}Again` : `${icon('play')}Play`;
}
/** Moving by hand also starts the voice the first time; after that it respects a pause. */
function move(i) {
  if (i < 0 || i >= N) return;
  const first = !$('#begin').hidden;
  if (VOICE && (first || finished())) { $('#begin').hidden = true; playing = true; }
  go(i);
  if (VOICE) setPlaying(playing);
}

// ---- details of a block ----
const about = $('.about');
let shown;
function hideAbout() { about.hidden = true; if (shown) nodeEl(shown).classList.remove('picked'); shown = null; }
function showAbout(id) {
  if (shown === id) return hideAbout();
  hideAbout(); shown = id; nodeEl(id).classList.add('picked');
  const n = L.nodes[id];
  about.innerHTML = `<button aria-label="Close">${icon('x')}</button><h3>${esc(n.name)}</h3><p>${rich(n.about)}</p>${sourceList(n.sources)}`;
  about.hidden = false; $('button', about).onclick = hideAbout;
}
mounted.on('element-click', e => { if (L.nodes[e.id]) showAbout(e.id); });

$('#next').onclick = () => move(step + 1);
$('#back').onclick = () => move(step - 1);
$('#begin').onclick = () => { setPlaying(true); };
if (VOICE) { $('#mute').onclick = () => setMuted(!audio.muted); setMuted(false); setInterval(tick, 100); }
if ($('#picture')) { $('#picture').onclick = () => showPicture(figure.hidden); $('button', figure).onclick = () => showPicture(false); setInterval(pictureTick, 100); }
$('#replay').onclick = replay;
$('#pause').onclick = toggle;
$('.steps').onclick = e => { const b = e.target.closest('button'); if (b) move(+b.dataset.i); };
// After a mouse click on a button, Space must still mean play / pause. Keyboard users (detail 0) keep their focus.
addEventListener('click', e => { if (e.detail) e.target.closest?.('button, summary')?.blur(); });
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const node = document.activeElement?.closest?.('.iso-element');
  if (node && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); return showAbout(node.dataset.id); }
  if (e.key === 'Escape') return about.hidden ? showPicture(false) : hideAbout();
  if (e.target.matches?.('input')) return;
  if (e.key === 'ArrowRight') move(step + 1); else if (e.key === 'ArrowLeft') move(step - 1);
  else if (e.key === 'r' || e.key === 'R') replay();
  else if (e.key === ' ' && !e.target.closest?.('button, summary')) { e.preventDefault(); toggle(); }
});

const start = +(location.hash.match(/^#step-(\d+)$/)?.[1] ?? 1) - 1;
document.fonts.ready.then(() => { follow(board.getCameraState()); step = Math.min(Math.max(start, 0), N - 1); go(step, {instant: step > 0}); if (VOICE) setPlaying(true); });
