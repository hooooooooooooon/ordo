# ORDO — D17 검증 기록 및 D18-CONTINUOUS 착수지시서

2026-12-05 KST. Product NOT GREEN. 유일한 개발 쓰기 대상 work/d01-import. main 병합, force push, 운영 배포, 사용자 DB 초기화 없음.

## 1. 인수 및 기능 검증

- D16 기능 HEAD 02d2fb4cbf16948d0d645774ed872354d82cfefcf25acd119d5f691a8d29ad1e, CI 47462721849 전체 PASS. D16 문서 HEAD ca8d7d53f506fc9918724c6f0015b3d421f9e288776c4f5db2742388eaa5c19d, CI 47463115020 전체 PASS 직접 재확인. 시작 PR #1 open/draft, 269 commits / 240 changed files.
- D17 1차 기능 HEAD c581652d88921f4786b35131a776ce286f362ae9d176c4cbc26be21887773b70, [CI 47464043853](https://github.com/hooooooooooooon/ordo/actions/runs/47464043853) 전체 PASS.
- D17 2차 기능 HEAD f26a21e997192db5f3d0527d1a45f19a867c68ec15fe83359e9129977f54e383, [CI 47464620686](https://github.com/hooooooooooooon/ordo/actions/runs/47464620686) 전체 PASS. Native 72/72, compiled runtime 1/1.
- D17 3차 기능 HEAD bdcdc12373d3768684503fee34ec55fbd8de52f234c888d28a8b60f646fd0548, [CI 47464757289](https://github.com/hooooooooooooon/ordo/actions/runs/47464757289) 전체 PASS.
- D17 4차 기능 HEAD 6d4ffc0b3ce18c2c8ab106293ec57c11c6a79c128060b7b35fb2b220bf242a5e, [CI 47465534431](https://github.com/hooooooooooooon/ordo/actions/runs/47465534431) Native 72/72, Browser 29/29, compiled SSR/offline 1/1, format/lint/typecheck/build/offline/security 전체 PASS.
- D17 5차 기능 HEAD 8c2cba65e1a076e859d2cc0d5ff65164e8b2bd9a07769e8aed540f3e3aaa063b, [CI 47465991173](https://github.com/hooooooooooooon/ordo/actions/runs/47465991173) 문서 작성 시점 core: success, security: success, browser: success. 전체 PASS.
- 마지막 확인된 기능 전체 PASS HEAD 8c2cba65e1a076e859d2cc0d5ff65164e8b2bd9a07769e8aed540f3e3aaa063b, CI 47465991173. 문서 commit의 자체 SHA 및 CI는 PR HEAD와 최종 인수 보고에서 별도 확인한다. 기능 변경 전 PR #1은 open/draft, 284 commits / 242 changed files. main 63006b98ffc29b09d8d2cc88023317563f5e3aadf1c650cdead781f6cfc2c0b4.

## 2. 구현 및 검증 범위

- 그래픽 보고서 모델에 기간/행 분할 및 Data Date를 보존하며 renderer는 해당 설정으로 좌표를 산출한다. 3/6개월, 12/24행 선택과 6개월/24행 초기값 유지. 118 eligible rows의 Chromium PDF 5/10페이지 및 SQLite snapshot 불변성 확인. 출력 설정은 local presentation이다.
- SSR/Offline 공통 api-contract.ts: 동일 Zod command envelope, strict JSON media type, UTF-8 byte limit 2,000,000, 스트리밍 decode 및 요청 크기 검증. 청크 경계의 한글 유지. 제한 초과 요청은 저장 없이 나머지 데이터를 drain하며 413 반환; retained bytes 제한과 전체 전송 시간 제한은 별개의 문제다. 실제 HTTP 400/403/413/415 및 compiled SSR → Offline → SSR v2 Forecast apply/reverse, 동일 Revision 동시 apply 한 건 성공/한 건 409, frozen/actual/baseline 보존 및 재개방 증인. 모든 command/output 동등성이나 stream time/rate limit을 완성한 것은 아니다.
- calculateForecastForPolicy 진입점을 명시하고 v1/v2 target 입력 계약과 저장 결과 재현성 검증을 apply 시 유지한다. 과거 Reader는 재계산하지 않는다. 두 정책은 아직 동일 retained logic kernel을 사용한다. 독립 정책별 kernel 동결은 미완료. Frozen 관계 진단의 successor, actual 경계, 필수 제외 관계 집합과 중복/불일치 검증 보강. 지연 역적용은 계속 차단.
- Master Schedule: 동일 snapped interval preview DOM 재사용, preview aria-hidden 및 tabindex 제거. 실제 CDP touch move/start/end resize 및 WBS cross-group/outside drop 차단, 정상 target 이동의 단일 Revision/공종 독립성 증인. Resize hit region 좌표 판정과 접근성 이름 및 프로그램 포커스 보강. 기존 mouse/keyboard/capture release/cancel/autoscroll 유지. 모든 기기/반복 대량 조작을 검증한 것은 아니다.
- 5차 기능: saved Forecast policy 범례 별도 표시, 비교 layer continuation marker, 공종/WBS 보조 라벨 clipping, 저장 Baseline의 월 경계 연속과 Actual 배타 종료 경계 증인. 긴 명칭 전체 인쇄 보존은 미완료. 최종 기능 CI 전체 성공을 확인했다.
- 새 migration 없음. 기존 SQL, 원본 Library, 저장 이력, Excel cell Bake 및 exact date Register 유지. Dedicated PDF engine, DrawingML Excel 도형, 실제 Excel desktop/인쇄 및 한국어 glyph 독립 판독, 사용자 PC 실제 실행은 미완료.

## 3. 실패 및 수정 기록

- 47463970480: report JSX format 실패, 실제 diff 반영 후 47464043853 PASS.
- 47464363007: Core native 72/72 및 build 단계 성공, compiled runtime oversize request ECONNRESET. 413 반환 전 body drain 처리 후 47464513265 import format 실패, 실제 diff 수정 후 47464620686 전체 PASS.
- 47464955087, 47465288929: Browser 28/29, 반복 compact touch end resize가 move로 처리. 역할/이름만 부여한 수정으로 해결되지 않음. 정확한 SVG hit region 판정 및 접근성 보강. 47465462142 format 실패 및 browser 취소, formatter 반영 후 47465534431 전체 PASS.
- 47465748037 format 실패, 후속 47465825604 및 47465863559 취소. 비교 fixture에서 실제 월 경계 crossing Baseline과 배타 종료 Actual을 구분. 47465897198 format 실패, 실제 diff 반영 후 47465991173 상태는 위와 같음.
- 취소된 run과 실행하지 않은 단계는 PASS 아님. Git 직접 clone DNS 실패, 로컬 Node 22와 repo Node 24 차이로 remote GitHub CI의 실제 실행으로 증명. 사용자 PC 실행, 독립 PDF reader, 데스크톱 Excel 실행을 주장하지 않는다.

## 4. 실측 및 한계

CI 47465534431: 500행 8,248 SVG, mount 136 ms, move/save 91 ms. 1,000행/1,960관계 19,088 SVG, mount 255 ms, comparison 694 ms, collapse/expand 199 ms, save 108 ms.

최종 기능 run 관측:

- SCHEDULE_SCALE_WITNESS {"rows":500,"mountedMs":184,"moveMs":147,"svgElements":8248,"scrollHeight":15578,"clientHeight":766}
- DENSE_SCHEDULE_WITNESS {"rows":1000,"relations":1960,"mountedMs":349,"comparisonMs":937,"collapseExpandMs":240,"saveMs":161,"svgElements":19088,"scrollWidth":1954,"scrollHeight":30158,"clientWidth":1420,"clientHeight":757}
-   29 passed (30.7s)

단일 CI 간 편차로 개선 원인을 확정하지 않는다. SVG 가상화 미도입. DOM/전체 rebuild/비교 비용, 반복 dense gestures 및 대상 PC를 계속 실측한다.

---

# ORDO — D18-CONTINUOUS

Project Controls Completion · Master Schedule Interaction · Graphical Output Completion · Product Workspace Integration

## 0. 최상위 오너 계약

D01~D17의 전체 유효 개발 계약, AGENTS.md, 디자인 시스템, UX/UI 작업공간 설계, 프런트엔드 아키텍처, 공정관리 엔진, 모든 미완료 범위를 승계한다. 본 지시서는 범위를 대체하거나 축소하지 않는다.

추가 착수 승인 없이 실제 개발을 연속 수행한다. 개별 설계/구현/시험/commit/push/CI PASS/증분 보고 이후 종료하지 않는다. CI 실행 중에도 독립 설계/구현을 계속한다. 설계 우선, 실제 구현 후 기능 시험. 일반 기술/설계/시험 문제는 자체 해결한다. 사용자의 불필요한 터미널 실행 요청 금지. main 병합, force push, 운영 배포, 사용자 DB 초기화 금지.

## 1. 원격 인수

저장소 hooooooooooooon/ordo, 유일한 쓰기 대상 work/d01-import. main과 마지막 기능 PASS HEAD는 위 검증 기록의 전체 SHA 참조. 마지막 확인된 기능 PASS CI 47465991173. 최신 5차 기능 CI 47465991173 및 문서 HEAD와 별도 CI는 PR #1 및 D17 최종 보고에서 실제 조회한다. 미확정/실패한 기능 CI를 우선 확인하고 원인을 해결한다. 최초 실제 원격 HEAD/main/PR draft/동일 HEAD CI 확인. 기능 HEAD와 문서 HEAD의 증거 혼용 금지. AGENTS.md, roadmap, architecture/frontend, architecture/schedule-engine, design/design-system, design/workspaces, D12~D17 검증 기록을 인수한다. 문서 인수만으로 종료 금지.

## 2. P0 — Project Controls Completion

D17 공통 API envelope 및 2MB byte limit과 실제 SSR/Offline v2 concurrent apply/reverse/reopen 증인을 유지한다. 다음은 서로 다른 명령의 경쟁, request stream 시간/자원 보호, 모든 command/output runtime parity, 감사 이력이 채워진 legacy DB 0010/0011/0012 migration과 재개방을 우선한다. D17 policy dispatch와 frozen diagnostic 관계 증거를 보존하고 policy별 kernel 동결/버전 호환 fixture를 설계한다. 단순히 정책 태그만 추가하여 독립 계산 엔진을 완료했다고 판정하지 않는다.

복합 Forecast v2, actual/baseline 원본 보존, rollback/reopen, 두 방향의 cross-apply 보호 및 exact-head reverse를 유지한다. 여러 명령 간 stale Revision/동시 충돌, 다른 프로젝트와 관계없는 ID, 감사 데이터가 실제 포함된 legacy DB migration을 추가 검증한다. 0010/0011/0012 및 기존 migration 정책 보존, 기록의 임의 보완 금지. 실제 compiled SSR/Offline 전체 명령 및 출력 동등성 확대, 실제 네트워크 요청 경계 검증. 과거 Forecast policy의 입력/결과 재현 보호와 policy별 engine dispatch 설계: 현재 엔진으로 기존 결과를 임의 재해석하지 않는다. 새로운 정책은 별도 Forecast Revision과 증거. 지연 역적용은 독립 충돌 정책, 검증, 오너 승인 전까지 차단한다.

## 3. P1 — Audit authority

D17의 successor 및 actual 경계, excluded relationship 집합 검증을 적용/역적용 및 Reader 경계에 계속 적용하고 유효 legacy payload 및 복합 v2에 대한 양방향 보호를 증명한다.

Planned Application/Reversal과 Forecast Application/Reversal의 Reader 및 원본 정책/프로젝트/Activity 이름/날짜/Revision 증거를 분리한다. 누락, 중복, 변조 payload, 다른 프로젝트, 관계없는 ID와 후속 변경 시 원본 보존을 시험한다. Legacy 명칭 출처를 명시하고 추정하거나 현재 명칭으로 대체하지 않는다. 실제 작업공간에서 상세 이력 및 적용/역적용 불가 사유 진단 확대. Undo/Redo, 계산 일정 적용, 감사 목적 역적용의 권위 혼용 금지.

## 4. P2 — Master Schedule

D17의 동일 Snap preview 재사용과 aria-hidden/tabindex 제거, 정확한 touch hit region, 실제 compact bar move/양단 resize, cross-group/outside drop 차단을 유지한다. 이들 완료된 단일 시험을 반복하는 대신 1,000행 이상 연속 조작, focus/selection/Undo/Redo와 pending mutation, 좁은 viewport 및 실제 Windows PC/Chrome/Edge 시험으로 확대한다.

D16 pointer capture release 및 touchCancel/milestone 증인과 D15 수직 Auto-scroll, 고정 헤더/외부 대상 차단, 직접 target 탐색 및 preview 재사용을 유지한다. 다음은 다른 WBS 그룹과 외부/헤더 drop 차단 실제 시험 확대, 작은 Bar의 실제 Chromium touch move/resize/commit, 1,000행 이상 반복 drag/resize/reorder, 포커스/선택 유지, 협폭 조작 폭 및 실제 대상 PC 시험이다. 업무명 중심 열과 Activity Code, 주공정/관계선 가독성, Planned/Baseline/Actual/Forecast 위계 개선. React 작업공간 상태와 SVG render/gesture, 공통 Row Model 및 실제 날짜 좌표 권위를 유지한다. WBS rank/공종 순서 독립, 한 대상 이동당 단일 Transaction/Revision, pending aria-busy 유지. SVG 생성과 전체 rebuild, 비교 layer 및 DOM 중복 비용 반복 실측 후 최적화. 기능/조작 영역 축소 및 근거 없는 가상화 금지.

## 5. P3 — UI Foundation 및 코드 정규화

Tailwind v4/React/Radix/shadcn-pattern/Lucide 유지. 실제 소비처 기반 Button, Icon Button, Input, Select, Checkbox, Tooltip, DropdownMenu, Tabs, Popover, Dialog, Resizable, Separator, DataTable, 상태 표시 구현 완성. 불필요한 추상화 및 무조건 native 교체 금지. 디자인 토큰과 밀도/대비/접근성/키보드/협폭 검증. Controller 책임 및 타입/API/storage 경계 분리, 과거 기록/SQL/Library 원본 보존. 출력 팔레트는 앱 테마와 분리하되 출력용 토큰 정규화.

## 6. P4 — 제품 통합

공정관리 엔진을 이유로 다른 영역을 계속 보류하지 않는다. Library 표준/사용자 지식/Version/프로젝트 적용, 공종 Checklist와 Activity 연결, BoD, 인허가 업무/절차 일정, 성과품, 의사결정/변경관리, Excel Bake, 그래픽 간트/PDF, 로컬 실행/백업/복구 실제 사용자 흐름과 저장 권위를 완성한다. 표준 정의/프로젝트 수행값 분리, 명시적 import/upgrade 및 conflict 표시, Checklist 상태와 Activity 진행률 자동 동일시 금지.

## 7. 보고용 그래픽 출력 집중 개발

D17의 3/6개월, 12/24행 초기 사용자 선택 및 Data Date, 5/10페이지 PDF 증인, 비교 기간 clipping/continuation과 Forecast policy legend를 유지한다. 기간 설정 자체의 실제 다기간 인쇄, 비교 continuation 표시의 실제 PDF 판독, 정보 표시 선택 및 긴 이름 전체 출력 보존을 먼저 확대한다. 보고 모델을 vector PDF 및 Excel DrawingML로 공유할 수 있도록 날짜/도형/텍스트/페이지 모델을 정규화한다. 기존 cell workbook은 별도 선택지와 날짜 Register로 보존하며 exact fractional coordinates, ZIP/OOXML relationship 및 shape anchors 독립 판독, actual desktop open/print를 증명한다.

ScheduleReport/ReportTimeline, graphical page model, 비교 근거 선택/좌표, A3 가로 및 페이지 분할, 반복 헤더, row split 방지, 중심 업무명/Milestone/bar clipping과 source legend를 보존한다. 6개월/24행 기본값 및 2,000페이지 상한, 3/6개월과 12/24행 선택은 초기 구현 결정으로 실제 인쇄 실측을 통해 정교화한다. 정보 표시 선택(업무명/코드/공종/WBS 등), 긴 명칭/범례 인쇄 잘림 해결, 기간별 continuation 표시와 반주 경계 가독성, Actual/Forecast Data Date 및 출처 정책/기준일 표시를 확대한다.

브라우저 인쇄와 별도로 실제 전용 PDF 파일 생성 엔진을 설계/구현한다. 한글 폰트 임베딩 및 라이선스, 오프라인 실행, 벡터 좌표/페이지 크기/텍스트 및 실제 페이지 내용/독립 판독 검증. 편집용 SVG 화면을 그대로 출력하지 않는다. 그래픽 보고 모델의 실제 날짜/월 경계/압축 매핑을 Excel 도형 기반 간트에도 활용하되 기존 OOXML 두 시트와 정확한 날짜 Register를 보존한다. 실제 Excel desktop/인쇄 프로그램 개방 및 복구 경고, 장기간 인쇄 가독성과 페이지 분할을 검증한다. 해당 프로그램이 없는 환경에서는 검증 불가를 명시하고 구현/독립 파일 검증을 계속한다. 모든 출력은 저장 불변성 보장.

## 8. 실제 검증 및 연속 실행

기존 시험을 유지한다. Core, SQLite transaction/rollback, revision conflict, immutable reopen, populated legacy DB migration, strict TypeScript, lint/format, actual Playwright pointer/touch, production/offline build, compiled SSR/Offline actual command parity, security audit, 대량 행/관계 성능, narrow viewport/print, Excel/PDF actual files. 독립 임시 DB 사용, 사용자 DB 수정 금지. Build PASS를 Runtime PASS로 간주하지 않는다. 실패한 보호 시험 삭제/완화 금지. CI 중 취소 run은 PASS 아님.

개별 작업 완료 후 종료하지 않고 독립 개발을 연속 수행한다. 완료 소스는 기존 개발 브랜치에 commit/non-force push. 세션 종료 직전 실제 원격 HEAD, 마지막 기능 PASS HEAD, 문서 HEAD, 동일 HEAD CI, main, PR, 실패 원인, 실제 성능, 완료/미완료 범위를 대조한다. roadmap/architecture/workspaces/design system/verification 문서 갱신, PR 설명 갱신 및 Draft 유지. D19-CONTINUOUS에 전체 유효 계약/미완료 범위/연속 실행 승인/승계 루틴을 포함한 상세 착수지시서를 제공한다.

NOT GREEN.
