import { Card, fmt } from '../common.mjs';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const parse = (d) => new Date(d + 'T00:00:00Z');
const day = (d) => `${MONTHS[parse(d).getUTCMonth()]} ${parse(d).getUTCDate()}`;
const full = (d) => `${day(d)}, ${parse(d).getUTCFullYear()}`;
export function range(a, b) {
  if (a === b) return full(a);
  return parse(a).getUTCFullYear() === parse(b).getUTCFullYear() ? `${day(a)} – ${full(b)}` : `${full(a)} – ${full(b)}`;
}

// Streaks over the calendar days (sorted, one entry per day).
export function streaks(days) {
  let longest = null;
  let run = null;
  for (let i = 0; i < days.length; i++) {
    if (days[i].count > 0) {
      run = run ? { ...run, end: i } : { start: i, end: i };
      if (!longest || run.end - run.start >= longest.end - longest.start) longest = run;
    } else run = null;
  }
  // Current streak: ends today, or yesterday if today has nothing yet.
  let end = days.length - 1;
  if (end >= 0 && days[end].count === 0) end--;
  let start = end;
  while (start >= 0 && days[start].count > 0) start--;
  const current = end >= 0 && start < end ? { start: start + 1, end } : null;
  const len = (s) => (s ? s.end - s.start + 1 : 0);
  return { longest, current, longestLen: len(longest), currentLen: len(current) };
}

export async function streak({ cfg, theme, data }) {
  const W = 1280;
  const H = 330;
  const days = data.calendar.days;
  const st = streaks(days);
  const first = days[0]?.date;
  const last = days[days.length - 1]?.date;
  const plural = (n, w) => `${fmt(n)} ${w}${n === 1 ? '' : 's'}`;
  const summary = [
    { big: fmt(data.calendar.total), label: 'contributions', dates: first ? range(first, last) : '' },
    { big: plural(st.currentLen, 'day'), label: 'current streak', dates: st.current ? range(days[st.current.start].date, days[st.current.end].date) : 'no active streak' },
    { big: plural(st.longestLen, 'day'), label: 'longest streak', dates: st.longest ? range(days[st.longest.start].date, days[st.longest.end].date) : 'none yet' },
  ];
  const card = new Card({
    name: 'streak',
    width: W,
    height: H,
    theme,
    period: cfg.animation.streak,
    title: 'Contribution streak',
    desc: summary.map((s) => `${s.label}: ${s.big} (${s.dates})`).join('; ') + (data.sample ? '. Sample data from the public profile.' : '.'),
  });
  let body = card.heading(40, 52, 'contributions', 'last 12 months');
  if (data.sample) body += card.sampleBadge(W - 32, 50);

  // Year graph: one column per week, Sunday at the top.
  const gx = 84;
  const gy = 118;
  const cell = 16;
  const sq = 13;
  const offset = first ? parse(first).getUTCDay() : 0;
  const pos = (i) => ({ col: Math.floor((i + offset) / 7), row: (i + offset) % 7 });
  card.stage('gc', { from: 'transform:scale(0)', mid: 'transform:scale(1.3)', to: 'transform:none', inDur: 0.35, origin: 'center' });
  card.stage('hl', { from: 'opacity:0;transform:scale(.4)', mid: 'opacity:1;transform:scale(1.35)', to: 'opacity:1;transform:none', inDur: 0.4, origin: 'center' });

  let lastLabel = -4;
  days.forEach((d, i) => {
    const { col, row } = pos(i);
    const x = gx + col * cell;
    const y = gy + row * cell;
    body += card.rect(x, y, sq, sq, `l${d.level} ${card.at('gc', 0.15 + col * 0.028)}`, { rx: 2.5 });
    // Month label above the week where the month starts.
    const dt = parse(d.date);
    if (dt.getUTCDate() === 1 || i === 0) {
      if (col - lastLabel >= 3 && col <= 50) {
        body += card.text(x, gy - 12, MONTHS[dt.getUTCMonth()], { size: 14, cls: 'm' });
        lastLabel = col;
      }
    }
  });
  ['Mon', 'Wed', 'Fri'].forEach((w, k) => (body += card.text(gx - 12, gy + (1 + k * 2) * cell + 11, w, { size: 13, cls: 'm', anchor: 'end' })));

  // Longest streak lights up one day at a time.
  if (st.longest) {
    const n = st.longestLen;
    const per = Math.min(0.25, 2.2 / n);
    for (let k = 0; k < n; k++) {
      const { col, row } = pos(st.longest.start + k);
      const x = gx + col * cell;
      const y = gy + row * cell;
      body += `<g class="${card.at('hl', 1.9 + k * per)}">${card.rect(x - 2.5, y - 2.5, sq + 5, sq + 5, '', { rx: 4, attrs: ` fill="none" stroke="${theme.text}" stroke-width="2"` })}${card.rect(x, y, sq, sq, 'ic', { rx: 2.5 })}</g>`;
    }
  }

  // Legend under the graph.
  const ly = gy + 7 * cell + 22;
  const gw = 53 * cell;
  let legend = card.text(gx + gw - 5 * 17 - 52, ly + 11, 'Less', { size: 13, cls: 'm', anchor: 'end' });
  for (let i = 0; i < 5; i++) legend += card.rect(gx + gw - 5 * 17 - 44 + i * 17, ly, 13, 13, `l${i}`, { rx: 2.5 });
  legend += card.text(gx + gw - 42, ly + 11, 'More', { size: 13, cls: 'm' });
  legend += card.rect(gx - 2.5, ly - 2.5, 18, 18, '', { rx: 4, attrs: ` fill="none" stroke="${theme.text}" stroke-width="2"` });
  legend += card.rect(gx, ly, 13, 13, 'ic', { rx: 2.5 });
  legend += card.text(gx + 24, ly + 11, 'longest streak', { size: 13, cls: 'm' });
  body += legend;

  // Summary column: a divider of small squares, then the three numbers.
  const px = 1000;
  for (let y = 70; y < H - 30; y += 10) body += card.rect(px - 36, y, 4, 6, 'bd', { rx: 1 });
  card.stage('sm', { from: 'opacity:0;transform:translateX(12px)', to: 'opacity:1;transform:none', inDur: 0.45 });
  summary.forEach((s, i) => {
    const y = 76 + i * 84;
    let g = card.text(px, y, s.label, { size: 15, cls: 'm' });
    g += card.text(px, y + 33, s.big, { size: 30, weight: 700, cls: 'a' });
    g += card.text(px, y + 57, s.dates, { size: 14, cls: 't' });
    body += `<g class="${card.at('sm', 0.3 + i * 0.2)}">${g}</g>`;
  });

  return card.render(body);
}
