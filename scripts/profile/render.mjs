import { readFileSync } from 'node:fs';
import { THEMES, MONO, SANS, esc, fmt, svgDoc } from './draw.mjs';

const REVEAL = `@keyframes in { from { opacity: 0 } to { opacity: 1 } }`;

const COVER = readFileSync(new URL('../../assets/cover.png', import.meta.url)).toString('base64');
const TICK = '#ffb252';
// Checkbox centres in the 1200x630 cover, measured off the image.
const BOXES = [[965.5, 191.8], [968, 216.3], [970.3, 240], [972.5, 264.3], [974.8, 288.5]];

export function cover() {
  const cycle = 11;
  const rules = BOXES.map((_, i) => {
    const on = ((0.9 + i * 0.75) / cycle) * 100;
    return `@keyframes t${i} { 0%, ${on.toFixed(1)}% { opacity: 0 } ${(on + 1.2).toFixed(1)}%, 90% { opacity: 1 } 95%, 100% { opacity: 0 } }
.k${i} { opacity: 0; animation: t${i} ${cycle}s steps(1, end) infinite; }`;
  }).join('\n');
  const ticks = BOXES.map(([x, y], i) =>
    `<g class="k${i}" transform="rotate(-4 ${x} ${y})"><rect x="${x - 4.2}" y="${y - 4.2}" width="8.4" height="8.4" rx="1.4" fill="${TICK}"/>` +
    `<path d="M${x - 2.4} ${y + 0.1} L${x - 0.6} ${y + 2} L${x + 2.6} ${y - 2}" fill="none" stroke="#1d1d1d" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></g>`).join('');
  return svgDoc({
    w: 1200,
    h: 630,
    title: 'Ryko (Rayyan Aziz): game dev, web dev, software dev, UI design, 3D modeling',
    style: rules,
    body: `<image href="data:image/png;base64,${COVER}" width="1200" height="630"/>${ticks}`,
  });
}

