import { useMemo } from 'react';
import { analyzeCpm } from '../../core/cpm.ts';
import type { Snapshot } from '../../core/model.ts';
import type { DependencyPatch } from '../../client/workspace-contract.ts';
import { WorkspaceHeading } from '../../components/layout/workspace-heading.tsx';
import { DataTable } from '../../components/shared/data-table.tsx';
import { RelationshipRow } from './relationship-row.tsx';
import { CpmResults } from './cpm-results.tsx';

type Props = { snapshot: Snapshot; busy: boolean; onSave(patch: DependencyPatch): Promise<boolean> };
const columns = ['선행 Activity','후행 Activity','유형','Lag (일)','저장 일정 위반','편집'].map(label => ({ key: label, label }));

export function CpmWorkspace({ snapshot, busy, onSave }: Props) {
  const analysis = useMemo(() => {
    try { return { result: analyzeCpm(snapshot.activities, snapshot.dependencies), error: '' }; }
    catch (error) { return { result: null, error: String(error) }; }
  }, [snapshot.activities, snapshot.dependencies]);
  const names = new Map(snapshot.activities.map(a => [a.id, a.group_name + ' / ' + a.name]));
  const deficits = new Map(analysis.result?.violations.map(v => [v.id, v.deficit]) ?? []);
  const excluded = new Set(analysis.result?.excludedEdges ?? []);
  return (
    <section className="react-workspace">
      <WorkspaceHeading title="CPM" description="달력일 기준 네트워크 분석" />
      <div className="body"><p className="muted">가장 이른 저장 착수일을 기준으로 계산하며 원본 일정을 변경하지 않습니다. 근무일과 실제 진척은 미반영, 종료일은 미포함 경계일입니다.</p>{analysis.error && <p role="alert" className="ui-validation">{analysis.error}</p>}</div>
      <div className="ui-section-heading"><h2>선후행 관계</h2></div>
      <DataTable label="선후행 관계" columns={columns}>
        {snapshot.dependencies.map(d => <RelationshipRow key={[d.id,d.predecessor_id,d.successor_id,d.kind,d.lag_days].join(':')} activities={snapshot.activities} dependency={d} busy={busy} onSave={onSave} violation={excluded.has(d.id) ? '미적용' : deficits.has(d.id) ? deficits.get(d.id) + '일' : '—'} />)}
        <RelationshipRow key="new" activities={snapshot.activities} busy={busy} onSave={onSave} violation="—" />
      </DataTable>
      {analysis.result && <CpmResults result={analysis.result} names={names} />}
    </section>
  );
}
