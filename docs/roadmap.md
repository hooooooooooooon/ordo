# ORDO 개발 로드맵

기준: 2026-12-07, D20-CONTINUOUS. [D20 검증 및 D21 착수지시서](verification/2026-12-07-d20-continuous.md). [D18 검증 및 D19 착수지시서](verification/2026-12-07-d18-continuous.md). [D17 검증 및 D18 착수지시서](verification/2026-12-05-d17-continuous.md). [D15 검증 기록](verification/2026-12-04-d15-continuous.md), [D16 검증 및 D17 착수지시서](verification/2026-12-05-d16-continuous.md). 제품 전체 판정은 NOT GREEN.

## 구현된 기반

React 작업공간, Tailwind v4, shadcn-pattern/Radix primitives, Lucide, 로컬 SQLite/Drizzle, Library 버전 관리, 명시적 프로젝트 적용, Revision 보호, SVG 간트 및 compiled offline entry를 유지한다. D05에서 Resizable/Separator, 업무명 폭 조절, 상세 폭 조절, Escape 취소 및 스크롤 좌표 보정, WBS 계층과 Activity Code, Calendar 및 근무일 CPM, 명시적 일정 적용과 Undo, API client 분리, Prettier/ESLint를 추가했다.

## P0 — UI foundation

실제 소비처가 있는 Tooltip, DropdownMenu, Tabs, Popover 등 공통 구성요소를 선별 구현한다. Native 입력은 밀도와 키보드 접근성을 기준으로 유지 여부를 판단한다. 범용 CSS와 utility 충돌 및 색상 대비, Compact 규격, 아이콘, focus, narrow viewport 검증을 완료한다. 사용되지 않는 추상화를 추가하지 않는다.

## P1 — Code normalization

Lint와 format 검증을 유지한다. Workspace Controller를 기능별로 분리하고 API client 및 저장 경계를 유지한다. 타입 권위와 Legacy 사용처를 검토해 실제 미사용 코드만 삭제한다. 문서와 과거 검증 기록은 구분하며 SQL migration과 표준 Library 원본은 보존한다.

## P2 — Master Schedule

고정 헤더/업무명 영역, 폭 조절, 공종/WBS 그룹 및 접기, 바 이동과 Resize, 관계선과 주공정을 유지한다. D07에서 Baseline·Actual·Data Date 및 선택형 잔여 Forecast 표시를 추가했다. D10에서 저장 Forecast 선택과 별도 저장 Data Date 표시를 구현했다. D12에서 상세 패널 접기와 미저장 draft 보존, 좁은 화면 overlay, pointer capture 기반 Auto-scroll, Escape 및 실제 저장을 검증했다. 500행 SVG 실측을 확보했다. D13에서 Activity Code, 작은 Bar/Milestone의 분리 Hit Area, 포커스 복원을 추가했다. D14에서 WBS 직접 재정렬과 1,000행/1,960관계 비교 표시 시험을 완료했다. D15에서 WBS 수직 Auto-scroll, 고정 헤더/외부 대상 차단 및 직접 행 인덱스 탐색을 구현했다. 반복 Drag/Resize, 터치, 대상 PC 및 좁은 화면, 보고용 간트와 성능 원인 분석 후 가상화 여부를 판단한다.

## P3 — WBS

저장 및 계층 관리, Activity 분류 및 고유 코드, 요약과 간트 그룹 전환을 구현했다. D10에서 WBS 행 및 간트 그룹 직접 생성, 상세 분류 편집, 원자적 생성과 Undo/Redo 분류 보존을 구현했다. D11에서 그룹 드래그 생성과 상세 재배정의 브라우저 증인을 확보하고 형제 순서 이동 명령 및 하위 노드 선택 방지를 추가했다. D12에서 형제 이동/경계 제한/재개방, 부모 변경 및 하위 노드 제외, WBS 계층 접기와 펼치기의 브라우저 증인을 확보했다. D13에서 Activity의 WBS 내 독립 정렬 권위(0012), 기존 파일 재개방 및 Workspace 공통 순서를 구현했다. D14에서 간트 직접 대상 이동, 단일 Revision/Transaction, 공종 순서 보존 및 교차 Workspace 시험을 완료했다. 계층 이동 편의, 대량 트리 성능 및 반복 재정렬 검증이 남아 있다. 공종과 WBS를 합치지 않는다.

## P4 — Calendar and project controls

