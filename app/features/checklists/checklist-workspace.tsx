import { useMemo, useState } from 'react';
import { groups, type Snapshot } from '../../core/model.ts';
import type { WorkspaceActions } from '../../client/workspace-contract.ts';
import { WorkspaceHeading } from '../../components/layout/workspace-heading.tsx';
import { Toolbar } from '../../components/layout/toolbar.tsx';
import { DataTable } from '../../components/shared/data-table.tsx';
import { Input } from '../../components/ui/input.tsx';
import { Select } from '../../components/ui/select.tsx';
import { Button } from '../../components/ui/button.tsx';
import { ChecklistProfileDialog } from '../library/checklist-profile-dialog.tsx';
import { DefinitionDialog } from '../library/definition-dialog.tsx';
import { ChecklistRow } from './checklist-row.tsx';

type Props = { snapshot: Snapshot; permit: boolean; busy: boolean; actions: WorkspaceActions };
const columns = [
  '공종 / 분류',
  '항목',
  '출처',
  '적용',
  '결정값',
  '단위',
  '담당',
  '상태',
  '근거',
  '목표 확정일',
  '연결',
  '편집',
].map((label) => ({ key: label, label }));
export function ChecklistWorkspace({ snapshot, permit, busy, actions }: Props) {
  const [group, setGroup] = useState('');
  const [search, setSearch] = useState('');
  const [profileOpen, setProfileOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const l of snapshot.links) m.set(l.checklist_id, (m.get(l.checklist_id) ?? 0) + 1);
    return m;
  }, [snapshot.links]);
  const q = search.trim().toLowerCase();
  const rows = snapshot.checklists.filter(
    (c) =>
      (permit ? c.group_name === '인허가' : !group || c.group_name === group) &&
      (!q ||
        [c.title, c.section, c.group_name, c.template_key].join(' ').toLowerCase().includes(q)),
  );
  return (
    <section className="react-workspace">
      <WorkspaceHeading
        title={permit ? '인허가' : '공종별 체크리스트'}
        description="프로젝트 독립 항목 · 원본 버전 및 결정값"
      />
      <Toolbar label="체크리스트 도구">
        {!permit && (
          <Select
            aria-label="공종 필터"
            value={group}
            options={[
              { value: '', label: '전체 공종' },
              ...groups.map((g) => ({ value: g, label: g })),
            ]}
            onChange={(e) => setGroup(e.target.value)}
          />
        )}
        <Input
          type="search"
          aria-label="체크리스트 검색"
          placeholder="항목 검색"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {!permit && (
          <Button disabled={busy} onClick={() => setProfileOpen(true)}>
            DC 체크리스트 프로필 적용
          </Button>
        )}
        <Button variant="primary" disabled={busy} onClick={() => setAdding(true)}>
          + 프로젝트 항목
        </Button>
        <Button disabled={busy} onClick={() => actions.navigate('Library')}>
          라이브러리
        </Button>
        <span className="spacer" />
        <span className="muted">{rows.length}개 · 행별 저장</span>
      </Toolbar>
      <DataTable columns={columns} label="프로젝트 체크리스트" empty={!rows.length}>
        {rows.map((item) => (
          <ChecklistRow
            key={JSON.stringify(item)}
            item={item}
            links={counts.get(item.id) ?? 0}
            busy={busy}
            actions={actions}
          />
        ))}
      </DataTable>
      {profileOpen && !permit && (
        <ChecklistProfileDialog
          key={snapshot.project.id}
          snapshot={snapshot}
          busy={busy}
          onClose={() => setProfileOpen(false)}
          onApply={actions.applyChecklistProfile}
        />
      )}
      {adding && (
        <DefinitionDialog
          title="프로젝트 체크리스트 추가"
          defaultGroup={permit ? '인허가' : group || '건축'}
          onClose={() => setAdding(false)}
          onSave={actions.saveChecklist}
        />
      )}
    </section>
  );
}
