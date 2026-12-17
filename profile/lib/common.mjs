// Shared pieces for every card: paths, config/data loading, colours, the
// embedded font, and the Card builder that turns elements + animation
// stages into one self-contained SVG.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import subsetFont from 'subset-font';

export const PROFILE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const ROOT = path.resolve(PROFILE, '..');

export const readJSON = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
export const loadConfig = () => readJSON(path.join(PROFILE, 'config.json'));

// Fetched data if fetch.mjs has run, otherwise the committed snapshot of the
// public profile, flagged so the cards that use it say "Sample data".
export function loadData() {
  const live = path.join(PROFILE, 'data', 'github.json');
  if (fs.existsSync(live)) return { ...readJSON(live), sample: false };
  const sample = path.join(PROFILE, 'sample.json');
  if (fs.existsSync(sample)) return { ...readJSON(sample), sample: true };
  console.error('render: no data. Run "node profile/fetch.mjs" with GITHUB_TOKEN set, or add profile/sample.json.');
  process.exit(1);
}

/* ---------- small helpers ---------- */

export const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]);

// Round to 2 decimals and drop trailing zeros so the SVG stays small.
export const n2 = (v) => String(Math.round(v * 100) / 100);

export const shortHash = (text) => crypto.createHash('sha1').update(text).digest('hex').slice(0, 7);

