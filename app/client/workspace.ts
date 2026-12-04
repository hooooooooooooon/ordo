import { groups, fromDay, toDay, today, type Snapshot, type Project, type Activity, type ActivityPatch, type LibraryDefinition } from '../core/model.ts';
import { monday, type Snap, type Scale } from '../core/timeline.ts';
import { buildScheduleLayout } from '../features/schedule/schedule-layout.ts';
import { renderGanttSvg } from '../features/schedule/gantt-svg.ts';
import { bindGanttGestures } from '../features/schedule/gantt-gestures.ts';
import type { WorkspaceActions, WorkspaceState } from './workspace-contract.ts';
function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', txt = ''): HTMLElementTagNameMap[K] { const e = document.createElement(tag); if (cls)
    e.className = cls; if (txt)
    e.textContent = txt; return e; }
function btn(text: string, fn: () => void, cls = '') { const b = el('button', cls, text); b.type = 'button'; b.onclick = fn; return b; }
function sel(values: readonly string[], value: string, fn: (s: string) => void) { const e = el('select'); for (const v of values) {
    const o = el('option', '', v);
    o.value = v;
    e.append(o);
} e.value = value; e.onchange = () => fn(e.value); return e; }
function input(value: string, type = 'text') { const e = el('input'); e.type = type; e.value = value; return e; }
function field(label: string, control: HTMLElement) { const l = el('label'); l.append(el('span', '', label), control); return l; }
function checkbox(text: string, value: boolean, fn: (v: boolean) => void) { const l = el('label', 'checkrow'); const c = input('', 'checkbox'); c.checked = value; c.onchange = () => fn(c.checked); l.append(c, document.createTextNode(text)); return l; }
async function api<T>(body?: unknown, id?: string): Promise<T> { const r = await fetch('/api' + (id ? '?project=' + encodeURIComponent(id) : ''), body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : undefined); const d = await r.json(); if (!r.ok)
    throw Error(d.error ?? '저장 실패'); return d as T; }
