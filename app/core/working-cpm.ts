import type { CpmActivity, CpmEdge, CpmResult } from './cpm.ts';
import {
  ALL_DAYS,
  checkDay,
  compileCalendar,
  type CalendarPattern,
  type CompiledCalendar,
} from './calendar.ts';

type Options = {
  defaultCalendar?: CalendarPattern;
  calendars?: ReadonlyMap<string, CalendarPattern>;
  activityCalendarIds?: ReadonlyMap<string, string>;
  anchor?: number;
};
type Item = { activity: CpmActivity; calendar: CompiledCalendar; duration: number };
type Edge = { edge: CpmEdge; sourceStart: boolean; targetStart: boolean };

// Separate read-only engine. Durations and float use the activity calendar;
// relationship lag uses the SUCCESSOR calendar. Violation deficit is measured
// in civil days between actual stored endpoint and required endpoint.
// No progress/constraints/data-date semantics are implied by this increment.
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
  if (!ids.length) return { start: null, finish: null, rows: [], violations, excludedEdges };
  const anchor = checkDay(
    options.anchor ??
      ids.reduce((n, id) => Math.min(n, byId.get(id)!.activity.start_day), Infinity),
  );
  const early = new Map(ids.map((id) => [id, byId.get(id)!.calendar.next(anchor)]));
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
  const late = new Map(
    ids.map((id) => {
      const a = byId.get(id)!;
      return [id, a.calendar.latestStartForFinish(finish, a.duration)];
    }),
  );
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
  const rows = ids.map((id) => {
    const a = byId.get(id)!,
      es = early.get(id)!,
      ls = late.get(id)!;
    const free = outgoing
      .get(id)!
      .reduce(
        (n, r) => Math.min(n, latestAllowed(id, r, early.get(r.edge.successor_id)!)),
        a.calendar.latestStartForFinish(finish, a.duration),
      );
    if (ls < es || free < es) throw Error('Inconsistent working CPM backward pass');
    const totalFloat = a.calendar.count(es, ls),
      freeFloat = a.calendar.count(es, free);
    return {
      id,
      duration: a.duration,
      earlyStart: es,
      earlyFinish: a.calendar.finish(es, a.duration),
      lateStart: ls,
      lateFinish: a.calendar.finish(ls, a.duration),
      totalFloat,
      freeFloat,
      critical: totalFloat === 0,
    };
  });
  return { start, finish, rows, violations, excludedEdges };
}
