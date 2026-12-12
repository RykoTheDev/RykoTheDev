export const THEMES = {
  dark: {
    bg: '#1c1c1c',
    line: '#333333',
    ink: '#ffffff',
    dim: '#9a9a9a',
    faint: '#2b2b2b',
    ramp: ['#5a4120', '#9c6b2a', '#e08f2d', '#ffb252'],
    langs: ['#ffb252', '#e8e8e8', '#e08f2d', '#9a9a9a', '#9c6b2a', '#6a6a6a', '#f4d7a8', '#4a4a4a'],
  },
  light: {
    bg: '#f4f4f4',
    line: '#d9d9d9',
    ink: '#1c1c1c',
    dim: '#666666',
    faint: '#e2e2e2',
    ramp: ['#ffd9a3', '#ffb458', '#f08a14', '#c76a00'],
    langs: ['#e07a00', '#1c1c1c', '#ffa94d', '#6a6a6a', '#9c5a10', '#a8a8a8', '#f2c48a', '#cfcfcf'],
  },
};

export const MONO = "ui-monospace, 'SF Mono', 'Cascadia Mono', Consolas, Menlo, monospace";
export const SANS = "'Inter', 'Segoe UI', system-ui, -apple-system, Helvetica, Arial, sans-serif";

export const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]);

export const fmt = (n) => Number(n).toLocaleString('en-US');

export function svgDoc({ w, h, title, body, style = '' }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(title)}">
<title>${esc(title)}</title>
<style>${style}
@media (prefers-reduced-motion: reduce) { * { animation: none !important; } }</style>
${body}
</svg>
`;
}
