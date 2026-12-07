import { compileCalendar, checkDay } from './calendar.ts';
import { DC_PROFILE, DC_PROFILE_VERSION, dcTasks, dcWbs } from './dc-schedule-standard.ts';
import { groups, type Activity, type Dependency, type Snapshot } from './model.ts';
import { projectCalendarOptions } from './project-cpm.ts';
import { analyzeWorkingCpm } from './working-cpm.ts';

export type ScheduleTemplateInput = {
  profile: typeof DC_PROFILE;
  version: typeof DC_PROFILE_VERSION;
  anchor: number;
  includeReview: boolean;
};

export function canGenerateSchedule(snapshot: Snapshot) {
  return (
    !snapshot.wbs.length &&
    !snapshot.activities.length &&
    !snapshot.dependencies.length &&
    !snapshot.activityProgress.length &&
    !snapshot.baselines.length &&
    !(snapshot.forecastRevisions?.length ?? 0) &&
    !(snapshot.plannedApplications?.length ?? 0) &&
    !(snapshot.forecastApplications?.length ?? 0) &&
    !snapshot.history.some((h) => h.entity === 'schedule_template')
  );
}

export function previewScheduleTemplate(snapshot: Snapshot, input: ScheduleTemplateInput) {
  if (!canGenerateSchedule(snapshot))
    throw Error('기존 일정 또는 이력이 있는 프로젝트에는 적용할 수 없습니다.');
  if (
    input.profile !== DC_PROFILE ||
    input.version !== DC_PROFILE_VERSION ||
    typeof input.includeReview !== 'boolean'
  )
    throw Error('지원하지 않는 표준 공정 또는 버전');
  const anchor = checkDay(input.anchor);
  const options = projectCalendarOptions(snapshot);
  const calendar = compileCalendar(options.defaultCalendar);
  const start = calendar.next(anchor);
  const tasks = dcTasks.filter((t) => input.includeReview || t.code !== 'R10');
  const activityIds = new Set(tasks.map((t) => t.code));
  const wbsIds = new Set(dcWbs.map((w) => w.code));
  if (activityIds.size !== tasks.length || wbsIds.size !== dcWbs.length)
    throw Error('표준 공정 코드 중복');
  const activities: Activity[] = tasks.map((t, i) => {
    if (!wbsIds.has(t.wbs) || !groups.some((g) => g === t.discipline))
      throw Error('표준 공정 분류 오류');
    return {
      id: t.code,
      project_id: snapshot.project.id,
      group_name: t.discipline,
      name: t.name,
      start_day: start,
      end_day: calendar.finish(start, t.days),
      milestone: Number(t.days === 0),
      sort_order: i * 10,
      applicable: 1,
      printable: 1,
      status: '미착수',
      note: 'DC-NEW v1 표준 기간 추정 · PM 검토 필요',
    };
  });
  const dependencies: (Dependency & { kind: 'FS' })[] = tasks.flatMap((t) => {
    const predecessors = t.code === 'P20' && input.includeReview ? ['R10'] : t.predecessors;
    return predecessors.map((predecessor_id) => {
      if (!activityIds.has(predecessor_id)) throw Error('표준 공정 선행 업무 없음');
      return {
        id: predecessor_id + ':' + t.code,
        project_id: snapshot.project.id,
        predecessor_id,
        successor_id: t.code,
        kind: 'FS',
        lag_days: 0,
      };
    });
  });
  const cpmOptions = {
    defaultCalendar: options.defaultCalendar,
    anchor,
    targetFinish: snapshot.targetFinishDay ?? undefined,
  };
  const result = analyzeWorkingCpm(activities, dependencies, cpmOptions);
  const calculated = new Map(result.rows.map((row) => [row.id, row]));
  const scheduled = activities.map((a) => {
    const row = calculated.get(a.id)!;
    return { ...a, start_day: row.earlyStart, end_day: row.earlyFinish };
  });
  const final = analyzeWorkingCpm(scheduled, dependencies, cpmOptions);
  if (final.violations.length || final.rows.length !== tasks.length)
    throw Error('표준 일정의 관계 또는 계산 불일치');
  return {
    wbs: dcWbs,
    tasks,
    activities: scheduled,
    dependencies,
    cpm: final,
    checklistCount: tasks.reduce((n, t) => n + t.checklistCount, 0),
  };
}
