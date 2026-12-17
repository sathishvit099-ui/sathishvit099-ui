import { Card, wrap } from '../common.mjs';
import { icon } from '../icons.mjs';

export async function stack({ cfg, theme }) {
  const W = 1280;
  const perRow = 8;
  const tile = 140;
  const gap = 10;
  const rows = Math.ceil(cfg.stack.length / perRow);
  const x0 = (W - (perRow * tile + (perRow - 1) * gap)) / 2;
  const y0 = 84;
  const H = y0 + rows * tile + (rows - 1) * gap + 40;
  const card = new Card({
    name: 'stack',
    width: W,
    height: H,
    theme,
    period: cfg.animation.stack,
    title: 'Stack',
    desc: `Tools I work with: ${cfg.stack.map((s) => s.name).join(', ')}.`,
  });
  let body = card.heading(40, 52, 'stack', `${cfg.stack.length} tools`);

  // A flip: the coloured back appears and folds away (scaleX 1 -> 0), then
  // the face unfolds (scaleX 0 -> 1).
  card.stage('bk', { from: 'transform:scaleX(1);opacity:0', mid: 'transform:scaleX(1);opacity:1', to: 'transform:scaleX(0);opacity:0', inDur: 0.5, outDur: 0.25, ease: 'ease-in-out', origin: 'center' });
  card.stage('fr', { from: 'transform:scaleX(0)', to: 'transform:none', inDur: 0.3, outDur: 0.25, ease: 'ease-out', origin: 'center' });

  cfg.stack.forEach((s, i) => {
    const x = x0 + (i % perRow) * (tile + gap);
    const y = y0 + Math.floor(i / perRow) * (tile + gap);
    const t = 0.25 + i * 0.09;
    let size = 16;
    let lines = wrap(s.name, Math.floor((tile - 12) / (size * 0.6)));
    if (lines.length > 2) {
      size = 14;
      lines = wrap(s.name, Math.floor((tile - 10) / (size * 0.6)));
    }
    const iconSize = 46;
    const textTop = y + 82 + (lines.length === 1 ? 12 : 0);
    let face = card.rect(x, y, tile, tile, 'l0', { rx: 8 });
    face += icon(s.icon, x + (tile - iconSize) / 2, y + 20, iconSize, 'ic', theme.icon);
    lines.forEach((ln, k) => (face += card.text(x + tile / 2, textTop + k * (size + 5) + size, ln, { size, anchor: 'middle', weight: 700 })));
    body += `<g class="${card.at('fr', t + 0.5)}">${face}</g>`;
    body += card.rect(x, y, tile, tile, `l3 ${card.at('bk', t)}`, { rx: 8 });
  });

  return card.render(body);
}
