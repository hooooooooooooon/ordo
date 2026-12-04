import { fromDay, toDay, type Activity } from './model.ts';
export type DragMode = 'move' | 'start' | 'end';
export type Snap = 'day' | 'half-week' | 'week';
export type Scale = 'day' | 'week' | 'month';
export const monday = (d: number) => d - ((((d + 3) % 7) + 7) % 7);
export function snapDelta(delta: number, snap: Snap): number {
  if (snap === 'day') return Math.round(delta);
  if (snap === 'week') return Math.round(delta / 7) * 7;
  const sign = Math.sign(delta);
  const x = Math.abs(delta);
  const w = Math.floor(x / 7) * 7;
  const a = [w, w + 3, w + 7];
  return sign * a.reduce((p, c) => (Math.abs(c - x) < Math.abs(p - x) ? c : p), w);
}
export function dayToX(d: number, origin: number, ppd: number) {
  return (d - origin) * ppd;
}
export function xToDay(x: number, origin: number, ppd: number) {
  return origin + x / ppd;
}
export function dragDates(
  a: Pick<Activity, 'start_day' | 'end_day' | 'milestone'>,
  mode: DragMode,
  delta: number,
  snap: Snap,
) {
  const n = snapDelta(delta, snap);
  if (a.milestone || mode === 'move') return { start_day: a.start_day + n, end_day: a.end_day + n };
  if (mode === 'start')
    return { start_day: Math.min(a.end_day - 1, a.start_day + n), end_day: a.end_day };
  return { start_day: a.start_day, end_day: Math.max(a.start_day + 1, a.end_day + n) };
}
export function dateRange(start: number, end: number) {
  return {
    start_day: Math.min(start, end),
    end_day: Math.max(Math.min(start, end) + 1, Math.max(start, end)),
  };
}
export function validateDates(a: Pick<Activity, 'start_day' | 'end_day' | 'milestone'>) {
  if (
    !Number.isSafeInteger(a.start_day) ||
    !Number.isSafeInteger(a.end_day) ||
    a.start_day < toDay('1900-01-01') ||
    a.end_day > toDay('2200-01-01') ||
    !(a.milestone === 1 ? a.end_day === a.start_day : a.end_day > a.start_day)
  )
    throw Error('일정 날짜 또는 기간 오류');
}
export type Header = {
  start: number;
  end: number;
  label: string;
};
export function monthHeaders(start: number, end: number): Header[] {
  const out: Header[] = [];
  let d = toDay(fromDay(start).slice(0, 7) + '-01');
  while (d < end) {
    const x = new Date(d * 86400000);
    x.setUTCMonth(x.getUTCMonth() + 1);
    const next = x.getTime() / 86400000;
    out.push({
      start: Math.max(d, start),
      end: Math.min(end, next),
      label: fromDay(d).slice(0, 7),
    });
    d = next;
  }
  return out;
}
export function yearHeaders(start: number, end: number): Header[] {
  const out: Header[] = [];
  let y = Number(fromDay(start).slice(0, 4));
  while (toDay(`${y}-01-01`) < end) {
    out.push({
      start: Math.max(start, toDay(`${y}-01-01`)),
      end: Math.min(end, toDay(`${y + 1}-01-01`)),
      label: String(y),
    });
    y++;
  }
  return out;
}
export function weekHeaders(start: number, end: number, scale: Scale): Header[] {
  const out: Header[] = [];
  const step = scale === 'day' ? 1 : 7;
  for (let d = step === 1 ? start : monday(start); d < end; d += step) {
    out.push({
      start: Math.max(start, d),
      end: Math.min(end, d + step),
      label: scale === 'month' ? '' : fromDay(d).slice(5),
    });
  }
  return out;
}
