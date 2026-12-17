// Checks every card in profile/cards and the README that uses them.
// Usage: node profile/check.mjs   (exits 1 if anything is wrong)
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { PROFILE, ROOT } from './lib/common.mjs';

const CARDS = path.join(PROFILE, 'cards');
const problems = [];
const warnings = [];
const fail = (file, msg) => problems.push(`${file}: ${msg}`);

/* Strict XML well-formedness: tags nest and close, attributes are quoted and
   unique, entities are valid, one root element. */
const NAME = /^[A-Za-z_:][\w:.-]*/;
const ENTITY = /&(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);/y;
function checkEntities(s, where) {
  for (let k = s.indexOf('&'); k !== -1; k = s.indexOf('&', k + 1)) {
    ENTITY.lastIndex = k;
    if (!ENTITY.test(s)) throw new Error(`bad "&" in ${where}`);
  }
}
function wellFormed(xml) {
  let i = 0;
  const stack = [];
  let roots = 0;
  if (xml.startsWith('<?xml')) i = xml.indexOf('?>') + 2;
  while (i < xml.length) {
    const lt = xml.indexOf('<', i);
    const text = xml.slice(i, lt === -1 ? xml.length : lt);
    if (!stack.length && text.trim()) throw new Error('text outside the root element');
    checkEntities(text, 'text');
    if (lt === -1) break;
    i = lt;
    if (xml.startsWith('<!--', i)) {
      const end = xml.indexOf('-->', i + 4);
      if (end < 0) throw new Error('unclosed comment');
      i = end + 3;
      continue;
    }
    if (xml.startsWith('<![CDATA[', i)) {
      const end = xml.indexOf(']]>', i);
      if (end < 0 || !stack.length) throw new Error('bad CDATA');
      i = end + 3;
      continue;
    }
    if (xml[i + 1] === '!' || xml[i + 1] === '?') throw new Error(`unexpected markup at ${i}`);
    if (xml[i + 1] === '/') {
      const m = /^<\/([A-Za-z_:][\w:.-]*)\s*>/.exec(xml.slice(i, i + 100));
      if (!m) throw new Error(`bad closing tag at ${i}`);
      const open = stack.pop();
      if (open !== m[1]) throw new Error(`</${m[1]}> closes <${open}> at ${i}`);
      i += m[0].length;
      continue;
    }
    const m = NAME.exec(xml.slice(i + 1, i + 100));
    if (!m) throw new Error(`bad tag at ${i}`);
    const tag = m[0];
    if (!stack.length && ++roots > 1) throw new Error('more than one root element');
    i += 1 + tag.length;
    const seen = new Set();
    for (;;) {
      const ws = /^\s*/.exec(xml.slice(i, i + 50))[0].length;
      i += ws;
      if (xml.startsWith('/>', i)) { i += 2; break; }
      if (xml[i] === '>') { stack.push(tag); i += 1; break; }
      if (!ws) throw new Error(`missing space before attribute in <${tag}> at ${i}`);
      const a = NAME.exec(xml.slice(i, i + 100));
      if (!a) throw new Error(`bad attribute in <${tag}> at ${i}`);
      if (seen.has(a[0])) throw new Error(`duplicate attribute ${a[0]} in <${tag}>`);
      seen.add(a[0]);
      i += a[0].length;
      if (xml[i] !== '=' || (xml[i + 1] !== '"' && xml[i + 1] !== "'")) throw new Error(`unquoted attribute ${a[0]} in <${tag}>`);
      const q = xml[i + 1];
      const end = xml.indexOf(q, i + 2);
      if (end < 0) throw new Error(`unclosed attribute ${a[0]}`);
      const value = xml.slice(i + 2, end);
      if (value.includes('<')) throw new Error(`"<" in attribute ${a[0]}`);
      checkEntities(value, `attribute ${a[0]}`);
      i = end + 1;
    }
  }
  if (stack.length) throw new Error(`unclosed <${stack.at(-1)}>`);
  if (roots !== 1) throw new Error('no root element');
}

