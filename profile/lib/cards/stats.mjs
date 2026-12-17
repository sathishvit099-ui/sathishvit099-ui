import { Card, fmt } from '../common.mjs';

export const HALF = { width: 630, height: 380 };

export async function stats({ cfg, theme, data }) {
  const { width: W, height: H } = HALF;
  const t = data.totals;
  const items = [
    { label: 'commits', value: t.commits },
    { label: 'PRs', value: t.pullRequests },
    { label: 'issues', value: t.issues },
    { label: 'stars', value: t.stars },
    { label: 'repos', value: t.repos },
  ];
  const card = new Card({
    name: 'stats',
    width: W,
    height: H,
    theme,
    period: cfg.animation.stats,
    title: 'GitHub stats',
    desc:
      items.map((i) => `${fmt(i.value)} ${i.label}`).join(', ') +
      ` (all time, public)` +
      (data.sample ? '. Sample data from the public profile.' : '.'),
  });
  let body = card.heading(32, 50, 'stats', 'all-time · public');
  if (data.sample) body += card.sampleBadge(W - 24, 48);

  // Log scale: the biggest value gets the full tower, small values still
  // get at least one block.
  const MAX = 9;
  const top = Math.max(1, ...items.map((i) => i.value));
  const rowsFor = (v) => (v <= 0 ? 0 : Math.max(1, Math.round((MAX * Math.log10(v + 1)) / Math.log10(top + 1))));

  const base = 300;
  const sq = 16;
  const step = 20;
  const slot = (W - 64) / items.length;
  card.stage('dr', { from: 'opacity:0;transform:translateY(-70px)', to: 'opacity:1;transform:none', inDur: 0.35, outDur: 0.3, ease: 'cubic-bezier(.5,0,.75,1.4)' });
  card.stage('nv', { from: 'opacity:0;transform:translateY(10px)', to: 'opacity:1;transform:none', inDur: 0.35 });

  // Ground: a row of small squares under the towers.
  for (let x = 32; x + 8 <= W - 32; x += 11) body += card.rect(x, base + 8, 8, 4, 'bd', { rx: 1 });

  items.forEach((it, i) => {
    const rows = rowsFor(it.value);
    const cx = 32 + slot * i + slot / 2;
    const left = cx - (3 * step - 4) / 2;
    const t0 = 0.2 + i * 0.16;
    // An empty footprint so a zero still has a place on the ground.
    for (let c = 0; c < 3; c++) body += card.rect(left + c * step, base - sq, sq, sq, 'l0', { rx: 3 });
    for (let r = 0; r < rows; r++) {
      const lvl = 1 + Math.min(3, Math.floor((r * 4) / MAX));
      let row = '';
      for (let c = 0; c < 3; c++) row += card.rect(left + c * step, base - sq - r * step, sq, sq, `l${lvl}`, { rx: 3 });
      body += `<g class="${card.at('dr', t0 + r * 0.06)}">${row}</g>`;
    }
    const topY = base - sq - Math.max(rows - 1, 0) * step - 14;
    body += `<g class="${card.at('nv', t0 + rows * 0.06 + 0.15)}">${card.text(cx, topY, fmt(it.value), { size: 24, weight: 700, anchor: 'middle' })}</g>`;
    body += card.text(cx, base + 42, it.label, { size: 16, cls: 'm', anchor: 'middle' });
  });

  return card.render(body);
}
