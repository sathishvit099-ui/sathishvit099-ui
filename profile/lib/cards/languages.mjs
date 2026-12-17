import { Card, truncate } from '../common.mjs';
import { HALF } from './stats.mjs';

// Split 100 squares between languages by size (largest remainder), keeping
// the top 4 and folding the rest into "Other".
export function languageShares(languages) {
  const total = languages.reduce((s, l) => s + l.size, 0);
  if (!total) return [];
  const raw = languages.map((l) => ({ name: l.name, size: l.size }));
  const main = raw.slice(0, 4);
  const restSize = raw.slice(4).reduce((s, l) => s + l.size, 0);
  if (restSize) main.push({ name: 'Other', size: restSize, other: true });
  const exact = main.map((l) => (l.size / total) * 100);
  const squares = exact.map(Math.floor);
  let left = 100 - squares.reduce((a, b) => a + b, 0);
  exact
    .map((v, i) => [v - Math.floor(v), i])
    .sort((a, b) => b[0] - a[0])
    .forEach(([, i]) => left-- > 0 && squares[i]++);
  const colour = ['l4', 'l3', 'l2', 'l1'];
  return main
    .map((l, i) => ({ ...l, squares: squares[i], pct: exact[i], cls: l.other ? 'm' : colour[i] }))
    .filter((l) => l.squares > 0);
}

// Colour class for a project's language dot: same as on the languages card.
export const languageClass = (shares, name) => shares.find((s) => !s.other && s.name.toLowerCase() === String(name).toLowerCase())?.cls || 'l4';

export async function languages({ cfg, theme, data }) {
  const { width: W, height: H } = HALF;
  const shares = languageShares(data.languages);
  const card = new Card({
    name: 'languages',
    width: W,
    height: H,
    theme,
    period: cfg.animation.languages,
    title: 'Languages',
    desc:
      'Languages by code size across public repositories: ' +
      (shares.map((s) => `${s.name} ${s.squares}%`).join(', ') || 'no data') +
      (data.sample ? '. Sample data from the public profile.' : '.'),
  });
  let body = card.heading(32, 50, 'languages', 'by code size');
  if (data.sample) body += card.sampleBadge(W - 24, 48);

  // 10x10 grid, one square per percent, filled row by row.
  const gx = 32;
  const gy = 84;
  const cell = 27.5;
  const sq = 23.5;
  card.stage('wf', { from: 'transform:scale(0)', mid: 'transform:scale(1.25)', to: 'transform:none', inDur: 0.35, origin: 'center' });
  card.stage('lg', { from: 'opacity:0;transform:translateX(-10px)', to: 'opacity:1;transform:none', inDur: 0.4 });
  const fills = shares.flatMap((s) => Array(s.squares).fill(s.cls));
  for (let i = 0; i < 100; i++) {
    const x = gx + (i % 10) * cell;
    const y = gy + Math.floor(i / 10) * cell;
    body += card.rect(x, y, sq, sq, 'l0', { rx: 4 });
    if (fills[i]) body += card.rect(x, y, sq, sq, `${fills[i]} ${card.at('wf', 0.2 + i * 0.017)}`, { rx: 4 });
  }

  // Legend.
  const lx = gx + 10 * cell + 30;
  let first = 0;
  shares.forEach((s, i) => {
    const y = gy + 22 + i * 46;
    let row = card.rect(lx, y - 15, 18, 18, s.cls, { rx: 4 });
    row += card.text(lx + 30, y, truncate(s.name, 13), { size: 18, weight: 700 });
    row += card.text(W - 32, y, `${s.squares}%`, { size: 18, cls: 'm', anchor: 'end' });
    body += `<g class="${card.at('lg', 0.2 + first * 0.017)}">${row}</g>`;
    first += s.squares;
  });
  if (!shares.length) body += card.text(lx, gy + 22, 'No language data yet', { size: 16, cls: 'm' });
  body += card.text(lx, gy + 10 * cell - 4, '1 square = 1%', { size: 14, cls: 'm' });

  return card.render(body);
}
