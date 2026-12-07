import { useState } from 'react';
import type { ActivityControl, Snapshot } from '../../core/model.ts';
import { summarizeWbs } from '../../core/wbs.ts';
import type { WorkspaceActions } from '../../client/workspace-contract.ts';
import { Input } from '../../components/ui/input.tsx';
import { Select } from '../../components/ui/select.tsx';
import { Button } from '../../components/ui/button.tsx';

export function ActivityClassificationEditor({
  control,
  snapshot,
  busy,
  actions,
}: {
  control: ActivityControl;
  snapshot: Snapshot;
  busy: boolean;
  actions: WorkspaceActions;
}) {
  const [code, setCode] = useState(control.activity_code);
  const [wbsId, setWbsId] = useState(control.wbs_id ?? '');
  const options = summarizeWbs(snapshot.wbs, [], []).map(({ node, depth }) => ({
    value: node.id,
    label: '　'.repeat(depth) + node.code + ' · ' + node.name,
  }));
  return (
    <>
      <h2>작업 분류</h2>
      <label>
        Activity Code
        <Input
          value={code}
          maxLength={80}
          disabled={busy}
          onChange={(e) => setCode(e.target.value)}
        />
      </label>
      <label>
        WBS
        <Select
          aria-label="WBS"
          value={wbsId}
          disabled={busy}
          options={[{ value: '', label: '미지정' }, ...options]}
          onChange={(e) => setWbsId(e.target.value)}
        />
      </label>
      <Button
        disabled={
          busy ||
          !code.trim() ||
          (code === control.activity_code && wbsId === (control.wbs_id ?? ''))
        }
        onClick={() =>
          void actions.saveActivityControl({
            activity_id: control.activity_id,
            activity_code: code,
            wbs_id: wbsId || null,
          })
        }
      >
        분류 저장
      </Button>
    </>
  );
}