// Characters the bundled JetBrains Mono (latin) can draw.
const RANGES = [[0x20, 0xff], [0x131, 0x131], [0x152, 0x153], [0x2bb, 0x2bc], [0x2c6, 0x2c6], [0x2da, 0x2da], [0x2dc, 0x2dc], [0x2000, 0x206f], [0x20ac, 0x20ac], [0x2122, 0x2122], [0x2191, 0x2191], [0x2193, 0x2193], [0x2212, 0x2212], [0x2215, 0x2215]];
const drawable = (ch) => RANGES.some(([a, b]) => ch.codePointAt(0) >= a && ch.codePointAt(0) <= b);
const unescape = (s) => s.replace(/<[^>]+>/g, '').replace(/&(amp|lt|gt|quot|apos);/g, (_, e) => ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" })[e]);

const files = fs.existsSync(CARDS) ? fs.readdirSync(CARDS).filter((f) => f.endsWith('.svg')).sort() : [];
if (!files.length) fail('profile/cards', 'no SVG cards found; run node profile/render.mjs');
const rows = [];
for (const f of files) {
  const svg = fs.readFileSync(path.join(CARDS, f), 'utf8');
  const kb = Buffer.byteLength(svg) / 1024;
  try {
    wellFormed(svg);
  } catch (e) {
    fail(f, `not well-formed XML: ${e.message}`);
    continue;
  }
  const root = /^<svg\b[^>]*>/.exec(svg)?.[0] || '';
  if (!root.includes('xmlns="http://www.w3.org/2000/svg"')) fail(f, 'root <svg> needs xmlns');
  for (const a of ['width', 'height', 'viewBox']) if (!new RegExp(`\\s${a}="[^"]+"`).test(root)) fail(f, `root <svg> needs ${a}`);
  if (!/<title\b[^>]*>[^<]+<\/title>/.test(svg)) fail(f, 'missing <title>');
  // GitHub shows these as images: no scripts, events, or anything outside the file.
  if (/<script\b/i.test(svg)) fail(f, 'contains <script>');
  if (/<foreignObject\b/i.test(svg)) fail(f, 'contains <foreignObject>');
  if (/\son[a-z]+\s*=/i.test(svg)) fail(f, 'contains an event handler attribute');
  if (/:hover\b/.test(svg)) fail(f, 'uses :hover');
  if (/@import\b/i.test(svg)) fail(f, 'uses @import');
  for (const m of svg.matchAll(/(?:href|xlink:href|src)\s*=\s*"([^"]*)"/g)) if (!/^(#|data:)/.test(m[1])) fail(f, `external reference ${m[1]}`);
  for (const m of svg.matchAll(/url\(\s*['"]?([^'")]+)/g)) if (!/^(#|data:)/.test(m[1])) fail(f, `external url(${m[1]})`);
  // Font embedded and covering the text.
  const texts = [...svg.matchAll(/<text\b[^>]*>([\s\S]*?)<\/text>/g)].map((m) => unescape(m[1])).join('');
  if (texts && !/@font-face\{font-family:JBM;[^}]*src:url\(data:font\/woff2;base64,/.test(svg)) fail(f, 'text without an embedded font');
  const missing = [...new Set([...texts].filter((c) => !drawable(c)))];
  if (missing.length) fail(f, `JetBrains Mono (latin) cannot draw: ${missing.join(' ')}`);
  // Animation rules.
  if (!/@media \(prefers-reduced-motion:reduce\)\{\*\{animation:none!important\}\}/.test(svg)) fail(f, 'missing the reduced-motion rule');
  const loops = [...svg.matchAll(/animation:[a-z]+ ([\d.]+)s/g)].map((m) => Number(m[1]));
  if (loops.some((s) => s !== loops[0] && s !== 1)) warnings.push(`${f}: mixed loop lengths ${[...new Set(loops)].join(', ')}`);
  if (loops.length && (loops[0] < 10 || loops[0] > 14)) fail(f, `loop is ${loops[0]}s; should be 10-14s`);
  if (kb > 1024) fail(f, `${kb.toFixed(0)} KB is too big`);
  else if (kb > 400) warnings.push(`${f}: ${kb.toFixed(0)} KB`);
  // A second, independent parser: librsvg (via sharp) must render it.
  try {
    await sharp(Buffer.from(svg)).png().toBuffer();
  } catch (e) {
    fail(f, `librsvg could not render it: ${e.message}`);
  }
  rows.push(`${f.padEnd(24)} ${kb.toFixed(1).padStart(6)} KB  loop ${loops[0] ?? '-'}s`);
}
// Every card has both themes.
for (const f of files) {
  const other = f.endsWith('-light.svg') ? f.replace('-light.svg', '-dark.svg') : f.replace('-dark.svg', '-light.svg');
  if (!files.includes(other)) fail(f, `has no ${other}`);
}

/* README: alt text on every image, every referenced file exists. */
const readmePath = path.join(ROOT, 'README.md');
if (!fs.existsSync(readmePath)) fail('README.md', 'missing; run node profile/render.mjs');
else {
  const readme = fs.readFileSync(readmePath, 'utf8');
  const imgs = [...readme.matchAll(/<img\b[^>]*>/g)].map((m) => m[0]);
  if (!imgs.length) fail('README.md', 'no images');
  for (const img of imgs) {
    const alt = /\salt="([^"]*)"/.exec(img)?.[1];
    if (!alt || !alt.trim()) fail('README.md', `image without alt text: ${img.slice(0, 80)}`);
    if (!/\swidth="(100|49|23)%"/.test(img)) fail('README.md', `unexpected width: ${img.slice(0, 80)}`);
  }
  for (const m of readme.matchAll(/(?:src|srcset)="([^"]+)"/g))
    if (!fs.existsSync(path.join(ROOT, m[1]))) fail('README.md', `missing file ${m[1]}`);
  const pictures = (readme.match(/<picture>/g) || []).length;
  const dark = (readme.match(/media="\(prefers-color-scheme: dark\)"/g) || []).length;
  if (pictures !== imgs.length || dark !== imgs.length) fail('README.md', 'every image should be a <picture> with a dark source');
  for (const a of readme.matchAll(/<a\b[^>]*>/g)) if (!/\shref="(https:\/\/|mailto:)[^"]+"/.test(a[0])) fail('README.md', `bad link ${a[0]}`);
  rows.push(`README.md: ${imgs.length} images, all <picture> with light/dark, alt text present`);
}

console.log(rows.join('\n'));
for (const w of warnings) console.warn(`warning: ${w}`);
if (problems.length) {
  console.error(`\ncheck: ${problems.length} problem(s)\n` + problems.map((p) => `  - ${p}`).join('\n'));
  process.exit(1);
}
console.log(`\ncheck: ${files.length} SVGs are valid and follow GitHub's image rules`);
