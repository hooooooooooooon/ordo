# D01 실행 검증 — 2026-12-04

상태: **NOT GREEN — 구현 및 오프라인 서버 시험 완료, 브라우저·정식 런타임 검증 미완료.**

실행 환경: Linux, Node 22.16.0, TypeScript 5.8.3, Python Playwright, 시스템 Chromium. 요청 타깃은 Windows/Node 24.

|검증|결과|근거|
|---|---|---|
|공유 client/core strict TS 컴파일|PASS|`tsc -p tsconfig.offline.json`|
|native server/core/test strict TS 검사|PASS|전역 Node typeRoots 지정 후 tsc --noEmit|
|native unit 및 SQLite 시험|PASS 3/3|`node --experimental-strip-types --test tests/core.node.test.ts`|
|윤년/월 길이/좌표 역변환|PASS|실제 날짜 일수, 월 29/31일|
|스냅, 이동, 최소 기간, 마일스톤, 역방향 생성|PASS|순수 엔진 시험|
|SQLite rollback, revision 충돌, 프로젝트 간 연결 거부, 복제 재매핑, 순환 의존 거부|PASS|native store 실제 DB|
|HTTP 루트 및 컴파일 JS 제공|PASS|실제 loopback 서버 응답|
|프로젝트 생성|PASS|66 체크리스트 / 9 샘플 Activity|
|일정 저장 API / 날짜 오류 거부 / 링크 저장 / stale revision 거부|PASS|실제 HTTP 요청|
|서버 종료 후 재기동과 재개방|PASS|같은 파일 DB에서 변경 날짜와 링크 재확인|
|SQLite 전체 백업/복원|PASS|VACUUM INTO, integrity_check, foreign_key_check, restore 실행|
|Playwright 포인터 E2E|BLOCKED|Chromium `net::ERR_BLOCKED_BY_ADMINISTRATOR` localhost navigation. 실제 pointer 조작 수행되지 않음.|
|React Router Framework Mode, Drizzle, Zod, Vitest 실행|NOT RUN|npm registry DNS `EAI_AGAIN`; 의존성 미설치|
|Windows Node.js 24|NOT RUN|현재 Linux Node 22만 사용 가능|
|Excel DrawingML 및 PDF|NOT IMPLEMENTED|D02 이후 개발|

주의: HTTP 저장 시험은 UI 드래그 성공의 증거가 아니다. 컴파일된 UI 소스는 존재하며 실제 포인터 E2E 시험은 소스에 포함했다. 의존성 설치 이후 Windows 환경에서 확인해야 한다. UI 스크린샷은 생성하지 않았다. 원격 GitHub 저장소 생성/푸시 및 ALPS 변경 없음.