프로젝트/Activity Calendar, 예외일, 근무일 기간/Lag/CPM/Float, 일정 미리보기 및 적용을 구현했다. D06에서 Data Date·Actual Progress·복수 Baseline 저장 명령과 별도 권위를 추가했다. D07에서 실제 진행 및 Baseline UI, Retained Logic 기반 독립 Statused CPM, 관계 위반 진단, 잔여기간·Float, 읽기 전용 Forecast 작업공간 및 간트 비교를 구현했다. D08에서 Constraint 8종의 저장 및 편집, Planned/Statused CPM 경계 및 ALAP 배치, Negative Float와 진단을 연결했다. D09에서 별도 Forecast Revision 및 Application 저장, 입력 변경 감지, 재개방과 명시적 Apply를 구현했다. D10에서 저장 Forecast 비교, 명시적 즉시 역적용 및 불변 감사 기록, 저장 결과 검증, Actual/Forecast의 Baseline 달력일 편차를 구현했다. D11에서 독립 목표 종료일 및 목표 기준 Float, 버전 분리 Forecast, 선후행 경계와 제약조건 진단, Frozen Calendar 근무일 기간/편차, 제약조건 기반 Planned Apply의 별도 트랜잭션과 UI를 구현했다. D12에서 Planned 불변 이력 조회 및 별도 exact-head 역적용(0011), 복수 달력/예외/Lag/제약/목표 종료일 조합 검증, 컴파일된 SSR/offline의 동일 파일 DB 및 Planned 명령 동등성을 확인했다. D13에서 복합 Statused CPM과 Gregorian 경계, Planned 역적용 Reader를 추가했다. D14에서 Forecast Application/Reversal Reader, 복합 파일 DB v1/v2 재개방, Planned/Forecast 교차 충돌, 0010/0011부터 0012 Migration을 검증했다. D15에서 적용 가능한 복합 v2 Forecast의 적용/역적용, 실패 Rollback, 재개방 및 적용 시점 명칭의 별도 불변 증거와 조회를 검증했다. 지연 역적용 충돌 정책(승인 전 차단), Legacy 감사 기록 포함 Migration, 전체 명령/출력 런타임 동등성 및 실제 네트워크 검증은 남아 있다. 저장 일정 자동 변경 금지. [엔진 계약](architecture/schedule-engine.md)을 따른다.

## Integration and later scope

실제 로컬 Windows/WSL, Chrome/Edge, 1920/1440/1280/1024, 라이트/다크/인쇄, 키보드 및 대비, 파일 DB 재개방, production/offline 동등성, npm audit 및 build를 검증한다.

D14에서 저장 Revision 기반 계획 일정표 보고 모델, 출력 대상 필터, A3 가로 별도 인쇄와 다중 페이지 Chromium PDF 증인을 추가했다. D15에서 실제 OOXML Excel Bake를 연결하고 독립 판독기로 파일 개방을 확인했다. 월 4주/8반주 표현은 실제 날짜를 보존하는 압축 매핑이며 정확한 날짜는 Register에 남긴다. 기존 후속 범위 유지: 상세 공종 지식 및 Library, Checklist/BoD/인허가/성과품/의사결정 및 변경관리, Excel 데스크톱 실측과 출력 디자인 개선, 보고용 그래픽 간트 및 전용 PDF, 로컬 실행 및 백업/복구.

## D16 increment

저장 계획의 실제 날짜 좌표 기반 A3 그래픽 간트 및 기간/행 페이지 분할, 명시적 저장 Baseline/Actual/Forecast 비교와 출처 표시를 구현했다. 브라우저 실제 PDF 생성 및 저장 불변성 검증을 통과했다. 전용 PDF 엔진과 도형 Excel, 사용자 선택형 정보 표시 및 실제 PC 인쇄 검증은 미완료다. Forecast frozen input 참조 검증과 Forecast→Planned 방향 교차 적용 보호를 보강했다. 실제 lost pointer capture 및 Chromium touch cancel/milestone 이동 증인을 확보했다. 반복 대량 조작, 교차 그룹/외부 드롭 확대, Legacy 감사 데이터 포함 migration, 정책별 호환성, 런타임 동등성 확대 및 기존 전체 제품 통합 범위를 유지한다.

## D17 increment

그래픽 보고서 기간 3/6개월 및 행 12/24행 설정, Data Date, 비교 continuation/저장 Forecast policy 표시를 추가한다. 공통 HTTP envelope/UTF-8 byte limit과 실제 compiled runtime v2 Forecast 경쟁/역적용을 검증했다. 명시적 policy dispatch 및 frozen 관계 진단 참조 검증, 동일 Snap preview 재사용과 실제 작은 Bar touch move/resize 및 WBS cross-group/outside drop 증인을 추가했다. 세부 기능별 CI 상태는 D17 검증 기록을 따른다. 정책별 kernel 동결, populated legacy audit migration, 전체 runtime/output parity, 반복 dense 조작, 공통 UI와 전체 제품 통합, 전용 PDF/DrawingML Excel/실제 PC 인쇄는 미완료다.

