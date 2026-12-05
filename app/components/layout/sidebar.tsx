import { Button } from '../ui/button.tsx';

const groups = [
  { title: '프로젝트', items: ['프로젝트 개요'] },
  { title: '설계관리', items: ['BoD', '공종별 체크리스트'] },
  {
    title: '공정관리',
    items: [
      'WBS',
      'Activities',
      'Calendars',
      'Master Schedule',
      'CPM',
      'Statused CPM',
      'Project Controls',
    ],
  },
  { title: '인허가', items: ['인허가'] },
  { title: '성과품 및 변경관리', items: ['의사결정 및 변경이력', '성과품'] },
  { title: '출력', items: ['출력'] },
  { title: '글로벌', items: ['Library', '설정'] },
] as const;

type Props = { current: string; busy: boolean; onNavigate(menu: string): void };

export function Sidebar({ current, busy, onNavigate }: Props) {
  return (
    <nav className="workspace-sidebar" aria-label="작업공간">
      {groups.map((group) => (
        <section key={group.title} className="nav-group">
          <div className="nav-group-label">{group.title}</div>
          {group.items.map((item) => (
            <Button
              key={item}
              variant="ghost"
              disabled={busy}
              className={
                current === item
                  ? 'active justify-start bg-selection text-selection-foreground hover:bg-selection'
                  : 'justify-start'
              }
              aria-current={current === item ? 'page' : undefined}
              onClick={() => onNavigate(item)}
            >
              {item}
            </Button>
          ))}
        </section>
      ))}
    </nav>
  );
}
