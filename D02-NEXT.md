# DESIGN PM — LOCAL / D02
## D01 인수, Windows 실기 검증 및 간트 편집기 완결성

### 0. 계약 승계
D01 전체 유효 제품·아키텍처 계약 승계. 독립 로컬 프로젝트, SQLite 원본 권위 및 Excel Bake 원칙 유지. ALPS 저장소에 코드 혼입 금지. 테스트 통과를 위해 실제 설계 로직 왜곡 금지. 추가 착수 승인 없이 세션 내 실제 구현과 검증을 연속 수행한다.

### 1. 최초 인수
- ZIP의 소스가 기준. Git 원격 미생성. 새 독립 repo가 필요한 경우 별도 초기화하며 ALPS와 분리.
- `README.md`, `D01-VERIFICATION.md`, `migrations/0000_initial.sql`, `app/core`, `app/client/workspace.ts`, `app/server/store.ts` 인수.
- Node 24 LTS Windows에서 `START-OFFLINE.cmd` 실행. sample project, 기존 DB 보존, 작업 경로 한글·공백 확인.
- `npm install` 및 lockfile 생성. `npm run typecheck`, `npm run build`, `npm run dev`, `npm run start` 실제 수행. Drizzle sqlite-proxy query result shape, React Router resource action, Node 24 built-in SQLite, Zod 검증 경로 확인. localhost 바인딩 및 Origin/Host 검증.
- 기존 파일 DB를 사본으로 보존. 정식 경로와 오프라인 경로에서 동일 DB를 호환 개방하는지 확인. 동시에 실행할 경우 revision 보호 확인.

### 2. P0 일정 편집 실제 증인
`tests/gantt.spec.ts`를 실행하고 필요 시 실제 로직 수정. 추가로 다음 실제 브라우저 양성/음성 경로 검증.
- 중앙 이동, 양단 리사이즈, 마일스톤, 빈 그룹 드래그 생성, 역방향 생성, 동일 공종 순서 변경.
- 일/주/월 줌, 좌우 스크롤/드래그 중 스크롤 좌표, 포인터 캡처·cancel·Escape, 더블클릭, 키보드, 최소 1일 기간, 월말/연말/윤년.
- 저장 중 UI 입력 잠금, 실패 시 기존 일정 복귀, 다른 창 revision 충돌, undo/redo/새로고침. 삭제 시 연결과 의존관계 복원을 포함한 undo 설계. 이력 유지 범위 명확화.
- 실제 프로젝트 저장 후 프로세스 종료·재개방 및 복제, 연결, 삭제, 백업·복원. 반드시 Windows Chrome/Edge 실제 화면 확인. 자동 시험 통과만으로 사용자 UI 완결 선언 금지.

### 3. P0 작업공간 개선
- 고정 공종/Activity 영역 및 스크롤 가능한 타임라인 분리, 헤더 고정, 행 높이 정합, 드래그 엣지 자동스크롤. SVG 좌표와 스크롤 원점을 명시적으로 관리.
- 공종 그룹과 주요사항/설계일정/인허가 구역 분리, 바 양단 꺾쇠와 내부 업무명, 정렬·축약·상세 편집. 요약/상세 전환.
- 날짜 모델은 UTC 정수 일자, [start,end) 보존. UI는 실무 종료일(포함) 표기 여부 확정 및 명시 변환. 마일스톤은 동일 날짜. 반주 스냅은 프로젝트 주 기준을 도입해 일관성 검증.
- React shell + 공유 편집기 경계를 점검; 전체 UI DOM imperative 구조를 React 컴포넌트로 단계 이관할 경우 기존 동작을 보존. 공통 디자인 토큰과 밀도 유지.

### 4. P1 데이터 권위 및 관리
- Activity ↔ 체크리스트 many-to-many, BoD, Decision, Deliverable 편집을 실제 프로젝트 데이터와 연결. 연결 삭제/재생성/복제 정책 명확화.
- Dependency FS/SS/FF/SF 및 lag 편집, 순환·프로젝트 경계 검증, 타임라인 표시, 제약 위반 표시. 자동 연쇄 이동은 별도 설계 후 구현.
- 표준 템플릿 버전/프로젝트 snapshot 및 변경 적용 미리보기. 기존 프로젝트 결정값 자동 덮어쓰기 금지. 공종별 항목을 실제 DC BoD 및 설계 체크리스트로 확장.
- 인허가 단계 및 신청·보완·협의·완료일, 적용 조건과 행정절차 연결. 법령 자동 판정으로 오인되지 않도록 함.
- 프로젝트별 JSON 복원(새 ID, 참조 재매핑, 버전/스키마 검증, 트랜잭션), 전체 DB 복원 UI 또는 명확한 운영 절차.
- ORM schema와 SQL migration 실제 비교. 기존 SQL repo와 Drizzle 이중 쓰기 금지. migration 생성/적용 기준 단일화. 정식 API의 Zod command별 구체 검증 확장.

### 5. P2 출력
- 실제 달력과 출력 좌표의 분리. 월별 4주/8반주 그리드의 날짜 매핑을 단조 함수로 설계: 각 실제 달력 월을 8칸에 비례 사상, 경계일 보존 및 왜곡 고지. 계산 날짜 자체 변경 금지.
- 보고용 XLSX A3 가로, 연/월 병합, 공종 세로 병합, 바·마일스톤·비고. DrawingML 편집 가능 shape 최소 fixture 생성 및 Windows Excel 열기/저장/재열기 검증; 깨진 파일·복구 메시지 없이 편집 가능해야 채택. 도형 미지원 시 셀 기반 대체 출력의 의미를 명시.
- 관리용 XLSX: 체크리스트·BoD·Activities·인허가·결정·성과품 데이터. 외부 연결/매크로 없음. 원본 DB 변경 없음.
- PDF 인쇄 전용 레이아웃 및 페이지 분할. A3 가로 범위·헤더 반복·바 잘림 검증.

### 6. 보고 및 다음 인계
- 실제 소스 변경, 실행 명령, 재현 가능한 증거, 성공/실패/미실행을 구분.
- 세션 한도 도달 전에 현재 커밋 또는 ZIP 기준 파일 목록, 변경 데이터 스키마, 시험 결과, 미해결 P0/P1/P2, 다음 상세 착수지시서 작성.
- 실행 환경이 막혀도 정적으로 해결 가능한 작업 계속 수행. 미검증 항목은 완료로 전환하지 않음. NOT GREEN 유지, 실제 성공 증거 확보 후 단계별 판정.