## Handoff

현재 원격 HEAD, 실제 변경, 실행 증거, 미완료 범위, 다음 구체적 작업과 수용 기준을 매 세션 기록한다. 세션 한도 직전 완료 소스를 커밋하고 non-force push한 후 다음 착수지시서를 제공한다. 추가 착수 승인을 요구하지 않는다.

## D18 priority — standard schedule generation

DC new-build profile v1 is the first explicit, versioned schedule template. Preview uses the existing CPM engine and selected project calendar. Confirmed import is limited to a schedule with no existing WBS, Activities or historical schedule records; it creates WBS, activities, FS relationships and linked profile checklists in one revision-checked transaction. Durations are planning assumptions, not statutory periods. Profile definitions are opt-in rather than silently added to every project. Scope: optional building review; no automatic legal applicability, no forced baseline, no overwrite. Next: extend knowledge, variants, editable durations and relationship types, conflict-aware application, BoD/deliverable linkage, and full product workflows. Preserve D17 pending verification.

DC-NEW v2 adds selectable cooling (air/liquid/undecided), optional certification, additional detailed technical and coordination tasks, FS/SS/FF relations, explicitly created weekday calendar when no calendar exists, and PM working-duration overrides before applying. v1 remains selectable with its original task/checklist definitions. New v2 definitions extend, not replace, DCN1 definitions. No cooling or certification choice is a legal or final engineering decision.

Existing projects can now explicitly import selected standard or user Library definitions in one revision-checked batch, with project/profile/condition filtering, no automatic applicability decisions and no changes to existing schedules or values. Empty Master Schedule exposes standard schedule generation directly and shows WBS grouping, CPM critical activities and relationship lines after applying. Keep manual creation available.

- D18: 기존 프로젝트도 DC 체크리스트 프로필 조건을 선택해 미적용 항목만 일괄 추가. 일정·링크·기존 정의·수행값 변경 없음. 동일 조건으로 표준 공정을 이후 생성하면 기존 체크리스트 ID를 재사용한다.

## D19 priority — domain knowledge and integrated project setup

Prioritize meaningful design-phase/work-package knowledge, conditional schedule profiles and explicit checklist/BoD/deliverable/permit links. Expand by discipline and project type with versioned definitions, content QA, actual applicability review and source traceability. Preserve D18's v1/v2 behavior and do not silently change existing project values or saved schedule. Define conflict-aware existing-schedule mapping/merge before implementation; no guessed relationships or overwrites. Continue all D17 unfinished controls/audit/output/UI/local acceptance scope. Numeric target counts are planning goals, not completion criteria. See D19 handoff for implementation and verification.

## D19 increment — source-driven knowledge

37 opt-in DC-BOD review definitions bring the standard Library to 356 definitions. The D01 66-item default and DC-NEW v1/v2 network and version contracts remain unchanged. Explicit Library filter and selected version application preserve project BoD values and schedules. A read-only local source preflight validates source row coverage, merged anchors and candidate Library versions; no user DB import. Source-specific values and mappings remain in the separate private package. See [knowledge contract](knowledge/README.md) and [D19 verification and D20 handoff](verification/2026-12-07-d19-continuous.md). Priority next: independent versioned BoD definition/instance authority, safe confirmed source application, integrated checklist/BoD/deliverable/Activity/decision/permit, expanded profile and actual CPM network, existing schedule merge safety. All earlier project controls, UI, output and verification scope remains active. Product NOT GREEN.

## D20 increment — BoD authority and schedule reference review

Independent BoD catalog: 11 generic v1 definitions, immutable exact-version ledger, explicit revision-bound preview/apply and legacy binding, typed value and unit validation, separate local user/organization version creation. Standard checklist Library remains 356 definitions. BoD links connect actual same-project Checklist, Activity, Decision and Deliverable IDs with version witnesses and explicit unlink-before-delete, and are remapped on duplication. Links do not change schedule, progress or approval. Organization scope is a local classification, not a shared tenant or authorization boundary.

WBS existing-schedule reference review compares exact WBS and Activity codes, structure and relationship kind/Lag against a separately calculated template reference CPM. It never applies or rewrites existing plans. The existing creation guard remains. Source package import, version upgrades of bound instances, independent Permit, backlink/impact workflows, broader conditional knowledge and networks, full merge plan/conflicts and protected apply remain pending. See D20 evidence. All D01–D19 unfinished controls, UI and output acceptance remains required.
