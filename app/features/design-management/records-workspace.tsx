import { useState } from 'react';
import type { BodLinkInput, Snapshot } from '../../core/model.ts';
import type { RecordTable, RecordPatch } from '../../client/workspace-contract.ts';
import { WorkspaceHeading } from '../../components/layout/workspace-heading.tsx';
import { DataTable } from '../../components/shared/data-table.tsx';
import { NameDialog } from '../../components/shared/name-dialog.tsx';
import { Button } from '../../components/ui/button.tsx';
import type {
  BodDefinitionPreview,
  BodSelection,
  LocalBodDefinitionInput,
} from '../../core/bod-definitions.ts';
import { BodLocalDefinitionDialog } from './bod-local-definition-dialog.tsx';
import { BodDefinitionDialog } from './bod-definition-dialog.tsx';
import { BodLinkDialog } from './bod-link-dialog.tsx';
import { RecordRow } from './record-row.tsx';

type Props = {
  table: RecordTable;
  title: string;
  snapshot: Snapshot;
  busy: boolean;
  onSave(table: RecordTable, patch: RecordPatch): Promise<boolean>;
  onApplyBod(preview: BodDefinitionPreview, items: BodSelection[]): Promise<boolean>;
  onSaveBodDefinition(input: LocalBodDefinitionInput): Promise<boolean>;
  onChangeBodLink(input: BodLinkInput): Promise<boolean>;
};
export function RecordsWorkspace({
  table,
  title,
  snapshot,
  busy,
  onSave,
  onApplyBod,
  onSaveBodDefinition,
  onChangeBodLink,
}: Props) {
  const [adding, setAdding] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const [editingDefinitions, setEditingDefinitions] = useState(false);
  const [linkingId, setLinkingId] = useState<string | null>(null);
  const rows = snapshot[table];
  const columns = [
    '항목',
    ...(table !== 'deliverables' ? ['값'] : []),
    ...(table === 'bod' ? ['단위'] : []),
    '담당',
    '상태',
    '근거',
    ...(table !== 'decisions' ? ['목표일'] : []),
    '편집',
  ].map((label) => ({ key: label, label }));
  return (
    <section className="react-workspace">
      <WorkspaceHeading title={title} description="독립 관리 개체">
        {table === 'bod' && (
          <>
            <Button disabled={busy} onClick={() => setEditingDefinitions(true)}>
              로컬 BoD 정의 관리
            </Button>
            <Button disabled={busy} onClick={() => setSelecting(true)}>
              BoD 정의 선택
            </Button>
          </>
        )}
        <Button variant="primary" disabled={busy} onClick={() => setAdding(true)}>
          + 항목
        </Button>
      </WorkspaceHeading>
      <DataTable columns={columns} label={title + ' 목록'} empty={!rows.length}>
        {rows.map((item) => (
          <RecordRow
            key={JSON.stringify(item)}
            table={table}
            item={item}
            binding={snapshot.bodBindings?.find((binding) => binding.bod_id === item.id)}
            busy={busy}
            linkCount={snapshot.bodLinks?.filter((link) => link.bod_id === item.id).length ?? 0}
            onManageLinks={table === 'bod' ? () => setLinkingId(item.id) : undefined}
            onSave={(patch) => onSave(table, patch)}
          />
        ))}
      </DataTable>
      {table === 'decisions' && (
        <div className="body">
          <h2>변경이력</h2>
          {snapshot.history.slice(0, 100).map((h) => (
            <div key={h.id} className="muted">
              {h.created_at} · {h.entity} · {h.before_json ? '변경' : '생성'}
              {!h.after_json ? ' / 삭제' : ''}
            </div>
          ))}
        </div>
      )}
      {linkingId && (
        <BodLinkDialog
          snapshot={snapshot}
          bodId={linkingId}
          busy={busy}
          onClose={() => setLinkingId(null)}
          onChange={onChangeBodLink}
        />
      )}
      {editingDefinitions && (
        <BodLocalDefinitionDialog
          busy={busy}
          onClose={() => setEditingDefinitions(false)}
          onSave={onSaveBodDefinition}
        />
      )}
      {selecting && (
        <BodDefinitionDialog
          snapshot={snapshot}
          busy={busy}
          onClose={() => setSelecting(false)}
          onApply={onApplyBod}
        />
      )}
      {adding && (
        <NameDialog
          title="항목 추가"
          label="항목명"
          onClose={() => setAdding(false)}
          onSubmit={(value) => onSave(table, { title: value })}
        />
      )}
    </section>
  );
}
