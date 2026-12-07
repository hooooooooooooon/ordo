# ORDO UX/UI 작업공간 설계

상태: 목표 설계, 미구현 기능을 현재 동작으로 표시하지 않는다.

## 1. 정보 구조

프로젝트 컨텍스트가 모든 업무 화면의 공통 상위다. 상단 글로벌 헤더(44~48px): ORDO, 프로젝트 선택/생성, 현재 프로젝트, 저장 상태 및 테마. 왼쪽 176~208px rail: 프로젝트 개요, 설계관리, 공정관리, 인허가, 성과품/변경관리, 출력. Library와 설정은 글로벌 영역으로 분리. 접기 가능, 선택 상태 명확. 기존 메뉴와 매핑:

| 그룹                                                                                                                                                                                                       | 작업공간                                       |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| 프로젝트                                                                                                                                                                                                   | Overview, 프로젝트 설정                        |
| 설계관리                                                                                                                                                                                                   | BoD, 공종별 Checklist, 의사결정                |
| 공정관리                                                                                                                                                                                                   | WBS, Activities, Master Schedule, CPM/Calendar |
| 인허가                                                                                                                                                                                                     | 인허가 Checklist, 절차 일정                    |
| 성과품/관리                                                                                                                                                                                                | Deliverables, 변경이력                         |
| 출력                                                                                                                                                                                                       | 보고용 Excel/PDF, JSON                         |
| 글로벌                                                                                                                                                                                                     | Library, 앱 설정                               |
| 공종별 탭/필터: 건축, 구조, 토목, 조경, 전기, 통신, 기계, 소방, 친환경, 인증, 전문 컨설팅 등 기존 groups의 ID/명칭 보존. 인허가와 설계일정은 별개 관점. 미구현 메뉴는 노출하지 않거나 명시적 planned 상태. |

## 2. 공통 화면 골격

header -> context breadcrumb/title -> 32px toolbar -> flexible content -> 24~28px status. 화면 자체가 스크롤 컨테이너가 되기보다 table/timeline이 독립 스크롤. heading은 중복 설명 문장 대신 현재 작업공간, 핵심 정보 및 1개 primary action. 필터/검색/보기/열 설정은 한 toolbar. 오류는 원인과 조치, 저장 실패 시 원본 데이터 유지. 성공 toast 남발하지 않고 상태 영역에 저장 결과/revision. 삭제 및 데이터 덮어쓰기는 명확한 확인.

## 3. Master Schedule

핵심은 보고용 출력과 실시간 편집의 분리다. 기본 좌측 고정 Activity tree 폭 240~300px, splitter로 조정. 최소 정보: WBS/Activity code 선택 표시, 업무명, 펼침/접기; 시작/종료/기간/담당 등은 Activities 표 또는 상세 패널/선택 열로 제공. 기본 타임라인 3단 헤더(연/월/주 또는 일), 실제 Gregorian calendar 사용. 주요사항/설계일정 구획, 공종 group summary 및 WBS summary 의미 구분. 동일 row model과 rowHeight(28~32px), scrollTop 동기화. 헤더/좌측 열 sticky. 오른쪽 detail pane 300~360px, 접기 가능, 필요할 때만 열기. 바 안쪽 중앙 라벨, 좌우 꺾쇠 및 3개 조작 영역(이동/start/end), 마일스톤 diamond. zoom, 날짜 기준점, 스냅, today, fit, 필터, undo/redo. Pointer capture 안정성, 스크롤 중 좌표 보정, Escape/cancel, auto-scroll, 최소 기간, 키보드 대체, 실패 rollback. 드래그 중 in-memory preview, pointerup 1회 SQLite mutation. 실제 진행률/계산 일정/기준 일정은 별도 overlay로 구현되어 있으며 독립 데이터 권위를 유지한다. CPM 위반 및 critical은 별도 표시 옵션. 선후행 연결은 같은 row coordinate authority에서 계산.

## 4. Checklist / Activities / WBS

Checklist: 공종 selector 또는 탭, section group, 검토항목, 값/단위, 담당, 상태, 근거, 연결 Activity. 검색, 적용 여부, 미검토, 담당 filter; 대량 변경 preview 및 commit. 상세 정보는 drawer/panel; 수천 행을 한꺼번에 DOM에 올리지 않는다. 완료 Checklist를 Activity 완료로 자동 전환 금지. Activities: ID, WBS, 업무명, 기간, 일정, Calendar, 상태, 진척, 담당; 기본 열 최소화, 열 사용자 설정. WBS: 계층 코드/명칭/정렬, collapse, drag reorder, 순환 및 parent 보호; 공종 group과 WBS를 혼동하지 않는다.

