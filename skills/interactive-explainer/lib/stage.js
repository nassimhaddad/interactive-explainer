// Animated chapters: a canvas with its own clock, and buttons and sliders below it. It takes the place of the isometric board
// and answers to the same few calls (pause, resume, setSceneIndex...), so the rest of the player needs no second version.
export const W = 800, H = 460;

export function mountStage(host, scenes, steps, {reduced, held}) {
  host.classList.add('animated');
  host.innerHTML = '<div class="screen"><canvas role="img"></canvas></div><div class="tools"></div>';
  const screen = host.firstChild, canvas = screen.firstChild, tools = host.lastChild, ctx = canvas.getContext('2d');
  let scale = 1, labels = [], scene, shown = -1, t = 0, paused = false, last = 0;

  // ---- what a scene can use ----
  const button = (text, on) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'tool'; b.textContent = text; b.onclick = on; return b; };
  /** A control: `value`, `touched` (the reader used it), and `set` for the scene itself, which never overrules the reader. */
  function control(value, paint, onChange) {
    const c = {value, touched: false, set(v) { if (!c.touched && v !== c.value) { c.value = v; paint(v); onChange?.(v); } }, reset() { c.touched = false; }};
    c.use = v => { c.touched = true; c.value = v; paint(v); onChange?.(v); if (reduced && paused) advance(3); render(); };
    paint(value);
    return c;
  }
  const kit = {
    W, H, ctx, reduced,
    get scale() { return scale; },
    /** True on a phone, where labels are large compared with the drawing: a scene can then leave out or move the less important ones. */
    get small() { return scale < 0.6; },
    /** Text on the canvas: at least 11 real pixels high, so it stays readable on a phone, and moved or made smaller to stay inside. Its box is checked by shoot.mjs. */
    label(text, x, y, {size = 16, color = '#fff', align = 'center', weight = 600, box = null, alpha = 1} = {}) {
      if (alpha <= 0.01) return;
      let px = Math.max(size, 11 / scale); const lines = String(text).split('\n');
      ctx.save(); ctx.globalAlpha *= alpha; ctx.textAlign = align; ctx.textBaseline = 'middle';
      const measure = () => { ctx.font = `${weight} ${px}px JB, monospace`; return Math.max(...lines.map(l => ctx.measureText(l).width)); }, pad = box ? 9 : 0;
      let w = measure(); if (w > W - 40) { px *= (W - 40) / w; w = measure(); }
      const shift = align === 'center' ? w / 2 : align === 'right' ? w : 0, h = lines.length * px * 1.3, left = Math.min(W - 6 - pad - w, Math.max(6 + pad, x - shift)); x = left + shift;
      const m = ctx.getTransform(), k = canvas.width / W;
      if (box) { ctx.fillStyle = box; ctx.beginPath(); ctx.roundRect(left - pad, y - h / 2 - 4, w + 2 * pad, h + 8, 9); ctx.fill(); }
      ctx.fillStyle = color; lines.forEach((l, i) => ctx.fillText(l, x, y - h / 2 + (i + 0.5) * px * 1.3)); ctx.restore();
      labels.push([lines.join(' '), ((left - pad) * m.a + m.e) / k, ((y - h / 2) * m.d + m.f) / k, ((left + w + pad) * m.a + m.e) / k, ((y + h / 2) * m.d + m.f) / k]);
    },
    toggle(text, value, onChange) {
      const b = button(text, () => c.use(!c.value)), c = control(value, v => b.setAttribute('aria-pressed', v), onChange); tools.append(b); return c;
    },
    choice(name, options, value, onChange) {
      const g = document.createElement('div'); g.className = 'choice'; g.setAttribute('role', 'group'); g.setAttribute('aria-label', name);
      const all = options.map(([v, text]) => button(text, () => c.use(v))), c = control(value, v => all.forEach((b, i) => b.setAttribute('aria-pressed', options[i][0] === v)), onChange);
      g.append(...all); tools.append(g); return c;
    },
    slider(text, {min, max, step = 'any', value, format = String}, onChange) {
      const l = document.createElement('label'), i = document.createElement('input'), o = document.createElement('output'), s = document.createElement('span');
      s.textContent = text; Object.assign(i, {type: 'range', min, max, step}); l.append(s, i, o); tools.append(l);
      const c = control(value, v => { i.value = v; o.textContent = format(v); i.setAttribute('aria-valuetext', format(v)); }, onChange);
      i.oninput = () => c.use(+i.value); return c;
    },
    button(text, onClick) { const b = button(text, () => { onClick(); if (reduced && paused) advance(3); render(); }); tools.append(b); return b; },
  };

  // ---- the clock ----
  const advance = seconds => { for (let left = seconds; left > 1e-6; left -= 1 / 30) { const dt = Math.min(left, 1 / 30); t += dt; scene.step?.(dt, t); } };
  function render() {
    if (!scene) return;
    labels = []; const k = canvas.width / W;
    ctx.setTransform(k, 0, 0, k, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.save(); scene.draw(ctx, t); ctx.restore();
    canvas.dataset.time = t.toFixed(2);
  }
  function open(i) {
    shown = i; t = 0; tools.replaceChildren(); scene = null; ctx.clearRect(0, 0, canvas.width, canvas.height);
    const s = steps[i]; if (!s) return;
    scene = scenes[s.scene.name](kit); canvas.setAttribute('aria-label', s.scene.alt); canvas.dataset.scene = s.scene.name;
    if (reduced) { advance(s.scene.still); paused = true; }  // a still picture; Play starts it
    render();
  }
  function fit() {
    const r = screen.getBoundingClientRect(), w = Math.min(r.width, (r.height || 1e9) * W / H), d = Math.min(devicePixelRatio || 1, 2);
    scale = Math.max(w / W, 0.1); canvas.style.width = `${w}px`; canvas.style.height = `${w * H / W}px`;
    canvas.width = Math.round(w * d); canvas.height = Math.round(w * H / W * d); render();
  }
  new ResizeObserver(fit).observe(screen);
  requestAnimationFrame(function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (scene && !paused && !held()) { t += dt; scene.step?.(dt, t); render(); }
    requestAnimationFrame(frame);
  });
  // For the test scripts: go to a moment of this chapter and stop there; read the labels that are on the canvas.
  host.stage = {seek(seconds) { open(shown); if (seconds > t) advance(seconds - t); paused = true; render(); }, labels: () => labels, time: () => t};

  return {
    isPaused: () => paused, pause() { paused = true; }, resume() { paused = false; },
    setSceneIndex(i) { if (i - 1 !== shown) open(i - 1); }, setProgress(i) { if (i - 1 !== shown) open(i - 1); },
    on() {}, getCameraState: () => ({viewBox: {minX: 0, minY: 0, width: 1, height: 1}}),
  };
}
