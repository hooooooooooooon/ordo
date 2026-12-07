const ns = 'http://www.w3.org/2000/svg';
export function svg<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | number>,
  content?: string,
): SVGElementTagNameMap[K] {
  const e = document.createElementNS(ns, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  if (content !== undefined) e.textContent = content;
  return e;
}
export const rect = (
  x: number,
  y: number,
  width: number,
  height: number,
  fill: string,
  extra: Record<string, string | number> = {},
) => svg('rect', { x, y, width, height, fill, ...extra });
export const line = (x1: number, y1: number, x2: number, y2: number, stroke = 'var(--line)') =>
  svg('line', { x1, y1, x2, y2, stroke, 'stroke-width': 1 });
export const text = (
  x: number,
  y: number,
  t: string,
  extra: Record<string, string | number> = {},
) => svg('text', { x, y, fill: 'var(--chart-text)', ...extra }, t);
