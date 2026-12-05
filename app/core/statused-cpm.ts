import type { Activity, Dependency, Snapshot } from './model.ts';
import { checkDay, compileCalendar, type CompiledCalendar } from './calendar.ts';
import { projectCalendarOptions, projectConstraintInputs } from './project-cpm.ts';
import {
  auditConstraints,
  resolveConstraintBounds,
  signedWorkingFloat,
  type ConstraintBounds,
  type ConstraintViolation,
} from './constraints.ts';
import { validateProgress, type ProgressRecord } from './project-controls.ts';

export type StatusedRow = {
  id: string;
  actualStart: number | null;
  actualFinish: number | null;
  calculatedStart: number;
  calculatedFinish: number;
  remainingStart: number | null;
  remainingFinish: number | null;
  remainingDuration: number;
  durationSource: 'reported' | 'unreported-plan';
  totalFloat: number | null;
  freeFloat: number | null;
  outOfSequence: boolean;
  negativeFloat?: number | null;
  targetTotalFloat?: number | null;
  targetNegativeFloat?: number | null;
};
export type StatusedViolation = {
  relationshipId: string;
  activityId: string;
  required: number;
  actual: number;
  source: 'actual' | 'forecast';
};
export type StatusedResult =
  | {
      calculationPossible: true;
      applyAllowed: false;
      dataDate: number;
      finish: number | null;
      targetFinish?: number;
      targetOverrunDays?: number | null;
      rows: StatusedRow[];
      violations: StatusedViolation[];
      excludedEdges: string[];
      constraintViolations?: (ConstraintViolation & { activityId: string })[];
      constraintFeasible?: boolean;
    }
  | { calculationPossible: false; applyAllowed: false; reason: string };

type Inputs = Pick<
  Snapshot,
  | 'activities'
  | 'dependencies'
  | 'calendars'
  | 'calendarExceptions'
  | 'defaultCalendarId'
  | 'activityCalendars'
  | 'dataDate'
  | 'activityProgress'
  | 'activityConstraints'
  | 'targetFinishDay'
>;
type Item = {
  activity: Activity;
  calendar: CompiledCalendar;
  record: ProgressRecord | undefined;
  remaining: number;
  incoming: Dependency[];
  outgoing: Dependency[];
  bounds: ConstraintBounds;
};

export function analyzeStatusedCpm(snapshot: Inputs): StatusedResult {
  try {
    return calculate(snapshot);
  } catch (error) {
    return { calculationPossible: false, applyAllowed: false, reason: String(error) };
  }
}