function streaks(days) {
  let longest = 0;
  let run = 0;
  for (const d of days) {
    run = d.count > 0 ? run + 1 : 0;
    longest = Math.max(longest, run);
  }
  let current = 0;
  let i = days.length - 1;
  if (i >= 0 && days[i].count === 0) i--; // today may still be empty
  for (; i >= 0 && days[i].count > 0; i--) current++;
  const best = days.reduce((m, d) => (d.count > m.count ? d : m), { count: 0, date: null });
  return { longest, current, best };
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

export function activity(data, mode) {
  const t = THEMES[mode];
  const W = 1000;
  const H = 360;
  const days = data.contributions.days;
  const s = streaks(days);

  const nonzero = days.map((d) => d.count).filter((c) => c > 0).sort((a, b) => a - b);
  const q = (p) => nonzero[Math.min(nonzero.length - 1, Math.floor(p * nonzero.length))] ?? 1;
  const cuts = [q(0.25), q(0.5), q(0.75)];
  const level = (c) => (c === 0 ? 0 : c <= cuts[0] ? 1 : c <= cuts[1] ? 2 : c <= cuts[2] ? 3 : 4);
  const fills = [t.faint, ...t.ramp];

  const pitch = 17;
  const size = 14;
  const gx = 48;
  const gy = 150;
  const firstWeekday = days[0]?.weekday ?? 0;
  let cells = '';
  let months = '';
  let lastMonth = -1;
  days.forEach((d, i) => {
    const slot = i + firstWeekday;
    const col = Math.floor(slot / 7);
    const row = slot % 7;
    const x = gx + col * pitch;
    const y = gy + row * pitch;
    const delay = (0.2 + col * 0.025).toFixed(3);
    const isLast = i === days.length - 1;
    cells += `<rect x="${x}" y="${y}" width="${size}" height="${size}" rx="3" fill="${fills[level(d.count)]}" style="animation-delay:${delay}s"${isLast ? ' class="today"' : ''}><title>${d.date}: ${d.count}</title></rect>`;
    const month = Number(d.date.slice(5, 7));
    if (row === 0 && month !== lastMonth && col < 52) {
      if (lastMonth !== -1 || Number(d.date.slice(8, 10)) <= 7)
        months += `<text x="${x}" y="${gy - 12}" font-family="${MONO}" font-size="14" fill="${t.dim}">${MONTHS[month - 1]}</text>`;
      lastMonth = month;
    }
  });

  const total = fmt(data.contributions.total);
  const stat = (x, n, label) =>
    `<text x="${x}" y="${H - 34}" font-family="${MONO}" font-size="19" fill="${t.dim}"><tspan fill="${t.ink}" font-weight="700">${esc(n)}</tspan> ${esc(label)}</text>`;

  const body = `
<rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="10" fill="${t.bg}" stroke="${t.line}"/>
<text x="48" y="56" font-family="${MONO}" font-size="17" fill="${t.dim}">contributions in the last year</text>
<text x="46" y="112" font-family="${SANS}" font-size="52" font-weight="800" letter-spacing="-1" fill="${t.ink}">${total}</text>
<g font-family="${MONO}" font-size="14" fill="${t.dim}">
  <text x="${W - 196}" y="106" text-anchor="end">less</text>
  ${fills.map((f, i) => `<rect x="${W - 186 + i * 20}" y="94" width="14" height="14" rx="3" fill="${f}"/>`).join('')}
  <text x="${W - 78}" y="106">more</text>
</g>
${months}
<g class="grid">${cells}</g>
${stat(48, `${s.current}d`, 'current streak')}
${stat(330, `${s.longest}d`, 'longest streak')}
${stat(610, fmt(s.best.count), `on ${s.best.date ?? '-'}`)}`;

  return {
    svg: svgDoc({
      w: W,
      h: H,
      title: `${total} contributions in the last year. Current streak ${s.current} days, longest ${s.longest} days.`,
      style: `${REVEAL}\n.grid rect { animation: in .3s ease-out backwards; }\n.grid .today { animation: in .3s ease-out backwards, pulse 1.6s ease-in-out 2s infinite; }\n@keyframes pulse { 50% { opacity: .35 } }`,
      body,
    }),
    streaks: s,
  };
}

export function languages(data, mode) {
  const t = THEMES[mode];
  const W = 1000;
  const H = 230;
  const totals = new Map();
  for (const r of data.repos) for (const l of r.languages) totals.set(l.name, (totals.get(l.name) ?? 0) + l.size);
  const sum = [...totals.values()].reduce((a, b) => a + b, 0) || 1;
  const sorted = [...totals.entries()].sort((a, b) => b[1] - a[1]);
  const top = sorted.slice(0, 7).map(([name, size]) => ({ name, share: size / sum }));
  const rest = 1 - top.reduce((a, l) => a + l.share, 0);
  if (rest > 0.0005) top.push({ name: 'Other', share: rest });

  const bx = 48;
  const bw = W - 96;
  const gap = 4;
  const usable = bw - gap * (top.length - 1);
  let x = bx;
  const bar = top
    .map((l, i) => {
      const w = Math.max(3, usable * l.share);
      const r = `<rect x="${x.toFixed(1)}" y="78" width="${w.toFixed(1)}" height="40" rx="4" fill="${t.langs[i]}" style="animation-delay:${(0.2 + i * 0.1).toFixed(2)}s"/>`;
      x += w + gap;
      return r;
    })
    .join('');
  const legend = top
    .map((l, i) => {
      const lx = bx + (i % 4) * 232;
      const ly = 160 + Math.floor(i / 4) * 34;
      const pct = l.share >= 0.01 ? `${(l.share * 100).toFixed(1)}%` : 'under 1%';
      return `<rect x="${lx}" y="${ly - 14}" width="16" height="16" rx="4" fill="${t.langs[i]}"/>` +
        `<text x="${lx + 26}" y="${ly}" font-family="${MONO}" font-size="17" fill="${t.ink}">${esc(l.name)} <tspan fill="${t.dim}">${pct}</tspan></text>`;
    })
    .join('');

  const body = `
<rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="10" fill="${t.bg}" stroke="${t.line}"/>
<text x="48" y="54" font-family="${MONO}" font-size="17" fill="${t.dim}">languages across ${data.repos.length} public repos, by bytes of code</text>
<g class="bar">${bar}</g>
${legend}`;

  return svgDoc({
    w: W,
    h: H,
    title: `Languages: ${top.map((l) => `${l.name} ${(l.share * 100).toFixed(1)}%`).join(', ')}`,
    style: `${REVEAL}\n.bar rect { animation: in .3s ease-out backwards; }`,
    body,
  });
}
