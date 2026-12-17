import { Card } from '../common.mjs';
import { icon } from '../icons.mjs';

export const LINK = { width: 300, height: 84 };

export async function linkCard({ cfg, theme, link, index }) {
  const { width: W, height: H } = LINK;
  const target = link.url.replace(/^mailto:/, '').replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
  const card = new Card({
    name: `link-${index + 1}`,
    width: W,
    height: H,
    theme,
    period: cfg.animation.links,
    title: link.label,
    desc: `${link.label}: ${target}`,
  });
  card.stage('lk', { from: 'transform:scale(0)', mid: 'transform:scale(1.2)', to: 'transform:none', inDur: 0.4, origin: 'center' });
  card.stage('lt', { from: 'opacity:0;transform:translateX(-10px)', to: 'opacity:1;transform:none', inDur: 0.4 });
  const t0 = 0.2 + index * 0.15;
  let body = '';
  // Icon tile and a column of three squares at the right edge.
  body += `<g class="${card.at('lk', t0)}">${card.rect(14, 14, 56, 56, 'l0', { rx: 8 })}${icon(link.icon, 26, 26, 32, 'ic', theme.icon)}</g>`;
  ['l2', 'l3', 'l4'].forEach((c, k) => (body += card.rect(W - 28, 20 + k * 16, 10, 10, `${c} ${card.at('lk', t0 + 0.3 + k * 0.08)}`, { rx: 2 })));
  body += `<g class="${card.at('lt', t0 + 0.15)}">${card.text(86, 51, link.label, { size: 24, weight: 700 })}</g>`;
  return card.render(body);
}