function calculate(snapshot: Inputs): StatusedResult {
  if (snapshot.dataDate === null) throw Error('Data Date required');
  const dataDate = checkDay(snapshot.dataDate);
  const targetFinish =
    snapshot.targetFinishDay == null ? undefined : checkDay(snapshot.targetFinishDay);
  const options = projectCalendarOptions(snapshot);
  const constraints = projectConstraintInputs(snapshot);
  const constrained = constraints.size > 0;
  const fallback = compileCalendar(options.defaultCalendar);
  const calendars = new Map([...options.calendars].map(([id, p]) => [id, compileCalendar(p)]));
  const progress = new Map<string, ProgressRecord>();
  for (const p of snapshot.activityProgress) {
    if (progress.has(p.activity_id)) throw Error('Duplicate progress record');
    progress.set(p.activity_id, p);
  }
  const items = new Map<string, Item>();
  for (const activity of snapshot.activities) {
    if (items.has(activity.id)) throw Error('Duplicate activity');
    const id = options.activityCalendarIds.get(activity.id);
    const calendar = id === undefined ? fallback : calendars.get(id);
    if (!calendar) throw Error('Unknown activity calendar');
    checkDay(activity.start_day);
    checkDay(activity.end_day);
    if (
      (activity.milestone !== 0 && activity.milestone !== 1) ||
      (activity.applicable !== 0 && activity.applicable !== 1) ||
      (activity.milestone
        ? activity.start_day !== activity.end_day
        : activity.start_day >= activity.end_day)
    )
      throw Error('Invalid activity interval');
    const record = progress.get(activity.id);
    if (record) validateProgress(activity, dataDate, record);
    const remaining =
      record?.remaining_duration ?? calendar.count(activity.start_day, activity.end_day);
    if (activity.applicable && !activity.milestone && !record && remaining === 0)
      throw Error('Unreported activity has no planned working days');
    items.set(activity.id, {
      activity,
      calendar,
      record,
      remaining,
      incoming: [],
      outgoing: [],
      bounds: resolveConstraintBounds(constraints.get(activity.id) ?? []),
    });
  }
  for (const id of progress.keys()) if (!items.has(id)) throw Error('Unknown progress activity');
  const included = [...items.values()].filter((i) => i.activity.applicable);
  const excludedEdges: string[] = [];
  const seen = new Set<string>();
  for (const edge of snapshot.dependencies) {
    const a = items.get(edge.predecessor_id);
    const b = items.get(edge.successor_id);
    if (
      !a ||
      !b ||
      a === b ||
      seen.has(edge.id) ||
      !['FS', 'SS', 'FF', 'SF'].includes(edge.kind) ||
      !Number.isSafeInteger(edge.lag_days)
    )
      throw Error('Invalid relationship');
    seen.add(edge.id);
    if (!a.activity.applicable || !b.activity.applicable) {
      excludedEdges.push(edge.id);
      continue;
    }
    a.outgoing.push(edge);
    b.incoming.push(edge);
  }
  const pending = new Map(included.map((i) => [i.activity.id, i.incoming.length]));
  const order = included.filter((i) => !i.incoming.length);
  const rows = new Map<string, StatusedRow>();
  const violations: StatusedViolation[] = [];

  for (let index = 0; index < order.length; index++) {
    const item = order[index]!;
    const { activity, record, calendar, remaining } = item;
    const id = activity.id;
    const actualStart = record?.actual_start ?? null;
    const actualFinish = record?.actual_finish ?? null;
    const complete = record?.activity_status === 'complete';
    let resume = complete ? null : calendar.next(dataDate);
    if (resume !== null) {
      if (actualStart === null && item.bounds.startMin)
        resume = Math.max(resume, calendar.next(item.bounds.startMin.day));
      if (item.bounds.finishMin)
        resume = Math.max(
          resume,
          calendar.earliestStartForFinish(item.bounds.finishMin.day, remaining),
        );
    }
    let outOfSequence = false;
    for (const edge of item.incoming) {
      const source = rows.get(edge.predecessor_id)!;
      const sourceStart = edge.kind[0] === 'S';
      const targetStart = edge.kind[1] === 'S';
      const bound = calendar.shift(
        sourceStart ? source.calculatedStart : source.calculatedFinish,
        edge.lag_days,
      );
      const fixed = targetStart ? actualStart : actualFinish;
      const sourceActual = sourceStart ? source.actualStart : source.actualFinish;
      if (fixed !== null && bound > fixed) {
        outOfSequence = true;
        violations.push({
          relationshipId: edge.id,
          activityId: id,
          required: bound,
          actual: fixed,
          source: sourceActual === null ? 'forecast' : 'actual',
        });
      }
      if (resume === null) continue;
      if (targetStart) {
        if (fixed === null || bound > fixed) resume = Math.max(resume, calendar.next(bound));
      } else {
        resume = Math.max(resume, calendar.earliestStartForFinish(bound, remaining));
      }
    }
    const remainingFinish = resume === null ? null : calendar.finish(resume, remaining);
    rows.set(id, {
      id,
      actualStart,
      actualFinish,
      calculatedStart: actualStart ?? resume!,
      calculatedFinish: actualFinish ?? remainingFinish!,
      remainingStart: resume,
      remainingFinish,
      remainingDuration: remaining,
      durationSource: record ? 'reported' : 'unreported-plan',
      totalFloat: null,
      freeFloat: null,
      outOfSequence,
    });
    for (const edge of item.outgoing) {
      const next = pending.get(edge.successor_id)! - 1;
      pending.set(edge.successor_id, next);
      if (next === 0) order.push(items.get(edge.successor_id)!);
    }
  }
  if (order.length !== included.length) throw Error('Cyclic relationships');
  const finish = rows.size
    ? [...rows.values()].reduce((n, row) => Math.max(n, row.calculatedFinish), -Infinity)
    : null;
  if (finish !== null) {
    const late = new Map<string, number>();
    const targetLate = new Map<string, number>();
    for (const item of order.slice().reverse()) {
      const id = item.activity.id;
      const row = rows.get(id)!;
      if (row.remainingStart === null) {
        if (targetFinish !== undefined) {
          row.targetTotalFloat = null;
          row.targetNegativeFloat = null;
        }
        continue;
      }
      let ls = item.calendar.latestStartForFinish(finish, item.remaining);
      let tls =
        targetFinish === undefined
          ? ls
          : item.calendar.latestStartForFinish(targetFinish, item.remaining);
      if (row.actualStart === null && item.bounds.startMax) {
        const upper = item.calendar.previous(item.bounds.startMax.day);
        ls = Math.min(ls, upper);
        tls = Math.min(tls, upper);
      }
      if (item.bounds.finishMax) {
        const upper = item.calendar.latestStartForFinish(item.bounds.finishMax.day, item.remaining);
        ls = Math.min(ls, upper);
        tls = Math.min(tls, upper);
      }
      let free = ls;
      for (const edge of item.outgoing) {
        const successor = rows.get(edge.successor_id)!;
        const target = items.get(edge.successor_id)!;
        const sourceStart = edge.kind[0] === 'S';
        const targetStart = edge.kind[1] === 'S';
        if ((sourceStart && row.actualStart !== null) || successor.remainingStart === null)
          continue;
        function latestAllowed(next: number) {
          const targetBoundary = targetStart
            ? next
            : target.calendar.finish(next, target.remaining);
          const bound = target.calendar.latestSourceForLag(targetBoundary, edge.lag_days);
          return sourceStart
            ? item.calendar.previous(bound)
            : item.calendar.latestStartForFinish(bound, item.remaining);
        }
        ls = Math.min(ls, latestAllowed(late.get(successor.id)!));
        if (targetFinish !== undefined)
          tls = Math.min(tls, latestAllowed(targetLate.get(successor.id)!));
        free = Math.min(free, latestAllowed(successor.remainingStart));
      }
      if (!constrained && (ls < row.remainingStart || free < row.remainingStart))
        throw Error('Inconsistent retained-logic backward pass');
      late.set(id, ls);
      if (targetFinish !== undefined) {
        targetLate.set(id, tls);
        row.targetTotalFloat = signedWorkingFloat(item.calendar, row.remainingStart, tls);
        row.targetNegativeFloat = Math.min(0, row.targetTotalFloat);
      }
      row.totalFloat = signedWorkingFloat(item.calendar, row.remainingStart, ls);
      row.freeFloat = signedWorkingFloat(item.calendar, row.remainingStart, free);
      if (constrained) row.negativeFloat = Math.min(0, row.totalFloat);
    }
    if (constrained) {
      for (const item of order.slice().reverse()) {
        const row = rows.get(item.activity.id)!;
        if (row.remainingStart === null || item.bounds.placement !== 'ALAP') continue;
        let candidate = late.get(row.id)!;
        for (const edge of item.outgoing) {
          const successor = rows.get(edge.successor_id)!;
          if (successor.remainingStart === null) continue;
          const sourceStart = edge.kind[0] === 'S';
          if (sourceStart && row.actualStart !== null) continue;
          const target = items.get(edge.successor_id)!;
          const endpoint =
            edge.kind[1] === 'S' ? successor.remainingStart : successor.remainingFinish!;
          const bound = target.calendar.latestSourceForLag(endpoint, edge.lag_days);
          const allowed = sourceStart
            ? item.calendar.previous(bound)
            : item.calendar.latestStartForFinish(bound, item.remaining);
          candidate = Math.min(candidate, allowed);
        }
        row.remainingStart = Math.max(row.remainingStart, candidate);
        row.remainingFinish = item.calendar.finish(row.remainingStart, item.remaining);
        row.calculatedStart = row.actualStart ?? row.remainingStart;
        row.calculatedFinish = row.remainingFinish;
      }
      // Revalidate retained logic and historical violations against placed endpoints.
      violations.length = 0;
      for (const item of order) {
        const row = rows.get(item.activity.id)!;
        row.outOfSequence = false;
        for (const edge of item.incoming) {
          const source = rows.get(edge.predecessor_id)!;
          const sourceStart = edge.kind[0] === 'S';
          const targetStart = edge.kind[1] === 'S';
          const required = item.calendar.shift(
            sourceStart ? source.calculatedStart : source.calculatedFinish,
            edge.lag_days,
          );
          const fixed = targetStart ? row.actualStart : row.actualFinish;
          if (fixed !== null && required > fixed) {
            row.outOfSequence = true;
            violations.push({
              relationshipId: edge.id,
              activityId: row.id,
              required,
              actual: fixed,
              source:
                (sourceStart ? source.actualStart : source.actualFinish) === null
                  ? 'forecast'
                  : 'actual',
            });
          }
          if (row.remainingStart !== null) {
            const target = targetStart
              ? row.actualStart !== null && required <= row.actualStart
                ? row.actualStart
                : row.remainingStart
              : row.remainingFinish!;
            if (required > target) throw Error('Placed forecast violates retained logic');
          }
        }
      }
    }
  }
  const constraintViolations = constrained
    ? included.flatMap((item) => {
        const row = rows.get(item.activity.id)!;
        if (row.remainingStart === null) row.negativeFloat = null;
        return auditConstraints(
          constraints.get(row.id) ?? [],
          {
            start: row.calculatedStart,
            finish: row.calculatedFinish,
            fixedStart: row.actualStart !== null,
            fixedFinish: row.actualFinish !== null,
          },
          item.calendar,
          item.activity.milestone === 1,
        ).map((v) => ({ ...v, activityId: row.id }));
      })
    : [];
  return {
    calculationPossible: true,
    applyAllowed: false,
    dataDate,
    finish,
    ...(targetFinish === undefined
      ? {}
      : {
          targetFinish,
          targetOverrunDays: finish === null ? null : Math.max(0, finish - targetFinish),
        }),
    rows: included.map((i) => rows.get(i.activity.id)!),
    violations,
    excludedEdges,
    ...(constrained
      ? {
          constraintViolations,
          constraintFeasible:
            !constraintViolations.length &&
            [...rows.values()].every((row) => row.totalFloat === null || row.totalFloat >= 0),
        }
      : {}),
  };
}
