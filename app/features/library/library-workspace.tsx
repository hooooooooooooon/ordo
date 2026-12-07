import { useState } from 'react';
import { groups, type Snapshot, type LibraryDefinition } from '../../core/model.ts';
import type { WorkspaceActions } from '../../client/workspace-contract.ts';
import { WorkspaceHeading } from '../../components/layout/workspace-heading.tsx';
import { Toolbar } from '../../components/layout/toolbar.tsx';
import { DataTable } from '../../components/shared/data-table.tsx';
import { Input } from '../../components/ui/input.tsx';
import { Select } from '../../components/ui/select.tsx';
import { Button } from '../../components/ui/button.tsx';
import { Dialog } from '../../components/ui/dialog.tsx';
import { ConfirmDialog } from '../../components/shared/confirm-dialog.tsx';
import { DefinitionDialog } from './definition-dialog.tsx';
import { ChecklistProfileDialog } from './checklist-profile-dialog.tsx';
import { sourceLabel, guidanceOf } from './source-label.ts';

type Props = {
  items: readonly LibraryDefinition[];
  loaded: boolean;
  snapshot: Snapshot | null;
  busy: boolean;
  actions: WorkspaceActions;
};
const columns = [
  '선택',
  '공종 / 분류',
  '항목 / ID',
  '출처',
  '검토 가이드',
  '프로젝트 적용',
  '편집',
].map((label) => ({ key: label, label }));
function selectionKey(item: LibraryDefinition) {
  return item.template_key + ':' + item.version;
}

function profileInfo(item: LibraryDefinition) {
  const metadata = JSON.parse(item.metadata_json) as { profiles?: string[]; tags?: string[] };
  const dc = metadata.profiles?.includes('DC-NEW') ?? false;
  const module = dc
    ? metadata.tags?.[0] === 'R10'
      ? 'review'
      : (metadata.tags?.[1] ?? 'all')
    : '';
  const bod = metadata.profiles?.includes('DC-BOD') ?? false;
  return { dc, bod, module };
}
const moduleLabels: Record<string, string> = {
  all: '공통',
  air: '공랭',
  liquid: '액체냉각',
  undecided: '냉각 대안 검토',
  cert: '선택 인증',
  review: '건축심의',
};

