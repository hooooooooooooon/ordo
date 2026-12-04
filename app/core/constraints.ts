import { checkDay, type CompiledCalendar } from './calendar.ts';

export const constraintKinds = [
  'ASAP',
  'ALAP',
  'SNET',
  'SNLT',
  'FNET',
  'FNLT',
  'MS',
  'MF',
] as const;
export type ConstraintKind = (typeof constraintKinds)[number];
export type Placement = 'ASAP' | 'ALAP';
export type DatedConstraintKind = Exclude<ConstraintKind, Placement>;
export type ConstraintInput =
  | { kind: Placement; day: null }
  | { kind: DatedConstraintKind; day: number };
export type ConstraintRecord = ConstraintInput & { project_id: string; activity_id: string };

type Boundary = { day: number; kind: DatedConstraintKind };
export type ConstraintBounds = {
  placement: Placement;
  startMin: Boundary | null;
  startMax: Boundary | null;
  finishMin: Boundary | null;
  finishMax: Boundary | null;
};

// A placement policy and at most one of each dated kind can coexist.
// Reject duplicate kinds rather than letting iteration order decide authority.
export function validateConstraints(raw: readonly unknown[]): ConstraintInput[] {
  const seen = new Set<ConstraintKind>();
  const result: ConstraintInput[] = [];
  let placement = false;
  for (const item of raw) {
    if (typeof item !== 'object' || item === null) throw Error('Invalid constraint');
    const { kind, day } = item as { kind: unknown; day: unknown };
    if (typeof kind !== 'string' || !constraintKinds.includes(kind as ConstraintKind))
      throw Error('Unknown constraint kind');
    const k = kind as ConstraintKind;
    if (seen.has(k)) throw Error('Duplicate constraint kind');
    seen.add(k);
    if (k === 'ASAP' || k === 'ALAP') {
      if (day !== null || placement) throw Error('Invalid or conflicting placement policy');
      placement = true;
      result.push({ kind: k, day: null });
    } else {
      if (typeof day !== 'number') throw Error('Constraint requires a date');
      result.push({ kind: k, day: checkDay(day) });
    }
  }
  return result;
}

export function resolveConstraintBounds(inputs: readonly ConstraintInput[]): ConstraintBounds {
  const bounds: ConstraintBounds = {
    placement: 'ASAP',
    startMin: null,
    startMax: null,
    finishMin: null,
    finishMax: null,
  };
  function lower(key: 'startMin' | 'finishMin', b: Boundary) {
    if (!bounds[key] || b.day > bounds[key].day) bounds[key] = b;
  }
  function upper(key: 'startMax' | 'finishMax', b: Boundary) {
    if (!bounds[key] || b.day < bounds[key].day) bounds[key] = b;
  }
  for (const item of validateConstraints(inputs)) {
    if (item.day === null) {
      bounds.placement = item.kind;
      continue;
    }
    const b = { kind: item.kind, day: item.day };
    switch (item.kind) {
      case 'SNET':
        lower('startMin', b);
        break;
      case 'SNLT':
        upper('startMax', b);
        break;
      case 'FNET':
        lower('finishMin', b);
        break;
      case 'FNLT':
        upper('finishMax', b);
        break;
      case 'MS':
        lower('startMin', b);
        upper('startMax', b);
        break;
      case 'MF':
        lower('finishMin', b);
        upper('finishMax', b);
        break;
    }
  }
  return bounds;
}

export type ConstraintViolation = {
  kind: DatedConstraintKind;
  endpoint: 'start' | 'finish';
  required: number;
  calculated: number;
  reason: 'actual' | 'calendar' | 'boundary';
};

// Audit actual and calculated endpoints without moving either. For positive
// duration, a finish boundary is exclusive: the preceding day must be working.
export function auditConstraints(
  inputs: readonly ConstraintInput[],
  endpoints: { start: number; finish: number; fixedStart: boolean; fixedFinish: boolean },
  calendar: CompiledCalendar,
  milestone: boolean,
): ConstraintViolation[] {
  checkDay(endpoints.start);
  checkDay(endpoints.finish);
  const violations: ConstraintViolation[] = [];
  for (const item of validateConstraints(inputs)) {
    if (item.day === null) continue;
    const start = item.kind.startsWith('S') || item.kind === 'MS';
    const calculated = start ? endpoints.start : endpoints.finish;
    const fixed = start ? endpoints.fixedStart : endpoints.fixedFinish;
    const exact = item.kind === 'MS' || item.kind === 'MF';
    const lower = item.kind === 'SNET' || item.kind === 'FNET';
    const violated = exact
      ? calculated !== item.day
      : lower
        ? calculated < item.day
        : calculated > item.day;
    const calendarConflict =
      exact &&
      !fixed &&
      (start || milestone ? !calendar.isWorking(item.day) : !isWorkingFinish(item.day, calendar));
    if (violated || calendarConflict)
      violations.push({
        kind: item.kind,
        endpoint: start ? 'start' : 'finish',
        required: item.day,
        calculated,
        reason: fixed ? 'actual' : calendarConflict ? 'calendar' : 'boundary',
      });
  }
  return violations;
}

function isWorkingFinish(day: number, calendar: CompiledCalendar) {
  // A positive-duration interval cannot finish at the first supported day.
  return day > -719162 && calendar.isWorking(day - 1);
}

export function signedWorkingFloat(calendar: CompiledCalendar, early: number, late: number) {
  return late < early ? -calendar.count(late, early) : calendar.count(early, late);
}
