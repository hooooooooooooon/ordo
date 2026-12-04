import type {Activity} from '../../core/model.ts';
import {yearHeaders,monthHeaders,weekHeaders,type Scale} from '../../core/timeline.ts';
import type {ScheduleLayout} from './schedule-layout.ts';

const ns='http://www.w3.org/2000/svg';
export function svg<K extends keyof SVGElementTagNameMap>(tag:K,attrs:Record<string,string|number>,content?:string):SVGElementTagNameMap[K]{
  const e=document.createElementNS(ns,tag);
  for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));
  if(content!==undefined)e.textContent=content;
  return e;
}
export const rect = (x: number, y: number, width: number, height: number, fill: string, extra: Record<string, string | number> = {}) => svg('rect', { x, y, width, height, fill, ...extra });
export const line = (x1: number, y1: number, x2: number, y2: number, stroke = 'var(--line)') => svg('line', { x1, y1, x2, y2, stroke, 'stroke-width': 1 });
export const text = (x: number, y: number, t: string, extra: Record<string, string | number> = {}) => svg('text', { x, y, fill: 'var(--chart-text)', ...extra }, t);
export function renderActivityShape(a: Activity, y: number, x: (day:number)=>number, showLabel:boolean, preview = false) { const start = x(a.start_day), finish = x(a.end_day), mid = y + 15; const g = svg('g', { 'data-id': a.id }); const color = preview ? 'var(--chart-preview)' : a.group_name === '인허가' ? 'var(--chart-permit-bar)' : a.status === '완료' ? 'var(--chart-done)' : 'var(--chart-bar)'; if (a.milestone) {
            const p = svg('polygon', { points: `${start},${mid - 8} ${start + 8},${mid} ${start},${mid + 8} ${start - 8},${mid}`, fill: color, class: 'milestone', tabindex: 0, 'aria-label': a.name, 'data-mode': 'move' });
            g.append(p);
            if (showLabel)
                g.append(text(start + 12, mid + 4, a.name));
        }
        else {
            const ww = Math.max(2, finish - start), tip = Math.min(7, ww / 4);
            const p = svg('polygon', { points: `${start},${mid} ${start + tip},${mid - 9} ${finish - tip},${mid - 9} ${finish},${mid} ${finish - tip},${mid + 9} ${start + tip},${mid + 9}`, fill: color, class: 'bar', tabindex: 0, 'aria-label': a.name, 'data-mode': 'move' });
            g.append(p);
            const hw = Math.min(9, ww / 3);
            g.append(rect(start, mid - 12, hw, 24, 'transparent', { class: 'handle', 'data-mode': 'start' }), rect(finish - hw, mid - 12, hw, 24, 'transparent', { class: 'handle', 'data-mode': 'end' }));
            if (showLabel && ww > 25) {
                const max = Math.floor((ww - 12) / 12);
                const label = a.name.length > max ? a.name.slice(0, Math.max(1, max - 1)) + '…' : a.name;
                g.append(text(start + ww / 2, mid + 4, label, { 'text-anchor': 'middle', fill: 'var(--chart-bar-text)' }));
            }
        } return g; }

type RenderOptions={selected:string;summary:boolean;collapsed:ReadonlySet<string>;showLabel:boolean;scale:Scale;currentDay:number;onToggleGroup(group:string):void;onSelect(id:string):void};
export function renderGanttSvg(layout:ScheduleLayout, options:RenderOptions):SVGSVGElement{
  const {origin,end,left,header,rowH,w,height,rows,x}=layout;
  const {selected,summary,collapsed,showLabel,scale,currentDay,onToggleGroup,onSelect}=options;
        const s = svg('svg', { width: w, height, viewBox: `0 0 ${w} ${height}`, 'aria-label': '인터랙티브 간트차트' });
        s.append(rect(0, 0, w, height, 'var(--surface)'), rect(0, 0, w, header, 'var(--chart-header)'));
        for (const row of rows)
            s.append(rect(0, row.y, w, rowH, row.group ? (row.g === '인허가' ? 'var(--chart-permit)' : 'var(--chart-group)') : (row.a?.id === selected ? 'var(--chart-selected)' : 'var(--surface)')), line(0, row.y + rowH, w, row.y + rowH));
        for (const [i, heads] of [yearHeaders(origin, end), monthHeaders(origin, end), weekHeaders(origin, end, scale)].entries()) {
            const yy = i * 22;
            for (const v of heads) {
                s.append(line(x(v.start), yy, x(v.start), i === 2 ? height : yy + 22), text((x(v.start) + x(v.end)) / 2, yy + 15, v.label, { 'text-anchor': 'middle', 'font-size': 11 }));
            }
            s.append(line(left, yy + 22, w, yy + 22));
        }
        const now = x(currentDay);
        s.append(svg('line', { x1: now, y1: header, x2: now, y2: height, stroke: 'var(--chart-today)', 'stroke-dasharray': '4 3' }));
        s.append(rect(0, 0, left, header, 'var(--chart-label-bg)'), text(12, 18, '공종 / Activity'), text(12, 44, '주요일정 · 설계일정'), line(left, 0, left, height, 'var(--chart-divider)'));
        for (const row of rows) {
            const yy = row.y;
            if (row.group) {
                const bg = rect(left, yy, w - left, rowH, 'transparent', { class: 'empty-row', 'data-group': row.g });
                s.append(bg);
                if ((summary || collapsed.has(row.g)) && row.items?.length) {
                    const lo = Math.min(...row.items.map(a => a.start_day)), hi = Math.max(...row.items.map(a => a.end_day));
                    s.append(rect(x(lo), yy + 11, Math.max(4, x(hi) - x(lo)), 8, 'var(--chart-summary)', { 'pointer-events': 'none' }));
                }
                const label = rect(0, yy, left, rowH, 'transparent', { class: 'row-label' });
                label.onclick = () => { onToggleGroup(row.g); };
                s.append(label, text(10, yy + 19, (collapsed.has(row.g) || summary ? '▸ ' : '▾ ') + row.g, { 'font-weight': 600 }), text(left - 12, yy + 19, String(row.items?.length ?? 0), { 'text-anchor': 'end' }));
            }
            else if (row.a) {
                const a = row.a, lab = rect(0, yy, left, rowH, 'transparent', { class: 'row-label' });
                lab.onclick = () => { onSelect(a.id); };
                s.append(lab, text(20, yy + 19, a.name.length > 19 ? a.name.slice(0, 19) + '…' : a.name), rect(left - 24, yy + 3, 20, rowH - 6, 'transparent', { class: 'reorder', 'data-reorder': a.id }), text(left - 13, yy + 19, '≡', { 'text-anchor': 'middle', fill: 'var(--chart-reorder)' }), renderActivityShape(a, yy, x, showLabel));
            }
        }

  return s;
}
