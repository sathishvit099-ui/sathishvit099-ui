import { Card, n2, rng, textWidth } from '../common.mjs';
import { pixelText } from '../pixelfont.mjs';

// Location pin as pixel art.
const PIN = ['.###.', '#####', '##.##', '#####', '.###.', '..#..'];

export async function header({ cfg, theme, face }) {
  const W = 1280;
  const H = 420;
  const card = new Card({
    name: 'header',
    width: W,
    height: H,
    theme,
    period: cfg.animation.header,
    title: `${cfg.name}: ${cfg.role}, ${cfg.location}`,
    alt: `${cfg.name}, ${cfg.role} in ${cfg.location}: pixel portrait and name on a contribution grid`,
    desc: `Pixel portrait of ${cfg.name} beside the name drawn on a contribution grid. ${cfg.role} based in ${cfg.location}. GitHub: ${cfg.username}.`,
  });
  card.css.push(theme.face.map((c, i) => `.f${i + 1}{fill:${c}}`).join(''));
  let body = '';

  /* --- face: 40x40 rounded squares, rippling out from the middle --- */
  const n = face.length;
  const cell = 360 / n;
  const sq = cell * 0.84;
  const fx = 34;
  const fy = 30;
  card.stage('fp', { from: 'transform:scale(0)', mid: 'transform:scale(1.25)', to: 'transform:none', inDur: 0.45, outDur: 0.3, origin: 'center' });
  const cx = (n - 1) / 2;
  const cy = (n - 1) * 0.42;
  const maxD = Math.hypot(cx, n - 1 - cy);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const lvl = face[y][x];
      const d = (Math.hypot(x - cx, y - cy) / maxD) * 1.7;
      const cls = lvl ? `f${lvl}` : 'l0';
      body += card.rect(fx + x * cell, fy + y * cell, sq, sq, `${cls} ${card.at('fp', Math.round(d * 25) / 25)}`, { rx: sq * 0.22 });
    }

  /* --- right column --- */
  const x0 = 452;
  const x1 = W - 40;
  body += card.text(x0, 82, [['@', { cls: 'a' }], [cfg.username, {}]], { size: 20, cls: 'm', weight: 700 });

  // Name on a contribution grid: 7 rows (like the week rows of the graph).
  const name = pixelText(cfg.name);
  const cols = Math.max(name.width + 4, 45);
  const step = Math.min(22, (x1 - x0) / cols);
  const s = step * 0.82;
  const gy = 108;
  const startCol = Math.floor((cols - name.width) / 2);
  const lit = new Set(name.cells.map((c) => `${c.col + startCol},${c.row}`));
  const rand = rng(`${cfg.username}:${cfg.name}`);
  const pick = () => {
    const r = rand();
    return r < 0.42 ? 0 : r < 0.66 ? 1 : r < 0.83 ? 2 : r < 0.94 ? 3 : 4;
  };
  // Random graph first (overlay), then each column turns into the name.
  card.stage('ov', { from: 'opacity:1', to: 'opacity:0', inDur: 0.3, outDur: 0.3 });
  card.stage('nm', { from: 'transform:scale(.55)', mid: 'transform:scale(1.22)', to: 'transform:none', inDur: 0.45, outDur: 0.3, origin: 'center' });
  let base = '';
  let over = '';
  let clip = '';
  for (let c = 0; c < cols; c++) {
    const d = 0.7 + c * 0.05;
    for (let r = 0; r < 7; r++) {
      const x = x0 + c * step;
      const y = gy + r * step;
      const on = lit.has(`${c},${r}`);
      const start = pick();
      base += card.rect(x, y, s, s, on ? `l4 ${card.at('nm', d)}` : 'l0', { rx: s * 0.2 });
      if (start !== (on ? 4 : 0)) over += card.rect(x, y, s, s, `l${start} ${card.at('ov', d)}`, { rx: s * 0.2 });
      if (on) clip += `<rect x="${n2(x)}" y="${n2(y)}" width="${n2(s)}" height="${n2(s)}"/>`;
    }
  }
  body += base + over;

  // Soft light sweeping across the lit squares (twice per cycle).
  const gw = cols * step;
  const band = 160;
  const T = card.period;
  card.defs.push(
    `<clipPath id="nmc">${clip}</clipPath>` +
      `<linearGradient id="sw" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity="${theme.mode === 'light' ? 0.55 : 0.6}"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>`,
  );
  const p = (t) => `${+((t / T) * 100).toFixed(3)}%`;
  const dist = n2(gw + band);
  card.css.push(
    `@keyframes sweep{0%,${p(3.3)}{transform:translateX(0)}${p(4.8)},${p(7.4)}{transform:translateX(${dist}px)}${p(7.41)}{transform:translateX(0)}${p(8.9)},100%{transform:translateX(${dist}px)}}` +
      `.sw{animation:sweep ${T}s ease-in-out infinite}`,
  );
  body += `<g clip-path="url(#nmc)"><rect class="sw" x="${n2(x0 - band)}" y="${gy}" width="${band}" height="${n2(7 * step)}" fill="url(#sw)"/></g>`;

  /* --- role, location, legend --- */
  card.stage('tx', { from: 'opacity:0;transform:translateY(10px)', to: 'opacity:1;transform:none', inDur: 0.5, outDur: 0.3 });
  const ry = gy + 7 * step + 66;
  body += `<g class="${card.at('tx', 1.0)}">${card.text(x0, ry, cfg.role, { size: 36, weight: 700 })}</g>`;
  let pin = '';
  PIN.forEach((row, r) => [...row].forEach((ch, k) => ch === '#' && (pin += card.rect(x0 + k * 4.4, ry + 28 + r * 4.4, 3.6, 3.6, 'a', { rx: 0.8 }))));
  body += `<g class="${card.at('tx', 1.2)}">${pin}${card.text(x0 + 34, ry + 52, cfg.location, { size: 22, cls: 'm' })}</g>`;

  // "Less ■■■■■ More", like the contribution graph legend.
  const ly = H - 40;
  const lw = 5 * 18;
  const lx = x1 - lw - textWidth('More', 14) - 8;
  let legend = card.text(lx - 8, ly + 12, 'Less', { size: 14, cls: 'm', anchor: 'end' });
  for (let i = 0; i < 5; i++) legend += card.rect(lx + i * 18, ly, 14, 14, `l${i}`, { rx: 3 });
  legend += card.text(lx + lw + 4, ly + 12, 'More', { size: 14, cls: 'm' });
  body += `<g class="${card.at('tx', 1.4)}">${legend}</g>`;

  return card.render(body);
}
