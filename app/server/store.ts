import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { createHash, randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import {
  groups,
  today,
  type Activity,
  type Snapshot,
  type Project,
  type LibraryDefinition,
  type BodLink,
} from '../core/model.ts';
import {
  standardBodDefinitions,
  bodValueIssues,
  parseBodSelections,
  previewBodDefinitions,
  type BodDefinition,
  type BodDefinitionPreview,
} from '../core/bod-definitions.ts';
import { checkDay, compileCalendar } from '../core/calendar.ts';
import { captureBaseline, validateProgress, type ProgressPatch } from '../core/project-controls.ts';
import { validateConstraints, type ConstraintRecord } from '../core/constraints.ts';
import { captureForecast } from '../core/forecast-revision.ts';
import { PLANNED_APPLY_POLICY, preparePlannedApply } from '../core/planned-apply.ts';
import { PLANNED_REVERSAL_POLICY, preparePlannedReversal } from '../core/planned-reversal.ts';
import { prepareForecastApply } from '../core/forecast-apply.ts';
import { prepareForecastReversal } from '../core/forecast-reversal.ts';
import { summarizeWbs, wbsSiblingOrder } from '../core/wbs.ts';
import { validateDates } from '../core/timeline.ts';
import { loadStandardLibrary, definitionFields } from './template.ts';
import {
  checklistKeysForTask,
  previewChecklistProfile,
  previewScheduleTemplate,
  type ChecklistProfileInput,
  type ScheduleTemplateInput,
} from '../core/schedule-template.ts';
import { createRepository } from './repository.ts';
import type { activities as activitySchema, dependencies as dependencySchema } from './schema.ts';
const tables = [
  'activities',
  'checklists',
  'bod',
  'decisions',
  'deliverables',
  'dependencies',
] as const;
type Table = (typeof tables)[number];
type Row = Record<string, SQLInputValue>;
const keys: Record<Table, string[]> = {
  activities: [
    'group_name',
    'name',
    'start_day',
    'end_day',
    'milestone',
    'sort_order',
    'applicable',
    'printable',
    'status',
    'note',
  ],
  checklists: [
    'group_name',
    'section',
    'title',
    'applicable',
    'value',
    'unit',
    'owner',
    'status',
    'evidence',
    'target_day',
  ],
  bod: ['title', 'value', 'unit', 'owner', 'status', 'evidence', 'target_day'],
  decisions: ['title', 'value', 'owner', 'evidence', 'status'],
  deliverables: ['title', 'owner', 'status', 'evidence', 'target_day'],
  dependencies: ['predecessor_id', 'successor_id', 'kind', 'lag_days'],
};
const bodLinkTargets = {
  activity: { table: 'activities', column: 'activity_id' },
  checklist: { table: 'checklists', column: 'checklist_id' },
  decision: { table: 'decisions', column: 'decision_id' },
  deliverable: { table: 'deliverables', column: 'deliverable_id' },
} as const;
export class Conflict extends Error {}
export function openStore(path = process.env.DESIGN_PM_DB ?? resolve('data/design-pm.sqlite')) {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  const repo = createRepository(db);
  db.exec(
    'PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS schema_migrations(name TEXT PRIMARY KEY, applied_at TEXT NOT NULL)',
  );
  const tx = <T>(fn: () => T): T => {
    db.exec('BEGIN IMMEDIATE');
    try {
      const v = fn();
      db.exec('COMMIT');
      return v;
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
  };
  for (const file of readdirSync(resolve('migrations'))
    .filter((x) => x.endsWith('.sql'))
    .sort()) {
    if (!db.prepare('SELECT 1 FROM schema_migrations WHERE name=?').get(file))
      tx(() => {
        db.exec(readFileSync(resolve('migrations', file), 'utf8'));
        db.prepare('INSERT INTO schema_migrations VALUES(?,?)').run(file, new Date().toISOString());
      });
  }
  const all = (sql: string, ...p: SQLInputValue[]) => db.prepare(sql).all(...p) as Row[];
  const get = (sql: string, ...p: SQLInputValue[]) => db.prepare(sql).get(...p) as Row | undefined;
  const insert = (table: string, row: Row) => {
    const k = Object.keys(row);
    db.prepare(`INSERT INTO ${table} (${k.join(',')}) VALUES (${k.map(() => '?').join(',')})`).run(
      ...k.map((x) => row[x] ?? null),
    );
  };
  const history = (p: string, entity: string, id: string, before: unknown, after: unknown) =>
    insert('history', {
      project_id: p,
      entity,
      entity_id: id,
      before_json: before == null ? null : JSON.stringify(before),
      after_json: after == null ? null : JSON.stringify(after),
      created_at: new Date().toISOString(),
    });
  const definition = (key: string, version: number) =>
    get(
      'SELECT * FROM library_versions WHERE template_key=? AND version=?',
      key,
      version,
    ) as unknown as LibraryDefinition | undefined;
  const latest = (key: string) =>
    get(
      'SELECT * FROM library_versions WHERE template_key=? ORDER BY version DESC LIMIT 1',
      key,
    ) as unknown as LibraryDefinition | undefined;
  const libraryList = () =>
    all(
      'SELECT v.* FROM library_versions v WHERE v.version=(SELECT MAX(x.version) FROM library_versions x WHERE x.template_key=v.template_key) ORDER BY v.group_name,v.section,v.template_key',
    ) as unknown as LibraryDefinition[];
  function sameDefinition(
    a: Pick<LibraryDefinition, 'group_name' | 'section' | 'title' | 'metadata_json'>,
    b: typeof a,
  ) {
    return (
      a.group_name === b.group_name &&
      a.section === b.section &&
      a.title === b.title &&
      a.metadata_json === b.metadata_json
    );
  }
  function insertVersion(item: LibraryDefinition) {
    insert('library_versions', item as Row);
  }
  tx(() => {
    for (const item of loadStandardLibrary()) {
      const existing = definition(item.template_key, item.version);
      if (existing) {
        if (existing.source_kind !== 'standard' || !sameDefinition(existing, item))
          throw Error('표준 버전 변경 금지: ' + item.template_key);
        continue;
      }
      const prev = latest(item.template_key);
      if (prev && (prev.source_kind !== 'standard' || item.version <= prev.version))
        throw Error('표준 버전 순서 오류: ' + item.template_key);
      insertVersion(item);
    }
  });
  tx(() => {
    for (const definition of standardBodDefinitions) {
      const key = definition.definition_key;
      const version = definition.version;
      const json = JSON.stringify(definition);
      const existing = get(
        'SELECT definition_json,source_kind FROM bod_definition_versions WHERE definition_key=? AND version=?',
        key,
        version,
      );
      if (existing) {
        if (existing.source_kind !== 'standard' || existing.definition_json !== json)
          throw Error('BoD definition version changed');
      } else {
        insert('bod_definition_versions', {
          definition_key: key,
          version,
          definition_json: json,
        });
      }
    }
  });
  const bodDefinitions = (): BodDefinition[] =>
    all(
      'SELECT definition_json,source_kind FROM bod_definition_versions ORDER BY definition_key,version',
    ).map((row) => ({
      ...(JSON.parse(String(row.definition_json)) as BodDefinition),
      source_kind: row.source_kind as BodDefinition['source_kind'],
    }));
  function saveBodDefinition(o: Record<string, unknown>) {
    return tx(() => {
      const scope = o.source_kind;
      if (scope !== 'user' && scope !== 'organization') throw Error('로컬 정의 범위 오류');
      const key =
        o.definition_key === undefined
          ? 'BOD-' + scope.toUpperCase() + '-' + randomUUID()
          : nonempty(o.definition_key);
      const prev = get(
        'SELECT version,source_kind FROM bod_definition_versions WHERE definition_key=? ORDER BY version DESC LIMIT 1',
        key,
      );
      if (
        o.definition_key !== undefined &&
        (!prev || prev.source_kind !== scope || prev.version !== o.expected_version)
      )
        throw new Conflict('BoD 정의 버전 또는 범위 충돌');
      if (o.definition_key === undefined && o.expected_version !== undefined)
        throw Error('신규 정의에는 이전 버전이 없습니다.');
      const value_kind = o.value_kind;
      if (value_kind !== 'number' && value_kind !== 'text' && value_kind !== 'choice')
        throw Error('BoD 입력 유형 오류');
      if (typeof o.unit !== 'string' || o.unit.length > 80) throw Error('BoD 단위 오류');
      if (!Array.isArray(o.alternatives) || o.alternatives.length > 50)
        throw Error('BoD 선택지 오류');
      const alternatives = o.alternatives.map(nonempty);
      if (
        new Set(alternatives).size !== alternatives.length ||
        (value_kind === 'choice' && alternatives.length < 2)
      )
        throw Error('BoD 선택지 중복 또는 부족');
      const definition: BodDefinition = {
        definition_key: key,
        version: Number(prev?.version ?? 0) + 1,
        title: nonempty(o.title),
        discipline: nonempty(o.discipline),
        stage: nonempty(o.stage),
        value_kind,
        unit: o.unit.trim(),
        alternatives,
        applicability: nonempty(o.applicability),
        evidence: nonempty(o.evidence),
        approval: nonempty(o.approval),
      };
      insert('bod_definition_versions', {
        definition_key: key,
        version: definition.version,
        definition_json: JSON.stringify(definition),
        source_kind: scope,
      });
      return { ...definition, source_kind: scope };
    });
  }
  function checklistFromDefinition(p: string, item: LibraryDefinition) {
    return {
      id: randomUUID(),
      project_id: p,
      template_key: item.template_key,
      source_kind: item.source_kind,
      source_version: item.version,
      group_name: item.group_name,
      section: item.section,
      title: item.title,
      metadata_json: item.metadata_json,
    };
  }
  function saveUserDefinition(o: Record<string, unknown>) {
    return tx(() => {
      const key = typeof o.template_key === 'string' ? o.template_key : 'USER-' + randomUUID();
      const prev = latest(key);
      if (
        o.template_key !== undefined &&
        (!prev || prev.source_kind !== 'user' || prev.version !== o.expected_version)
      )
        throw new Conflict('사용자 라이브러리 버전 충돌');
      const item: LibraryDefinition = {
        template_key: key,
        version: (prev?.version ?? 0) + 1,
        source_kind: 'user',
        ...definitionFields(o),
      };
      insertVersion(item);
      return item;
    });
  }
  const list = (): Project[] => repo.listProjects();
  const snapshot = (p: string): Snapshot => {
    const project = repo.project(p);
    if (!project) throw Error('프로젝트 없음');
    return {
      project,
      dataDate: repo.dataDate(p)?.data_date ?? null,
      targetFinishDay: repo.targetFinish(p)?.target_finish_day ?? null,
      activityProgress: repo.activityProgress(p),
      activityConstraints: repo.activityConstraints(p) as ConstraintRecord[],
      baselines: repo.baselines(p),
      forecastRevisions: repo.forecastRevisions(p),
      forecastApplications: repo.forecastApplications(p),
      plannedApplications: repo.plannedApplications(p),
      plannedReversals: repo.plannedReversals(p),
      forecastReversals: repo.forecastReversals(p),
      activeBaselineId: repo.activeBaseline(p)?.baseline_id ?? null,
      calendars: repo.calendars(p),
      calendarExceptions: repo.calendarExceptions(p),
      defaultCalendarId: repo.defaultCalendar(p)?.calendar_id ?? null,
      activityCalendars: repo.activityCalendars(p),
      wbs: repo.wbs(p),
      activityControls: repo.activityControls(p),
      activities: repo.activities(p),
      checklists: repo.checklists(p),
      bod: repo.bod(p),
      bodBindings: all(
        'SELECT * FROM bod_bindings WHERE project_id=? ORDER BY definition_key',
        p,
      ) as unknown as NonNullable<Snapshot['bodBindings']>,
      bodLinks: all(
        'SELECT * FROM bod_links WHERE project_id=? ORDER BY id',
        p,
      ) as unknown as BodLink[],
      decisions: repo.decisions(p),
      deliverables: repo.deliverables(p),
      dependencies: repo.dependencies(p),
      links: all(
        'SELECT activity_id,checklist_id FROM activity_checklists WHERE project_id=?',
        p,
      ) as unknown as Snapshot['links'],
      history: all(
        'SELECT id,entity,entity_id,before_json,after_json,created_at FROM history WHERE project_id=? ORDER BY id DESC',
        p,
      ) as unknown as Snapshot['history'],
    };
  };
  function create(name: string, demo = false) {
    return tx(() => {
      const p = randomUUID();
      repo.insertProject({
        id: p,
        name: nonempty(name),
        revision: 0,
        created_at: new Date().toISOString(),
      });
      for (const t of libraryList().filter(
        (t) => t.source_kind === 'standard' && !/^(DCN[12]|DCB1)-/.test(t.template_key),
      ))
        insert('checklists', checklistFromDefinition(p, t));
      for (const [title, unit] of [
        ['수전 용량', 'MW'],
        ['IT Load', 'MW'],
        ['PUE 목표', ''],
        ['랙 밀도', 'kW/rack'],
        ['이중화 기준', ''],
        ['냉각 방식', ''],
      ])
        insert('bod', { id: randomUUID(), project_id: p, title: title!, unit: unit! });
      if (demo) {
        const d = today();
        const examples = [
          ['설계 총괄', '설계 착수', 0, 0, 1],
          ['DC 기본계획', 'BoD 및 시스템 확정', 0, 21, 0],
          ['건축', '기본계획 및 배치 검토', 7, 35, 0],
          ['구조', '구조 기본계획', 14, 42, 0],
          ['전기', '수전·전력계통 검토', 7, 35, 0],
          ['기계', '냉각 시스템 검토', 7, 35, 0],
          ['인허가', '건축심의', 35, 63, 0],
          ['인허가', '건축허가', 63, 91, 0],
          ['성과품 납품', '실시설계 납품', 112, 112, 1],
        ] as const;
        examples.forEach(([group_name, name, s, e, m], i) =>
          repo.insertActivity({
            id: randomUUID(),
            project_id: p,
            group_name,
            name,
            start_day: d + s,
            end_day: d + e,
            milestone: m,
            sort_order: i * 10,
          }),
        );
      }
      return snapshot(p);
    });
  }
  function mutate(p: string, rev: number, fn: () => void) {
    return tx(() => {
      const cur = repo.project(p);
      if (!cur || cur.revision !== rev)
        throw new Conflict('다른 변경이 저장되었습니다. 새로고침 후 다시 시도하세요.');
      fn();
      repo.incrementRevision(p);
      return snapshot(p);
    });
  }
  function saveEntity(p: string, rev: number, table: Table, patches: unknown[]) {
    if (
      !tables.includes(table) ||
      !Array.isArray(patches) ||
      patches.length < 1 ||
      patches.length > 1000
    )
      throw Error('변경 형식 오류');
    return mutate(p, rev, () => {
      for (const raw of patches) {
        const input = object(raw);
        const id = typeof input.id === 'string' && input.id ? input.id : randomUUID();
        const old = get(`SELECT * FROM ${table} WHERE id=? AND project_id=?`, id, p);
        const fields: Row = {};
        for (const k of keys[table])
          if (Object.hasOwn(input, k)) fields[k] = validateField(k, input[k]);
        if (input.deleted === true) {
          if (!old) throw Error('삭제 대상 없음');
          const linkField =
            table === 'bod'
              ? 'bod_id'
              : Object.values(bodLinkTargets).find((target) => target.table === table)?.column;
          if (linkField && get(`SELECT 1 FROM bod_links WHERE project_id=? AND ${linkField}=?`, p, id))
            throw Error('연결된 BoD 관계를 먼저 명시적으로 해제하세요.');
          if (table === 'activities') {
            if (get('SELECT 1 FROM activity_progress WHERE project_id=? AND activity_id=?', p, id))
              throw Error('실제 진행 기록을 먼저 명시적으로 삭제하세요.');
            const constraintQuery =
              'SELECT 1 FROM activity_constraints WHERE project_id=? AND activity_id=?';
            if (get(constraintQuery, p, id)) throw Error('제약조건을 먼저 명시적으로 삭제하세요.');
            repo.deleteActivity(p, id);
          } else if (table === 'dependencies') repo.deleteDependency(p, id);
          else db.prepare(`DELETE FROM ${table} WHERE id=? AND project_id=?`).run(id, p);
          history(p, table, id, old, null);
          continue;
        }
        if (table === 'bod' && old) {
          const bound = get(
            'SELECT v.definition_json FROM bod_bindings b JOIN bod_definition_versions v ON v.definition_key=b.definition_key AND v.version=b.version WHERE b.project_id=? AND b.bod_id=?',
            p,
            id,
          );
          if (bound) {
            const definition = JSON.parse(String(bound.definition_json)) as BodDefinition;
            const issues = bodValueIssues(
              definition,
              String(fields.value ?? old.value),
              String(fields.unit ?? old.unit),
            );
            if (issues.length) throw Error(issues.join(' / '));
          }
        }
        if (table === 'checklists') {
          if (!old) {
            const d = definitionFields(input);
            Object.assign(fields, d, {
              template_key: 'PROJECT-' + randomUUID(),
              source_kind: 'project',
              source_version: null,
            });
          } else {
            const d = definitionFields({
              ...old,
              ...fields,
              metadata: JSON.parse(String(old.metadata_json)),
            });
            Object.assign(fields, { group_name: d.group_name, section: d.section, title: d.title });
          }
        }
        if (table === 'activities') {
          if (old && Object.hasOwn(input, 'create_wbs_id'))
            throw Error('Use Activity classification to change an existing WBS');
          const a = {
            milestone: 0,
            sort_order: 0,
            applicable: 1,
            printable: 1,
            status: '미착수',
            note: '',
            ...old,
            ...fields,
          } as unknown as Activity;
          if (!groups.includes(a.group_name as (typeof groups)[number])) throw Error('공종 오류');
          nonempty(a.name);
          validateDates(a);
          if (old && old.milestone !== a.milestone) {
            const progress = repo.activityProgress(p).find((item) => item.activity_id === id);
            if (progress) validateProgress(a, repo.dataDate(p)?.data_date ?? null, progress);
          }
          if (!old) Object.assign(fields, a);
        }
        if (table === 'decisions' && !old) fields.created_at = new Date().toISOString();
        if (old) {
          const k = Object.keys(fields);
          if (k.length) {
            if (table === 'activities')
              repo.updateActivity(p, id, fields as Partial<typeof activitySchema.$inferInsert>);
            else if (table === 'dependencies')
              repo.updateDependency(p, id, fields as Partial<typeof dependencySchema.$inferInsert>);
            else
              db.prepare(
                `UPDATE ${table} SET ${k.map((x) => x + '=?').join(',')} WHERE id=? AND project_id=?`,
              ).run(...k.map((x) => fields[x] ?? null), id, p);
          }
        } else if (table === 'activities')
          repo.insertActivity({
            ...fields,
            id,
            project_id: p,
          } as typeof activitySchema.$inferInsert);
        else if (table === 'dependencies')
          repo.insertDependency({
            ...fields,
            id,
            project_id: p,
          } as typeof dependencySchema.$inferInsert);
        else insert(table, { ...fields, id, project_id: p });
        history(p, table, id, old ?? null, get(`SELECT * FROM ${table} WHERE id=?`, id) ?? null);
        if (table === 'activities' && !old && Object.hasOwn(input, 'create_wbs_id')) {
          const wbs = input.create_wbs_id === null ? null : nonempty(input.create_wbs_id);
          const before = get(
            'SELECT * FROM activity_controls WHERE project_id=? AND activity_id=?',
            p,
            id,
          );
          if (!before) throw Error('Activity classification missing');
          if (
            db
              .prepare(
                'UPDATE activity_controls SET wbs_id=?,wbs_sort_order=? WHERE project_id=? AND activity_id=?',
              )
              .run(wbs, wbs === null ? Number(before.wbs_sort_order) : nextWbsOrder(p, wbs), p, id)
              .changes !== 1
          )
            throw Error('Activity classification failed');
          history(
            p,
            'activity_controls',
            id,
            before,
            get('SELECT * FROM activity_controls WHERE project_id=? AND activity_id=?', p, id),
          );
        }
      }
      if (table === 'dependencies') {
        const edges = all(
          'SELECT predecessor_id,successor_id FROM dependencies WHERE project_id=?',
          p,
        );
        const next = new Map<string, string[]>();
        for (const e of edges) {
          const a = String(e.predecessor_id),
            b = String(e.successor_id);
          next.set(a, [...(next.get(a) ?? []), b]);
        }
        const active = new Set<string>(),
          done = new Set<string>();
        function visit(a: string) {
          if (active.has(a)) throw Error('순환 의존관계');
          if (done.has(a)) return;
          active.add(a);
          for (const b of next.get(a) ?? []) visit(b);
          active.delete(a);
          done.add(a);
        }
        for (const a of next.keys()) visit(a);
      }
    });
  }
  function link(p: string, rev: number, a: string, c: string, on: boolean) {
    return mutate(p, rev, () => {
      if (
        !get('SELECT 1 FROM activities WHERE project_id=? AND id=?', p, a) ||
        !get('SELECT 1 FROM checklists WHERE project_id=? AND id=?', p, c)
      )
        throw Error('연결 대상 오류');
      if (on) db.prepare('INSERT OR IGNORE INTO activity_checklists VALUES(?,?,?)').run(p, a, c);
      else
        db.prepare(
          'DELETE FROM activity_checklists WHERE project_id=? AND activity_id=? AND checklist_id=?',
        ).run(p, a, c);
      history(p, 'link', a + ':' + c, !on, on);
    });
  }
  function reorderWbs(p: string, rev: number, raw: unknown, direction: unknown) {
    const id = nonempty(raw);
    if (direction !== -1 && direction !== 1) throw Error('Invalid WBS move direction');
    return mutate(p, rev, () => {
      const nodes = repo.wbs(p);
      const changes = wbsSiblingOrder(nodes, id, direction);
      const byId = new Map(nodes.map((node) => [node.id, node]));
      for (const change of changes) {
        const before = byId.get(change.id)!;
        const after = { ...before, sort_order: change.sort_order };
        if (
          db
            .prepare('UPDATE wbs_nodes SET sort_order=? WHERE project_id=? AND id=?')
            .run(change.sort_order, p, change.id).changes !== 1
        )
          throw Error('WBS reorder failed');
        history(p, 'wbs_nodes', change.id, before, after);
      }
    });
  }
  function saveWbs(p: string, rev: number, raw: unknown) {
    const input = object(raw);
    return mutate(p, rev, () => {
      const id = input.id === undefined ? randomUUID() : nonempty(input.id);
      const old = get('SELECT * FROM wbs_nodes WHERE project_id=? AND id=?', p, id);
      if (input.deleted === true) {
        if (!old) throw Error('WBS 없음');
        db.prepare('DELETE FROM wbs_nodes WHERE project_id=? AND id=?').run(p, id);
        history(p, 'wbs_nodes', id, old, null);
        return;
      }
      const code = nonempty(input.code),
        name = nonempty(input.name);
      const parent = input.parent_id === null ? null : nonempty(input.parent_id);
      const order = input.sort_order;
      if (code.length > 64 || typeof order !== 'number' || !Number.isSafeInteger(order))
        throw Error('WBS 코드 또는 정렬 오류');
      if (old)
        db.prepare(
          'UPDATE wbs_nodes SET parent_id=?,code=?,name=?,sort_order=? WHERE project_id=? AND id=?',
        ).run(parent, code, name, order, p, id);
      else
        insert('wbs_nodes', {
          id,
          project_id: p,
          parent_id: parent,
          code,
          name,
          sort_order: order,
        });
      history(
        p,
        'wbs_nodes',
        id,
        old ?? null,
        get('SELECT * FROM wbs_nodes WHERE project_id=? AND id=?', p, id),
      );
    });
  }
  function nextWbsOrder(p: string, wbs: string | null) {
    const row = get(
      'SELECT COALESCE(MAX(wbs_sort_order),-1)+1 AS next_order FROM activity_controls WHERE project_id=? AND wbs_id IS ?',
      p,
      wbs,
    );
    const order = Number(row?.next_order);
    if (!Number.isSafeInteger(order) || order < 0) throw Error('Invalid WBS activity order');
    return order;
  }
  function reorderWbsActivity(
    p: string,
    rev: number,
    raw: unknown,
    direction: unknown,
    rawTarget: unknown,
  ) {
    const id = nonempty(raw);
    const target = rawTarget === undefined ? undefined : nonempty(rawTarget);
    if (target === undefined ? direction !== -1 && direction !== 1 : direction !== undefined)
      throw Error('Invalid WBS activity move');
    return mutate(p, rev, () => {
      const controls = repo.activityControls(p);
      const current = controls.find((c) => c.activity_id === id);
      if (!current) throw Error('Activity classification missing');
      const siblings = controls
        .filter((c) => c.wbs_id === current.wbs_id)
        .sort((a, b) => a.wbs_sort_order - b.wbs_sort_order);
      const from = siblings.findIndex((c) => c.activity_id === id);
      const to =
        target === undefined
          ? from + Number(direction)
          : siblings.findIndex((c) => c.activity_id === target);
      if (to < 0 || to >= siblings.length || from === to)
        throw Error('WBS activity move outside sibling range');
      const update = db.prepare(
        'UPDATE activity_controls SET wbs_sort_order=? WHERE project_id=? AND activity_id=?',
      );
      const write = (activity: string, order: number) => {
        if (update.run(order, p, activity).changes !== 1)
          throw Error('WBS activity reorder failed');
      };
      // Free one rank, then shift only the intervening siblings into the vacant
      // rank. Preserve sparse ranks, group membership and discipline ordering.
      write(id, nextWbsOrder(p, current.wbs_id));
      const step = to > from ? 1 : -1;
      for (let i = from; i !== to; i += step) {
        const before = siblings[i + step]!;
        const order = siblings[i]!.wbs_sort_order;
        write(before.activity_id, order);
        history(p, 'activity_controls', before.activity_id, before, {
          ...before,
          wbs_sort_order: order,
        });
      }
      const order = siblings[to]!.wbs_sort_order;
      write(id, order);
      history(p, 'activity_controls', id, current, { ...current, wbs_sort_order: order });
    });
  }
  function saveActivityControl(p: string, rev: number, raw: unknown) {
    const input = object(raw);
    return mutate(p, rev, () => {
      const id = nonempty(input.activity_id),
        code = nonempty(input.activity_code);
      const wbs = input.wbs_id === null ? null : nonempty(input.wbs_id);
      const old = get(
        'SELECT * FROM activity_controls WHERE project_id=? AND activity_id=?',
        p,
        id,
      );
      if (!old || code.length > 80) throw Error('Activity 코드 또는 대상 오류');
      db.prepare(
        'UPDATE activity_controls SET wbs_id=?,activity_code=?,wbs_sort_order=? WHERE project_id=? AND activity_id=?',
      ).run(
        wbs,
        code,
        old.wbs_id === wbs ? Number(old.wbs_sort_order) : nextWbsOrder(p, wbs),
        p,
        id,
      );
      history(
        p,
        'activity_controls',
        id,
        old,
        get('SELECT * FROM activity_controls WHERE project_id=? AND activity_id=?', p, id),
      );
    });
  }
  function saveCalendar(p: string, rev: number, raw: unknown) {
    const input = object(raw);
    return mutate(p, rev, () => {
      const id = input.id === undefined ? randomUUID() : nonempty(input.id);
      const old = get('SELECT * FROM project_calendars WHERE project_id=? AND id=?', p, id);
      const oldExceptions = all(
        'SELECT * FROM calendar_exceptions WHERE project_id=? AND calendar_id=? ORDER BY day',
        p,
        id,
      );
      if (input.id !== undefined && !old) throw Error('Calendar 없음');
      if (input.deleted === true) {
        if (!old) throw Error('Calendar 없음');
        db.prepare('DELETE FROM project_calendars WHERE project_id=? AND id=?').run(p, id);
        history(p, 'project_calendars', id, { calendar: old, exceptions: oldExceptions }, null);
        return;
      }
      const name = nonempty(input.name),
        mask = input.week_mask;
      if (
        typeof mask !== 'number' ||
        !Array.isArray(input.exceptions) ||
        input.exceptions.length > 10000
      )
        throw Error('Calendar 형식 오류');
      const exceptions = input.exceptions.map((raw) => {
        const e = object(raw);
        if (typeof e.day !== 'number' || typeof e.working !== 'boolean')
          throw Error('예외일 형식 오류');
        return { day: e.day, working: e.working };
      });
      compileCalendar({ weekMask: mask, exceptions });
      if (old)
        db.prepare(
          'UPDATE project_calendars SET name=?,week_mask=? WHERE project_id=? AND id=?',
        ).run(name, mask, p, id);
      else insert('project_calendars', { id, project_id: p, name, week_mask: mask });
      db.prepare('DELETE FROM calendar_exceptions WHERE project_id=? AND calendar_id=?').run(p, id);
      for (const e of exceptions)
        insert('calendar_exceptions', {
          project_id: p,
          calendar_id: id,
          day: e.day,
          working: Number(e.working),
        });
      history(
        p,
        'project_calendars',
        id,
        old ? { calendar: old, exceptions: oldExceptions } : null,
        {
          calendar: get('SELECT * FROM project_calendars WHERE project_id=? AND id=?', p, id),
          exceptions,
        },
      );
    });
  }
  function setCalendarDefault(p: string, rev: number, raw: unknown) {
    return mutate(p, rev, () => {
      const id = raw === null ? null : nonempty(raw);
      const old = repo.defaultCalendar(p)?.calendar_id ?? null;
      if (id === null)
        db.prepare('DELETE FROM project_calendar_defaults WHERE project_id=?').run(p);
      else
        db.prepare(
          'INSERT INTO project_calendar_defaults(project_id,calendar_id) VALUES(?,?) ON CONFLICT(project_id) DO UPDATE SET calendar_id=excluded.calendar_id',
        ).run(p, id);
      history(p, 'project_calendar_defaults', p, old, id);
    });
  }
  function setActivityCalendar(p: string, rev: number, raw: unknown) {
    const input = object(raw);
    return mutate(p, rev, () => {
      const a = nonempty(input.activity_id),
        id = input.calendar_id === null ? null : nonempty(input.calendar_id);
      if (!get('SELECT 1 FROM activities WHERE project_id=? AND id=?', p, a))
        throw Error('Activity 없음');
      const old =
        get('SELECT calendar_id FROM activity_calendars WHERE project_id=? AND activity_id=?', p, a)
          ?.calendar_id ?? null;
      if (id === null)
        db.prepare('DELETE FROM activity_calendars WHERE project_id=? AND activity_id=?').run(p, a);
      else
        db.prepare(
          'INSERT INTO activity_calendars(project_id,activity_id,calendar_id) VALUES(?,?,?) ON CONFLICT(activity_id) DO UPDATE SET calendar_id=excluded.calendar_id',
        ).run(p, a, id);
      history(p, 'activity_calendars', a, old, id);
    });
  }
  function setDataDate(p: string, rev: number, raw: unknown) {
    const day = raw === null ? null : checkedControlDay(raw);
    return mutate(p, rev, () => {
      const before = repo.dataDate(p)?.data_date ?? null;
      const activities = new Map(repo.activities(p).map((a) => [a.id, a]));
      for (const item of repo.activityProgress(p))
        validateProgress(activities.get(item.activity_id)!, day, item);
      if (day === null) db.prepare('DELETE FROM project_data_dates WHERE project_id=?').run(p);
      else
        db.prepare(
          'INSERT INTO project_data_dates VALUES(?,?) ON CONFLICT(project_id) DO UPDATE SET data_date=excluded.data_date',
        ).run(p, day);
      history(p, 'project_data_dates', p, before, day);
    });
  }
  function setTargetFinish(p: string, rev: number, raw: unknown) {
    const day = raw === null ? null : checkedControlDay(raw);
    return mutate(p, rev, () => {
      const before = repo.targetFinish(p)?.target_finish_day ?? null;
      if (day === null) db.prepare('DELETE FROM project_target_finishes WHERE project_id=?').run(p);
      else
        db.prepare(
          'INSERT INTO project_target_finishes VALUES(?,?) ON CONFLICT(project_id) DO UPDATE SET target_finish_day=excluded.target_finish_day',
        ).run(p, day);
      history(p, 'project_target_finishes', p, before, day);
    });
  }
  function saveProgress(p: string, rev: number, raw: unknown) {
    const input = object(raw);
    const id = nonempty(input.activity_id);
    return mutate(p, rev, () => {
      const activity = repo.activities(p).find((a) => a.id === id);
      if (!activity) throw Error('Activity 없음');
      const before = repo.activityProgress(p).find((item) => item.activity_id === id);
      if (input.deleted === true) {
        if (!before) throw Error('Progress 없음');
        db.prepare('DELETE FROM activity_progress WHERE project_id=? AND activity_id=?').run(p, id);
        history(p, 'activity_progress', id, before, null);
        return;
      }
      const patch: ProgressPatch = {
        activity_id: id,
        actual_start: input.actual_start === null ? null : checkedControlDay(input.actual_start),
        actual_finish: input.actual_finish === null ? null : checkedControlDay(input.actual_finish),
        original_duration: Number(input.original_duration),
        remaining_duration: Number(input.remaining_duration),
        progress: Number(input.progress),
        activity_status: input.activity_status as ProgressPatch['activity_status'],
      };
      for (const key of ['original_duration', 'remaining_duration', 'progress'])
        if (typeof input[key] !== 'number') throw Error('Progress number required');
      validateProgress(activity, repo.dataDate(p)?.data_date ?? null, patch);
      db.prepare(
        'INSERT INTO activity_progress (project_id,activity_id,actual_start,actual_finish,original_duration,remaining_duration,progress,activity_status) VALUES (?,?,?,?,?,?,?,?) ON CONFLICT(activity_id) DO UPDATE SET actual_start=excluded.actual_start,actual_finish=excluded.actual_finish,original_duration=excluded.original_duration,remaining_duration=excluded.remaining_duration,progress=excluded.progress,activity_status=excluded.activity_status',
      ).run(
        p,
        id,
        patch.actual_start,
        patch.actual_finish,
        patch.original_duration,
        patch.remaining_duration,
        patch.progress,
        patch.activity_status,
      );
      history(p, 'activity_progress', id, before, patch);
    });
  }
  function saveConstraints(p: string, rev: number, raw: unknown) {
    const input = object(raw);
    const id = nonempty(input.activity_id);
    if (!Array.isArray(input.constraints)) throw Error('Constraint array required');
    const constraints = validateConstraints(input.constraints);
    return mutate(p, rev, () => {
      if (!get('SELECT 1 FROM activities WHERE project_id=? AND id=?', p, id))
        throw Error('Activity 없음');
      const before = repo.activityConstraints(p).filter((item) => item.activity_id === id);
      const remove = db.prepare(
        'DELETE FROM activity_constraints WHERE project_id=? AND activity_id=?',
      );
      remove.run(p, id);
      for (const item of constraints)
        insert('activity_constraints', { ...item, project_id: p, activity_id: id });
      history(p, 'activity_constraints', id, before, constraints);
    });
  }
  function applyPlanned(p: string, rev: number, confirmed: unknown) {
    if (confirmed !== true) throw Error('Explicit planned confirmation required');
    return mutate(p, rev, () => {
      const current = snapshot(p);
      const plan = preparePlannedApply(current);
      if (!plan.allowed) throw Error(plan.reason);
      const activities = new Map(current.activities.map((activity) => [activity.id, activity]));
      for (const change of plan.changes) {
        const before = activities.get(change.id);
        if (!before) throw Error('Activity not found');
        const after = { ...before, ...change.after };
        validateDates(after);
        if (repo.updateActivity(p, change.id, change.after).changes !== 1)
          throw Error('Activity update failed');
        history(p, 'activities', change.id, before, after);
      }
      const id = randomUUID();
      const payload = {
        policy: PLANNED_APPLY_POLICY,
        inputs: {
          activities: current.activities,
          dependencies: current.dependencies,
          calendars: current.calendars,
          calendarExceptions: current.calendarExceptions,
          defaultCalendarId: current.defaultCalendarId,
          activityCalendars: current.activityCalendars,
          activityConstraints: current.activityConstraints ?? [],
          activityProgress: current.activityProgress,
          targetFinishDay: current.targetFinishDay ?? null,
        },
        result: plan.result,
        changes: plan.changes,
      };
      insert('planned_applications', {
        id,
        project_id: p,
        source_revision: rev,
        applied_revision: rev + 1,
        created_at: new Date().toISOString(),
        payload_json: JSON.stringify(payload),
      });
      history(p, 'planned_applications', id, null, {
        applied_revision: rev + 1,
        policy: PLANNED_APPLY_POLICY,
      });
    });
  }
  function reversePlanned(p: string, rev: number, raw: unknown, confirmed: unknown) {
    if (confirmed !== true) throw Error('Explicit planned reversal confirmation required');
    const applicationId = nonempty(raw);
    return mutate(p, rev, () => {
      const current = snapshot(p);
      const application = current.plannedApplications?.find((a) => a.id === applicationId);
      if (!application) throw Error('Planned application not found');
      const plan = preparePlannedReversal(application, current);
      if (!plan.allowed) throw Error(plan.reason);
      const activities = new Map(current.activities.map((a) => [a.id, a]));
      for (const change of plan.changes) {
        const before = activities.get(change.id);
        if (!before) throw Error('Activity not found');
        const after = { ...before, ...change.after };
        validateDates(after);
        if (repo.updateActivity(p, change.id, change.after).changes !== 1)
          throw Error('Activity update failed');
        history(p, 'activities', change.id, before, after);
      }
      const id = randomUUID();
      insert('planned_reversals', {
        id,
        project_id: p,
        application_id: applicationId,
        source_revision: rev,
        reversed_revision: rev + 1,
        created_at: new Date().toISOString(),
        payload_json: JSON.stringify({ policy: PLANNED_REVERSAL_POLICY, changes: plan.changes }),
      });
      history(p, 'planned_reversals', id, null, {
        application_id: applicationId,
        reversed_revision: rev + 1,
        policy: PLANNED_REVERSAL_POLICY,
      });
    });
  }
  function applyForecast(p: string, rev: number, raw: unknown, confirmed: unknown) {
    if (confirmed !== true) throw Error('Explicit forecast confirmation required');
    const forecastId = nonempty(raw);
    return mutate(p, rev, () => {
      const current = snapshot(p);
      const record = current.forecastRevisions?.find((item) => item.id === forecastId);
      if (!record) throw Error('Forecast revision not found');
      const plan = prepareForecastApply(record, current);
      if (!plan.allowed) throw Error(plan.reason);
      const activities = new Map(current.activities.map((activity) => [activity.id, activity]));
      const changes = plan.patches.map(({ id, start_day, end_day }) => {
        const before = activities.get(id);
        if (!before) throw Error('Activity not found');
        const after = { ...before, start_day, end_day };
        validateDates(after);
        if (repo.updateActivity(p, id, { start_day, end_day }).changes !== 1)
          throw Error('Activity update failed');
        history(p, 'activities', id, before, after);
        return {
          id,
          before: { start_day: before.start_day, end_day: before.end_day },
          after: { start_day, end_day },
        };
      });
      const id = randomUUID();
      const application = {
        id,
        project_id: p,
        forecast_id: forecastId,
        source_revision: rev,
        applied_revision: rev + 1,
        created_at: new Date().toISOString(),
        payload_json: JSON.stringify({
          audit_version: 2,
          changes,
          excluded: plan.excluded,
          activity_names: [...changes, ...plan.excluded].map(({ id }) => ({
            id,
            name: activities.get(id)!.name,
          })),
        }),
      };
      insert('forecast_applications', application);
      history(p, 'forecast_applications', id, null, {
        forecast_id: forecastId,
        applied_revision: rev + 1,
      });
    });
  }
  function reverseForecast(p: string, rev: number, raw: unknown, confirmed: unknown) {
    if (confirmed !== true) throw Error('Explicit reversal confirmation required');
    const applicationId = nonempty(raw);
    return mutate(p, rev, () => {
      const current = snapshot(p);
      const application = current.forecastApplications?.find((a) => a.id === applicationId);
      if (!application) throw Error('Forecast application not found');
      const plan = prepareForecastReversal(application, current);
      if (!plan.allowed) throw Error(plan.reason);
      const activities = new Map(current.activities.map((a) => [a.id, a]));
      for (const change of plan.changes) {
        const before = activities.get(change.id);
        if (!before) throw Error('Activity not found');
        const after = { ...before, ...change.after };
        if (repo.updateActivity(p, change.id, change.after).changes !== 1)
          throw Error('Activity update failed');
        history(p, 'activities', change.id, before, after);
      }
      const id = randomUUID();
      insert('forecast_reversals', {
        id,
        project_id: p,
        application_id: applicationId,
        source_revision: rev,
        reversed_revision: rev + 1,
        created_at: new Date().toISOString(),
        payload_json: JSON.stringify({ changes: plan.changes }),
      });
      history(p, 'forecast_reversals', id, null, {
        application_id: applicationId,
        reversed_revision: rev + 1,
      });
    });
  }
  function saveForecast(p: string, rev: number, raw: unknown) {
    const name = nonempty(raw);
    return mutate(p, rev, () => {
      const s = snapshot(p);
      const id = randomUUID();
      const record = {
        id,
        project_id: p,
        name,
        created_at: new Date().toISOString(),
        source_revision: s.project.revision,
        payload_json: JSON.stringify(captureForecast(s)),
      };
      insert('forecast_revisions', record);
      history(p, 'forecast_revisions', id, null, { name, source_revision: s.project.revision });
    });
  }
  function createBaseline(p: string, rev: number, raw: unknown) {
    const name = nonempty(raw);
    return mutate(p, rev, () => {
      const s = snapshot(p);
      const id = randomUUID();
      const record = {
        id,
        project_id: p,
        name,
        created_at: new Date().toISOString(),
        source_revision: s.project.revision,
        payload_json: JSON.stringify(captureBaseline(s)),
      };
      insert('schedule_baselines', record);
      history(p, 'schedule_baselines', id, null, { name, source_revision: s.project.revision });
    });
  }
  function selectBaseline(p: string, rev: number, raw: unknown) {
    const id = raw === null ? null : nonempty(raw);
    return mutate(p, rev, () => {
      const before = repo.activeBaseline(p)?.baseline_id ?? null;
      if (id === null) db.prepare('DELETE FROM active_baselines WHERE project_id=?').run(p);
      else
        db.prepare(
          'INSERT INTO active_baselines VALUES(?,?) ON CONFLICT(project_id) DO UPDATE SET baseline_id=excluded.baseline_id',
        ).run(p, id);
      history(p, 'active_baselines', p, before, id);
    });
  }
  function duplicate(p: string, name: string) {
    return tx(() => {
      const s = snapshot(p),
        id = randomUUID(),
        map = new Map<string, string>();
      repo.insertProject({
        id,
        name: nonempty(name),
        revision: 0,
        created_at: new Date().toISOString(),
      });
      const wbsMap = new Map<string, string>(),
        calendarMap = new Map<string, string>();
      for (const { node } of summarizeWbs(s.wbs, s.activityControls, s.activities)) {
        const rid = randomUUID();
        wbsMap.set(node.id, rid);
        insert('wbs_nodes', {
          ...node,
          id: rid,
          project_id: id,
          parent_id: node.parent_id === null ? null : wbsMap.get(node.parent_id)!,
        });
      }
      for (const calendar of s.calendars) {
        const rid = randomUUID();
        calendarMap.set(calendar.id, rid);
        insert('project_calendars', { ...calendar, id: rid, project_id: id });
      }
      for (const e of s.calendarExceptions)
        insert('calendar_exceptions', {
          ...e,
          project_id: id,
          calendar_id: calendarMap.get(e.calendar_id)!,
        });
      if (s.defaultCalendarId !== null)
        insert('project_calendar_defaults', {
          project_id: id,
          calendar_id: calendarMap.get(s.defaultCalendarId)!,
        });
      for (const t of tables) {
        for (const r of s[t]) {
          const rid = randomUUID();
          map.set(r.id, rid);
          const row = { ...r, id: rid, project_id: id } as Row;
          if (t === 'dependencies') {
            row.predecessor_id = map.get(String(row.predecessor_id))!;
            row.successor_id = map.get(String(row.successor_id))!;
          }
          insert(t, row);
        }
      }
      for (const binding of s.bodBindings ?? [])
        insert('bod_bindings', {
          ...binding,
          project_id: id,
          bod_id: map.get(binding.bod_id)!,
        });
      for (const link of s.bodLinks ?? [])
        insert('bod_links', {
          ...link,
          id: randomUUID(),
          project_id: id,
          bod_id: map.get(link.bod_id)!,
          activity_id: link.activity_id === null ? null : map.get(link.activity_id)!,
          checklist_id: link.checklist_id === null ? null : map.get(link.checklist_id)!,
          decision_id: link.decision_id === null ? null : map.get(link.decision_id)!,
          deliverable_id: link.deliverable_id === null ? null : map.get(link.deliverable_id)!,
        });
      // The default trigger populated the copy's unassigned ranks. Move them
      // above every source rank before restoring the original group membership.
      const offset = s.activityControls.reduce(
        (max, c) => Math.max(max, (c.wbs_sort_order ?? 0) + 1),
        nextWbsOrder(id, null),
      );
      db.prepare(
        'UPDATE activity_controls SET wbs_sort_order=wbs_sort_order+? WHERE project_id=?',
      ).run(offset, id);
      for (const c of s.activityControls) {
        db.prepare(
          'UPDATE activity_controls SET wbs_id=?,activity_code=?,wbs_sort_order=? WHERE project_id=? AND activity_id=?',
        ).run(
          c.wbs_id === null ? null : wbsMap.get(c.wbs_id)!,
          c.activity_code,
          c.wbs_sort_order ?? 0,
          id,
          map.get(c.activity_id)!,
        );
      }
      for (const a of s.activityCalendars)
        insert('activity_calendars', {
          project_id: id,
          activity_id: map.get(a.activity_id)!,
          calendar_id: calendarMap.get(a.calendar_id)!,
        });
      for (const c of s.activityConstraints ?? [])
        insert('activity_constraints', {
          ...c,
          project_id: id,
          activity_id: map.get(c.activity_id)!,
        });
      for (const l of s.links)
        insert('activity_checklists', {
          project_id: id,
          activity_id: map.get(l.activity_id)!,
          checklist_id: map.get(l.checklist_id)!,
        });
      return snapshot(id);
    });
  }
  function insertDefinitionInstance(p: string, key: string, version: number) {
    const item = definition(key, version);
    if (!item) throw Error('라이브러리 정의 없음');
    if (get('SELECT 1 FROM checklists WHERE project_id=? AND template_key=?', p, item.template_key))
      throw Error('이미 적용된 항목');
    const row = checklistFromDefinition(p, item);
    insert('checklists', row);
    history(p, 'checklists', row.id, null, get('SELECT * FROM checklists WHERE id=?', row.id));
    return row.id;
  }
  function importDefinition(p: string, rev: number, o: Record<string, unknown>) {
    return mutate(p, rev, () => {
      insertDefinitionInstance(p, String(o.template_key), Number(o.version));
    });
  }
  function importDefinitions(p: string, rev: number, o: Record<string, unknown>) {
    if (
      o.confirmed !== true ||
      !Number.isSafeInteger(o.revision) ||
      !Array.isArray(o.items) ||
      !o.items.length ||
      o.items.length > 1000
    )
      throw Error('선택 라이브러리 적용 형식 오류');
    const seen = new Set<string>();
    const definitions = o.items.map((raw) => {
      const item = object(raw);
      const key = nonempty(item.template_key);
      const version = item.version;
      if (
        seen.has(key) ||
        typeof version !== 'number' ||
        !Number.isSafeInteger(version) ||
        version < 1
      )
        throw Error('중복 또는 유효하지 않은 라이브러리 버전');
      seen.add(key);
      return { key, version };
    });
    return mutate(p, rev, () => {
      const applied = definitions.map(({ key, version }) => ({
        key,
        version,
        id: insertDefinitionInstance(p, key, version),
      }));
      history(p, 'library_import_batch', randomUUID(), null, {
        source_revision: rev,
        applied,
      });
    });
  }
  function applyChecklistProfile(p: string, rev: number, raw: Record<string, unknown>) {
    if (raw.confirmed !== true || !Number.isSafeInteger(raw.revision))
      throw Error('체크리스트 프로필 적용 확인 또는 Revision 필요');
    return mutate(p, rev, () => {
      const input = {
        profile: raw.profile,
        version: raw.version,
        includeReview: raw.includeReview,
        ...(raw.version === 2
          ? { cooling: raw.cooling, includeCertification: raw.includeCertification }
          : {}),
      } as ChecklistProfileInput;
      const plan = previewChecklistProfile(snapshot(p), input);
      if (!plan.missing.length) throw Error('추가할 프로필 항목 없음');
      const applied = plan.missing.map(({ key, version }) => {
        if (definition(key, version)?.source_kind !== 'standard')
          throw Error('표준 체크리스트 없음: ' + key);
        return { key, version, id: insertDefinitionInstance(p, key, version) };
      });
      history(p, 'library_profile', randomUUID(), null, {
        input,
        source_revision: rev,
        applied,
        preserved: plan.existing.map((item) => item.key),
      });
    });
  }
  function upgradeDefinition(p: string, rev: number, o: Record<string, unknown>) {
    return mutate(p, rev, () => {
      const row = get(
        'SELECT * FROM checklists WHERE project_id=? AND id=?',
        p,
        String(o.checklist),
      );
      if (!row || row.source_version === null || row.source_version !== o.expected_version)
        throw new Conflict('프로젝트 원본 버전 충돌');
      const before = definition(String(row.template_key), Number(row.source_version));
      const after = definition(String(row.template_key), Number(o.version));
      if (
        !before ||
        !after ||
        after.version <= before.version ||
        before.source_kind !== row.source_kind ||
        after.source_kind !== row.source_kind
      )
        throw Error('적용할 버전 오류');
      if (!sameDefinition(row as unknown as LibraryDefinition, before))
        throw new Conflict('프로젝트 정의가 수정되어 자동 덮어쓰기를 거부했습니다.');
      db.prepare(
        'UPDATE checklists SET source_version=?,group_name=?,section=?,title=?,metadata_json=? WHERE id=? AND project_id=?',
      ).run(
        after.version,
        after.group_name,
        after.section,
        after.title,
        after.metadata_json,
        row.id!,
        p,
      );
      history(
        p,
        'checklists',
        String(row.id),
        row,
        get('SELECT * FROM checklists WHERE id=?', row.id!),
      );
    });
  }
  function generateSchedule(p: string, rev: number, raw: Record<string, unknown>) {
    if (raw.confirmed !== true || !Number.isSafeInteger(raw.revision))
      throw Error('표준 공정 적용 확인 또는 Revision 필요');
    return mutate(p, rev, () => {
      const current = snapshot(p);
      const input = {
        profile: raw.profile,
        version: raw.version,
        anchor: raw.anchor,
        includeReview: raw.includeReview,
        ...(raw.version === 2
          ? {
              cooling: raw.cooling,
              includeCertification: raw.includeCertification,
              createDefaultWeekdays: raw.createDefaultWeekdays,
              durationOverrides: raw.durationOverrides,
            }
          : {}),
      } as ScheduleTemplateInput;
      const plan = previewScheduleTemplate(current, input);
      if (plan.createDefaultWeekdays) {
        const id = randomUUID();
        const calendar = { id, project_id: p, name: '표준 설계 주5일', week_mask: 31 };
        insert('project_calendars', calendar);
        insert('project_calendar_defaults', { project_id: p, calendar_id: id });
        history(p, 'project_calendars', id, null, { calendar, exceptions: [] });
        history(p, 'project_calendar_defaults', p, null, id);
      }
      const wbsIds = new Map<string, string>();
      const activityIds = new Map<string, string>();
      const checklistIds = new Map(current.checklists.map((c) => [c.template_key, c.id]));
      const linked: string[] = [];
      for (const [sort_order, w] of plan.wbs.entries()) {
        const id = randomUUID();
        const parent_id = w.parent === null ? null : wbsIds.get(w.parent);
        if (parent_id === undefined) throw Error('표준 WBS 부모 없음');
        const row = { id, project_id: p, code: w.code, name: w.name, parent_id, sort_order };
        insert('wbs_nodes', row);
        history(p, 'wbs_nodes', id, null, row);
        wbsIds.set(w.code, id);
      }
      for (const [i, a] of plan.activities.entries()) {
        const task = plan.tasks[i]!;
        const id = randomUUID();
        const wbs = wbsIds.get(task.wbs)!;
        const row = { ...a, id };
        repo.insertActivity(row);
        history(p, 'activities', id, null, row);
        const before = get('SELECT * FROM activity_controls WHERE activity_id=?', id);
        db.prepare(
          'UPDATE activity_controls SET activity_code=?,wbs_id=?,wbs_sort_order=? WHERE project_id=? AND activity_id=?',
        ).run(task.code, wbs, nextWbsOrder(p, wbs), p, id);
        history(
          p,
          'activity_controls',
          id,
          before,
          get('SELECT * FROM activity_controls WHERE activity_id=?', id),
        );
        activityIds.set(a.id, id);
        for (const key of checklistKeysForTask(task)) {
          const item = definition(key, 1);
          if (!item || item.source_kind !== 'standard') throw Error('표준 체크리스트 없음: ' + key);
          let checklist = checklistIds.get(key);
          if (!checklist) {
            const instance = checklistFromDefinition(p, item);
            insert('checklists', instance);
            checklist = instance.id;
            checklistIds.set(key, checklist);
            history(
              p,
              'checklists',
              checklist,
              null,
              get('SELECT * FROM checklists WHERE id=?', checklist),
            );
          }
          insert('activity_checklists', {
            project_id: p,
            activity_id: id,
            checklist_id: checklist,
          });
          linked.push(checklist);
        }
      }
      for (const d of plan.dependencies) {
        const id = randomUUID();
        const row = {
          ...d,
          id,
          predecessor_id: activityIds.get(d.predecessor_id)!,
          successor_id: activityIds.get(d.successor_id)!,
        };
        repo.insertDependency(row);
        history(p, 'dependencies', id, null, row);
      }
      history(p, 'schedule_template', randomUUID(), null, {
        input,
        source_revision: rev,
        wbs: [...wbsIds],
        activities: [...activityIds],
        checklists: linked,
      });
    });
  }
  function bodPreview(p: string, rev: number, raw: unknown) {
    const current = snapshot(p);
    if (!Number.isSafeInteger(rev) || current.project.revision !== rev)
      throw new Conflict('BoD preview revision conflict');
    const rows = previewBodDefinitions(
      parseBodSelections(raw),
      bodDefinitions(),
      current.bod,
      current.bodBindings ?? [],
    );
    const token = createHash('sha256')
      .update(JSON.stringify([p, rev, rows]))
      .digest('hex');
    return { project: p, revision: rev, rows, token } satisfies BodDefinitionPreview;
  }
  function applyBodDefinitions(p: string, rev: number, o: Record<string, unknown>) {
    if (
      o.confirmed !== true ||
      o.preview_project !== p ||
      o.preview_revision !== rev ||
      o.revision !== rev
    )
      throw Error('BoD apply requires confirmed project and revision');
    return mutate(p, rev, () => {
      const preview = bodPreview(p, rev, o.items);
      if (o.preview_token !== preview.token) throw new Conflict('BoD preview selection conflict');
      if (preview.rows.some((row) => row.status !== 'add' && row.status !== 'bind'))
        throw new Conflict('BoD definition or instance conflict');
      for (const { definition, target, status } of preview.rows) {
        const id = status === 'bind' ? target!.id : randomUUID();
        if (status === 'add') {
          insert('bod', {
            id,
            project_id: p,
            title: definition.title,
            unit: definition.unit,
          });
          history(p, 'bod', id, null, get('SELECT * FROM bod WHERE id=?', id));
        }
        const binding = {
          project_id: p,
          bod_id: id,
          definition_key: definition.definition_key,
          version: definition.version,
        };
        insert('bod_bindings', binding);
        history(p, 'bod_bindings', id, null, binding);
      }
    });
  }
  function changeBodLink(p: string, rev: number, raw: Record<string, unknown>) {
    if (
      raw.confirmed !== true ||
      raw.revision !== rev ||
      !Number.isSafeInteger(rev) ||
      typeof raw.on !== 'boolean' ||
      typeof raw.target_kind !== 'string' ||
      !Object.hasOwn(bodLinkTargets, raw.target_kind)
    )
      throw Error('BoD 연결 확인 또는 대상 오류');
    const target = bodLinkTargets[raw.target_kind as keyof typeof bodLinkTargets];
    const bodId = nonempty(raw.bod_id);
    const targetId = nonempty(raw.target_id);
    return mutate(p, rev, () => {
      if (!get('SELECT 1 FROM bod WHERE project_id=? AND id=?', p, bodId))
        throw Error('BoD 연결 원본 없음');
      const row = get(`SELECT * FROM ${target.table} WHERE project_id=? AND id=?`, p, targetId);
      if (!row) throw Error('BoD 연결 대상 없음');
      const old = get(
        `SELECT * FROM bod_links WHERE project_id=? AND bod_id=? AND ${target.column}=?`,
        p,
        bodId,
        targetId,
      );
      if (raw.on) {
        if (old) throw new Conflict('이미 연결된 BoD 관계');
        const binding = get(
          'SELECT * FROM bod_bindings WHERE project_id=? AND bod_id=?',
          p,
          bodId,
        );
        const id = randomUUID();
        const link: Row = {
          id,
          project_id: p,
          bod_id: bodId,
          [target.column]: targetId,
          bod_definition_key: binding?.definition_key ?? null,
          bod_definition_version: binding?.version ?? null,
          checklist_template_key:
            target.table === 'checklists' && row.source_version !== null ? row.template_key! : null,
          checklist_version: target.table === 'checklists' ? row.source_version! : null,
        };
        insert('bod_links', link);
        history(p, 'bod_links', id, null, get('SELECT * FROM bod_links WHERE id=?', id));
      } else {
        if (!old) throw new Conflict('해제할 BoD 관계 없음');
        db.prepare('DELETE FROM bod_links WHERE project_id=? AND id=?').run(p, old.id!);
        history(p, 'bod_links', String(old.id), old, null);
      }
    });
  }
  function command(raw: unknown): unknown {
    const o = object(raw);
    const p = String(o.project ?? ''),
      rev = Number(o.revision);
    switch (o.op) {
      case 'bod_link':
        return changeBodLink(p, rev, o);
      case 'bod_definition_list':
        return bodDefinitions();
      case 'bod_definition_save':
        return saveBodDefinition(o);
      case 'bod_definition_preview':
        if (o.revision !== rev) throw Error('BoD revision required');
        return bodPreview(p, rev, o.items);
      case 'bod_definition_apply':
        return applyBodDefinitions(p, rev, o);
      case 'library_list':
        return libraryList();
      case 'library_save':
        return saveUserDefinition(o);
      case 'library_import':
        return importDefinition(p, rev, o);
      case 'library_import_many':
        return importDefinitions(p, rev, o);
      case 'library_profile_apply':
        return applyChecklistProfile(p, rev, o);
      case 'library_upgrade':
        return upgradeDefinition(p, rev, o);
      case 'create':
        return create(nonempty(o.name), o.demo === true);
      case 'duplicate':
        return duplicate(p, nonempty(o.name));
      case 'rename':
        return mutate(p, rev, () => {
          repo.renameProject(p, nonempty(o.name));
        });
      case 'delete':
        return tx(() => {
          if (repo.deleteProject(p, rev).changes !== 1) throw new Conflict('프로젝트 변경 충돌');
          return { deleted: true };
        });
      case 'target_finish':
        return setTargetFinish(p, rev, o.target_finish_day);
      case 'data_date':
        return setDataDate(p, rev, o.data_date);
      case 'progress_save':
        return saveProgress(p, rev, o.patch);
      case 'planned_apply':
        return applyPlanned(p, rev, o.confirmed);
      case 'planned_reverse':
        return reversePlanned(p, rev, o.application_id, o.confirmed);
      case 'forecast_apply':
        return applyForecast(p, rev, o.forecast_id, o.confirmed);
      case 'forecast_reverse':
        return reverseForecast(p, rev, o.application_id, o.confirmed);
      case 'forecast_save':
        return saveForecast(p, rev, o.name);
      case 'baseline_create':
        return createBaseline(p, rev, o.name);
      case 'constraints_save':
        return saveConstraints(p, rev, o.patch);
      case 'baseline_select':
        return selectBaseline(p, rev, o.baseline_id);
      case 'calendar_save':
        return saveCalendar(p, rev, o.patch);
      case 'calendar_default':
        return setCalendarDefault(p, rev, o.calendar_id);
      case 'activity_calendar':
        return setActivityCalendar(p, rev, o.patch);
      case 'wbs_reorder':
        return reorderWbs(p, rev, o.wbs_id, o.direction);
      case 'wbs_activity_reorder':
        return reorderWbsActivity(p, rev, o.activity_id, o.direction, o.target_activity_id);
      case 'schedule_template_apply':
        return generateSchedule(p, rev, o);
      case 'wbs_save':
        return saveWbs(p, rev, o.patch);
      case 'activity_control_save':
        return saveActivityControl(p, rev, o.patch);
      case 'save':
        return saveEntity(p, rev, o.table as Table, o.patches as unknown[]);
      case 'link':
        return link(p, rev, String(o.activity), String(o.checklist), o.on === true);
      default:
        throw Error('지원하지 않는 작업');
    }
  }
  return { db, list, snapshot, command };
}
function checkedControlDay(value: unknown) {
  if (typeof value !== 'number') throw Error('Invalid date boundary');
  return checkDay(value);
}
function object(v: unknown): Record<string, unknown> {
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw Error('객체 필요');
  return v as Record<string, unknown>;
}
function nonempty(v: unknown): string {
  if (typeof v !== 'string' || !v.trim() || v.length > 300)
    throw Error('이름을 입력하세요 (300자 이하).');
  return v.trim();
}
function validateField(k: string, v: unknown): SQLInputValue {
  if (
    [
      'start_day',
      'end_day',
      'target_day',
      'sort_order',
      'lag_days',
      'milestone',
      'applicable',
      'printable',
    ].includes(k)
  ) {
    if (k === 'target_day' && v === null) return null;
    if (typeof v !== 'number' || !Number.isSafeInteger(v)) throw Error('정수 필드 오류: ' + k);
    if (['milestone', 'applicable', 'printable'].includes(k) && v !== 0 && v !== 1)
      throw Error('플래그 오류');
    return v;
  }
  if (typeof v !== 'string' || v.length > 10000) throw Error('문자 필드 오류: ' + k);
  return ['title', 'name'].includes(k) ? nonempty(v) : v;
}
let singleton: ReturnType<typeof openStore> | undefined;
export const store = () => (singleton ??= openStore());
