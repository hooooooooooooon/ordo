import type { Activity, Dependency } from './model.ts';
import type { ConstraintViolation } from './constraints.ts';

export type CpmActivity = Pick<
  Activity,
  'id' | 'start_day' | 'end_day' | 'milestone' | 'applicable'
>;
export type CpmEdge = Pick<
  Dependency,
  'id' | 'predecessor_id' | 'successor_id' | 'kind' | 'lag_days'
>;
export type CpmRow = {
  id: string;
  duration: number;
  earlyStart: number;
  earlyFinish: number;
  lateStart: number;
  lateFinish: number;
  totalFloat: number;
  freeFloat: number;
  critical: boolean;
  scheduledStart?: number;
  scheduledFinish?: number;
  negativeFloat?: number;
  targetTotalFloat?: number;
  targetNegativeFloat?: number;
};
export type CpmResult = {
  start: number | null;
  finish: number | null;
  targetFinish?: number;
  targetOverrunDays?: number | null;
  rows: CpmRow[];
  violations: { id: string; deficit: number }[];
  excludedEdges: string[];
  constraintViolations?: (ConstraintViolation & { activityId: string })[];
  placementViolations?: { id: string; deficit: number }[];
  constraintFeasible?: boolean;
};
type WeightedEdge = { edge: CpmEdge; from: string; to: string; weight: number };

function checked(n: number): number {
  if (!Number.isSafeInteger(n)) throw Error('CPM 날짜 또는 Lag 범위 오류');
  return n;
}
function edgeWeight(kind: string, a: number, b: number, lag: number): number {
  switch (kind) {
    case 'FS':
      return checked(a + lag);
    case 'SS':
      return checked(lag);
    case 'FF':
      return checked(a - b + lag);
    case 'SF':
      return checked(-b + lag);
    default:
      throw Error('의존관계 유형 오류');
  }
}

// D03 first increment: calendar-day, unconstrained precedence calculation.
// Stored dates supply durations and the project start anchor, never implicit
// activity constraints. Analysis does not mutate dates, status or revision.
export function analyzeCpm(
  activities: readonly CpmActivity[],
  dependencies: readonly CpmEdge[],
): CpmResult {
  const byId = new Map<string, CpmActivity>();
  const duration = new Map<string, number>();
  for (const a of activities) {
    if (byId.has(a.id)) throw Error('중복 Activity ID');
    byId.set(a.id, a);
    checked(a.start_day);
    checked(a.end_day);
    const d = checked(a.end_day - a.start_day);
    if (
      (a.milestone !== 0 && a.milestone !== 1) ||
      (a.applicable !== 0 && a.applicable !== 1) ||
      (a.milestone === 1 ? d !== 0 : d <= 0)
    )
      throw Error('Activity 기간 오류');
    if (a.applicable) duration.set(a.id, d);
  }
  const ids = [...duration.keys()];
  const incoming = new Map(ids.map((id) => [id, 0]));
  const outgoing = new Map(ids.map((id) => [id, [] as WeightedEdge[]]));
  const violations: CpmResult['violations'] = [];
  const excludedEdges: string[] = [];
  for (const e of dependencies) {
    const a = byId.get(e.predecessor_id),
      b = byId.get(e.successor_id);
    if (!a || !b || a.id === b.id) throw Error('의존관계 대상 오류');
    const weight = edgeWeight(e.kind, a.end_day - a.start_day, b.end_day - b.start_day, e.lag_days);
    if (!a.applicable || !b.applicable) {
      excludedEdges.push(e.id);
      continue;
    }
    const edge = { edge: e, from: a.id, to: b.id, weight };
    outgoing.get(a.id)!.push(edge);
    incoming.set(b.id, incoming.get(b.id)! + 1);
    const deficit = checked(a.start_day + weight - b.start_day);
    if (deficit > 0) violations.push({ id: e.id, deficit });
  }
  if (!ids.length) return { start: null, finish: null, rows: [], violations, excludedEdges };
  const anchor = ids.reduce((n, id) => Math.min(n, byId.get(id)!.start_day), Infinity);
  const early = new Map(ids.map((id) => [id, anchor]));
  const order = ids.filter((id) => incoming.get(id) === 0);
  for (let i = 0; i < order.length; i++) {
    const id = order[i]!;
    for (const e of outgoing.get(id)!) {
      early.set(e.to, Math.max(early.get(e.to)!, checked(early.get(id)! + e.weight)));
      const n = incoming.get(e.to)! - 1;
      incoming.set(e.to, n);
      if (n === 0) order.push(e.to);
    }
  }
  if (order.length !== ids.length) throw Error('순환 의존관계');
  const finish = ids.reduce(
    (n, id) => Math.max(n, checked(early.get(id)! + duration.get(id)!)),
    anchor,
  );
  const late = new Map(ids.map((id) => [id, checked(finish - duration.get(id)!)]));
  for (const id of order.slice().reverse()) {
    for (const e of outgoing.get(id)!)
      late.set(id, Math.min(late.get(id)!, checked(late.get(e.to)! - e.weight)));
  }
  const rows = ids.map((id) => {
    const d = duration.get(id)!,
      es = early.get(id)!,
      ls = late.get(id)!;
    const ef = checked(es + d),
      lf = checked(ls + d),
      tf = checked(ls - es);
    // A virtual project finish constrains every activity, including SS/FF/SF links.
    const ff = outgoing
      .get(id)!
      .reduce((n, e) => Math.min(n, checked(early.get(e.to)! - es - e.weight)), finish - ef);
    return {
      id,
      duration: d,
      earlyStart: es,
      earlyFinish: ef,
      lateStart: ls,
      lateFinish: lf,
      totalFloat: tf,
      freeFloat: ff,
      critical: tf === 0,
    };
  });
  return { start: anchor, finish, rows, violations, excludedEdges };
}
