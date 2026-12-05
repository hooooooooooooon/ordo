import { useId } from 'react';
import { fromDay } from '../../core/model.ts';
import {
  GRAPHIC_MONTHS_PER_PAGE,
  GRAPHIC_ROWS_PER_PAGE,
  type GraphicReport,
  type GraphicReportPage,
} from '../../core/schedule-graphic-report.ts';
import { REPORT_SLOTS_PER_MONTH } from '../../core/schedule-report-timeline.ts';

const WIDTH = 1440;
const HEIGHT = 960;
const LEFT = 370;
const TOP = 130;
const ROW = 32;
const SLOT = (WIDTH - LEFT - 20) / (GRAPHIC_MONTHS_PER_PAGE * REPORT_SLOTS_PER_MONTH);

function GraphicPage({ page, report }: { page: GraphicReportPage; report: GraphicReport }) {
  const clip = useId();
  const right = LEFT + page.slots.length * SLOT;
  const bottom = TOP + GRAPHIC_ROWS_PER_PAGE * ROW;
  const x = (slot: number) => LEFT + slot * SLOT;
  return (
    <svg
      className="graphic-report-page"
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      role="img"
      aria-label={`그래픽 간트 ${page.number} / ${report.pages.length}`}
      fontFamily="sans-serif"
      fontSize={12}
      fill="#17202a"
    >
      <title>{`${report.projectName} — 계획 간트 ${page.number}`}</title>
      <rect width={WIDTH} height={HEIGHT} fill="white" />
      <text x={20} y={30} fontSize={22} fontWeight={600}>
        {report.projectName} — 계획 간트
      </text>
      <text x={20} y={52}>
        Revision {report.revision} / {page.months[0]?.label} – {page.months.at(-1)?.label}
      </text>
      <text x={20} y={70} fontSize={11}>
        월 4주 / 8반주 압축 좌표 · 종료일은 배타적 경계 · 꺾쇠는 기간 계속
      </text>
      <rect x={20} y={82} width={right - 20} height={48} fill="#edf1f5" />
      <text x={28} y={112} fontWeight={600}>
        업무명 / 코드
      </text>
      {page.months.map((month) => (
        <g key={month.start}>
          <text x={x(month.firstSlot + 4)} y={96} textAnchor="middle" fontWeight={600}>
            {month.label}
          </text>
          <line
            x1={x(month.firstSlot)}
            x2={x(month.firstSlot)}
            y1={82}
            y2={bottom}
            stroke="#8e99a5"
          />
        </g>
      ))}
      {page.slots.map((slot, i) => (
        <g key={slot.start}>
          {i % 2 === 0 && (
            <text x={x(i + 1)} y={111} textAnchor="middle" fontSize={10}>
              {(i % 8) / 2 + 1}
            </text>
          )}
          <text x={x(i + 0.5)} y={125} textAnchor="middle" fontSize={9}>
            {fromDay(slot.start).slice(-2)}
          </text>
          <line x1={x(i)} x2={x(i)} y1={114} y2={bottom} stroke="#dce2e8" />
        </g>
      ))}
      <line x1={right} x2={right} y1={82} y2={bottom} stroke="#8e99a5" />
      {page.rows.map(({ row, bar }, i) => {
        const y = TOP + i * ROW;
        const label = [row.activityCode, row.name].filter(Boolean).join(' · ');
        const start = bar ? x(bar.left) : 0;
        const end = bar ? x(bar.right) : 0;
        return (
          <g key={row.id} data-graphic-activity={row.id}>
            <title>{`${label}: ${fromDay(row.start)} – ${fromDay(row.end)}`}</title>
            <clipPath id={`${clip}-name-${i}`}>
              <rect x={28} y={y} width={LEFT - 38} height={ROW} />
            </clipPath>
            <text x={28} y={y + 13} clipPath={`url(#${clip}-name-${i})`}>
              {label}
            </text>
            <text x={28} y={y + 26} fontSize={10} fill="#566573">
              {row.discipline} / {row.wbsCode ?? '—'}
            </text>
            <line x1={20} x2={right} y1={y + ROW} y2={y + ROW} stroke="#e1e5e9" />
            {bar &&
              (bar.milestone ? (
                <path
                  d={`M ${start} ${y + 8} l 8 8 -8 8 -8 -8 Z`}
                  fill="#1b587c"
                  data-graphic-bar="milestone"
                />
              ) : (
                <g data-graphic-bar="planned">
                  <rect x={start} y={y + 8} width={end - start} height={16} fill="#1b587c" />
                  {bar.continuesBefore && (
                    <path
                      d={`M ${start + 5} ${y + 11} l -4 5 4 5`}
                      stroke="white"
                      fill="none"
                    />
                  )}
                  {bar.continuesAfter && (
                    <path
                      d={`M ${end - 5} ${y + 11} l 4 5 -4 5`}
                      stroke="white"
                      fill="none"
                    />
                  )}
                  {end - start > 32 && (
                    <g>
                      <clipPath id={`${clip}-bar-${i}`}>
                        <rect x={start + 6} y={y + 8} width={end - start - 12} height={16} />
                      </clipPath>
                      <text
                        x={(start + end) / 2}
                        y={y + 20}
                        textAnchor="middle"
                        fill="white"
                        fontSize={11}
                        clipPath={`url(#${clip}-bar-${i})`}
                      >
                        {row.name}
                      </text>
                    </g>
                  )}
                </g>
              ))}
          </g>
        );
      })}
      <text x={20} y={930} fill="#566573">
        ORDO · 저장 계획 일정 · {report.policy}
      </text>
      <text x={WIDTH - 20} y={930} textAnchor="end">
        {page.number} / {report.pages.length}
      </text>
    </svg>
  );
}

export function GraphicSchedule({ report }: { report: GraphicReport }) {
  return (
    <article className="body report-sheet graphic-report" aria-label="그래픽 간트">
      {report.pages.map((page) => (
        <GraphicPage key={page.number} page={page} report={report} />
      ))}
      {!report.pages.length && <p>출력 대상 일정이 없습니다.</p>}
    </article>
  );
}
