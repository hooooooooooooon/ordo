import type { Snapshot } from './model.ts';
import type { CpmResult } from './cpm.ts';
import type { StatusedResult } from './statused-cpm.ts';
import { compileCalendar } from './calendar.ts';
import { projectCalendarOptions } from './project-cpm.ts';
import { auditConstraints, type ConstraintViolation } from './constraints.ts';

type Inputs = Parameters<typeof projectCalendarOptions>[0];
type Result = CpmResult | Extract<StatusedResult, { calculationPossible: true }>;
type Endpoint = {
  day: number;
  authority: 'stored' | 'calculated' | 'actual' | 'forecast';
};
export type RelationBoundary = {
  source: Endpoint;
  target: Endpoint;
  required: number;
  deficit: number;
  retainedRestart: number | null;
  retainedDeficit: number | null;
};
export type RelationWitness = {
  id: string;
  predecessor: string;
  successor: string;
  kind: string;
  lag: number;
  stored: RelationBoundary | null;
  calculated: RelationBoundary | null;
};
export type ConstraintWitness = {
  activityId: string;
  kind: string;
  required: number | null;
  calculated: number | null;
  state: 'excluded' | 'historical' | 'calculated' | 'placement';
  violation: ConstraintViolation | null;
};

export function boundaryDiagnostics(snapshot: Inputs, result: Result) {
  const options = projectCalendarOptions(snapshot);
  const fallback = compileCalendar(options.defaultCalendar);
  const calendars = new Map(
    [...options.calendars].map(([id, pattern]) => [id, compileCalendar(pattern)]),
  );
  const activities = new Map(snapshot.activities.map((activity) => [activity.id, activity]));
  const statused = 'calculationPossible' in result;
  const plannedRows = new Map(statused ? [] : result.rows.map((row) => [row.id, row]));
  const statusedRows = new Map(statused ? result.rows.map((row) => [row.id, row]) : []);
  const excluded = new Set(result.excludedEdges);
  function calendar(id: string) {
    const calendarId = options.activityCalendarIds.get(id);
    const found = calendarId === undefined ? fallback : calendars.get(calendarId);
    if (!found) throw Error('Unknown diagnostic calendar');
    return found;
  }
  function calculated(id: string, start: boolean): Endpoint {
    const p = plannedRows.get(id);
    if (p)
      return {
        day: start ? (p.scheduledStart ?? p.earlyStart) : (p.scheduledFinish ?? p.earlyFinish),
        authority: 'calculated',
      };
    const s = statusedRows.get(id);
    if (!s) throw Error('Missing calculated activity');
    const actual = start ? s.actualStart : s.actualFinish;
    return {
      day: actual ?? (start ? s.calculatedStart : s.calculatedFinish),
      authority: actual === null ? 'forecast' : 'actual',
    };
  }
  const relationships: RelationWitness[] = snapshot.dependencies.map((edge) => {
    const witness = {
      id: edge.id,
      predecessor: edge.predecessor_id,
      successor: edge.successor_id,
      kind: edge.kind,
      lag: edge.lag_days,
    };
    if (excluded.has(edge.id)) return { ...witness, stored: null, calculated: null };
    const a = activities.get(edge.predecessor_id)!;
    const b = activities.get(edge.successor_id)!;
    const sourceStart = edge.kind[0] === 'S';
    const targetStart = edge.kind[1] === 'S';
    const successorCalendar = calendar(b.id);
    function boundary(source: Endpoint, target: Endpoint, restart: number | null): RelationBoundary {
      const required = successorCalendar.shift(source.day, edge.lag_days);
      return {
        source,
        target,
        required,
        deficit: Math.max(0, required - target.day),
        retainedRestart: restart,
        retainedDeficit: restart === null ? null : Math.max(0, required - restart),
      };
    }
    const source = calculated(a.id, sourceStart);
    const target = calculated(b.id, targetStart);
    const prediction = statusedRows.get(b.id);
    const required = successorCalendar.shift(source.day, edge.lag_days);
    const restart =
      targetStart && target.authority === 'actual' && required > target.day
        ? (prediction?.remainingStart ?? null)
        : null;
    return {
      ...witness,
      stored: statused
        ? null
        : boundary(
            { day: sourceStart ? a.start_day : a.end_day, authority: 'stored' },
            { day: targetStart ? b.start_day : b.end_day, authority: 'stored' },
            null,
          ),
      calculated: boundary(source, target, restart),
    };
  });
  const constraints: ConstraintWitness[] = (snapshot.activityConstraints ?? []).map((item) => {
    const activity = activities.get(item.activity_id);
    if (!activity) throw Error('Unknown constraint activity');
    const base = { activityId: activity.id, kind: item.kind, required: item.day };
    if (!activity.applicable)
      return { ...base, calculated: null, state: 'excluded', violation: null };
    const prediction = statusedRows.get(activity.id);
    if (item.day === null)
      return {
        ...base,
        calculated: null,
        state: prediction?.remainingStart === null ? 'historical' : 'placement',
        violation: null,
      };
    const start = calculated(activity.id, true);
    const finish = calculated(activity.id, false);
    const endpoint = item.kind.startsWith('S') || item.kind === 'MS' ? start : finish;
    const violation =
      auditConstraints(
        [item],
        {
          start: start.day,
          finish: finish.day,
          fixedStart: start.authority === 'actual',
          fixedFinish: finish.authority === 'actual',
        },
        calendar(activity.id),
        activity.milestone === 1,
      )[0] ?? null;
    return {
      ...base,
      calculated: endpoint.day,
      state: endpoint.authority === 'actual' ? 'historical' : 'calculated',
      violation,
    };
  });
  return { relationships, constraints };
}
