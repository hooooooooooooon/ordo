import type { CpmActivity, CpmEdge, CpmResult } from './cpm.ts';
import {
  ALL_DAYS,
  checkDay,
  compileCalendar,
  type CalendarPattern,
  type CompiledCalendar,
} from './calendar.ts';

import {
  auditConstraints,
  resolveConstraintBounds,
  signedWorkingFloat,
  type ConstraintInput,
} from './constraints.ts';

type Options = {
  defaultCalendar?: CalendarPattern;
  calendars?: ReadonlyMap<string, CalendarPattern>;
  activityCalendarIds?: ReadonlyMap<string, string>;
  anchor?: number;
  targetFinish?: number;
  constraints?: ReadonlyMap<string, readonly ConstraintInput[]>;
};
type Item = { activity: CpmActivity; calendar: CompiledCalendar; duration: number };
type Edge = { edge: CpmEdge; sourceStart: boolean; targetStart: boolean };

// Separate read-only engine. Durations and float use the activity calendar;
// relationship lag uses the SUCCESSOR calendar. Violation deficit is measured
// in civil days between actual stored endpoint and required endpoint.
// Optional planned constraints do not imply progress or Data Date semantics.
export function analyzeWorkingCpm(
  activities: readonly CpmActivity[],
  dependencies: readonly CpmEdge[],
  options: Options = {},
): CpmResult {
  const fallback = compileCalendar(options.defaultCalendar ?? ALL_DAYS);
  const calendars = new Map(
    [...(options.calendars ?? [])].map(([id, p]) => [id, compileCalendar(p)]),
  );
  const byId = new Map<string, Item>();
  for (const a of activities) {
    if (byId.has(a.id)) throw Error('Duplicate Activity ID');
    checkDay(a.start_day);
    checkDay(a.end_day);
    if (
      (a.milestone !== 0 && a.milestone !== 1) ||
      (a.applicable !== 0 && a.applicable !== 1) ||
      (a.milestone === 1 ? a.start_day !== a.end_day : a.end_day <= a.start_day)
    )
      throw Error('Invalid Activity period');
    const cid = options.activityCalendarIds?.get(a.id),
      calendar = cid === undefined ? fallback : calendars.get(cid);
    if (!calendar) throw Error('Unknown Activity calendar');
    const duration = calendar.count(a.start_day, a.end_day);
    if (a.applicable && !a.milestone && !duration) throw Error('Activity has no working days');
    byId.set(a.id, { activity: a, calendar, duration });
  }
  const constrained = (options.constraints?.size ?? 0) > 0;
  const bounds = new Map(
    [...(options.constraints ?? [])].map(([id, inputs]) => {
      if (!byId.has(id)) throw Error('Unknown constraint activity');
      return [id, resolveConstraintBounds(inputs)] as const;
    }),
  );
  const ids = activities.filter((a) => a.applicable).map((a) => a.id);
  const incoming = new Map(ids.map((id) => [id, 0]));
  const outgoing = new Map(ids.map((id) => [id, [] as Edge[]]));
  const violations: CpmResult['violations'] = [];
  const excludedEdges: string[] = [];
  for (const e of dependencies) {
    const a = byId.get(e.predecessor_id),
      b = byId.get(e.successor_id);
    if (
      !a ||
      !b ||
      a === b ||
      !['FS', 'SS', 'FF', 'SF'].includes(e.kind) ||
      !Number.isSafeInteger(e.lag_days)
    )
      throw Error('Invalid relationship');
    if (!a.activity.applicable || !b.activity.applicable) {
      excludedEdges.push(e.id);
      continue;
    }
    const sourceStart = e.kind[0] === 'S',
      targetStart = e.kind[1] === 'S';
    const source = sourceStart ? a.activity.start_day : a.activity.end_day;
    const target = targetStart ? b.activity.start_day : b.activity.end_day;
    const required = b.calendar.shift(source, e.lag_days);
    if (required > target) violations.push({ id: e.id, deficit: required - target });
    outgoing.get(a.activity.id)!.push({ edge: e, sourceStart, targetStart });
    incoming.set(b.activity.id, incoming.get(b.activity.id)! + 1);
  }
  const targetFinish =
    options.targetFinish === undefined ? undefined : checkDay(options.targetFinish);
  if (!ids.length)
    return {
      start: null,
      finish: null,
      rows: [],
      violations,
      excludedEdges,
      ...(targetFinish === undefined ? {} : { targetFinish, targetOverrunDays: null }),
    };
  const anchor = checkDay(
    options.anchor ??
      ids.reduce((n, id) => Math.min(n, byId.get(id)!.activity.start_day), Infinity),
  );
  const early = new Map(
    ids.map((id) => {
      const a = byId.get(id)!;
      const b = bounds.get(id);
      let start = a.calendar.next(anchor);
      if (b?.startMin) start = Math.max(start, a.calendar.next(b.startMin.day));
      if (b?.finishMin)
        start = Math.max(start, a.calendar.earliestStartForFinish(b.finishMin.day, a.duration));
      return [id, start] as const;
    }),
  );
  const order = ids.filter((id) => incoming.get(id) === 0);
  for (let i = 0; i < order.length; i++) {
    const id = order[i]!,
      a = byId.get(id)!,
      es = early.get(id)!;
    for (const { edge, sourceStart, targetStart } of outgoing.get(id)!) {
      const b = byId.get(edge.successor_id)!;
      const source = sourceStart ? es : a.calendar.finish(es, a.duration);
      const bound = b.calendar.shift(source, edge.lag_days);
      const next = targetStart
        ? b.calendar.next(bound)
        : b.calendar.earliestStartForFinish(bound, b.duration);
      early.set(edge.successor_id, Math.max(early.get(edge.successor_id)!, next));
      const n = incoming.get(edge.successor_id)! - 1;
      incoming.set(edge.successor_id, n);
      if (!n) order.push(edge.successor_id);
    }
  }
  if (order.length !== ids.length) throw Error('Cyclic relationships');
  const start = ids.reduce((n, id) => Math.min(n, early.get(id)!), Infinity);
  const finish = ids.reduce((n, id) => {
    const a = byId.get(id)!;
    return Math.max(n, a.calendar.finish(early.get(id)!, a.duration));
  }, start);
  function upperStart(id: string, boundary = finish) {
    const a = byId.get(id)!;
    const b = bounds.get(id);
    let start = a.calendar.latestStartForFinish(boundary, a.duration);
    if (b?.startMax) start = Math.min(start, a.calendar.previous(b.startMax.day));
    if (b?.finishMax)
      start = Math.min(start, a.calendar.latestStartForFinish(b.finishMax.day, a.duration));
    return start;
  }
  const late = new Map(ids.map((id) => [id, upperStart(id)]));
  function latestAllowed(id: string, relation: Edge, successorStart: number) {
    const a = byId.get(id)!,
      b = byId.get(relation.edge.successor_id)!;
    const target = relation.targetStart
      ? successorStart
      : b.calendar.finish(successorStart, b.duration);
    const boundary = b.calendar.latestSourceForLag(target, relation.edge.lag_days);
    return relation.sourceStart
      ? a.calendar.previous(boundary)
      : a.calendar.latestStartForFinish(boundary, a.duration);
  }
  for (const id of order.slice().reverse()) {
    for (const relation of outgoing.get(id)!)
      late.set(
        id,
        Math.min(late.get(id)!, latestAllowed(id, relation, late.get(relation.edge.successor_id)!)),
      );
  }
  // Deadline diagnostic is an independent backward pass. It must not move ALAP
  // placement or change the natural-network free/total float.
  const targetLate = new Map<string, number>();
  if (targetFinish !== undefined) {
    for (const id of order.slice().reverse()) {
      let ls = upperStart(id, targetFinish);
      for (const relation of outgoing.get(id)!)
        ls = Math.min(ls, latestAllowed(id, relation, targetLate.get(relation.edge.successor_id)!));
      targetLate.set(id, ls);
    }
  }
  // ALAP placement uses the placed successors, not just their late dates.
  // A negative window cannot be repaired by violating an earlier bound.
  const placed = new Map(early);
  for (const id of order.slice().reverse()) {
    if (bounds.get(id)?.placement !== 'ALAP') continue;
    let candidate = late.get(id)!;
    for (const relation of outgoing.get(id)!)
      candidate = Math.min(
        candidate,
        latestAllowed(id, relation, placed.get(relation.edge.successor_id)!),
      );
    placed.set(id, Math.max(early.get(id)!, candidate));
  }
  const rows = ids.map((id) => {
    const a = byId.get(id)!,
      es = early.get(id)!,
      ls = late.get(id)!;
    const free = outgoing
      .get(id)!
      .reduce(
        (n, r) => Math.min(n, latestAllowed(id, r, early.get(r.edge.successor_id)!)),
        upperStart(id),
      );
    if (!constrained && (ls < es || free < es))
      throw Error('Inconsistent working CPM backward pass');
    const totalFloat = signedWorkingFloat(a.calendar, es, ls),
      freeFloat = signedWorkingFloat(a.calendar, es, free);
    return {
      id,
      duration: a.duration,
      earlyStart: es,
      earlyFinish: a.calendar.finish(es, a.duration),
      lateStart: ls,
      lateFinish: a.calendar.finish(ls, a.duration),
      totalFloat,
      freeFloat,
      critical: totalFloat <= 0,
      ...(targetFinish === undefined
        ? {}
        : {
            targetTotalFloat: signedWorkingFloat(a.calendar, es, targetLate.get(id)!),
            targetNegativeFloat: Math.min(
              0,
              signedWorkingFloat(a.calendar, es, targetLate.get(id)!),
            ),
          }),
      ...(constrained
        ? {
            scheduledStart: placed.get(id)!,
            scheduledFinish: a.calendar.finish(placed.get(id)!, a.duration),
            negativeFloat: Math.min(0, totalFloat),
          }
        : {}),
    };
  });
  const result: CpmResult = {
    start,
    finish,
    rows,
    violations,
    excludedEdges,
    ...(targetFinish === undefined
      ? {}
      : { targetFinish, targetOverrunDays: Math.max(0, finish - targetFinish) }),
  };
  if (!constrained) return result;
  const constraintViolations = rows.flatMap((row) =>
    auditConstraints(
      options.constraints?.get(row.id) ?? [],
      {
        start: row.scheduledStart!,
        finish: row.scheduledFinish!,
        fixedStart: false,
        fixedFinish: false,
      },
      byId.get(row.id)!.calendar,
      byId.get(row.id)!.activity.milestone === 1,
    ).map((v) => ({ ...v, activityId: row.id })),
  );
  const placementViolations: { id: string; deficit: number }[] = [];
  for (const id of ids) {
    const a = byId.get(id)!;
    for (const { edge, sourceStart, targetStart } of outgoing.get(id)!) {
      const b = byId.get(edge.successor_id)!;
      const as = placed.get(id)!;
      const bs = placed.get(edge.successor_id)!;
      const source = sourceStart ? as : a.calendar.finish(as, a.duration);
      const target = targetStart ? bs : b.calendar.finish(bs, b.duration);
      const required = b.calendar.shift(source, edge.lag_days);
      if (required > target) placementViolations.push({ id: edge.id, deficit: required - target });
    }
  }
  return {
    ...result,
    constraintViolations,
    placementViolations,
    constraintFeasible:
      !constraintViolations.length &&
      !placementViolations.length &&
      rows.every((row) => row.totalFloat >= 0),
  };
}
