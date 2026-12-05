// Gregorian day numbers; the schedule stores half-open intervals [start,end).
// Monday is bit 0, Sunday is bit 6. Exceptions override the weekly pattern.
export type CalendarException = { day: number; working: boolean };
export type CalendarPattern = { weekMask: number; exceptions: readonly CalendarException[] };
export const ALL_DAYS: CalendarPattern = { weekMask: 127, exceptions: [] };
export const WEEKDAYS: CalendarPattern = { weekMask: 31, exceptions: [] };
export const MIN_DAY = -719162; // 0001-01-01
export const MAX_DAY = 2932896; // 9999-12-31 (latest supported boundary)
export function checkDay(day: number): number {
  if (!Number.isSafeInteger(day) || day < MIN_DAY || day > MAX_DAY)
    throw Error('Calendar date outside supported Gregorian range');
  return day;
}
function weekday(day: number) {
  return (((day + 3) % 7) + 7) % 7;
}
export function compileCalendar(pattern: CalendarPattern) {
  const { weekMask } = pattern;
  if (!Number.isInteger(weekMask) || weekMask < 1 || weekMask > 127)
    throw Error('Calendar must have at least one working weekday');
  const base = (day: number) => ((weekMask >> weekday(day)) & 1) === 1;
  const daysPerWeek = Array.from({ length: 7 }, (_, i) => (weekMask >> i) & 1).reduce(
    (a, b) => a + b,
    0,
  );
  const exceptions = new Map<number, boolean>();
  for (const item of pattern.exceptions) {
    checkDay(item.day);
    if (typeof item.working !== 'boolean' || exceptions.has(item.day))
      throw Error('Invalid or duplicate calendar exception');
    exceptions.set(item.day, item.working);
  }
  const sorted = [...exceptions.keys()].sort((a, b) => a - b);
  const prefix = [0];
  for (const day of sorted)
    prefix.push(prefix[prefix.length - 1]! + Number(exceptions.get(day)) - Number(base(day)));
  function lower(day: number) {
    let lo = 0,
      hi = sorted.length;
    while (lo < hi) {
      const mid = Math.floor((lo + hi) / 2);
      if (sorted[mid]! < day) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  }
  function isWorking(day: number) {
    checkDay(day);
    return exceptions.get(day) ?? base(day);
  }
  function count(start: number, end: number): number {
    checkDay(start);
    checkDay(end);
    if (end < start) throw Error('Reversed calendar interval');
    const weeks = Math.floor((end - start) / 7);
    let n = weeks * daysPerWeek;
    for (let day = start + weeks * 7; day < end; day++) if (base(day)) n++;
    return n + prefix[lower(end)]! - prefix[lower(start)]!;
  }
  // Shift a boundary by working days, without silently normalizing zero lag.
  // A positive shift returns the day AFTER the last counted workday.
  // A negative shift returns the first counted workday before the boundary.
  function shift(day: number, delta: number): number {
    checkDay(day);
    if (!Number.isSafeInteger(delta)) throw Error('Invalid working-day offset');
    if (delta === 0) return day;
    if (delta > 0) {
      if (count(day, MAX_DAY) < delta) throw Error('Calendar offset exceeds date range');
      let lo = day,
        hi = MAX_DAY;
      while (lo < hi) {
        const mid = Math.floor((lo + hi) / 2);
        if (count(day, mid) >= delta) hi = mid;
        else lo = mid + 1;
      }
      return lo;
    }
    if (count(MIN_DAY, day) < -delta) throw Error('Calendar offset exceeds date range');
    let lo = MIN_DAY,
      hi = day;
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2);
      if (count(mid, day) >= -delta) lo = mid;
      else hi = mid - 1;
    }
    return lo;
  }
  function next(day: number) {
    return isWorking(day) ? day : shift(day, 1) - 1;
  }
  function previous(day: number) {
    return isWorking(day) ? day : shift(day, -1);
  }
  function finish(start: number, duration: number) {
    if (!Number.isSafeInteger(duration) || duration < 0 || !isWorking(start))
      throw Error('Invalid working start or duration');
    return shift(start, duration);
  }
  function earliestStartForFinish(bound: number, duration: number) {
    checkDay(bound);
    if (duration === 0) return next(bound);
    if (count(MIN_DAY, bound) < duration) return next(MIN_DAY);
    const candidate = shift(bound, -duration);
    return finish(candidate, duration) >= bound ? candidate : next(candidate + 1);
  }
  function latestStartForFinish(bound: number, duration: number) {
    return duration === 0 ? previous(bound) : shift(bound, -duration);
  }
  // Inverse of lag inequality: latest source boundary x such that shift(x,lag)<=target.
  function latestSourceForLag(target: number, lag: number) {
    checkDay(target);
    if (!Number.isSafeInteger(lag)) throw Error('Invalid working lag');
    if (lag >= 0) return shift(target, -lag);
    if (target === MAX_DAY || count(target + 1, MAX_DAY) < -lag) return MAX_DAY;
    return shift(target + 1, -lag) - 1;
  }
  return {
    isWorking,
    count,
    shift,
    next,
    previous,
    finish,
    earliestStartForFinish,
    latestStartForFinish,
    latestSourceForLag,
  };
}
export type CompiledCalendar = ReturnType<typeof compileCalendar>;
