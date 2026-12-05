import type { ForecastRevision } from '../../core/forecast-revision.ts';
import type { Snap, Scale } from '../../core/timeline.ts';
import { Toolbar } from '../../components/layout/toolbar.tsx';
import { Button } from '../../components/ui/button.tsx';
import { Select } from '../../components/ui/select.tsx';
import { Separator } from '../../components/ui/separator.tsx';
import { LABEL_WIDTH } from './schedule-layout.ts';
import { Checkbox } from '../../components/ui/checkbox.tsx';

export type ScheduleView = {
  scale: Scale;
  snap: Snap;
  zoom: number;
  hideNA: boolean;
  printOnly: boolean;
  summary: boolean;
  showLabel: boolean;
  showDependencies: boolean;
  showCritical: boolean;
  showForecast?: boolean;
  forecastRevisionId?: string;
  originOverride?: number;
  labelWidth?: number;
  groupBy?: 'discipline' | 'wbs';
};
type Props = {
  view: ScheduleView;
  forecastRevisions: readonly ForecastRevision[];
  busy: boolean;
  canUndo: boolean;
  canRedo: boolean;
  onChange(patch: Partial<ScheduleView>): void;
  onUndo(): void;
  onRedo(): void;
  onToday(): void;
  onFit(): void;
};
export function ScheduleToolbar({
  view,
  forecastRevisions,
  busy,
  canUndo,
  canRedo,
  onChange,
  onUndo,
  onRedo,
  onToday,
  onFit,
}: Props) {
  return (
    <Toolbar label="일정 도구">
      <Button disabled={busy || !canUndo} onClick={onUndo}>
        ↶ 실행 취소
      </Button>
      <Button disabled={busy || !canRedo} onClick={onRedo}>
        ↷ 다시 실행
      </Button>
      <Separator vertical />
      <Select
        aria-label="달력 단위"
        disabled={busy}
        value={view.scale}
        options={['day', 'week', 'month'].map((value) => ({ value, label: value }))}
        onChange={(e) => onChange({ scale: e.target.value as Scale, zoom: 1 })}
      />
      <Select
        aria-label="스냅 단위"
        disabled={busy}
        value={view.snap}
        options={['day', 'half-week', 'week'].map((value) => ({ value, label: value }))}
        onChange={(e) => onChange({ snap: e.target.value as Snap })}
      />
      <Button
        aria-label="축소"
        disabled={busy}
        onClick={() => onChange({ zoom: Math.max(0.5, view.zoom / 1.25) })}
      >
        −
      </Button>
      <Button
        aria-label="확대"
        disabled={busy}
        onClick={() => onChange({ zoom: Math.min(3, view.zoom * 1.25) })}
      >
        +
      </Button>
      <Button disabled={busy} onClick={onToday}>
        오늘
      </Button>
      <Button disabled={busy} onClick={onFit}>
        전체 일정
      </Button>
      <Separator vertical />
      <label className="inline-flex items-center gap-1.5 whitespace-nowrap">
        업무명 폭{' '}
        <input
          type="range"
          aria-label="업무명 영역 폭"
          className="w-24 border-0 p-0 accent-primary"
          min={LABEL_WIDTH.min}
          max={LABEL_WIDTH.max}
          value={view.labelWidth ?? LABEL_WIDTH.initial}
          disabled={busy}
          onChange={(e) => onChange({ labelWidth: Number(e.target.value) })}
        />
      </label>
      <Select
        aria-label="간트 그룹 기준"
        disabled={busy}
        value={view.groupBy ?? 'discipline'}
        options={[
          { value: 'discipline', label: '공종별' },
          { value: 'wbs', label: 'WBS별' },
        ]}
        onChange={(e) => onChange({ groupBy: e.target.value === 'wbs' ? 'wbs' : 'discipline' })}
      />
      <Checkbox
        label="미적용 숨김"
        checked={view.hideNA}
        disabled={busy}
        onChange={(e) => onChange({ hideNA: e.target.checked })}
      />
      <Checkbox
        label="출력 대상만"
        checked={view.printOnly}
        disabled={busy}
        onChange={(e) => onChange({ printOnly: e.target.checked })}
      />
      <Checkbox
        label="요약"
        checked={view.summary}
        disabled={busy}
        onChange={(e) => onChange({ summary: e.target.checked })}
      />
      <Checkbox
        label="업무명"
        checked={view.showLabel}
        disabled={busy}
        onChange={(e) => onChange({ showLabel: e.target.checked })}
      />
      <Checkbox
        label="선후행 연결"
        checked={view.showDependencies}
        disabled={busy}
        onChange={(e) => onChange({ showDependencies: e.target.checked })}
      />
      <Checkbox
        label="잔여 Forecast"
        checked={view.showForecast ?? false}
        disabled={busy}
        onChange={(e) => onChange({ showForecast: e.target.checked })}
      />
      {view.showForecast && (
        <Select
          aria-label="Forecast 비교 기준"
          disabled={busy}
          value={view.forecastRevisionId ?? ''}
          options={[
            { value: '', label: '현재 계산' },
            ...forecastRevisions.map((record) => ({
              value: record.id,
              label: record.name + ' · r' + record.source_revision,
            })),
          ]}
          onChange={(e) => onChange({ forecastRevisionId: e.target.value || undefined })}
        />
      )}
      <Checkbox
        label="CPM 주공정"
        checked={view.showCritical}
        disabled={busy}
        onChange={(e) => onChange({ showCritical: e.target.checked })}
      />
    </Toolbar>
  );
}