## 5. CPM / Calendar / Baseline

CPM은 계산/저장 날짜와 위반의 차이를 명시하고 산정 기준(달력일/근무일/기준일)을 보여준다. 재계산은 preview -> 변경 목록 -> apply(1 revision transaction), 자동 덮어쓰기 없음. Calendar 편집은 근무요일/예외/공휴일, baseline은 이름 및 snapshot, 실제 진척은 계획과 분리. 현재 WBS, Calendar, Baseline, Actual, Forecast, Target 및 제약조건 기반 CPM은 구현되어 있으며 상세 범위는 엔진 계약과 검증 기록을 따른다.

## 6. Library / 출력

Library는 표준/사용자/프로젝트 인스턴스 구분, version 및 출처, 검색/필터, explicit import/upgrade 및 conflict 표시. 표준 정의 편집과 프로젝트 수행값은 분리. 출력은 실제 계산과 독립한 report renderer; A3 가로 Excel 4주/8반주 매핑, 월 경계 보존 및 왜곡 표시, PDF page break. 현재 원본 JSON 및 저장 Revision 기반 계획 일정표의 독립 브라우저 인쇄를 구현했다. D15에서 실제 OOXML Excel Bake를 연결했다. D16에서 별도 그래픽 간트 보고서 및 브라우저 PDF 증인을 추가했다. 전용 PDF 엔진은 미구현.

## 7. 상태 및 성능

SQLite snapshot과 revision이 저장 권위. route loader/API는 요청 경계; React local state는 선택/필터/패널/preview 등. 서버 데이터 복제 store를 만들지 않는다. TanStack Table은 복잡한 컬럼/정렬/필터가 필요한 표부터 적용; TanStack Virtual은 실제 행 수/성능 확인 후 도입, Gantt row virtualization은 좌측/우측 단일 row model로 함께 도입. 일반 상태 변경이 SVG 전체를 재생성하거나 drag capture를 끊으면 안 된다. 저장 중 조작 보호, 다른 프로젝트 전환 시 history/selection reset. Offline은 인터넷 없는 runtime이며 build 산출물을 로컬 제공.

## D12 구현 경계

상세 패널은 선택과 편집 draft를 보존하면서 접고 펼칠 수 있다. 좁은 화면에서는 타임라인 위 overlay로 전환하여 기본 조작 폭을 유지한다. 드래그 중 가장자리 자동 스크롤과 고정 헤더/업무명 동기화를 구현했다. WBS의 접기/펼치기는 저장 일정과 독립하며 부모 변경은 새 형제 그룹의 마지막 순서로 배치한다. Planned 적용 이력은 현재 일정과 별개로 과거 변경 전후 날짜를 표시하며 정확한 Revision에서만 명시적 역적용을 제공한다. 500행 초기 측정은 가상화 결정의 기초 자료이며 대량 관계선, 다단계 WBS, 인쇄 및 실제 대상 기기 확인은 남아 있다.

## D13–D14 구현 경계

WBS Workspace와 Master Schedule의 WBS Activity 순서는 공통 모델을 소비한다. WBS 그룹 내 직접 Drag Reorder는 별도 대상 지정 명령을 호출하며 공종 순서를 바꾸지 않는다. 그룹 경계 및 Revision 보호를 유지한다. 업무명, Activity Code, 작은 Bar/Milestone 조작 영역, 키보드 포커스 복원을 구현했으며 반복 터치/수직 Auto-scroll과 실제 협폭 PC 검증은 남아 있다.

Forecast 및 Planned 감사 기록은 현재 일정과 독립된 원본 날짜와 역적용 날짜를 조회한다. 손상된 기록은 표시 및 적용 권위에서 제외한다. 정확한 현재 Revision 이외에는 역적용을 허용하지 않는다.

출력 작업공간은 저장 Snapshot의 프로젝트 이름, Revision, Data Date, WBS/Activity Code, 공종 및 계획 기간을 읽기 전용 모델로 제공한다. 적용 및 출력 제외 Activity는 생략한다. 계획 종료일은 배타적 경계로 표시한다. A3 가로 인쇄는 편집 UI와 분리하고 반복 헤더 및 행 분할 방지를 적용한다. 다중 페이지 Chromium PDF 증인은 확보했다. Excel Bake의 실제 OOXML, 그래픽 간트, 독립 PDF renderer, 사용자가 선택할 보고 형식 및 실제 페이지 내용 검증은 후속 범위다.

