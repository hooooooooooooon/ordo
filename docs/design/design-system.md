# ORDO 디자인 시스템
상태: 채택할 설계 기준 (D04-00), 실제 Tailwind/shadcn 전환 전. 기준 HEAD cc69d21.
## 1. 제품 원칙
ORDO는 건축설계 PM이 하루 종일 사용하는 데스크톱 우선 작업 도구다. 마케팅 페이지, 대형 카드, 과도한 패딩, 그라데이션, 장식 배지, 의미 없는 애니메이션을 금지한다. Primavera의 정보 밀도와 작업공간을 참고하되 화면을 복제하지 않는다. 프로젝트 전환, 업무 탐색, 상세 편집, 일정 조작의 흐름을 최우선한다.
## 2. 디자인 토큰
단일 CSS 원본: app/styles/tokens.css (목표). shadcn semantic variables와 Tailwind @theme inline으로 연결한다. hex/oklch 값을 컴포넌트나 SVG에 직접 쓰지 않는다. 의미 토큰에 값을 한 번 정의하고 역할에 따라 참조한다. 현 style.css의 팔레트는 전환 전까지 유지하고 점진적으로 이관한다.
| 역할 | Light | Dark |
|---|---|---|
| background | #f5f6f7 | #161b20 |
| foreground | #252b32 | #e1e7ed |
| card / popover | #ffffff | #20272e |
| muted surface | #f0f2f3 | #29343d |
| muted foreground | #69747e | #aab7c3 |
| primary | #285d72 | #91c6da |
| primary foreground | #ffffff | #122c36 |
| border | #dce0e4 | #39434d |
| input border | #89949d | #657480 |
| ring | #9b580a | #ffc274 |
| destructive | #b42318 | #ffb1a9 |
| selection | #e4eef1 | #304b59 |
| selection foreground | #174f64 | #c1e8f5 |
추가 의미 토큰: success/warning/info와 foreground/surface 쌍, sidebar, chart-grid, chart-header, chart-group, chart-selection, chart-bar, chart-bar-text, chart-complete, chart-permit, chart-critical, chart-preview, chart-today. 차트 색상은 일반 primary와 별개. 중요 상태는 색 + 텍스트/형태로 표현. AA 일반 텍스트 4.5:1, 큰 텍스트 3:1, 필요한 조작 경계와 상태 3:1 이상 목표. 색상 대비는 실제 렌더링에서 검증하고 부족한 쌍 수정.
## 3. 밀도와 타이포그래피
| 항목 | 기본 |
|---|---|
| 시스템 폰트 | Segoe UI, Malgun Gothic, system-ui, sans-serif (외부 폰트 다운로드 없음) |
| body / table / caption | 13 / 12 / 11px |
| workspace title / subsection | 18 / 14px |
| line height | 1.4~1.5 |
| spacing | 4px 기본, 2px 광학 보정 예외 |
| control / row | 28px 기본, 32px 일반, 36px 터치 보조 |
| icon | 14~16px, Lucide, stroke 1.75~2 |
| radius | 4px 기본, 6px dialog |
| separators | 1px, flat |
| shadow | dialog/popover만 최소 |
표의 숫자/기간은 tabular-nums, 수치 우측, 명칭 좌측. 문자열 절단 시 전체 접근 가능(툴팁/상세). 작은 텍스트를 주요 조작에 남용하지 않는다. 아이콘 단독 버튼에는 접근 가능한 이름과 tooltip. 색상 이외의 포커스 표시 필수.
## 4. 공통 컴포넌트
shadcn/ui 소스를 app/components/ui에 소유. Radix 계열 registry를 일관되게 선택하고 Base UI와 중복 도입하지 않는다. Button, Input, Label, Checkbox, Select, DropdownMenu, Tooltip, Dialog, AlertDialog, Tabs, Separator, ScrollArea, Resizable을 우선. size=compact/default, variant=primary/secondary/outline/ghost/destructive 등 유한 계약. disabled, pending, invalid, read-only, empty, error, focus-visible 모두 검토. Native select/input이 밀도와 키보드에 유리할 때 유지 가능. 앱 도메인 복합 컴포넌트는 ui에 두지 않는다.
## 5. Theme
system/light/dark 세 값, localStorage ordo-theme 유지. OS 전환 즉시 반영, 저장 실패 시 system fallback. 최종 테마의 단일 authority는 html의 resolved .dark 및 color-scheme; legacy data-theme는 전환기 bridge로만 사용하며 양쪽이 불일치하지 않게 한다. SSR 초기 paint 전에 저장값/시스템을 읽는 bootstrap을 검토하고 hydration 일치 및 strict mode cleanup 검증. SVG도 CSS variables를 사용. Portal/dialog/menu의 테마도 root 상속. print는 명시적 light 출력 팔레트로 독립; 시스템 다크모드가 출력에 침투하면 안 된다.
## 6. CSS 소유권
Tailwind v4 utility는 React 마크업의 정적 레이아웃/spacing/variants에 사용. CSS 파일은 tokens, base, chart geometry/print 같은 utility로 부적합한 영역에 한정. @theme inline으로 semantic token을 매핑, @custom-variant dark와 resolver 통일. 임의 값/동적 class 문자열 조립 금지(검출 가능한 literal map 사용). 범용 global button/input 선택자로 shadcn을 덮지 않는다. 기존 CSS는 .legacy-workspace 경계로 격리한 후 삭제; 중복 theme와 Preflight 충돌 검증. SVG 좌표와 동적 치수는 inline style/attribute 허용, 색은 token.
## 7. 수용 기준
실제 Chrome/Edge, system/light/dark, 1920/1440/1280/1024 폭에서 주요 화면과 긴 한국어 문구 검증. 작은 폭에서는 navigation collapse 및 가로 스크롤; 데스크톱 밀도를 모바일 카드로 강제 변경하지 않는다. 키보드 tab order, focus trap/restore, Escape, 화면낭독 이름, 200% 확대, reduced motion. contrast 검사와 실제 화면 증인 병행. 문구 존재를 검증하는 테스트는 최소화하고 동작/접근성/레이아웃 회귀만 검증.
