# ORDO — D16 검증 기록 및 D17-CONTINUOUS 착수지시서

2026-12-05 KST. Product NOT GREEN. 개발 대상은 work/d01-import뿐이다. main 병합, force push, 배포, 사용자 DB 초기화 없음.

## 1. 원격 인수 및 검증 권위

- D15 문서 HEAD: 61bef19706380b1b41573b2dd24f1c07ce7e046bf9bbd68324d83f16e204c904. CI 47357004148 전체 성공 확인.
- D16 첫 기능 통합 HEAD: 5da9c44b1ae0efe8b549b982ac791fc119d898611a1fd1e6db3b556ddafc62bf. [CI 47462067276](https://github.com/hooooooooooooon/ordo/actions/runs/47462067276): Core 69/69, Browser 27/27, compiled runtime 1/1 및 format/lint/typecheck/build/offline/security PASS.
- D16 최종 기능 통합 HEAD: 02d2fb4cbf16948d0d645774ed872354d82cfefcf25acd119d5f691a8d29ad1e. [CI 47462721849](https://github.com/hooooooooooooon/ordo/actions/runs/47462721849): Core 70/70, Browser 28/28, compiled runtime 1/1, TypeScript strict, lint, format, production/offline builds, security audit 전체 PASS. 최종 기능 HEAD에서 263 commits / 239 changed files.
- main: 63006b98ffc29b09d8d2cc88023317563f5e3aadf1c650cdead781f6cfc2c0b4. PR #1 open/draft. 본 문서 자체의 commit SHA는 PR HEAD 및 최종 인수 보고로 확인하며 기능 HEAD CI와 혼용하지 않는다.

## 2. 실제 구현 및 검증

- Forecast frozen input 참조 무결성: 원본과 관계없는 Activity 참조 거부. Forecast 이후 Planned 적용 시 과거 Forecast의 exact-head 역적용을 차단하고 기존 감사 기록을 보존하는 실 DB 증인을 추가했다. D14/D15 보호, 명칭 증거, 독립 감사 Reader를 유지한다. 새 migration이나 계산 정책 변경은 없다.
- Master Schedule: active pointer와 다른 lostpointercapture를 무시하고 실제 capture 해제 시 preview 정리. 실제 Chromium capture release, CDP touchCancel 및 Milestone 이동 증인. 저장 보호, 단일 transaction/revision, WBS rank, 공종 순서를 유지한다. 반복 대량 조작이나 전 범위 터치/포커스 검증 완료를 의미하지 않는다.
- Report: schedule-graphic-report.ts에서 Gregorian 압축 매핑의 fractional day 좌표, half-open 구간의 페이지 clipping, zero-duration milestone 및 행/기간 분할을 구현했다. 기본 6개월/24행, 2,000페이지 상한. 보고용 graphic-schedule.tsx와 인쇄 CSS를 편집용 SVG로부터 분리했다. 실제 A3 Chromium PDF에서 118개 출력대상 행을 5페이지로 생성하는 증인과 저장 불변성 시험을 확보했다.
- schedule-graphic-comparison.ts에서 동일 프로젝트/Revision을 검증하고 저장 Baseline/Forecast와 명시적 Actual을 읽어 별도 비교 밴드를 만든다. 기존 계획 행 권위를 유지하고 비교 날짜를 포함하도록 기간을 확장한다. 현재 엔진 재계산 금지. 출력 옵션은 local state. 저장 근거 선택, 출처 Revision/Data Date 및 현재 계획과 다른 좌표, 실제 PDF bytes와 SQLite snapshot 불변성을 native/browser에서 확인했다.
- 기존 Excel Bake 및 Register 보존. 셀 기반 출력과 도형 출력은 별개다. 독립 전용 PDF engine, 실제 Excel desktop 개방/인쇄, 실제 PDF 페이지의 텍스트/한글 glyph 독립 판독과 페이지별 시각 검토는 아직 미완료.

## 3. 실패 및 수정 이력

- 중간 CI에는 포맷 오류, 과도한 정규식 escape에 따른 시험 구문 오류가 발생했다. 실제 formatter diff와 구문 수정으로 해소했다.
- CI 47461919007: Core 68/69. 테스트 fixture에서 존재하지 않는 dependency를 수정하려던 TypeError가 원인이다. 명시적으로 관계없는 dependency를 주입하는 fixture로 수정 후 CI 47462067276 전체 PASS. 당시 Browser 27/27 PASS.
- CI 47462551770: 비교 출력 Browser 28/28 및 security PASS, Core format 실패로 이후 Core 단계 미실행. 실제 formatter diff의 readGraphicReport 함수 서명을 수정한 02d2fb4 HEAD에서 CI 47462721849 전체 PASS.
- 중간 push로 취소된 run은 PASS로 집계하지 않는다. 이 환경에서 Git 직접 clone DNS 실패, 로컬 Node 22와 저장소 Node 24 계약 차이로 실제 실행 검증은 GitHub CI를 사용했다. 사용자 PC 실행이나 데스크톱 Excel 실행을 주장하지 않는다.

## 4. 성능 실측

| 지표 | D15 | D16 첫 통합 | D16 최종 기능 |
| --- | ---: | ---: | ---: |
| 500행 SVG | 8,248 | 8,248 | 8,248 |
| 500행 초기 표시(ms) | 153 | 193 | 151 |
| 500행 변경 저장(ms) | 105 | 136 | 126 |
| 1,000행 SVG | 19,088 | 19,088 | 19,088 |
| 1,000행 초기 표시(ms) | 307 | 353 | 301 |
| 복수 비교 전환(ms) | 838 | 964 | 851 |
| 접기/펼치기(ms) | 229 | 240 | 225 |
| 1,000행 변경 저장(ms) | 118 | 167 | 118 |

1,000행 및 1,960관계. 단일 CI 측정 간 편차로 원인을 확정하지 않는다. 가상화 미도입. SVG 전체 렌더링/비교 레이어/DOM 비용을 반복 측정하고 상호작용 및 기능 보호를 유지한다.

---

# ORDO — D17-CONTINUOUS

Project Controls Completion · Master Schedule Interaction · Graphical Output Completion · Product Workspace Integration

## 0. 최상위 오너 계약

D01~D16의 전체 유효 개발 계약, AGENTS.md, 디자인 시스템, UX/UI 작업공간 설계, 프런트엔드 아키텍처, 공정관리 엔진, 모든 미완료 범위를 승계한다. 본 지시서는 범위를 대체하거나 축소하지 않는다.

추가 착수 승인 없이 실제 개발을 연속 수행한다. 개별 설계/구현/시험/commit/push/CI PASS/증분 보고 이후 종료하지 않는다. CI 실행 중에도 독립 설계/구현을 계속한다. 설계 우선, 실제 구현 후 기능 시험. 일반 기술/설계/시험 문제는 자체 해결한다. 사용자의 불필요한 터미널 실행 요청 금지. main 병합, force push, 운영 배포, 사용자 DB 초기화 금지.

## 1. 원격 인수

저장소 hooooooooooooon/ordo, 유일한 쓰기 대상 work/d01-import. main과 마지막 기능 PASS HEAD는 위 검증 기록의 전체 SHA 참조. 기능 CI 47462721849 전체 PASS. 최신 문서 HEAD와 별도 CI는 PR #1 및 D16 최종 보고에서 실제 조회한다. 최초 실제 원격 HEAD/main/PR draft/동일 HEAD CI 확인. 기능 HEAD와 문서 HEAD의 증거 혼용 금지. AGENTS.md, roadmap, architecture/frontend, architecture/schedule-engine, design/design-system, design/workspaces, D12~D16 검증 기록을 인수한다. 문서 인수만으로 종료 금지.

## 2. P0 — Project Controls Completion

복합 Forecast v2, actual/baseline 원본 보존, rollback/reopen, 두 방향의 cross-apply 보호 및 exact-head reverse를 유지한다. 여러 명령 간 stale Revision/동시 충돌, 다른 프로젝트와 관계없는 ID, 감사 데이터가 실제 포함된 legacy DB migration을 추가 검증한다. 0010/0011/0012 및 기존 migration 정책 보존, 기록의 임의 보완 금지. 실제 compiled SSR/Offline 전체 명령 및 출력 동등성 확대, 실제 네트워크 요청 경계 검증. 과거 Forecast policy의 입력/결과 재현 보호와 policy별 engine dispatch 설계: 현재 엔진으로 기존 결과를 임의 재해석하지 않는다. 새로운 정책은 별도 Forecast Revision과 증거. 지연 역적용은 독립 충돌 정책, 검증, 오너 승인 전까지 차단한다.

## 3. P1 — Audit authority

Planned Application/Reversal과 Forecast Application/Reversal의 Reader 및 원본 정책/프로젝트/Activity 이름/날짜/Revision 증거를 분리한다. 누락, 중복, 변조 payload, 다른 프로젝트, 관계없는 ID와 후속 변경 시 원본 보존을 시험한다. Legacy 명칭 출처를 명시하고 추정하거나 현재 명칭으로 대체하지 않는다. 실제 작업공간에서 상세 이력 및 적용/역적용 불가 사유 진단 확대. Undo/Redo, 계산 일정 적용, 감사 목적 역적용의 권위 혼용 금지.

## 4. P2 — Master Schedule

D16 pointer capture release 및 touchCancel/milestone 증인과 D15 수직 Auto-scroll, 고정 헤더/외부 대상 차단, 직접 target 탐색 및 preview 재사용을 유지한다. 다음은 다른 WBS 그룹과 외부/헤더 drop 차단 실제 시험 확대, 작은 Bar의 실제 Chromium touch move/resize/commit, 1,000행 이상 반복 drag/resize/reorder, 포커스/선택 유지, 협폭 조작 폭 및 실제 대상 PC 시험이다. 업무명 중심 열과 Activity Code, 주공정/관계선 가독성, Planned/Baseline/Actual/Forecast 위계 개선. React 작업공간 상태와 SVG render/gesture, 공통 Row Model 및 실제 날짜 좌표 권위를 유지한다. WBS rank/공종 순서 독립, 한 대상 이동당 단일 Transaction/Revision, pending aria-busy 유지. SVG 생성과 전체 rebuild, 비교 layer 및 DOM 중복 비용 반복 실측 후 최적화. 기능/조작 영역 축소 및 근거 없는 가상화 금지.

## 5. P3 — UI Foundation 및 코드 정규화

Tailwind v4/React/Radix/shadcn-pattern/Lucide 유지. 실제 소비처 기반 Button, Icon Button, Input, Select, Checkbox, Tooltip, DropdownMenu, Tabs, Popover, Dialog, Resizable, Separator, DataTable, 상태 표시 구현 완성. 불필요한 추상화 및 무조건 native 교체 금지. 디자인 토큰과 밀도/대비/접근성/키보드/협폭 검증. Controller 책임 및 타입/API/storage 경계 분리, 과거 기록/SQL/Library 원본 보존. 출력 팔레트는 앱 테마와 분리하되 출력용 토큰 정규화.

## 6. P4 — 제품 통합

공정관리 엔진을 이유로 다른 영역을 계속 보류하지 않는다. Library 표준/사용자 지식/Version/프로젝트 적용, 공종 Checklist와 Activity 연결, BoD, 인허가 업무/절차 일정, 성과품, 의사결정/변경관리, Excel Bake, 그래픽 간트/PDF, 로컬 실행/백업/복구 실제 사용자 흐름과 저장 권위를 완성한다. 표준 정의/프로젝트 수행값 분리, 명시적 import/upgrade 및 conflict 표시, Checklist 상태와 Activity 진행률 자동 동일시 금지.

## 7. 보고용 그래픽 출력 집중 개발

ScheduleReport/ReportTimeline, graphical page model, 비교 근거 선택/좌표, A3 가로 및 페이지 분할, 반복 헤더, row split 방지, 중심 업무명/Milestone/bar clipping과 source legend를 보존한다. 6개월/24행 기본값 및 2,000페이지 상한은 초기 구현 결정으로 사용자 설정 및 실제 인쇄 실측을 통해 정교화한다. 정보 표시 선택(업무명/코드/공종/WBS 등), 긴 명칭/범례 인쇄 잘림 해결, 기간별 continuation 표시와 반주 경계 가독성, Actual/Forecast Data Date 및 출처 정책/기준일 표시를 확대한다.

브라우저 인쇄와 별도로 실제 전용 PDF 파일 생성 엔진을 설계/구현한다. 한글 폰트 임베딩 및 라이선스, 오프라인 실행, 벡터 좌표/페이지 크기/텍스트 및 실제 페이지 내용/독립 판독 검증. 편집용 SVG 화면을 그대로 출력하지 않는다. 그래픽 보고 모델의 실제 날짜/월 경계/압축 매핑을 Excel 도형 기반 간트에도 활용하되 기존 OOXML 두 시트와 정확한 날짜 Register를 보존한다. 실제 Excel desktop/인쇄 프로그램 개방 및 복구 경고, 장기간 인쇄 가독성과 페이지 분할을 검증한다. 해당 프로그램이 없는 환경에서는 검증 불가를 명시하고 구현/독립 파일 검증을 계속한다. 모든 출력은 저장 불변성 보장.

## 8. 실제 검증 및 연속 실행

기존 시험을 유지한다. Core, SQLite transaction/rollback, revision conflict, immutable reopen, populated legacy DB migration, strict TypeScript, lint/format, actual Playwright pointer/touch, production/offline build, compiled SSR/Offline actual command parity, security audit, 대량 행/관계 성능, narrow viewport/print, Excel/PDF actual files. 독립 임시 DB 사용, 사용자 DB 수정 금지. Build PASS를 Runtime PASS로 간주하지 않는다. 실패한 보호 시험 삭제/완화 금지. CI 중 취소 run은 PASS 아님.

개별 작업 완료 후 종료하지 않고 독립 개발을 연속 수행한다. 완료 소스는 기존 개발 브랜치에 commit/non-force push. 세션 종료 직전 실제 원격 HEAD, 마지막 기능 PASS HEAD, 문서 HEAD, 동일 HEAD CI, main, PR, 실패 원인, 실제 성능, 완료/미완료 범위를 대조한다. roadmap/architecture/workspaces/design system/verification 문서 갱신, PR 설명 갱신 및 Draft 유지. D18-CONTINUOUS에 전체 유효 계약/미완료 범위/연속 실행 승인/승계 루틴을 포함한 상세 착수지시서를 제공한다.

NOT GREEN.
