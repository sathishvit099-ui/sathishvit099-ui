// Logos: simple-icons first; for anything it doesn't have, a simple line
// icon drawn on the same 24x24 grid.
import * as simpleIcons from 'simple-icons';
import { n2 } from './common.mjs';

const bySlug = new Map(
  Object.values(simpleIcons)
    .filter((i) => i && i.slug && i.path)
    .map((i) => [i.slug, i]),
);

// Line icons: stroked paths (24x24). "sq" draws small filled squares.
const LINE = {
  azure: ['M7 18.5h10.5a4.5 4.5 0 0 0 .6-8.96A6 6 0 0 0 6.5 9.9 4.3 4.3 0 0 0 7 18.5z'],
  bicep: [
    'M9 4H8a2 2 0 0 0-2 2v4a2 2 0 0 1-2 2 2 2 0 0 1 2 2v4a2 2 0 0 0 2 2h1',
    'M15 4h1a2 2 0 0 1 2 2v4a2 2 0 0 0 2 2 2 2 0 0 0-2 2v4a2 2 0 0 1-2 2h-1',
    { sq: [10.5, 10.5, 3] },
  ],
  armtemplates: ['M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z', 'M14 3v5h5', 'M10 12l-2 2.5 2 2.5', 'M14 12l2 2.5-2 2.5'],
  azurecli: ['M4 4h16a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z', 'M3 8.5h18', 'M7 12l3 2.5L7 17', 'M12.5 17H17'],
  powershell: ['M7.5 5H21l-4.5 14H3z', 'M8 9l4 3-4 3', 'M12 15.5h3'],
  codeql: ['M10.5 3.5a7 7 0 1 1 0 14 7 7 0 0 1 0-14z', 'M15.5 15.5L21 21', 'M9 8l-2.5 2.5L9 13', 'M12 8l2.5 2.5L12 13'],
  loadbalancer: [{ sq: [9.5, 2.5, 5] }, 'M12 7.5v3', 'M5 10.5h14', 'M5 10.5v5', 'M12 10.5v5', 'M19 10.5v5', { sq: [2.5, 16, 5] }, { sq: [9.5, 16, 5] }, { sq: [16.5, 16, 5] }],
  appgateway: ['M4 21V10a8 8 0 0 1 16 0v11', 'M2.5 21h19', 'M8 15.5h7', 'M12.5 12.5l3 3-3 3'],
  vnet: ['M7 6.5L2 12l5 5.5', 'M17 6.5l5 5.5-5 5.5', { sq: [7.5, 10.5, 3] }, { sq: [10.5, 10.5, 3] }, { sq: [13.5, 10.5, 3] }],
  azuresql: [
    'M5 6c0-1.66 3.13-3 7-3s7 1.34 7 3-3.13 3-7 3-7-1.34-7-3z',
    'M5 6v12c0 1.66 3.13 3 7 3s7-1.34 7-3V6',
    'M5 12c0 1.66 3.13 3 7 3s7-1.34 7-3',
  ],
  vm: ['M4 4h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z', 'M12 16v4', 'M8 20.5h8'],
  openai: ['M11 3l1.9 5.6L18.5 10.5l-5.6 1.9L11 18l-1.9-5.6L3.5 10.5l5.6-1.9z', 'M18.5 15l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z'],
  containerapps: ['M12 2.5l8.5 4.75v9.5L12 21.5l-8.5-4.75v-9.5z', 'M3.5 7.25L12 12l8.5-4.75', 'M12 12v9.5'],
  vscode: ['M8 6.5L2.5 12 8 17.5', 'M16 6.5l5.5 5.5-5.5 5.5', 'M13.75 4l-3.5 16'],
  linkedin: ['M6 3h12a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3z', 'M8 10.5V17', 'M12 17v-6.5', 'M12 13.5a2.5 2.5 0 0 1 5 0V17', { sq: [6.9, 6.4, 2.2] }],
  mail: ['M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z', 'M3.5 6l8.5 7 8.5-7'],
  link: ['M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1', 'M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1'],
  square: [{ sq: [5, 5, 14] }],
};

export const iconSource = (key) => (bySlug.has(key) ? 'simple-icons' : LINE[key] ? 'line' : 'fallback');

// Draw icon `key` with its top-left at (x, y), `size` px square, in CSS class `cls`.
export function icon(key, x, y, size, cls = 'ic', stroke) {
  const s = size / 24;
  const g = (inner) => `<g transform="translate(${n2(x)} ${n2(y)}) scale(${n2(s * 1000) / 1000})">${inner}</g>`;
  const si = bySlug.get(key);
  if (si) return g(`<path class="${cls}" d="${si.path}"/>`);
  const parts = LINE[key] || LINE.square;
  const sw = 1.8;
  return g(
    parts
      .map((p) =>
        typeof p === 'string'
          ? `<path d="${p}" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/>`
          : `<rect x="${p.sq[0]}" y="${p.sq[1]}" width="${p.sq[2]}" height="${p.sq[2]}" rx="${n2(p.sq[2] / 5)}" class="${cls}"/>`,
      )
      .join(''),
  );
}
