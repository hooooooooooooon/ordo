import { useMemo, useState } from 'react';
import { fromDay, groups, type Snapshot } from '../../core/model.ts';
import { Button } from '../../components/ui/button.tsx';
import { Checkbox } from '../../components/ui/checkbox.tsx';
import { Input } from '../../components/ui/input.tsx';
import { Select } from '../../components/ui/select.tsx';
import { WorkspaceHeading } from '../../components/layout/workspace-heading.tsx';
import { Toolbar } from '../../components/layout/toolbar.tsx';
import { DataTable } from '../../components/shared/data-table.tsx';

type Props = { snapshot: Snapshot; busy: boolean; onCreate(): void; onEdit(id: string): void };
const columns = [
  { key: 'group', label: '공종' },
  { key: 'code', label: 'Activity Code' },
  { key: 'wbs', label: 'WBS' },
  { key: 'name', label: 'Activity' },
  { key: 'start', label: '착수' },
  { key: 'end', label: '종료 경계일' },
  { key: 'status', label: '상태' },
  { key: 'links', label: '연결', numeric: true },
  { key: 'actions', label: '편집' },
];

export function ActivitiesWorkspace({ snapshot, busy, onCreate, onEdit }: Props) {
  const [search, setSearch] = useState('');
  const [discipline, setDiscipline] = useState('');
  const [applicableOnly, setApplicableOnly] = useState(false);
  const linkCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const link of snapshot.links)
      counts.set(link.activity_id, (counts.get(link.activity_id) ?? 0) + 1);
    return counts;
  }, [snapshot.links]);
  const controls = new Map(snapshot.activityControls.map((c) => [c.activity_id, c]));
  const nodes = new Map(snapshot.wbs.map((n) => [n.id, n]));
  const query = search.trim().toLocaleLowerCase();
  const rows = snapshot.activities.filter(
    (a) =>
      (!discipline || a.group_name === discipline) &&
      (!applicableOnly || a.applicable) &&
      (!query ||
        (a.name + ' ' + a.group_name + ' ' + (controls.get(a.id)?.activity_code ?? ''))
          .toLocaleLowerCase()
          .includes(query)),
  );
  return (
    <section className="react-workspace">
      <WorkspaceHeading title="Activities" description="일정 및 체크리스트 연결">
        <Button variant="primary" disabled={busy} onClick={onCreate}>
          + Activity
        </Button>
      </WorkspaceHeading>
      <Toolbar label="Activity 필터">
        <Input
          type="search"
          aria-label="Activity 검색"
          placeholder="업무명 검색"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <Select
          aria-label="공종 필터"
          value={discipline}
          onChange={(event) => setDiscipline(event.target.value)}
          options={[
            { value: '', label: '전체 공종' },
            ...groups.map((g) => ({ value: g, label: g })),
          ]}
        />
        <Checkbox
          label="적용 대상만"
          checked={applicableOnly}
          onChange={(event) => setApplicableOnly(event.target.checked)}
        />
        <span className="spacer" />
        <span className="muted">
          {rows.length} / {snapshot.activities.length}
        </span>
      </Toolbar>
      <DataTable columns={columns} label="Activity 목록" empty={!rows.length}>
        {rows.map((a) => (
          <tr key={a.id}>
            <td>{a.group_name}</td>
            <td>{controls.get(a.id)?.activity_code ?? '—'}</td>
            <td>{nodes.get(controls.get(a.id)?.wbs_id ?? '')?.code ?? '—'}</td>
            <td>{a.name}</td>
            <td>{fromDay(a.start_day)}</td>
            <td>{fromDay(a.end_day)}</td>
            <td>{a.status}</td>
            <td className="numeric">{linkCounts.get(a.id) ?? 0}</td>
            <td>
              <Button disabled={busy} onClick={() => onEdit(a.id)}>
                일정 편집
              </Button>
            </td>
          </tr>
        ))}
      </DataTable>
    </section>
  );
}