type Edit = { kind: 'new' | 'copy' | 'version'; item?: LibraryDefinition };
export function LibraryWorkspace({ items, loaded, snapshot, busy, actions }: Props) {
  const [profileOpen, setProfileOpen] = useState(false);
  const [group, setGroup] = useState('');
  const [source, setSource] = useState('');
  const [search, setSearch] = useState('');
  const [profile, setProfile] = useState('');
  const [module, setModule] = useState('');
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [batch, setBatch] = useState<{ revision: number; items: LibraryDefinition[] } | null>(null);
  const [edit, setEdit] = useState<Edit | null>(null);
  const [upgrade, setUpgrade] = useState<LibraryDefinition | null>(null);
  const [upgradeBusy, setUpgradeBusy] = useState(false);
  const [error, setError] = useState('');
  const q = search.trim().toLowerCase();
  const rows = items.filter(
    (i) =>
      (!group || i.group_name === group) &&
      (!source || i.source_kind === source) &&
      (!profile ||
        (profile === 'DC-NEW'
          ? profileInfo(i).dc
          : profile === 'DC-BOD'
            ? profileInfo(i).bod
            : !profileInfo(i).dc && !profileInfo(i).bod)) &&
      (!module || profileInfo(i).module === module) &&
      (!q ||
        [i.title, i.section, i.template_key, i.group_name, i.metadata_json]
          .join(' ')
          .toLowerCase()
          .includes(q)),
  );
  const byKey = new Map(snapshot?.checklists.map((c) => [c.template_key, c]) ?? []);
  const available = snapshot ? rows.filter((i) => !byKey.has(i.template_key)) : [];
  const selectedItems = available.filter((i) => selected.has(selectionKey(i)));
  const existing = upgrade ? byKey.get(upgrade.template_key) : undefined;
  return (
    <section className="react-workspace">
      <WorkspaceHeading
        title="Library"
        description="표준 지식 · 사용자 지식 · 선택적 프로젝트 적용"
      />
      <Toolbar label="라이브러리 도구">
        <Select
          aria-label="공종 필터"
          value={group}
          options={[
            { value: '', label: '전체 공종' },
            ...groups.map((g) => ({ value: g, label: g })),
          ]}
          onChange={(e) => {
            setGroup(e.target.value);
            setSelected(new Set());
          }}
        />
        <Select
          aria-label="출처 필터"
          value={source}
          options={[
            { value: '', label: '전체 출처' },
            { value: 'standard', label: '표준' },
            { value: 'user', label: '사용자' },
          ]}
          onChange={(e) => {
            setSource(e.target.value);
            setSelected(new Set());
          }}
        />
        <Select
          aria-label="프로필 필터"
          value={profile}
          options={[
            { value: '', label: '전체 프로필' },
            { value: 'DC-NEW', label: 'DC 신축' },
            { value: 'DC-BOD', label: 'DC BoD 검토' },
            { value: 'common', label: '일반 항목' },
          ]}
          onChange={(e) => {
            setProfile(e.target.value);
            setModule('');
            setSelected(new Set());
          }}
        />
        {profile === 'DC-NEW' && (
          <Select
            aria-label="조건 필터"
            value={module}
            options={[
              { value: '', label: '전체 세부 조건' },
              ...Object.entries(moduleLabels).map(([value, label]) => ({ value, label })),
            ]}
            onChange={(e) => {
              setModule(e.target.value);
              setSelected(new Set());
            }}
          />
        )}
        <Input
          type="search"
          aria-label="라이브러리 검색"
          placeholder="항목명 / 분류 / ID"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setSelected(new Set());
          }}
        />
        <Button variant="primary" disabled={busy} onClick={() => setEdit({ kind: 'new' })}>
          + 사용자 항목
        </Button>
        <Button disabled={busy} onClick={actions.loadLibrary}>
          새로고침
        </Button>
        <span className="spacer" />
        <span className="muted">
          {loaded ? rows.length + ' / ' + items.length + '개' : busy ? '조회 중' : '미조회'}
        </span>
      </Toolbar>
      {snapshot && (
        <Toolbar label="일괄 적용 도구">
          <Button disabled={busy} onClick={() => setProfileOpen(true)}>
            DC 체크리스트 프로필 적용
          </Button>
          <Button
            disabled={busy || !available.length}
            onClick={() => setSelected(new Set(available.map(selectionKey)))}
          >
            현재 필터 미적용 전체 선택 ({available.length})
          </Button>
          <Button disabled={busy || !selectedItems.length} onClick={() => setSelected(new Set())}>
            선택 해제
          </Button>
          <Button
            variant="primary"
            disabled={busy || !selectedItems.length}
            onClick={() => setBatch({ revision: snapshot.project.revision, items: selectedItems })}
          >
            선택 항목 적용 ({selectedItems.length})
          </Button>
          <span className="muted">
            조건에 맞는 항목만 선택하세요. 기존 항목과 일정은 유지됩니다.
          </span>
        </Toolbar>
      )}
      <DataTable columns={columns} label="지식 라이브러리" empty={!rows.length}>
        {rows.map((item) => {
          const current = byKey.get(item.template_key);
          const info = profileInfo(item);
          const key = selectionKey(item);
          return (
            <tr key={key}>
              <td>
                <input
                  type="checkbox"
                  aria-label={item.template_key + ' 선택'}
                  checked={!!snapshot && !current && selected.has(key)}
                  disabled={busy || !snapshot || !!current}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setSelected((previous) => {
                      const next = new Set(previous);
                      if (checked) next.add(key);
                      else next.delete(key);
                      return next;
                    });
                  }}
                />
              </td>
              <td>
                {item.group_name} / {item.section}
              </td>
              <td>
                {item.title}
                <div className="muted">{item.template_key}</div>
                {info.bod && <div className="muted">DC BoD 검토 · 선택 적용</div>}
                {info.dc && (
                  <div className="muted">DC 신축 · {moduleLabels[info.module] ?? info.module}</div>
                )}
              </td>
              <td>
                {item.source_kind === 'standard' ? '표준' : '사용자'} v{item.version}
              </td>
              <td>{guidanceOf(item.metadata_json)}</td>
              <td>{!snapshot ? '프로젝트 선택' : current ? sourceLabel(current) : '미적용'}</td>
              <td>
                <div className="ui-inline-actions">
                  {snapshot && !current && (
                    <Button disabled={busy} onClick={() => void actions.importDefinition(item)}>
                      적용
                    </Button>
                  )}
                  {snapshot &&
                    current &&
                    current.source_version !== null &&
                    current.source_version < item.version && (
                      <Button
                        disabled={busy}
                        onClick={() => {
                          setError('');
                          setUpgrade(item);
                        }}
                      >
                        버전 비교 / 적용
                      </Button>
                    )}
                  <Button
                    disabled={busy}
                    onClick={() =>
                      setEdit({ kind: item.source_kind === 'user' ? 'version' : 'copy', item })
                    }
                  >
                    {item.source_kind === 'user' ? '새 버전' : '사용자 복제'}
                  </Button>
                </div>
              </td>
            </tr>
          );
        })}
      </DataTable>
      {profileOpen && snapshot && (
        <ChecklistProfileDialog
          key={snapshot.project.id}
          snapshot={snapshot}
          busy={busy}
          onClose={() => setProfileOpen(false)}
          onApply={actions.applyChecklistProfile}
        />
      )}
      {batch && snapshot && (
        <ConfirmDialog
          title="선택 라이브러리 일괄 적용"
          description={
            batch.items.length +
            '개 항목을 현재 프로젝트에 추가합니다. 기존 정의·결정값·일정·연결은 변경하지 않습니다.'
          }
          confirmLabel="일괄 적용"
          destructive={false}
          onClose={() => setBatch(null)}
          onConfirm={async () => {
            if (busy || snapshot.project.revision !== batch.revision) return false;
            if (!(await actions.importDefinitions(batch.items))) return false;
            setSelected(new Set());
            return true;
          }}
        />
      )}
      {edit && (
        <DefinitionDialog
          title={edit.kind === 'version' ? '사용자 정의 새 버전' : '사용자 라이브러리 등록'}
          initial={edit.item}
          onClose={() => setEdit(null)}
          onSave={(fields) =>
            actions.saveDefinition({
              ...fields,
              ...(edit.kind === 'version' && edit.item
                ? { template_key: edit.item.template_key, expected_version: edit.item.version }
                : {}),
            })
          }
        />
      )}
      {upgrade && existing && existing.source_version !== null && (
        <Dialog title="버전 비교 / 적용" busy={upgradeBusy} onClose={() => setUpgrade(null)}>
          <p>
            현재: v{existing.source_version} {existing.group_name} / {existing.section} /{' '}
            {existing.title}
          </p>
          <p>
            신규: v{upgrade.version} {upgrade.group_name} / {upgrade.section} / {upgrade.title}
          </p>
          <p className="muted">
            기존 결정값·담당·일정 연결은 유지됩니다. 사용자 수정 정의는 덮어쓰지 않습니다.
          </p>
          {error && (
            <p className="ui-validation" role="alert">
              {error}
            </p>
          )}
          <div className="ui-dialog-actions">
            <Button disabled={upgradeBusy} onClick={() => setUpgrade(null)}>
              취소
            </Button>
            <Button
              variant="primary"
              disabled={busy || upgradeBusy}
              onClick={async () => {
                setUpgradeBusy(true);
                setError('');
                try {
                  if (
                    await actions.upgradeDefinition(
                      existing.id,
                      existing.source_version!,
                      upgrade.version,
                    )
                  )
                    setUpgrade(null);
                  else setError('적용 실패. 상태 메시지를 확인하세요.');
                } finally {
                  setUpgradeBusy(false);
                }
              }}
            >
              적용
            </Button>
          </div>
        </Dialog>
      )}
    </section>
  );
}
