import { compileCalendar, checkDay, WEEKDAYS } from './calendar.ts';
import { DC_PROFILE, DC_PROFILE_VERSION, dcTasks, dcWbs } from './dc-schedule-standard.ts';
import {
  dcV2Extras,
  dcV2GateAdditions,
  dcV2Overlap,
  dcV2Wbs,
  type CoolingProfile,
  type TemplateRelation,
} from './dc-schedule-standard-v2.ts';
import { groups, type Activity, type Dependency, type Snapshot } from './model.ts';
import { projectCalendarOptions } from './project-cpm.ts';
import { analyzeWorkingCpm } from './working-cpm.ts';

type BaseProfile = { profile: typeof DC_PROFILE; includeReview: boolean };
type V1Profile = BaseProfile & { version: typeof DC_PROFILE_VERSION };
type V2Profile = BaseProfile & {
  version: 2;
  cooling: CoolingProfile;
  includeCertification: boolean;
};
export type ChecklistProfileInput = V1Profile | V2Profile;
export type ScheduleTemplateInput =
  | (V1Profile & { anchor: number })
  | (V2Profile & {
      anchor: number;
      createDefaultWeekdays: boolean;
      durationOverrides: Record<string, number>;
    });

type TemplateTask = {
  code: string;
  wbs: string;
  discipline: string;
  name: string;
  days: number;
  links: TemplateRelation[];
  checklistCount: number;
  checklistPrefix: string;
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

function validateProfile(input: ChecklistProfileInput) {
  if (
    input.profile !== DC_PROFILE ||
    (input.version !== DC_PROFILE_VERSION && input.version !== 2) ||
    typeof input.includeReview !== 'boolean'
  )
    throw Error('지원하지 않는 표준 공정 또는 버전');
  if (
    input.version === 2 &&
    (!['air', 'liquid', 'undecided'].includes(input.cooling) ||
      typeof input.includeCertification !== 'boolean')
  )
    throw Error('표준 공정 선택 조건 오류');
}

function templateTasks(input: ChecklistProfileInput): TemplateTask[] {
  validateProfile(input);
  const base: TemplateTask[] = dcTasks
    .filter((t) => input.includeReview || t.code !== 'R10')
    .map((t) => {
      const predecessors = t.code === 'P20' && input.includeReview ? ['R10'] : t.predecessors;
      return {
        ...t,
        links: predecessors.map((id) => [id, 'FS', 0]),
        checklistPrefix: 'DCN1-',
      };
    });
  if (input.version === 1) return base;
  const extra: TemplateTask[] = dcV2Extras
    .filter(
      (t) =>
        t.module === 'all' ||
        t.module === input.cooling ||
        (t.module === 'cert' && input.includeCertification),
    )
    .map((t) => ({ ...t, checklistPrefix: 'DCN2-' }));
  const selected = new Set(extra.map((t) => t.code));
  return [
    ...base.map((t) => ({
      ...t,
      links: [
        ...t.links,
        ...(dcV2GateAdditions[t.code] ?? [])
          .filter((id) => selected.has(id))
          .map((id): TemplateRelation => [id, 'FS', 0]),
        ...(dcV2Overlap[t.code] ?? []),
      ],
    })),
    ...extra,
  ];
}

export function checklistKeysForTask(
  task: Pick<TemplateTask, 'checklistPrefix' | 'code' | 'checklistCount'>,
) {
  return Array.from(
    { length: task.checklistCount },
    (_, i) => task.checklistPrefix + task.code + '-' + String(i + 1).padStart(2, '0'),
  );
}

export function previewChecklistProfile(
  snapshot: Pick<Snapshot, 'checklists'>,
  input: ChecklistProfileInput,
) {
  const selected = templateTasks(input).flatMap((task) =>
    checklistKeysForTask(task).map((key) => ({
      key,
      version: 1,
      discipline: task.discipline,
      task: task.code,
    })),
  );
  if (new Set(selected.map((item) => item.key)).size !== selected.length)
    throw Error('표준 체크리스트 코드 중복');
  const existingKeys = new Set(snapshot.checklists.map((item) => item.template_key));
  return {
    selected,
    missing: selected.filter((item) => !existingKeys.has(item.key)),
    existing: selected.filter((item) => existingKeys.has(item.key)),
  };
}

export function previewScheduleTemplate(snapshot: Snapshot, input: ScheduleTemplateInput) {
  if (!canGenerateSchedule(snapshot))
    throw Error('기존 일정 또는 이력이 있는 프로젝트에는 적용할 수 없습니다.');
  return buildScheduleReference(snapshot, input);
}

function buildScheduleReference(snapshot: Snapshot, input: ScheduleTemplateInput) {
  validateProfile(input);
  const anchor = checkDay(input.anchor);
  const options = projectCalendarOptions(snapshot);
  let createDefaultWeekdays = false;
  if (input.version === 2) {
    if (
      typeof input.createDefaultWeekdays !== 'boolean' ||
      !input.durationOverrides ||
      typeof input.durationOverrides !== 'object' ||
      Array.isArray(input.durationOverrides)
    )
      throw Error('표준 공정 선택 조건 오류');
    createDefaultWeekdays = input.createDefaultWeekdays;
    if (createDefaultWeekdays && (snapshot.defaultCalendarId !== null || snapshot.calendars.length))
      throw Error('기존 Calendar가 있으면 표준 공정에서 새 기본 Calendar를 생성할 수 없습니다.');
  }
  const defaultCalendar = createDefaultWeekdays ? WEEKDAYS : options.defaultCalendar;
  const calendar = compileCalendar(defaultCalendar);
  const start = calendar.next(anchor);
  const sourceTasks = templateTasks(input);
  const taskByCode = new Map(sourceTasks.map((t) => [t.code, t]));
  const overrides = input.version === 2 ? input.durationOverrides : {};
  for (const [code, days] of Object.entries(overrides)) {
    if (!taskByCode.get(code)?.days || !Number.isSafeInteger(days) || days < 1 || days > 365)
      throw Error('표준 기간 조정 오류: ' + code);
  }
  const tasks = sourceTasks.map((t) => ({
    ...t,
    days: Object.hasOwn(overrides, t.code) ? overrides[t.code]! : t.days,
  }));
  const wbs =
    input.version === 1
      ? dcWbs
      : [...dcWbs, ...dcV2Wbs.filter((w) => tasks.some((t) => t.wbs === w.code))];
  const activityIds = new Set(tasks.map((t) => t.code));
  const wbsIds = new Set(wbs.map((w) => w.code));
  if (activityIds.size !== tasks.length || wbsIds.size !== wbs.length)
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
      note: 'DC-NEW v' + input.version + ' 표준 기간 추정 · PM 검토 필요',
    };
  });
  const dependencies: (Dependency & { kind: TemplateRelation[1] })[] = tasks.flatMap((t) =>
    t.links.map(([predecessor_id, kind, lag_days]) => {
      if (!activityIds.has(predecessor_id)) throw Error('표준 공정 선행 업무 없음');
      return {
        id: predecessor_id + ':' + t.code + ':' + kind,
        project_id: snapshot.project.id,
        predecessor_id,
        successor_id: t.code,
        kind,
        lag_days,
      };
    }),
  );
  if (new Set(dependencies.map((d) => d.id)).size !== dependencies.length)
    throw Error('표준 공정 관계 중복');
  const cpmOptions = {
    defaultCalendar,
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
    wbs,
    tasks,
    activities: scheduled,
    dependencies,
    cpm: final,
    createDefaultWeekdays,
    checklistCount: tasks.reduce((n, t) => n + t.checklistCount, 0),
  };
}