// Deterministic PRNG so re-rendering the same data gives byte-identical SVGs
// (the workflow only commits when something really changed).
export function rng(seedText) {
  let a = parseInt(crypto.createHash('sha1').update(seedText).digest('hex').slice(0, 8), 16);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const fmt = (v) => Number(v).toLocaleString('en-US');

// Text width in JetBrains Mono: every glyph advances 0.6em.
export const textWidth = (str, size) => [...str].length * size * 0.6;

// Greedy word wrap by character count; long single words are hard-cut.
export function wrap(text, maxChars, maxLines = Infinity) {
  const words = String(text).split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (let w of words) {
    while (w.length > maxChars) {
      if (line) { lines.push(line); line = ''; }
      lines.push(w.slice(0, maxChars));
      w = w.slice(maxChars);
    }
    if (!line) line = w;
    else if (line.length + 1 + w.length <= maxChars) line += ' ' + w;
    else { lines.push(line); line = w; }
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    let last = kept[maxLines - 1];
    while (last.length + 1 > maxChars) last = last.slice(0, -1);
    kept[maxLines - 1] = last.replace(/[\s,.;:]+$/, '') + '…';
    return kept;
  }
  return lines;
}

export const truncate = (text, maxChars) =>
  [...text].length <= maxChars ? text : [...text].slice(0, maxChars - 1).join('').trimEnd() + '…';

/* ---------- colours ---------- */

const toRGB = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export function mix(a, b, t) {
  const A = toRGB(a);
  const B = toRGB(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('').toUpperCase();
}
function ramp(stops, count) {
  return Array.from({ length: count }, (_, i) => {
    const t = (i / (count - 1)) * (stops.length - 1);
    const k = Math.min(Math.floor(t), stops.length - 2);
    return mix(stops[k], stops[k + 1], t - k);
  });
}

// WCAG contrast ratio between two colours.
function luminance(h) {
  return toRGB(h)
    .map((v) => v / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    .reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
}
export function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// `face` holds the 7 photo shades ordered from the darkest part of the photo
// to the brightest. Light mode maps dark photo areas to the deepest accent,
// dark mode maps them to the dimmest, so the face never turns into a negative.
// `accent` (coloured text) is the fullest square, nudged towards the text
// colour only if it would be too faint to read (below 4.5:1 on the card).
// `icon` is the brighter of the two fullest squares that still stands out
// on an empty square (3:1).
export function makeTheme(config, mode) {
  const c = config.theme[mode];
  const L = c.levels;
  const face = mode === 'light' ? ramp([c.text, L[4], L[3], L[2], L[1]], 7) : ramp([L[1], L[2], L[3], L[4], mix(L[4], c.text, 0.6)], 7);
  let accent = L[4];
  for (let t = 0.05; contrast(accent, c.card) < 4.5 && t <= 1; t += 0.05) accent = mix(L[4], c.text, t);
  const icon = mode === 'light' && contrast(L[3], L[0]) >= 3 ? L[3] : L[4];
  return { mode, ...c, accent, icon, face };
}

/* ---------- font ---------- */

const FONT_DIR = path.join(ROOT, 'node_modules', '@fontsource', 'jetbrains-mono', 'files');
const fontCache = new Map();
async function fontFace(weight, chars) {
  const text = [...chars].sort().join('');
  if (!text) return '';
  const key = weight + ':' + text;
  if (!fontCache.has(key)) {
    const src = fs.readFileSync(path.join(FONT_DIR, `jetbrains-mono-latin-${weight}-normal.woff2`));
    const sub = await subsetFont(src, text, { targetFormat: 'woff2' });
    fontCache.set(key, sub.toString('base64'));
  }
  return `@font-face{font-family:JBM;font-weight:${weight};src:url(data:font/woff2;base64,${fontCache.get(key)}) format('woff2')}`;
}

/* ---------- card builder ---------- */

const GAP = 0.4; // seconds of empty card between "clear" and the next build

export class Card {
  constructor({ name, width, height, theme, period, title, desc, alt }) {
    Object.assign(this, { name, width, height, theme, period, title, desc, alt });
    this.glyphs = { 400: new Set(), 700: new Set() };
    this.css = [];
    this.stages = new Map();
    this.delays = new Map();
    this.defs = [];
  }

  /* text: `content` is a string, or a list of [string, {cls, weight}] runs */
  text(x, y, content, { size = 16, weight = 400, cls = 't', anchor, attrs = '' } = {}) {
    const runs = typeof content === 'string' ? [[content, {}]] : content;
    let inner = '';
    for (const [str, o] of runs) {
      const w = o.weight ?? weight;
      for (const ch of str) this.glyphs[w].add(ch);
      const a = [];
      if (o.cls) a.push(`class="${o.cls}"`);
      if (w !== weight) a.push(`font-weight="${w}"`);
      inner += a.length ? `<tspan ${a.join(' ')}>${esc(str)}</tspan>` : esc(str);
    }
    const parts = [`x="${n2(x)}"`, `y="${n2(y)}"`, `font-size="${size}"`];
    if (weight !== 400) parts.push(`font-weight="${weight}"`);
    if (anchor) parts.push(`text-anchor="${anchor}"`);
    if (cls) parts.push(`class="${cls}"`);
    return `<text ${parts.join(' ')}${attrs}>${inner}</text>`;
  }

  rect(x, y, w, h, cls, { rx = 2, attrs = '' } = {}) {
    return `<rect x="${n2(x)}" y="${n2(y)}" width="${n2(w)}" height="${n2(h)}"${rx ? ` rx="${n2(rx)}"` : ''}${cls ? ` class="${cls}"` : ''}${attrs}/>`;
  }

  /* Section heading: a 2x2 block of squares, a bold title and muted subtitle. */
  heading(x, y, title, sub, { size = 24 } = {}) {
    const s = 8;
    let out =
      this.rect(x, y - 19, s, s, 'l2', { rx: 1.5 }) +
      this.rect(x + s + 2, y - 19, s, s, 'l4', { rx: 1.5 }) +
      this.rect(x, y - 19 + s + 2, s, s, 'l4', { rx: 1.5 }) +
      this.rect(x + s + 2, y - 19 + s + 2, s, s, 'l3', { rx: 1.5 });
    out += this.text(x + 30, y, title, { size, weight: 700 });
    if (sub) out += this.text(x + 30 + textWidth(title, size) + 14, y, sub, { size: 16, cls: 'm' });
    return out;
  }

  /* Small label for cards drawn from the sample snapshot instead of fetched data. */
  sampleBadge(right, y) {
    const label = 'Sample data';
    const w = textWidth(label, 13) + 22;
    return (
      this.rect(right - w, y - 18, w, 26, 'sb', { rx: 6 }) +
      this.text(right - w / 2, y, label, { size: 13, weight: 700, cls: 'm', anchor: 'middle' })
    );
  }

  /*
   * Animation stages. Every animated element belongs to one stage and has its
   * own delay. In each cycle an element goes `from` -> `to` (build), holds,
   * then goes back to `from` (clear). The resting style is always `to`, so
   * without animation (or with reduced motion) the card is simply finished.
   * Clear time is worked out in render() from the delays actually used, so
   * every stage clears at the same moment and the card is empty briefly
   * before the next build.
   */
  stage(cls, { from, to, mid, inDur = 0.4, outDur = 0.3, ease = 'cubic-bezier(.2,.7,.3,1)', origin } = {}) {
    this.stages.set(cls, { from, to, mid, inDur, outDur, ease, origin, min: Infinity, max: -Infinity });
  }

  // Class list for an element of `cls` that starts its build at `delay` seconds.
  at(cls, delay) {
    const s = this.stages.get(cls);
    if (!s) throw new Error(`unknown stage ${cls}`);
    const d = Math.round(delay * 100) / 100;
    s.min = Math.min(s.min, d);
    s.max = Math.max(s.max, d);
    const k = 'd' + Math.round(d * 100);
    this.delays.set(k, d);
    return `${cls} ${k}`;
  }

  stageCss() {
    const T = this.period;
    const used = [...this.stages].filter(([, s]) => s.min !== Infinity);
    const spread = Math.max(0, ...used.map(([, s]) => s.max - s.min + s.outDur));
    const clearAt = T - GAP - spread;
    const builtAt = Math.max(0, ...used.map(([, s]) => s.max + s.inDur));
    this.timing = { period: T, builtAt: +builtAt.toFixed(2), clearAt: +clearAt.toFixed(2) };
    if (clearAt <= builtAt) throw new Error(`${this.name}: builds until ${builtAt}s but must clear at ${clearAt}s`);
    const p = (t) => `${+((t / T) * 100).toFixed(3)}%`;
    let css = '';
    for (const [cls, s] of used) {
      const local = clearAt - s.min; // this stage's clear, in its own timeline
      const frames = [`0%{${s.from}}`];
      if (s.mid) frames.push(`${p(s.inDur * 0.6)}{${s.mid}}`);
      frames.push(`${p(s.inDur)},${p(local)}{${s.to}}`);
      frames.push(`${p(local + s.outDur)},100%{${s.from}}`);
      css += `@keyframes ${cls}{${frames.join('')}}`;
      css += `.${cls}{${s.to};animation:${cls} ${T}s ${s.ease} infinite both`;
      if (s.origin) css += `;transform-box:fill-box;transform-origin:${s.origin}`;
      css += '}';
    }
    // Delay classes go last so they override the `animation` shorthand.
    for (const [k, d] of [...this.delays].sort((a, b) => a[1] - b[1])) css += `.${k}{animation-delay:${d}s}`;
    return css;
  }

  async render(body) {
    const t = this.theme;
    const L = t.levels;
    const anim = this.stageCss() + this.css.join('');
    const fonts = (await fontFace(400, this.glyphs[400])) + (await fontFace(700, this.glyphs[700]));
    const css =
      fonts +
      `text{font-family:JBM,ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}` +
      `.t{fill:${t.text}}.m{fill:${t.muted}}.a{fill:${t.accent}}.ic{fill:${t.icon}}` +
      L.map((c, i) => `.l${i}{fill:${c}}`).join('') +
      `.bd{fill:${t.border}}.sb{fill:none;stroke:${t.border};stroke-width:1.5;stroke-dasharray:4 3}` +
      anim +
      `@media (prefers-reduced-motion:reduce){*{animation:none!important}}`;
    const { width: W, height: H } = this;
    const svg =
      `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="title desc">` +
      `<title id="title">${esc(this.title)}</title><desc id="desc">${esc(this.desc || this.title)}</desc>` +
      `<style>${css}</style>` +
      (this.defs.length ? `<defs>${this.defs.join('')}</defs>` : '') +
      `<rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="12" fill="${t.card}" stroke="${t.border}" stroke-width="2"/>` +
      body +
      `</svg>\n`;
    return { svg, alt: this.alt || this.desc || this.title, timing: this.timing, width: W, height: H };
  }
}
