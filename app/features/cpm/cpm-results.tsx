import type { CpmResult } from '../../core/cpm.ts';
import { fromDay } from '../../core/model.ts';
import { DataTable } from '../../components/shared/data-table.tsx';

const columns = ['Activity','기간','ES','EF','LS','LF','TF','FF','주공정'].map(label => ({ key: label, label, numeric: ['기간','TF','FF'].includes(label) }));

export function CpmResults({ result, names }: { result: CpmResult; names: ReadonlyMap<string, string> }) {
  return <>
    <div className="body">
      <h2>계산 결과</h2>
      <p>{result.start === null || result.finish === null ? '적용 Activity 없음' : fromDay(result.start) + ' ~ ' + fromDay(result.finish) + ' / ' + (result.finish - result.start) + '일'}</p>
      <p className="muted">저장 일정 위반 {result.violations.length}건 / 미적용 관계 {result.excludedEdges.length}건</p>
    </div>
    <DataTable columns={columns} label="CPM 계산 결과" empty={!result.rows.length}>
      {result.rows.map(row => <tr key={row.id} className={row.critical ? 'critical-row' : undefined}><td>{names.get(row.id) ?? row.id}</td><td className="numeric">{row.duration}</td><td>{fromDay(row.earlyStart)}</td><td>{fromDay(row.earlyFinish)}</td><td>{fromDay(row.lateStart)}</td><td>{fromDay(row.lateFinish)}</td><td className="numeric">{row.totalFloat}</td><td className="numeric">{row.freeFloat}</td><td>{row.critical ? 'Critical' : ''}</td></tr>)}
    </DataTable>
  </>;
}
