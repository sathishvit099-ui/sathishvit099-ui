import { Card, textWidth, wrap } from '../common.mjs';

export const PROJECT = { width: 630, height: 240 };

export async function projectsHeading({ cfg, theme }) {
  const W = 1280;
  const H = 112;
  const card = new Card({
    name: 'projects',
    width: W,
    height: H,
    theme,
    period: cfg.animation.projects,
    title: 'Projects',
    desc: `Projects: ${cfg.projects.map((p) => p.name).join(', ')}. Each card below opens the repository.`,
  });
  let body = card.heading(40, 54, 'projects', `${cfg.projects.length} repositories`, { size: 28 });
  body += card.text(70, 86, 'Click a card to open the repository.', { size: 16, cls: 'm' });

  // A strip of squares that ripples in, darkest towards the right.
  card.stage('pq', { from: 'transform:scale(0)', mid: 'transform:scale(1.3)', to: 'transform:none', inDur: 0.35, origin: 'center' });
  const cols = 26;
  const x0 = W - 40 - cols * 16 + 3;
  for (let c = 0; c < cols; c++)
    for (let r = 0; r < 4; r++) {
      const lvl = Math.max(0, Math.min(4, Math.round(((c + r * 0.5) / (cols + 1)) * 4 + (r % 2 ? 0 : 0.3))));
      body += card.rect(x0 + c * 16, 26 + r * 16, 13, 13, `l${lvl} ${card.at('pq', 0.15 + (c + r) * 0.04)}`, { rx: 2.5 });
    }
  return card.render(body);
}

export async function projectCard({ cfg, theme, project, index, langClass }) {
  const { width: W, height: H } = PROJECT;
  const card = new Card({
    name: `project-${index + 1}`,
    width: W,
    height: H,
    theme,
    period: cfg.animation.projects,
    title: `${project.name} (${project.language})`,
    desc: `${project.description} Tags: ${project.tags.join(', ')}.`,
    alt: `${project.name} (${project.language}): ${project.description}`,
  });
  let body = '';
  card.stage('pt', { from: 'opacity:0;transform:translateY(8px)', to: 'opacity:1;transform:none', inDur: 0.45 });
  card.stage('pp', { from: 'transform:scale(0)', mid: 'transform:scale(1.2)', to: 'transform:none', inDur: 0.35, origin: 'center' });

  // Repo glyph: a little book made of squares, then the name.
  let title = '';
  [[0, 0, 'l4'], [0, 1, 'l4'], [0, 2, 'l4'], [1, 0, 'l2'], [1, 1, 'l2'], [1, 2, 'l3']].forEach(
    ([cx, cy, c]) => (title += card.rect(28 + cx * 11, 30 + cy * 11, 9, 9, c, { rx: 2 })),
  );
  title += card.text(62, 52, project.name, { size: 24, weight: 700, cls: 'a' });
  body += `<g class="${card.at('pt', 0.15)}">${title}</g>`;

  // "Open" arrow in the corner.
  body += `<g class="${card.at('pp', 0.3)}"><path d="M${W - 50} 50 L${W - 32} 32 M${W - 46} 32 H${W - 32} V46" fill="none" stroke="${theme.muted}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></g>`;

  // Description.
  const lines = wrap(project.description, Math.floor((W - 60) / (17 * 0.6)), 4);
  let desc = '';
  lines.forEach((ln, i) => (desc += card.text(30, 92 + i * 26, ln, { size: 17 })));
  body += `<g class="${card.at('pt', 0.3)}">${desc}</g>`;

  // Footer row: language square + name, then tag pills.
  const fy = H - 30;
  body += card.rect(30, fy - 13, 15, 15, `${langClass} ${card.at('pp', 0.5)}`, { rx: 3 });
  body += `<g class="${card.at('pt', 0.5)}">${card.text(53, fy, project.language, { size: 16, cls: 'm' })}</g>`;
  let x = 53 + textWidth(project.language, 16) + 22;
  project.tags.forEach((tag, i) => {
    const w = textWidth(tag, 14) + 20;
    if (x + w > W - 28) return;
    const pill = card.rect(x, fy - 19, w, 26, 'l0', { rx: 6 }) + card.text(x + w / 2, fy - 1, tag, { size: 14, cls: 'a', anchor: 'middle', weight: 700 });
    body += `<g class="${card.at('pp', 0.6 + i * 0.12)}">${pill}</g>`;
    x += w + 8;
  });

  return card.render(body);
}

