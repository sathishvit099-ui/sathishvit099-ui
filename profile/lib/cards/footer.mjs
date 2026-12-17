import { Card, n2, textWidth } from '../common.mjs';

export async function footer({ cfg, theme }) {
  const W = 1280;
  const H = 196;
  const cmd = 'git push origin main';
  const done = 'Everything up-to-date';
  const card = new Card({
    name: 'footer',
    width: W,
    height: H,
    theme,
    period: cfg.animation.footer,
    title: `${cmd}: ${done}`,
    desc: `A terminal runs "${cmd}", a bar of squares fills up, then it prints "${done}".`,
  });
  let body = '';
  // Progress bar of squares, centred; the text lines up with its left edge.
  const cell = 24;
  const sq = 19;
  const count = Math.floor((W - 96 + (cell - sq)) / cell);
  const x0 = (W - (count * cell - (cell - sq))) / 2;
  const size = 24;
  const cw = size * 0.6;

  // Prompt, then the command typed one character at a time (a stepped clip).
  const tx = x0 + textWidth('$ ', size);
  const tw = textWidth(cmd, size);
  const n = cmd.length;
  card.stage('ty', { from: 'transform:scaleX(0)', to: 'transform:none', inDur: 0.9, outDur: 0.3, ease: `steps(${n},end)`, origin: '0 0' });
  card.stage('cu', { from: `transform:translateX(${n2(-tw)}px)`, to: 'transform:none', inDur: 0.9, outDur: 0.3, ease: `steps(${n},end)` });
  card.defs.push(`<clipPath id="tc"><rect class="${card.at('ty', 0.25)}" x="${n2(tx)}" y="30" width="${n2(tw + 2)}" height="44"/></clipPath>`);
  body += card.text(x0, 64, '$', { size, weight: 700, cls: 'a' });
  body += `<g clip-path="url(#tc)">${card.text(tx, 64, cmd, { size, weight: 700 })}</g>`;
  // Block cursor, which blinks once the command is typed.
  card.css.push(`@keyframes blink{0%,49%{opacity:1}50%,100%{opacity:0}}.bl{animation:blink 1s step-end infinite}`);
  body += `<g class="${card.at('cu', 0.25)}"><rect class="l3 bl" x="${n2(tx + tw + 4)}" y="44" width="${n2(cw)}" height="26" rx="2"/></g>`;

  const by = 96;
  card.stage('pb', { from: 'transform:scale(0)', mid: 'transform:scale(1.3)', to: 'transform:none', inDur: 0.3, outDur: 0.25, origin: 'center' });
  for (let i = 0; i < count; i++) {
    const x = x0 + i * cell;
    const lvl = 1 + Math.min(3, Math.floor((i / count) * 4));
    body += card.rect(x, by, sq, sq, 'l0', { rx: 3.5 });
    body += card.rect(x, by, sq, sq, `l${lvl} ${card.at('pb', 1.25 + i * 0.022)}`, { rx: 3.5 });
  }

  card.stage('dn', { from: 'opacity:0;transform:translateY(8px)', to: 'opacity:1;transform:none', inDur: 0.4 });
  // A check mark drawn from squares, then the message.
  let fin = '';
  ['......#', '.....#.', '#...#..', '.#.#...', '..#....'].forEach((row, r) =>
    [...row].forEach((c, k) => c === '#' && (fin += card.rect(x0 + k * 4.4, 141 + r * 4.4, 3.8, 3.8, 'a', { rx: 0.8 }))),
  );
  fin += card.text(x0 + 38, 160, done, { size: 22, cls: 't' });
  body += `<g class="${card.at('dn', 1.25 + count * 0.022 + 0.25)}">${fin}</g>`;
  return card.render(body);
}
