import { useMemo, useState } from 'react';
import {
  fromDay,
  type Activity,
  type ActivityControl,
  type Snapshot,
  type WbsNode,
} from '../../core/model.ts';
import { groupWbsActivities, summarizeWbs } from '../../core/wbs.ts';
import type { WorkspaceActions } from '../../client/workspace-contract.ts';
import { Button } from '../../components/ui/button.tsx';
import { Input } from '../../components/ui/input.tsx';
import { Select } from '../../components/ui/select.tsx';
import { WorkspaceHeading } from '../../components/layout/workspace-heading.tsx';
import { DataTable } from '../../components/shared/data-table.tsx';
import { ScheduleTemplateDialog } from './schedule-template-dialog.tsx';
import { canGenerateSchedule } from '../../core/schedule-template.ts';
import { ConfirmDialog } from '../../components/shared/confirm-dialog.tsx';

import type { ActivitySeed } from '../schedule/activity-create-dialog.tsx';

type Props = {
  snapshot: Snapshot;
  busy: boolean;
  actions: WorkspaceActions;
  onCreate(seed: ActivitySeed): void;
};
type Draft = Pick<WbsNode, 'parent_id' | 'code' | 'name' | 'sort_order'> & { id?: string };
const blank: Draft = { parent_id: null, code: '', name: '', sort_order: 0 };
const columns = [
  { key: 'code', label: 'WBS Code' },
  { key: 'name', label: '계층' },
  { key: 'count', label: 'Activities', numeric: true },
  { key: 'start', label: '착수' },
  { key: 'end', label: '종료 경계일' },
  { key: 'actions', label: '편집' },
];
const activityColumns = [
  { key: 'name', label: 'Activity' },
  { key: 'code', label: 'Activity Code' },
  { key: 'wbs', label: 'WBS' },
  { key: 'action', label: '순서 / 저장' },
];
function Assignment({
  activity,
  control,
  options,
  busy,
  actions,
  first,
  last,
}: {
  activity: Activity;
  control: ActivityControl;
  options: { value: string; label: string }[];
  busy: boolean;
  actions: WorkspaceActions;
  first: boolean;
  last: boolean;
}) {
  const [code, setCode] = useState(control.activity_code),
    [wbs, setWbs] = useState(control.wbs_id ?? '');
  return (
    <tr>
      <td>
        {activity.name}
        <div className="muted">{activity.group_name}</div>
      </td>
      <td>
        <Input
          aria-label={activity.name + ' Activity Code'}
          value={code}
          disabled={busy}
          onChange={(e) => setCode(e.target.value)}
        />
      </td>
      <td>
        <Select
          aria-label={activity.name + ' WBS'}
          value={wbs}
          disabled={busy}
          options={options}
          onChange={(e) => setWbs(e.target.value)}
        />
      </td>
      <td>
        <div className="row">
          <Button
            disabled={busy || first}
            aria-label={activity.name + ' Activity 위로'}
            onClick={() => void actions.reorderWbsActivity(activity.id, -1)}
          >
            ↑
          </Button>
          <Button
            disabled={busy || last}
            aria-label={activity.name + ' Activity 아래로'}
            onClick={() => void actions.reorderWbsActivity(activity.id, 1)}
          >
            ↓
          </Button>
          <Button
            disabled={
              busy ||
              !code.trim() ||
              (code === control.activity_code && wbs === (control.wbs_id ?? ''))
            }
            onClick={() =>
              void actions.saveActivityControl({
                activity_id: activity.id,
                activity_code: code,
                wbs_id: wbs || null,
              })
            }
          >
            저장
          </Button>
        </div>
      </td>
    </tr>
  );
}
export function WbsWorkspace({ snapshot, busy, actions, onCreate }: Props) {
  const rows = useMemo(
    () => summarizeWbs(snapshot.wbs, snapshot.activityControls, snapshot.activities),
    [snapshot.wbs, snapshot.activityControls, snapshot.activities],
  );
  const siblingBounds = new Map<string | null, { first: string; last: string }>();
  for (const { node } of rows) {
    const bounds = siblingBounds.get(node.parent_id);
    if (bounds) bounds.last = node.id;
    else siblingBounds.set(node.parent_id, { first: node.id, last: node.id });
  }
  const controls = new Map(snapshot.activityControls.map((c) => [c.activity_id, c]));
  const ordered = groupWbsActivities(snapshot.activities, snapshot.activityControls);
  const activityGroups = [...rows.map(({ node }) => node.id), null];
  const [templateOpen, setTemplateOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [remove, setRemove] = useState<WbsNode | null>(null);
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());
  const parentIds = new Set(rows.map(({ node }) => node.parent_id));
  const hidden = new Set<string>();
  const visibleRows = rows.filter(({ node }) => {
    if (node.parent_id !== null && hidden.has(node.parent_id)) {
      hidden.add(node.id);
      return false;
    }
    if (collapsed.has(node.id)) hidden.add(node.id);
    return true;
  });
  function toggle(id: string) {
    setCollapsed((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }
  const options = [
    { value: '', label: '미지정' },
    ...rows.map(({ node, depth }) => ({
      value: node.id,
      label: '　'.repeat(depth) + node.code + ' · ' + node.name,
    })),
  ];
  const excludedParents = new Set<string>();
  if (draft?.id) {
    const index = rows.findIndex((row) => row.node.id === draft.id);
    if (index >= 0) {
      excludedParents.add(draft.id);
      const depth = rows[index]!.depth;
      for (let i = index + 1; i < rows.length && rows[i]!.depth > depth; i++)
        excludedParents.add(rows[i]!.node.id);
    }
  }
  return (
    <section className="react-workspace">
      <WorkspaceHeading title="WBS" description="프로젝트 작업분류 · 공종과 독립">
        <Button
          disabled={busy || !canGenerateSchedule(snapshot)}
          onClick={() => setTemplateOpen(true)}
        >
          표준 공정 생성
        </Button>
        {!canGenerateSchedule(snapshot) && (
          <Button disabled={busy} onClick={() => setReviewOpen(true)}>
            기존 일정 표준 비교
          </Button>
        )}
        <Button variant="primary" disabled={busy} onClick={() => setDraft({ ...blank })}>
          + WBS
        </Button>
      </WorkspaceHeading>
      {templateOpen && (
        <ScheduleTemplateDialog
          snapshot={snapshot}
          busy={busy}
          actions={actions}
          onClose={() => setTemplateOpen(false)}
        />
      )}
      {reviewOpen && (
        <ScheduleTemplateDialog
          snapshot={snapshot}
          busy={busy}
          actions={actions}
          reviewOnly
          onClose={() => setReviewOpen(false)}
        />
      )}
      {draft && (
        <form
          className="body form-grid"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await actions.saveWbs(draft)) setDraft(null);
          }}
        >
          <label>
            WBS Code
            <Input
              required
              maxLength={64}
              value={draft.code}
              disabled={busy}
              onChange={(e) => setDraft({ ...draft, code: e.target.value })}
            />
          </label>
          <label>
            명칭
            <Input
              required
              maxLength={300}
              value={draft.name}
              disabled={busy}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            />
          </label>
          <label>
            상위 WBS
            <Select
              value={draft.parent_id ?? ''}
              disabled={busy}
              options={[
                { value: '', label: '최상위' },
                ...options.slice(1).filter((o) => !excludedParents.has(o.value)),
              ]}
              onChange={(e) => {
                const parent_id = e.target.value || null;
                const sort_order = rows.reduce(
                  (max, { node }) =>
                    node.parent_id === parent_id && node.id !== draft.id
                      ? Math.max(max, node.sort_order + 1)
                      : max,
                  0,
                );
                setDraft({ ...draft, parent_id, sort_order });
              }}
            />
          </label>
          <label>
            정렬 순서
            <Input
              type="number"
              step={1}
              required
              value={draft.sort_order}
              disabled={busy}
              onChange={(e) => setDraft({ ...draft, sort_order: Number(e.target.value) })}
            />
          </label>
          <div className="row">
            <Button type="submit" variant="primary" disabled={busy}>
              WBS 저장
            </Button>
            <Button disabled={busy} onClick={() => setDraft(null)}>
              취소
            </Button>
          </div>
        </form>
      )}
      <DataTable columns={columns} label="WBS 계층" empty={!rows.length}>
        {visibleRows.map(({ node, depth, activityCount, start, end }) => (
          <tr key={node.id}>
            <td>{node.code}</td>
            <td style={{ paddingInlineStart: 8 + depth * 16 }}>
              <div className="row">
                {parentIds.has(node.id) && (
                  <Button
                    aria-label={node.name + ' 하위 WBS'}
                    aria-expanded={!collapsed.has(node.id)}
                    onClick={() => toggle(node.id)}
                  >
                    {collapsed.has(node.id) ? '▸' : '▾'}
                  </Button>
                )}
                <span>{node.name}</span>
              </div>
            </td>
            <td className="numeric">{activityCount}</td>
            <td>{start === null ? '—' : fromDay(start)}</td>
            <td>{end === null ? '—' : fromDay(end)}</td>
            <td>
              <div className="row">
                <Button
                  disabled={busy || siblingBounds.get(node.parent_id)?.first === node.id}
                  aria-label={node.name + ' 위로'}
                  onClick={() => void actions.reorderWbs(node.id, -1)}
                >
                  ↑
                </Button>
                <Button
                  disabled={busy || siblingBounds.get(node.parent_id)?.last === node.id}
                  aria-label={node.name + ' 아래로'}
                  onClick={() => void actions.reorderWbs(node.id, 1)}
                >
                  ↓
                </Button>
                <Button
                  disabled={busy}
                  aria-label={node.name + ' Activity 추가'}
                  onClick={() => onCreate({ group: '설계 총괄', wbsId: node.id })}
                >
                  + Activity
                </Button>
                <Button disabled={busy} onClick={() => setDraft({ ...node })}>
                  편집
                </Button>
                <Button disabled={busy} onClick={() => setRemove(node)}>
                  삭제
                </Button>
              </div>
            </td>
          </tr>
        ))}
      </DataTable>
      <div className="ui-section-heading">
        <h2>Activity 분류 및 코드</h2>
        <p className="muted">
          미지정 업무는 그대로 유지됩니다. 요약 기간은 적용 대상 업무의 실제 저장 일정 기준입니다.
        </p>
      </div>
      <DataTable
        columns={activityColumns}
        label="Activity WBS 분류"
        empty={!snapshot.activities.length}
      >
        {activityGroups.flatMap((group) => {
          const items = ordered.get(group) ?? [];
          return items.map((activity, index) => {
            const control = controls.get(activity.id);
            return control ? (
              <Assignment
                key={JSON.stringify([control.activity_id, control.wbs_id, control.activity_code])}
                activity={activity}
                control={control}
                options={options}
                busy={busy}
                actions={actions}
                first={index === 0}
                last={index === items.length - 1}
              />
            ) : null;
          });
        })}
      </DataTable>
      {remove && (
        <ConfirmDialog
          title="WBS 삭제"
          description={remove.name + ' (하위 WBS 또는 연결 업무가 있는 경우 삭제할 수 없습니다.)'}
          onClose={() => setRemove(null)}
          onConfirm={() => actions.saveWbs({ id: remove.id, deleted: true })}
        />
      )}
    </section>
  );
}