type Undo = {
    before: ActivityPatch[];
    after: ActivityPatch[];
};
export function mountWorkspace(main: HTMLElement, publish: (state: WorkspaceState) => void): WorkspaceActions & { dispose(): void } {
    let projects: Project[] = [], data: Snapshot | undefined, menu = 'Master Schedule', selected = '', scale: Scale = 'week', snap: Snap = 'half-week', zoom = 1, hideNA = true, printOnly = false, summary = false, showLabel = true, collapsed = new Set<string>(), busy = false, disposed = false, undo: Undo[] = [], redo: Undo[] = [], msg = '준비', err = false, scrollX = 0, scrollY = 0, originOverride: number | undefined;
    let libraryItems: LibraryDefinition[] = [], libraryLoaded = false;
    function emit() {
        if (disposed) return;
        publish({ libraryItems, libraryLoaded, snapshot: data ?? null, projects: [...projects], projectId: data?.project.id ?? '', revision: data?.project.revision ?? null, menu, busy, message: msg, error: err });
    }
    function say(s: string, error = false) { msg = s; err = error; emit(); }
    function heading(title: string, sub = '') { const h = el('div', 'heading'), box = el('div'); box.append(el('h1', '', title)); if (sub)
        box.append(el('div', 'muted', sub)); h.append(box); main.append(h); return h; }
    function setData(s: Snapshot) { if (disposed) return; data = s; projects = projects.map(p => p.id === s.project.id ? s.project : p); if (!projects.some(p => p.id === s.project.id))
        projects.unshift(s.project); localStorage.setItem('design-pm-project', s.project.id); }
    async function open(id: string) { if (busy)
        return; busy = true; emit(); try {
        setData(await api<Snapshot>(undefined, id));
        selected = '';
        undo = [];
        redo = [];
        originOverride = undefined;
        scrollX = scrollY = 0;
        say('프로젝트 열기 완료');
    }
    catch (e) {
        say(String(e), true);
    }
    finally {
        busy = false;
        render();
    } }
    async function command(op: Record<string, unknown>, record?: Undo) { if (busy || !data)
        return false; busy = true; emit(); try {
        const s = await api<Snapshot>({ project: data.project.id, revision: data.project.revision, ...op });
        setData(s);
        if (record) {
            undo.push(record);
            redo = [];
        }
        else if (op.op === 'link' || (op.op === 'save' && op.table === 'dependencies')) {
            undo = [];
            redo = [];
        }
        say('저장 완료 · revision ' + s.project.revision);
        return true;
    }
    catch (e) {
        say(String(e) + ' · 기존 저장 일정 유지', true);
        return false;
    }
    finally {
        busy = false;
        render();
    } }
    const save = (table: string, patches: unknown[]) => command({ op: 'save', table, patches });
    function activityPatch(patches: ActivityPatch[]) { if (!data)
        return Promise.resolve(false); const before = patches.map(p => { const old = data!.activities.find(a => a.id === p.id); if (!old)
        throw Error('Activity 없음'); return { id: p.id, ...Object.fromEntries(Object.keys(p).filter(k => k !== 'id').map(k => [k, old[k as keyof Activity]])) } as ActivityPatch; }); return command({ op: 'save', table: 'activities', patches }, { before, after: patches }); }
    async function historyGo(back: boolean) { const source = back ? undo : redo, target = back ? redo : undo; const item = source.at(-1); if (!item || busy)
        return; if (await command({ op: 'save', table: 'activities', patches: back ? item.before : item.after })) {
        source.pop();
        target.push(item);
        render();
    } }
    async function createProject(demo = false) { const name = prompt('프로젝트 이름', demo ? 'DC 설계 샘플' : ''); if (!name?.trim() || busy)
        return; busy = true; emit(); try {
        setData(await api<Snapshot>({ op: 'create', name, demo }));
        selected = '';
        undo = [];
        redo = [];
        originOverride = undefined;
        scrollX = scrollY = 0;
        say('프로젝트 생성 완료');
    }
    catch (e) {
        say(String(e), true);
    }
    finally {
        busy = false;
        render();
    } }
    function navigate(m: string) { if (busy) return; menu = m; selected = ''; render(); if (m === 'Library') void loadLibrary(); }
    function render() { if (disposed) return; main.replaceChildren(); if (menu === 'Library') { /* React library view */ } else if (!data) {
        heading('프로젝트 시작', '데이터센터 설계관리');
        const b = el('div', 'body');
        b.append(el('p', '', '새 프로젝트를 생성하거나 샘플 일정으로 편집기를 검토하세요.'), btn('새 프로젝트', () => void createProject(), 'primary'), btn('샘플 프로젝트 생성', () => void createProject(true)));
        main.append(b);
    }
    else if (menu === 'Master Schedule')
        schedule();
    else if (menu === '프로젝트 개요' || menu === '설정') {
        // React owns the project views.
    }
    else if (menu === '공종별 체크리스트' || menu === '인허가') { /* React checklist view */ }
    else if (menu === 'Activities' || menu === 'CPM') {
        // React owns these views; this host stays empty.
    }
    else if (menu === 'BoD' || menu === '성과품' || menu === '의사결정 및 변경이력') {
        // React owns the record views.
    }
    else { /* React output view */ } emit(); }
    function download() { if (!data)
        return; const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }); const url = URL.createObjectURL(blob), a = el('a'); a.href = url; a.download = 'design-pm-' + data.project.id + '.json'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); }
    async function loadLibrary() {
        if (busy || disposed) return;
        busy = true; emit();
        try {
            libraryItems = await api<LibraryDefinition[]>({op:'library_list'});
            libraryLoaded = true;
            say('라이브러리 조회 완료 · '+libraryItems.length+'개');
        } catch(e) { say(String(e),true); }
        finally { busy=false; render(); }
    }
    async function saveDefinition(fields: Parameters<WorkspaceActions['saveDefinition']>[0]) {
        if (busy || disposed) return false;
        busy = true; emit();
        try {
            const item = await api<LibraryDefinition>({op:'library_save',...fields});
            libraryItems = [...libraryItems.filter(x => x.template_key !== item.template_key || x.version !== item.version), item];
            say('사용자 라이브러리 저장 완료');
            try { libraryItems = await api<LibraryDefinition[]>({op:'library_list'}); libraryLoaded = true; }
            catch(e) { say('정의 저장 완료 · 목록 새로고침 실패: '+String(e),true); }
            return true;
        } catch(e) { say(String(e),true); return false; }
        finally { busy=false; render(); }
    }
    function newActivity(group: string, start = today(), end = start + 7, m = 0) { const name = prompt('Activity 업무명'); if (!name?.trim())
        return; const patch = { id: crypto.randomUUID(), group_name: group, name, start_day: start, end_day: m ? start : end, milestone: m, sort_order: Math.max(0, ...data!.activities.map(a => a.sort_order)) + 10 }; void command({ op: 'save', table: 'activities', patches: [patch] }, { before: [{ id: patch.id, deleted: true }], after: [patch] }); }
    function detail(a: Activity) { const d = el('aside', 'detail'); const title = el('div', 'row'); title.append(el('h2', '', 'Activity 상세'), el('span', 'spacer'), btn('닫기', () => { selected = ''; render(); })); d.append(title); const name = input(a.name), g = sel(groups, a.group_name, () => { }), s = input(fromDay(a.start_day), 'date'), e = input(fromDay(a.end_day), 'date'), m = input('', 'checkbox'), app = input('', 'checkbox'), pr = input('', 'checkbox'), st = sel(['미착수', '진행중', '검토중', '완료', '보류'], a.status, () => { }), note = el('textarea'); m.checked = !!a.milestone; app.checked = !!a.applicable; pr.checked = !!a.printable; note.value = a.note; d.append(field('업무명', name), field('공종', g), field('착수일', s), field('종료 경계일 (당일 미포함)', e), field('마일스톤', m), field('적용', app), field('출력', pr), field('상태', st), field('비고', note), btn('변경 저장', () => { try {
        void activityPatch([{ id: a.id, name: name.value, group_name: g.value, start_day: toDay(s.value), end_day: toDay(m.checked ? s.value : e.value), milestone: +m.checked, applicable: +app.checked, printable: +pr.checked, status: st.value, note: note.value }]);
    }
    catch (x) {
        say(String(x), true);
    } }, 'primary')); d.append(el('h2', '', '연결 체크리스트')); const ls = el('div', 'links'); const filter = sel(['모든 공종', ...groups], a.group_name, v => fillLinks(v)); function fillLinks(filter: string) { ls.replaceChildren(); for (const c of data!.checklists.filter(c => filter === '모든 공종' || c.group_name === filter || data!.links.some(l => l.activity_id === a.id && l.checklist_id === c.id))) {
        ls.append(checkbox(c.group_name + ' / ' + c.title, data!.links.some(l => l.activity_id === a.id && l.checklist_id === c.id), on => void command({ op: 'link', activity: a.id, checklist: c.id, on })));
    } } fillLinks(a.group_name); d.append(filter, ls, el('p', 'muted', '체크리스트 완료와 Activity 완료는 독립입니다.'), btn('Activity 삭제', () => { if (confirm('Activity를 삭제합니까?')) {
        selected = '';
        undo = [];
        redo = [];
        void save('activities', [{ id: a.id, deleted: true }]);
    } }, 'danger')); return d; }
    function schedule() {
        const h = heading('Master Schedule', '설계 마스터스케줄 · 실제 달력 기반');
        h.append(btn('+ Activity', () => newActivity('설계 총괄'), 'primary'), btn('+ 마일스톤', () => newActivity('설계 총괄', today(), today(), 1)));
        const tools = el('div', 'toolbar');
        const u = btn('↶ 실행 취소', () => void historyGo(true)), r = btn('↷ 다시 실행', () => void historyGo(false));
        u.disabled = !undo.length;
        r.disabled = !redo.length;
        tools.append(u, r, el('span', 'sep'), sel(['day', 'week', 'month'], scale, v => { scale = v as Scale; zoom = 1; render(); }), sel(['day', 'half-week', 'week'], snap, v => { snap = v as Snap; }), btn('−', () => { zoom = Math.max(.5, zoom / 1.25); render(); }), btn('+', () => { zoom = Math.min(3, zoom * 1.25); render(); }), btn('오늘', () => { originOverride = monday(today()) - 7; scrollX = 0; render(); }), btn('전체 일정', () => { originOverride = undefined; scrollX = 0; render(); }), el('span', 'sep'), checkbox('미적용 숨김', hideNA, v => { hideNA = v; render(); }), checkbox('출력 대상만', printOnly, v => { printOnly = v; render(); }), checkbox('요약', summary, v => { summary = v; render(); }), checkbox('업무명', showLabel, v => { showLabel = v; render(); }));
        main.append(tools);
        const work = el('div', 'schedule'), pane = el('div', 'gantt');
        work.append(pane);
        const aSelected = data!.activities.find(a => a.id === selected);
        if (aSelected)
            work.append(detail(aSelected));
        main.append(work);
        const currentDay=today();
        const layout=buildScheduleLayout(data!.activities,{hideNA,printOnly,summary,collapsed,scale,zoom,originOverride,today:currentDay});
        const onSelect=(id:string)=>{selected=id;render();};
        const s=renderGanttSvg(layout,{selected,summary,collapsed,showLabel,scale,currentDay,onSelect,onToggleGroup:g=>{collapsed.has(g)?collapsed.delete(g):collapsed.add(g);render();}});
        pane.append(s);
        bindGanttGestures({pane,s,layout,activities:data!.activities,snap,showLabel,scrollX,scrollY,isBusy:()=>busy,say,onSelect,newActivity,activityPatch,getHost:()=>main,onScroll:(x,y)=>{scrollX=x;scrollY=y;}});
    }
    void (async () => { try {
        projects = await api<Project[]>();
        if (disposed)
            return;
        const previous = localStorage.getItem('design-pm-project');
        const p = projects.find(p => p.id === previous) ?? projects[0];
        if (p)
            await open(p.id);
        else
            render();
    }
    catch (e) {
        say(String(e), true);
        render();
    } })();
    render();
    return {
        openProject: (id) => { void open(id); },
        createProject: () => { void createProject(); },
        navigate,
        createActivity: () => { if (!busy && data && !disposed) newActivity('설계 총괄'); },
        editActivity: (id) => { if (!busy && data?.activities.some(a => a.id === id) && !disposed) { selected = id; menu = 'Master Schedule'; render(); } },
        saveDependency: (patch) => save('dependencies', [patch]),
        saveRecord: (table, patch) => save(table, [patch]),
        renameProject: (name) => command({ op: 'rename', name }),
        duplicateProject: async (name) => {
            if (busy || !data || disposed) return false;
            busy = true; emit();
            try {
                setData(await api<Snapshot>({ op: 'duplicate', project: data.project.id, name }));
                undo = []; redo = []; selected = ''; originOverride = undefined; scrollX = scrollY = 0;
                say('프로젝트 복제 완료');
                return true;
            } catch (e) { say(String(e), true); return false; }
            finally { busy = false; render(); }
        },
        deleteProject: async () => {
            if (busy || !data || disposed) return false;
            const id = data.project.id;
            busy = true; emit();
            try {
                await api({ op: 'delete', project: id, revision: data.project.revision });
                if (disposed) return false;
                projects = projects.filter(p => p.id !== id);
                data = undefined;
                undo = []; redo = []; selected = ''; originOverride = undefined; scrollX = scrollY = 0;
                try { localStorage.removeItem('design-pm-project'); } catch { /* optional preference */ }
                say('프로젝트 삭제 완료');
                return true;
            } catch (e) { say(String(e), true); return false; }
            finally { busy = false; render(); }
        },
        exportProject: download,
        saveChecklist: patch => save('checklists',[patch]),
        loadLibrary: () => { void loadLibrary(); },
        saveDefinition,
        importDefinition: item => command({op:'library_import',template_key:item.template_key,version:item.version}),
        upgradeDefinition: (checklist, expectedVersion, version) => command({op:'library_upgrade',checklist,expected_version:expectedVersion,version}),
        dispose: () => { disposed = true; main.replaceChildren(); },
    };
}