## D15 구현 경계

WBS 재정렬은 수직 Auto-scroll 중 고정 헤더 뒤와 작업공간 외부를 대상에서 제외하고 현재 행 모델을 직접 조회한다. 저장 중 키보드 조작 제한은 유지한다. Forecast 이력은 적용 당시 Activity 명칭과 날짜를 보존하며 기존 기록은 Forecast 저장 시점 명칭임을 명시한다.

Excel 출력은 Master Schedule과 Schedule Register 두 시트로 분리한다. Master Schedule은 업무명, 코드, 공종, WBS 및 월 4주/8칸 압축 간트, 실제 날짜 범위 헤더, 병합 셀, Milestone, 인쇄 설정을 사용한다. 정확한 착수/종료 경계와 달력일 기간은 별도 Register에 유지한다. 셀 간트는 날짜와 겹치는 칸을 표시하는 방식이며 그래픽 간트의 정밀한 도형 좌표는 후속 범위다. 사용자 PC의 실제 Excel 인쇄 및 페이지 가독성은 미검증이다.

## D16 구현 경계

출력 작업공간에서 계획 일정표와 그래픽 간트를 선택한다. 그래픽 간트는 A3 가로 페이지마다 월/명목 주/반주 및 행 헤더를 다시 그리며 실제 날짜 좌표와 페이지 경계를 사용한다. 저장된 Baseline/Forecast를 선택하고 Actual을 독립적으로 표시하며 계획 행 목록은 유지한다. 비교 일정이 기간 밖에 있으면 보고 기간을 확장한다. 초기 선택은 계획만 표시하며 출력 옵션 변경과 인쇄는 프로젝트 저장 명령을 호출하지 않는다. 브라우저 PDF는 독립 전용 PDF 파일 엔진으로 간주하지 않는다. 페이지 설정, 선택 정보 표시, 긴 업무명/출처, 도형 Excel, 대상 프로그램/PC의 실제 인쇄 확인은 후속 범위다.

실제 Chromium lost pointer capture와 touch cancel 및 Milestone 이동 시험을 추가했다. 저장 보호, 독립 WBS rank, 포커스와 공종 정렬 계약을 유지한다. 대량 반복 조작 및 좁은 화면 실측은 계속한다.

## D17 구현 경계

그래픽 간트에서 기간 3/6개월 및 페이지 행 수 12/24행을 선택한다. 기본값은 6개월/24행이며 출력 상태는 프로젝트 저장값이 아니다. Data Date, 저장 Forecast 정책 및 비교 구간 연속 표시를 추가한다. 개별 기능 검증 상태는 D17 검증 기록 참조. 긴 업무명 전체 인쇄와 표시 항목 선택, 전용 PDF/Excel 도형, 실제 PC 인쇄는 남아 있다. Master Schedule의 작은 Bar 실제 터치 이동 및 양단 Resize, 다른 WBS/외부 drop 차단, preview 재사용과 포커스 제외를 유지한다.

## D18 — implemented project setup flows

New/empty schedule: Master Schedule or WBS → 표준 공정 생성 → basic v1/detail v2, anchor, optional review, and v2 cooling/certification/calendar/duration options → count/CPM preview → explicit Apply. After generating, Master Schedule shows WBS hierarchy, relationship lines and CPM critical tasks. This is a first opt-in setup, not existing schedule replacement. Existing project: 공종별 체크리스트 or Library → DC 체크리스트 프로필 적용 → choose conditions → existing/missing counts by discipline → add missing rows. Library also supports explicit filtered multi-selection and one-transaction application. No existing schedule, values, links, status, or legal applicability change. Standalone checklist profile and later empty-schedule generation reuse matching checklist IDs. BoD/deliverable integration, expanded detailed profiles and conflict-aware existing-schedule merge remain D19+ work.

## D20 — BoD and existing schedule review

BoD workspace: BoD 정의 선택 opens exact-version standard/local definition selection, legacy target selection, preview and explicit apply. The row displays its bound definition and version. Local definition creation/revision is separate from actual project values. BoD 연결 관리 selects actual same-project Checklist, Activity, Decision and Deliverable rows; existing links show relation version evidence and can be explicitly removed. No link implies progress or approval.

WBS keeps standard creation disabled on existing schedules and offers 기존 일정 표준 비교 separately. The dialog shows reference CPM plus exact-code structural match/missing/review counts and detail. Apply is disabled; no stored schedule or controls change. This is not a full merge preview or authorization to merge.