// Read-only comparison by explicit project codes. Never infer matches from titles.
export function reviewScheduleTemplate(snapshot: Snapshot, input: ScheduleTemplateInput) {
  const reference = buildScheduleReference(snapshot, input);
  type Row = {
    kind: 'WBS' | 'Activity' | 'Relation';
    code: string;
    status: 'missing' | 'matched' | 'review';
    detail: string;
  };
  const rows: Row[] = [];
  const wbsByCode = new Map(snapshot.wbs.map((node) => [node.code, node]));
  const wbsById = new Map(snapshot.wbs.map((node) => [node.id, node]));
  const controls = new Map(
    snapshot.activityControls.map((control) => [control.activity_code, control]),
  );
  const activities = new Map(snapshot.activities.map((activity) => [activity.id, activity]));
  const matched = new Map<string, string>();
  for (const node of reference.wbs) {
    const existing = wbsByCode.get(node.code);
    const same =
      existing &&
      existing.name === node.name &&
      (existing.parent_id === null ? null : wbsById.get(existing.parent_id)?.code) === node.parent;
    rows.push({
      kind: 'WBS',
      code: node.code,
      status: !existing ? 'missing' : same ? 'matched' : 'review',
      detail: !existing
        ? node.name
        : same
          ? '코드·명칭·상위 분류 일치'
          : '명칭 또는 상위 분류 차이',
    });
  }
  for (const task of reference.tasks) {
    const control = controls.get(task.code);
    const activity = control && activities.get(control.activity_id);
    if (activity) matched.set(task.code, activity.id);
    const same =
      activity &&
      control &&
      activity.name === task.name &&
      activity.group_name === task.discipline &&
      activity.milestone === Number(task.days === 0) &&
      activity.applicable === 1 &&
      control.wbs_id !== null &&
      wbsById.get(control.wbs_id)?.code === task.wbs;
    rows.push({
      kind: 'Activity',
      code: task.code,
      status: !activity ? 'missing' : same ? 'matched' : 'review',
      detail: !activity
        ? task.name
        : same
          ? '구조 일치 · 저장 기간 유지'
          : '명칭·공종·분류·적용성 또는 Milestone 차이',
    });
  }
  for (const relation of reference.dependencies) {
    const predecessor = matched.get(relation.predecessor_id);
    const successor = matched.get(relation.successor_id);
    const candidates = snapshot.dependencies.filter(
      (edge) => edge.predecessor_id === predecessor && edge.successor_id === successor,
    );
    const exact = candidates.some(
      (edge) => edge.kind === relation.kind && edge.lag_days === relation.lag_days,
    );
    rows.push({
      kind: 'Relation',
      code: relation.id,
      status: exact ? 'matched' : candidates.length ? 'review' : 'missing',
      detail: exact
        ? '관계 유형·Lag 일치'
        : candidates.length
          ? '관계 유형 또는 Lag 차이'
          : '표준 관계 미존재',
    });
  }
  const referenceWbsCodes = new Set(reference.wbs.map((node) => node.code));
  const extraWbs = snapshot.wbs.filter((node) => !referenceWbsCodes.has(node.code)).length;
  const matchedIds = new Set(matched.values());
  return {
    reference,
    rows,
    extraWbs,
    extraActivities: snapshot.activities.filter((activity) => !matchedIds.has(activity.id)).length,
    matched: rows.filter((row) => row.status === 'matched').length,
    missing: rows.filter((row) => row.status === 'missing').length,
    conflicts: rows.filter((row) => row.status === 'review').length,
  };
}
