import { Card, shortHash, textWidth, wrap } from '../common.mjs';

export async function about({ cfg, theme }) {
  const W = 1280;
  const items = cfg.about;
  const MSG = 21; // message font size
  const maxChars = Math.floor((W - 96 - 40) / (MSG * 0.6));
  const rows = items.map((it, i) => {
    const full = `${it.type}: ${it.message}`;
    return { ...it, hash: shortHash(full), lines: wrap(full, maxChars, 2), head: i === 0 };
  });
  const top = 112;
  const heights = rows.map((r) => 34 + r.lines.length * 30 + 22);
  const H = top + heights.reduce((a, b) => a + b, 0) - 10;
  const card = new Card({
    name: 'about',
    width: W,
    height: H,
    theme,
    period: cfg.animation.about,
    title: 'About: git log --graph',
    desc: rows.map((r) => `${r.hash} ${r.type}: ${r.message} (${r.date})`).join('. '),
  });
  let body = '';

  // Title bar with three square "window buttons".
  ['l2', 'l3', 'l4'].forEach((c, i) => (body += card.rect(32 + i * 22, 26, 14, 14, c, { rx: 3 })));
  body += card.text(116, 39, [['$ ', { cls: 'a' }], ['git log --graph', {}]], { size: 20, weight: 700 });
  body += card.text(W - 36, 39, `${items.length} commits on main`, { size: 16, cls: 'm', anchor: 'end' });
  body += card.rect(2, 62, W - 4, 2, 'bd', { rx: 0 });

  card.stage('nd', { from: 'transform:scale(0)', mid: 'transform:scale(1.35)', to: 'transform:none', inDur: 0.4, origin: 'center' });
  card.stage('br', { from: 'transform:scale(0)', to: 'transform:none', inDur: 0.2, origin: 'center' });
  card.stage('cm', { from: 'opacity:0;transform:translateX(-16px)', to: 'opacity:1;transform:none', inDur: 0.5 });

  const gx = 60; // graph column centre
  const step = 0.42; // seconds between commits
  let y = top;
  const nodes = rows.map((r, i) => {
    const node = { y, t: 0.3 + i * step };
    y += heights[i];
    return node;
  });

  rows.forEach((r, i) => {
    const { y: ny, t } = nodes[i];
    // Branch line: small squares drawn downwards to the next commit.
    if (i < rows.length - 1) {
      const from = ny + 12;
      const to = nodes[i + 1].y - 26;
      const count = Math.max(1, Math.floor((to - from) / 11));
      for (let k = 0; k <= count; k++) {
        const by = from + ((to - from) * k) / count;
        body += card.rect(gx - 3, by, 6, 6, `l2 ${card.at('br', t + 0.1 + (k / (count + 1)) * step)}`, { rx: 1 });
      }
    }
    // Commit node; HEAD gets a ring.
    if (r.head) body += card.rect(gx - 14, ny - 27, 28, 28, `a ${card.at('nd', t)}`, { rx: 6, attrs: ` fill-opacity=".22"` });
    body += card.rect(gx - 9, ny - 22, 18, 18, `l4 ${card.at('nd', t)}`, { rx: 3.5 });

    // Line 1: hash, decoration, date.
    const runs = [[r.hash, { cls: 'a' }]];
    if (r.head) runs.push([' (', { cls: 'm', weight: 400 }], ['HEAD -> ', { cls: 'a' }], ['main', { cls: 't' }], [')', { cls: 'm', weight: 400 }]);
    let line = card.text(96, ny - 6, runs, { size: 18, weight: 700 });
    line += card.text(W - 36, ny - 6, r.date, { size: 17, cls: 'm', anchor: 'end' });
    // Message: the type prefix in accent, the rest in text colour.
    r.lines.forEach((ln, k) => {
      const ly = ny + 28 + k * 30;
      if (k === 0 && ln.startsWith(r.type + ':')) {
        line += card.text(96, ly, [[r.type + ':', { cls: 'a', weight: 700 }], [ln.slice(r.type.length + 1), {}]], { size: MSG });
      } else {
        line += card.text(96 + (k ? textWidth(r.type + ': ', MSG) : 0), ly, ln, { size: MSG });
      }
    });
    body += `<g class="${card.at('cm', t + 0.08)}">${line}</g>`;
  });

  return card.render(body);
}
