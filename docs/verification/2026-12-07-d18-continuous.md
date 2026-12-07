# ORDO — D18 검증 기록 및 D19-CONTINUOUS 착수지시서

2026-12-07 KST. Product NOT GREEN. 유일한 개발 쓰기 대상 work/d01-import. main 병합, force push, 운영 배포, 사용자 DB 초기화 없음.

## 1. 원격 인수 및 증거

- 인수 D17 기능 HEAD 8c2cba65e1a076e859d2cc0d5ff65164e8b2bd9a07769e8aed540f3e3aaa063b, CI 47465991173 전체 PASS. D17 문서 HEAD 103dccb6313f6d8f51ab8029b81a38ce5b8800f357304d9382586ef0912a0af9, CI 47466238598 전체 PASS.
- D18 1차 v1: b85f1a31f4e165649a5447f9ff4c913ed9dd780534fa2ed935d1f57b2da695f2, [CI 47732899644](https://github.com/hooooooooooooon/ordo/actions/runs/47732899644) core/browser/security 전체 PASS.
- D18 2차 v2: cd1530a301a481a9da104d2699927f3472ea4f66746df785d1ba947af848ad67, [CI 47733594112](https://github.com/hooooooooooooon/ordo/actions/runs/47733594112) 전체 PASS.
- D18 3차 Master Schedule/Library: 54117c6b308821d6272f2b7464f9e8cc291f762cbb8e612850d99ba59ab9944f, [CI 47734231672](https://github.com/hooooooooooooon/ordo/actions/runs/47734231672) Native 75/75, Chromium 32/32, compiled runtime 1/1, 전체 PASS.
- D18 4차 최종 기능 HEAD 31eaad0ef7d0e61e1bb1c013c9630d2541206aa495bce4301fd831b847e69da1, [CI 47735012027](https://github.com/hooooooooooooon/ordo/actions/runs/47735012027) Native 76/76, Chromium 33/33, compiled SSR/Offline 1/1, format/lint/typecheck/build/offline/security 전체 PASS. Core job 146352986790, browser 146352986625, security 146352986856.
- 기능 완료 시 PR #1 open/draft, 295 commits / 253 changed files. main 63006b98ffc29b09d8d2cc88023317563f5e3aadf1c650cdead781f6cfc2c0b4. 이 문서 commit의 자체 SHA/CI는 최종 보고 및 PR에서 별도 조회한다.

## 2. 구현 범위와 결정

사용자 확인 사항: 기존 체크리스트 66개와 수기 WBS만으로는 실제 설계 PM 생산성 부족. 자동 CP를 위한 표준 WBS/Activity/선후행/기간/체크리스트 생성, 실무형 Library를 우선한다. 단순 수치 확대가 아니라 설계 업무 정의와 작업 간 관계를 정규화한다.

- 기존 D01 일반 체크리스트 66개 보존. DC-NEW v1은 표준 WBS 16, Activity 41(심의 포함), FS 64, 신규 DC 체크리스트 정의 115개. v2는 추가 WBS 패키지 6, 조건부 Activity 정의 34, 신규 체크리스트 정의 138. 전체 Library 정의 319개. 공랭/심의 제외/선택 인증 제외 v2: 69 Activity, DC 체크리스트 229, 프로젝트 총 295. 액체냉각/심의/선택 인증 포함 v2: 73 Activity, 최대 WBS 22, DC 체크리스트 245, 프로젝트 총 311. 모든 정의를 모든 프로젝트에 강제 복제하지 않는다.
- D01, v1, v2 정의를 독립 보존. 순수 task selection 및 deterministic checklist keys, 기존 working-day CPM 엔진 사용. v2는 air/liquid/undecided, 건축심의, 선택 인증, FS/SS/FF 및 lag, 업무별 1~365 근무일 기간 조정. Milestone 0일 고정. 기존 Calendar가 없을 때만 명시적 주5일 기본 Calendar 생성. 공휴일 및 법정 심의/인허가 기간 자동 판단 아님. 기간은 PM 검토 전 표준 가정.
- 빈 일정에서만 full schedule template 적용. Revision/confirmed 확인, 원본 WBS/일정/진행/기준선/관련 이력 보호. WBS/Activity/Control/Dependency/Calendar/Checklist/Link 원자적 저장, template history. 기존 checklist ID/정의/수행값 재사용, Baseline/Actual 자동 확정 금지. 반복 적용 차단. SQLite dependency insert 강제 실패 fixture로 전체 Rollback 검증. 
- WBS와 Master Schedule의 직접 진입, 기존 Project Overview CTA. 적용 직후 또는 생성 후 처음 방문 시 WBS 그룹, 관계선, CP 표시. 실제 Browser에서 critical SVG stroke 확인. CP는 계산 결과이며 사전 고정하지 않는다.
- Library 조건/공종/출처/검색 필터와 현재 필터 내 명시적 다중 선택. 선택된 정확한 정의 버전 단일 transaction, 중복/기존 키/없는 버전/stale revision 차단, 기존 체크리스트/일정/링크 불변.
- 공종별 체크리스트 및 Library의 DC 체크리스트 프로필 적용은 동일 versioned selection 사용. 기존 프로젝트 가능, 대상/기존/신규 개수 및 신규 공종별 집계, 확인 후 미적용 정의만 추가, history. 조건 변경 시 기존 항목 삭제/비적용 전환 없음, 반복 no-op 적용 거부, 잘못된 조건 거부. 기존 일정·WBS·관계·연결 보존. 체크리스트 선적용 후 빈 일정에 같은 프로필로 full generation 시 ID와 수행값 유지 및 정확한 245개 연결.
- 실제 compiled SSR→Offline→SSR: Library batch, profile apply, concurrent full template same Revision 200/409 및 reopen snapshot 동일. D17 기존 Forecast/Planned 및 network 증인 유지. 새 SQL migration 및 의존성 추가 없음.
- 아직 신축 외 프로필, 냉각 혼합/수랭 세분화, 규모 기반 기간 추정, 기존 일정 merge, 상세 지식 근거/품질 검수, BoD/성과품 등 연결은 미완료. 기존 프로젝트에는 체크리스트만 추가 가능하며 일정 자동 병합은 불가. v1/v2를 설계 실무 최종 표준 또는 법규 확정으로 간주하지 않는다.

## 3. 실패 및 수정 기록

- 47732466048 format 실패, 47732583842 strict typecheck 실패(AppShell action, profile input narrowing, Dependency kind); 수정 후 47732718356 format 실패, browser 성공. formatter 결과 반영한 47732899644 전체 PASS.
- 47733508688 format 실패, 47733594112 전체 PASS.
- 47734097917 format 실패, browser 성공. 실제 formatter diff 반영 후 47734231672 전체 PASS.
- 47734925183 format 실패, formatter diff 적용 후 47735012027 전체 PASS. 실패/취소/미실행은 PASS로 세지 않는다.
- 현재 GitHub connector를 통한 원격 개발 및 실제 GitHub Actions 검증. 직접 사용자 Windows PC, Excel desktop/인쇄, 실제 프로젝트 데이터 및 법규 전문 검증은 미실시. D17 로컬 clone DNS/Node24 환경 제약도 유지한다.

## 4. 성능 관측

3차: 500행 8,248 SVG, mount 121 ms, move 103 ms. 1,000행/1,960관계 19,088 SVG, mount 253 ms, comparison 673 ms, collapse/expand 194 ms, save 98 ms.
최종 4차: 500행 8,248 SVG, mount 185 ms, move 149 ms. 1,000행/1,960관계 19,088 SVG, mount 360 ms, comparison 953 ms, collapse/expand 255 ms, save 160 ms. Chromium 33 passed (34.7s).
CI 간 편차만으로 개선 또는 회귀 원인을 단정하지 않는다. 사용자 장비/반복 실측, dense gestures, 근거 기반 렌더링 최적화는 후속.

---

# ORDO — D19-CONTINUOUS

Design Knowledge Expansion · Versioned Project Profile · Automatic CPM Network · Integrated Design PM

## 0. 최상위 오너 계약

D01~D18 모든 유효 계약과 AGENTS.md, design system/workspaces, frontend, schedule-engine 및 미완료 개발 범위를 승계한다. 별도 착수 승인 없이 실제 설계/구현/시험/commit/non-force push/CI/증분 보고를 현재 세션에서 가능한 한 연속 수행한다. 개별 증분 PASS로 작업 종료 금지. CI 실행 중 독립 설계 계속. 일반 기술 문제 자체 해결, 불필요한 사용자 터미널 요청 금지. main 병합, force push, 운영 배포, 사용자 DB 초기화 금지. ORDO는 ALPS와 독립 저장소다. 사용자 데이터/회사 기밀/프로젝트 고유 데이터는 표준 Library에 넣지 않는다.

## 1. 원격 인수

저장소 hooooooooooooon/ordo, 유일한 개발 쓰기 대상 work/d01-import. main 및 D18 마지막 기능 HEAD/CI는 위 기록. 문서 HEAD/CI와 PR #1 open/draft를 실제 조회하고 비교한다. 미확정 또는 실패 CI 우선 원인 수정. D17 전체 지시서(2026-12-05-d17-continuous.md), D18 검증 기록, AGENTS.md, roadmap, architecture/frontend, architecture/schedule-engine, design/design-system, design/workspaces, library/README, D12~D17 검증 기록을 인수한다. 기능 증거와 문서 증거 혼용 금지. 문서 인수나 계획 작성만으로 종료 금지.

## 2. P0 — 설계 지식 Library의 실질적 확대

현재 319개(일반 66, v1 115, v2 138)에서 실무형 800~1,500개를 장기 목표로 하되 수치 채우기/중복/문장 쪼개기 금지. 먼저 공종·단계·Work Package·분야 간 interface·승인/산출물·적용 조건을 명확히 한다. DC 기획/개념/기본/인허가/실시/입찰·시공지원/준공 등 계약 범위 선택, 건축/구조/토목/전기/통신/기계/소방/조경/친환경·인증/컨설팅(해석·시험·모니터링)/BIM/비용·PM·대관. 분야별 누락과 중복을 내용 QA하고 신규 정의가 실제 설계 판단·검토·증거를 요구하도록 작성한다. Checklist, BoD, Activity, Deliverable, Decision/Change, Permit의 서로 다른 권위를 유지한다. 정의의 기준·적용 조건·검토 지침·산출 근거·명시적 연결 규칙을 설계한다. 법규/표준 관련 출처는 실제 확인 가능한 근거 및 버전으로, 미확인 법정 적용과 소요일수는 추정/검토 필요 표시. 사용자 정의와 회사별 표준 Import/버전/충돌 정책 보존. D01 및 기존 v1/v2 키/정의/동작을 묵시적 변경하지 않는다. 신규 버전/ID 및 증거로 확장한다.

## 3. P1 — 프로젝트 특성에 따른 표준 공정 네트워크

현 v1/v2의 독립 선택 및 실제 CPM 증인을 보존한다. WBS L3/L4 및 공종 Work Package, Activity Code/단계/공종/마일스톤/표준 기간/선후행/lag를 구체화한다. 장기 목표 WBS 80~150, Activity 200~400, 관계 400~800(적용 조건별 유효 개수 구분, 숫자 자체 완료 아님). 새 프로필 설계: 신축/증축/기존시설 전환, 사업/계약 단계 범위, 수전/IT 용량·랙 밀도·동수/홀/층·냉각(공랭/수랭/D2C/혼합)·이중화·대관/심의/인증 조건을 분리. 현재 v2의 공랭/액체/미정·선택 심의/인증 이상의 조건은 아직 구현되지 않았다. 기간은 독립적인 추정 기준 및 범위/PM override; 근무일·프로젝트 기본/Activity Calendar 및 예외일 존중, 법정 기간으로 위장 금지. 분기 선택 시 고아/중복/순환/존재하지 않는 선후행, 잘못된 기간, 선택 제외 관계 및 parallel overlap를 검증. FS/SS/FF/SF는 실제 필요할 때만 사용. 목표일/Negative Float 및 병렬 CP 계산, 경로 설명, 관계/기간 수정 후 재계산 증인. CP를 고정 리스트로 표시하지 않는다. 공정/Checklist 미리보기에서 변경량·버전·조건·가정 및 검토 필요 표시. 적용은 명시적이고 원자적이어야 한다.

기존 일정에 대한 합성/병합은 D18에서 차단되어 있다. 별도 preview/매핑/충돌 계약을 먼저 설계: project UUID/표준 stable key/Activity Code·WBS 구조와 실제 수기 수정, actual/baseline/history, 진행/기준선 영향을 분리. 자동 추측으로 이름만 일치하는 항목 연결 금지. 사용자가 확인한 매핑과 새 항목/연결/충돌 목록만 적용, 기존 상태 보호 및 rollback/revision race 검증. 조건 변경은 기존 항목을 묵시적으로 삭제/비적용/덮어쓰지 않는다. 병합 안전 계약이 완료되기 전에는 기존 차단 유지.

## 4. P2 — 통합 설계관리

표준 Profile과 Checklist·BoD·인허가·성과품·의사결정/변경관리의 실제 Workspace를 연결한다. 표준 정의/사용자 정의/프로젝트 수행값을 분리한다. Checklist–Activity 다대다, 계획/기준일/검토 필요/실제 상태·진행률 구분, 체크리스트 완료가 Activity Progress 자동 확정으로 이어지지 않음. BoD 승인/변경 영향 및 산출물 제출/검토/승인, 대관 신청/보완/수리 등 별도 책임과 근거. 기존 값을 보호하면서 명시적 링크 또는 생성 preview/apply, 정확한 버전 및 ID의 재개방, 감사 및 타 프로젝트 충돌을 실제 시험한다. 프로필 조건 선택과 적용 이력/미적용 및 버전 차이를 사용자 화면에서 명확히 한다. 데이터 확장에 따른 Library/Checklist 렌더/검색/필터/일괄 적용 성능 및 좁은 화면/접근성도 검증한다.

## 5. P3 — D17 미완료 Project Controls/Audit 승계

D17의 복합 v2 Forecast, 실제/기준선/frozen 원본, rollback/reopen, 양방향 cross-apply와 exact-head reversal 보호를 유지한다. 서로 다른 명령 간 stale Revision/동시 충돌, 다른 프로젝트/관계없는 ID, populated audit legacy 0010/0011/0012 migration 및 재개방을 추가 검증한다. 공유 UTF-8 2MB API 제한은 시간/자원 제한과 별개, stream timeout/rate/resource 검증 및 compiled SSR/Offline 전체 명령/출력 parity 확대. 독립 frozen policy kernel/버전 호환 fixture 설계 및 구현, 과거 Reader는 현재 엔진으로 재해석하지 않는다. 지연 역적용은 독립 충돌 정책 및 검증, 오너 승인 전 금지. Planned/Forecast Application/Reversal Reader 각각 원본 정책/Activity 이름·ID·날짜·Revision·프로젝트 출처를 불변 보존, 누락/중복/변조/다른 프로젝트/관계없는 ID 보호. Legacy 명칭 추정 금지. 실제 UI의 상세 감사·불가 사유 진단 확대. Undo/Redo와 감사 역적용 권위 혼용 금지.

## 6. P4 — Master Schedule 및 UI foundation

D17의 compact touch hit region, snapped preview 재사용, cross-group/outside drop 차단, focus/capture/cancel/autoscroll, 1,000행/1,960관계 기존 증인을 유지한다. 반복 drag/resize/reorder와 focus/selection/Undo/Redo/pending mutation, WBS 순서/공종 독립성 및 단일 Transaction, 좁은 viewport/Windows Chrome·Edge 실제 시험. 사용자 중심 업무명/코드/관계·CP, 비교 계층, 상태 및 날짜 권위. SVG 생성/전체 rebuild/비교 layer·DOM 비용의 반복 실측 근거 확보 후 최적화. 기능 축소/근거 없는 가상화 금지. Tailwind v4/React/Radix/shadcn pattern/Lucide 유지. 실제 소비처 기반 Button/Icon Button/Input/Select/Checkbox/Tooltip/DropdownMenu/Tabs/Popover/Dialog/Resizable/Separator/DataTable/status 및 토큰·밀도·대비·키보드. 미사용 추상화/무조건 native 교체 금지. controller/API/storage 경계 정규화 및 migration/표준 정의/과거 기록 보존.

## 7. P5 — 보고용 그래픽 출력 및 로컬 제품 완성

D17의 저장 계획 기반 A3 그래픽 모델, 3/6개월 및 12/24행(초기 6개월/24행, 2,000페이지 제한), Data Date, 비교 출처/Forecast policy 및 continuation 유지. 실제 다기간 인쇄와 독립 판독, 정보 표시 선택, 긴 명칭/범례 잘림, 반주/월 경계 가독성 및 비교 기간 정확성. 브라우저 print와 별도의 dedicated vector PDF 엔진, 한글 font embedding/license, 오프라인, 페이지/좌표/문자/glyph 독립 실제 PDF 판독. 동일 보고 좌표 기반 Excel DrawingML 도형/anchor/OOXML ZIP·relationship 독립 판독; 기존 cell workbook 두 시트 및 정확한 date Register 보존. 데스크톱 Excel 개방/인쇄/복구 경고 실제 검증. 실행 불가한 환경에서는 미검증 명시, 독립 파일 검증 진행. 모든 출력은 저장 불변. 실제 Windows 로컬 실행/백업·복구 및 라이트/다크/인쇄, 1920/1440/1280/1024 테스트. 전체 제품 통합을 엔진 이유로 연기하지 않는다.

## 8. 실제 실행 및 다음 세션 인수

Native SQLite rollback/revision/stale/reopen, compiled SSR/Offline network parity, Browser actual UI/gesture 및 실측, build/offline, strict typecheck/lint/format/security, 실제 Excel/PDF 파일 검증. 독립 임시 DB만 사용, 기존 테스트 삭제/완화 금지. Build 성공과 실제 runtime 성공 구분. CI 중 취소 run PASS 아님. 일반 기술·설계·시험 문제는 스스로 해결하며 별도 승인 없이 증분 연속 개발한다. 세션 한도에 근접하면 실제 원격 HEAD, 마지막 기능 PASS SHA 및 CI, 문서 SHA 및 CI, main/PR/파일/commit 수, 실제 실패·수정·실측, 현재 완료/미완료 및 blocker를 대조한다. roadmap/architecture/workspaces/design system/verification/PR 설명 갱신 및 draft 유지. 다음 D20-CONTINUOUS 상세 착수지시서에 전 범위 승계, 연속 승인, 구체적 작업과 검증 기준 포함. 문서 자체 CI는 기능 CI와 구분한다.

NOT GREEN.
