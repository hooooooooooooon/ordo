import { groups, fromDay, toDay, today, type Snapshot, type Project, type Activity, type ActivityPatch, type Checklist, type LibraryDefinition } from '../core/model.ts';
import { dayToX, xToDay, dragDates, dateRange, snapDelta, monthHeaders, yearHeaders, weekHeaders, monday, type DragMode, type Snap, type Scale } from '../core/timeline.ts';
import { analyzeCpm } from '../core/cpm.ts';
const ns = 'http://www.w3.org/2000/svg';
function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', txt = ''): HTMLElementTagNameMap[K] { const e = document.createElement(tag); if (cls)
    e.className = cls; if (txt)
    e.textContent = txt; return e; }
function svg<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>, text?: string) { const e = document.createElementNS(ns, tag); for (const [k, v] of Object.entries(attrs))
    e.setAttribute(k, String(v)); if (text !== undefined)
    e.textContent = text; return e; }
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
const menus = ['프로젝트 개요', 'BoD', '공종별 체크리스트', 'Activities', 'Master Schedule', 'CPM', '인허가', '의사결정 및 변경이력', '성과품', '출력', '설정', 'Library'];
type Undo = {
    before: ActivityPatch[];
    after: ActivityPatch[];
};
type ThemePreference = 'system' | 'light' | 'dark';
const themeLabels: Record<ThemePreference,string> = {system:'시스템',light:'라이트',dark:'다크'};
function readTheme(): ThemePreference {
    try { const v=localStorage.getItem('ordo-theme'); return v==='light'||v==='dark'?v:'system'; } catch { return 'system'; }
}
function applyTheme(value: ThemePreference) {
    if(value==='system')delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme=value;
    try {localStorage.setItem('ordo-theme',value);} catch { /* preference is optional */ }
}
export function mountWorkspace(root: HTMLElement) {
    let theme=readTheme();applyTheme(theme);
    let projects: Project[] = [], data: Snapshot | undefined, menu = 'Master Schedule', selected = '', groupFilter = '전체', scale: Scale = 'week', snap: Snap = 'half-week', zoom = 1, hideNA = true, printOnly = false, summary = false, showLabel = true, collapsed = new Set<string>(), busy = false, disposed = false, undo: Undo[] = [], redo: Undo[] = [], msg = '준비', err = false, scrollX = 0, scrollY = 0, originOverride: number | undefined;
    let libraryItems: LibraryDefinition[] = [], libraryFilter = '전체', librarySource = '전체', librarySearch = '', libraryLoaded = false;
    const top = el('header', 'top'), shell = el('div', 'shell'), nav = el('nav'), main = el('main'), status = el('footer', 'status');
    shell.append(nav, main);
    root.replaceChildren(top, shell);
    function say(s: string, error = false) { msg = s; err = error; status.textContent = s; status.className = 'status' + (error ? ' error' : ''); }
    function heading(title: string, sub = '') { const h = el('div', 'heading'), box = el('div'); box.append(el('h1', '', title)); if (sub)
        box.append(el('div', 'muted', sub)); h.append(box); main.append(h); return h; }
    function setData(s: Snapshot) { data = s; projects = projects.map(p => p.id === s.project.id ? s.project : p); if (!projects.some(p => p.id === s.project.id))
        projects.unshift(s.project); localStorage.setItem('design-pm-project', s.project.id); }
    async function open(id: string) { if (busy)
        return; busy = true; try {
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
        return false; busy = true; try {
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
        return; busy = true; try {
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
    function render() { if (disposed)
        return; top.replaceChildren(el('div', 'brand', 'ORDO'), el('span', 'muted', 'D03')); const picker = el('select'); const none = el('option', '', '프로젝트 선택'); none.value = ''; picker.append(none); for (const p of projects) {
        const o = el('option', '', p.name);
        o.value = p.id;
        picker.append(o);
    } picker.value = data?.project.id ?? ''; picker.onchange = () => { if (picker.value)
        void open(picker.value); }; const themeButton=btn(themeLabels[theme],()=>{theme=theme==='system'?'light':theme==='light'?'dark':'system';applyTheme(theme);themeButton.textContent=themeLabels[theme];themeButton.setAttribute('aria-label','화면 테마: '+themeLabels[theme]);},'theme-toggle'); themeButton.setAttribute('aria-label','화면 테마: '+themeLabels[theme]);themeButton.title='시스템 / 라이트 / 다크 전환'; top.append(picker, btn('+ 프로젝트', () => void createProject()), el('span', 'spacer'), themeButton, el('span', 'muted', data ? 'SQLite · r' + data.project.revision : '로컬 작업공간')); nav.replaceChildren(); for (const m of menus)
        nav.append(btn(m, () => navigate(m), menu === m ? 'active' : '')); main.replaceChildren(); if (menu === 'Library') library(); else if (!data) {
        heading('프로젝트 시작', '데이터센터 설계관리');
        const b = el('div', 'body');
        b.append(el('p', '', '새 프로젝트를 생성하거나 샘플 일정으로 편집기를 검토하세요.'), btn('새 프로젝트', () => void createProject(), 'primary'), btn('샘플 프로젝트 생성', () => void createProject(true)));
        main.append(b);
    }
    else if (menu === 'Master Schedule')
        schedule();
    else if (menu === '프로젝트 개요' || menu === '설정')
        overview();
    else if (menu === '공종별 체크리스트' || menu === '인허가')
        checklist(menu === '인허가');
    else if (menu === 'Activities')
        activities();
    else if (menu === 'CPM')
        cpm();
    else if (menu === 'BoD' || menu === '성과품' || menu === '의사결정 및 변경이력')
        records();
    else {
        heading('출력', 'D01 · 출력 경로');
        const b = el('div', 'body guide');
        b.append(el('p', '', 'Excel Bake 및 PDF 출력은 후속 단계입니다. 현재는 브라우저 인쇄 및 원본 JSON 내보내기만 제공합니다.'), btn('프로젝트 JSON 내보내기', download), btn('브라우저 인쇄', () => window.print()));
        main.append(b);
    } main.append(status); say(msg, err); }
    function download() { if (!data)
        return; const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }); const url = URL.createObjectURL(blob), a = el('a'); a.href = url; a.download = 'design-pm-' + data.project.id + '.json'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); }
    function overview() { heading(menu, data!.project.name); const b = el('div', 'body'), s = el('div', 'summary'); for (const [label, n] of [['체크리스트', data!.checklists.length], ['Activities', data!.activities.length], ['의사결정', data!.decisions.length], ['성과품', data!.deliverables.length]]) {
        const x = el('div');
        x.append(el('strong', '', String(n)), el('span', 'muted', String(label)));
        s.append(x);
    } b.append(s); const a = el('div', 'row project-actions'); a.append(btn('프로젝트 이름 변경', () => { const name = prompt('프로젝트 이름', data!.project.name); if (name)
        void command({ op: 'rename', name }); }), btn('복제', async () => { const name = prompt('복제 이름', data!.project.name + ' 복제'); if (!name || busy)
        return; try {
        setData(await api<Snapshot>({ op: 'duplicate', project: data!.project.id, name }));
        undo = [];
        redo = [];
        selected = '';
        originOverride = undefined;
        render();
    }
    catch (e) {
        say(String(e), true);
    } }), btn('JSON 내보내기', download), btn('프로젝트 삭제', async () => { if (!confirm('프로젝트와 모든 데이터를 삭제합니까?'))
        return; try {
        await api({ op: 'delete', project: data!.project.id, revision: data!.project.revision });
        projects = projects.filter(p => p.id !== data!.project.id);
        data = undefined;
        localStorage.removeItem('design-pm-project');
        render();
    }
    catch (e) {
        say(String(e), true);
    } }, 'danger')); b.append(a, el('p', 'muted', '표준 체크리스트는 생성 시 프로젝트로 복사됩니다. JSON은 열람·내보내기용이며 복원 기능은 후속 단계입니다.')); main.append(b); }
    function table(headers: string[]) { const wrap = el('div', 'table-wrap'), t = el('table'), head = el('thead'), tr = el('tr'), body = el('tbody'); for (const h of headers)
        tr.append(el('th', '', h)); head.append(tr); t.append(head, body); wrap.append(t); return { wrap, body }; }
    function td(tr: HTMLTableRowElement, v: string | HTMLElement) { const d = el('td'); d.append(typeof v === 'string' ? document.createTextNode(v) : v); tr.append(d); }
    type DefinitionFields = { group_name: string; section: string; title: string; metadata_json?: string };
    function definitionDialog(label: string, initial?: DefinitionFields, defaults = '건축', includeMetadata = true): Promise<Record<string, unknown> | undefined> {
        return new Promise(resolve => {
            const d = el('dialog', 'definition-dialog'), form = el('form', 'definition-form');
            form.method = 'dialog';
            const g = sel(groups, initial?.group_name ?? defaults, () => {});
            const section = input(initial?.section ?? ''), title = input(initial?.title ?? '');
            section.required = title.required = true;
            section.maxLength = title.maxLength = 300;
            const meta = JSON.parse(initial?.metadata_json ?? '{}') as Record<string, unknown>;
            const guidance = el('textarea'); guidance.value = typeof meta.guidance === 'string' ? meta.guidance : '';
            guidance.maxLength = 10000;
            form.append(el('h2', '', label), field('공종',g), field('분류',section), field('항목명',title));
            if (includeMetadata) form.append(field('검토 가이드',guidance));
            const actions = el('div','row');
            const cancel = btn('취소', () => d.close('cancel')), submit = el('button','primary','저장'); submit.type = 'submit';
            actions.append(cancel, submit); form.append(actions); d.append(form); document.body.append(d);
            let result: Record<string, unknown> | undefined;
            form.onsubmit = e => {
                e.preventDefault();
                if (!section.value.trim() || !title.value.trim()) { title.setCustomValidity('항목명과 분류를 입력하세요.'); title.reportValidity(); title.setCustomValidity(''); return; }
                if (includeMetadata) { if (guidance.value.trim()) meta.guidance = guidance.value.trim(); else delete meta.guidance; }
                result = { group_name:g.value,section:section.value.trim(),title:title.value.trim(), ...(includeMetadata ? {metadata:meta} : {}) };
                d.close('save');
            };
            d.addEventListener('close', () => { d.remove(); resolve(d.returnValue === 'save' ? result : undefined); }, {once:true});
            d.showModal();
        });
    }
    async function loadLibrary() {
        if (busy) return;
        busy = true;
        try { libraryItems = await api<LibraryDefinition[]>({op:'library_list'}); libraryLoaded = true; say('라이브러리 조회 완료 · '+libraryItems.length+'개'); }
        catch(e) { say(String(e),true); }
        finally { busy=false; render(); }
    }
    async function editUserDefinition(initial?: DefinitionFields, version?: LibraryDefinition) {
        if (busy) return;
        const fields = await definitionDialog(version ? '사용자 정의 새 버전' : '사용자 라이브러리 등록',initial);
        if (!fields || busy) return;
        busy=true;
        try {
            await api<LibraryDefinition>({op:'library_save',...fields,...(version?{template_key:version.template_key,expected_version:version.version}:{})});
            libraryItems=await api<LibraryDefinition[]>({op:'library_list'}); libraryLoaded=true;
            say('사용자 라이브러리 저장 완료');
        } catch(e) { say(String(e),true); }
        finally { busy=false; render(); }
    }
    function sourceLabel(c: Pick<Checklist,'source_kind'|'source_version'>) {
        const source = {standard:'표준',user:'사용자',project:'프로젝트',legacy:'기존'}[c.source_kind];
        return source + (c.source_version == null ? '' : ' v'+c.source_version);
    }
    function library() {
        heading('Library','표준 지식 · 사용자 지식 · 선택적 프로젝트 적용');
        const tools=el('div','toolbar'), search=input(librarySearch,'search');
        search.placeholder='항목명 / 분류 / ID 검색';
        const count=el('span','muted'), {wrap,body}=table(['공종 / 분류','항목 / ID','출처','검토 가이드','프로젝트 적용','']);
        function fill() {
            body.replaceChildren();
            const q=librarySearch.trim().toLowerCase();
            const list=libraryItems.filter(item=>(libraryFilter==='전체'||item.group_name===libraryFilter)&&(librarySource==='전체'||item.source_kind===librarySource)&&(!q||[item.title,item.section,item.template_key,item.group_name,item.metadata_json].join(' ').toLowerCase().includes(q)));
            count.textContent=libraryLoaded ? list.length+' / '+libraryItems.length+'개' : '조회 중';
            for(const item of list) {
                const tr=el('tr'), cell=el('div'), meta=JSON.parse(item.metadata_json) as Record<string,unknown>;
                cell.append(el('div','',item.title),el('div','muted',item.template_key));
                td(tr,item.group_name+' / '+item.section); td(tr,cell); td(tr,(item.source_kind==='standard'?'표준':'사용자')+' v'+item.version);
                td(tr,typeof meta.guidance==='string'?meta.guidance:'');
                const existing=data?.checklists.find(c=>c.template_key===item.template_key), action=el('div','row');
                td(tr,!data?'프로젝트 선택':existing?sourceLabel(existing):'미적용');
                if(data&&!existing) action.append(btn('적용',()=>void command({op:'library_import',template_key:item.template_key,version:item.version})));
                if(data&&existing&&existing.source_version!==null&&existing.source_version<item.version) action.append(btn('버전 비교 / 적용',()=>{
                    if(confirm('현재: v'+existing.source_version+' '+existing.group_name+' / '+existing.section+' / '+existing.title+'\n신규: v'+item.version+' '+item.group_name+' / '+item.section+' / '+item.title+'\n기존 결정값·담당·일정 연결은 유지됩니다. 사용자 수정 정의는 덮어쓰지 않습니다. 적용합니까?'))
                        void command({op:'library_upgrade',checklist:existing.id,expected_version:existing.source_version,version:item.version});
                }));
                if(item.source_kind==='user') action.append(btn('새 버전',()=>void editUserDefinition(item,item)));
                else action.append(btn('사용자 복제',()=>void editUserDefinition(item)));
                td(tr,action); body.append(tr);
            }
        }
        search.oninput=()=>{librarySearch=search.value;fill();};
        tools.append(sel(['전체',...groups],libraryFilter,v=>{libraryFilter=v;fill();}),sel(['전체','standard','user'],librarySource,v=>{librarySource=v;fill();}),search,btn('+ 사용자 항목',()=>void editUserDefinition(), 'primary'),btn('새로고침',()=>void loadLibrary()),count);
        main.append(tools,wrap);fill();
    }
    function checklist(permit: boolean) {
        heading(permit?'인허가':'공종별 체크리스트','프로젝트 독립 항목 · 원본 버전 및 결정값');
        const tools=el('div','toolbar'), search=input('','search');
        search.placeholder='항목 검색';
        if(!permit) tools.append(sel(['전체',...groups],groupFilter,v=>{groupFilter=v;render();}));
        tools.append(search,btn('+ 프로젝트 항목',async()=>{
            const fields=await definitionDialog('프로젝트 체크리스트 추가',undefined,permit?'인허가':groupFilter==='전체'?'건축':groupFilter);
            if(fields) await save('checklists',[fields]);
        },'primary'),btn('라이브러리',()=>navigate('Library')),el('span','muted','수정 후 행별 저장'));
        const {wrap,body}=table(['공종 / 분류','항목','출처','적용','결정값','단위','담당','상태','근거','목표 확정일','연결','']);
        function fill() {
            const q=search.value.trim().toLowerCase();
            body.replaceChildren();
            for(const c of data!.checklists.filter(x=>(permit?x.group_name==='인허가':groupFilter==='전체'||x.group_name===groupFilter)&&(!q||[x.title,x.section,x.group_name,x.template_key].join(' ').toLowerCase().includes(q)))) {
                const tr=el('tr'), app=input('','checkbox'); app.checked=!!c.applicable;
                const v=input(c.value),unit=input(c.unit),owner=input(c.owner),st=sel(['미검토','검토중','확정','완료','보류'],c.status,()=>{}),ev=input(c.evidence),date=input(c.target_day==null?'':fromDay(c.target_day),'date');
                td(tr,c.group_name+' / '+c.section);td(tr,c.title);td(tr,sourceLabel(c));
                [app,v,unit,owner,st,ev,date].forEach(x=>td(tr,x));
                td(tr,String(data!.links.filter(l=>l.checklist_id===c.id).length));
                const actions=el('div','row');
                actions.append(btn('저장',()=>void save('checklists',[{id:c.id,applicable:+app.checked,value:v.value,unit:unit.value,owner:owner.value,status:st.value,evidence:ev.value,target_day:date.value?toDay(date.value):null}])),
                    btn('정의 수정',async()=>{const fields=await definitionDialog('프로젝트 정의 수정',c,c.group_name,false);if(fields) await save('checklists',[{id:c.id,...fields}]);}),
                    btn('라이브러리 등록',()=>void editUserDefinition(c)),
                    btn('삭제',()=>{if(confirm('이 프로젝트 항목과 Activity 연결을 삭제합니까? 원본 라이브러리는 유지됩니다.')) void save('checklists',[{id:c.id,deleted:true}]);},'danger'));
                td(tr,actions);body.append(tr);
            }
        }
        search.oninput=fill; main.append(tools,wrap);fill();
    }
    function records() { const tableName = menu === 'BoD' ? 'bod' : menu === '성과품' ? 'deliverables' : 'decisions'; const isD = tableName === 'decisions', isB = tableName === 'bod'; heading(menu, '독립 관리 개체'); const tools = el('div', 'toolbar'); tools.append(btn('+ 항목', () => { const title = prompt('항목명'); if (title)
        void save(tableName, [{ title }]); }, 'primary')); main.append(tools); const { wrap, body } = table(['항목', ...(isB || isD ? ['값'] : []), ...(isB ? ['단위'] : []), '담당', '상태', '근거', ...(!isD ? ['목표일'] : []), '']); for (const r of data![tableName]) {
        const tr = el('tr'), title = input(r.title), owner = input(r.owner), st = input(r.status), ev = input(r.evidence);
        const value = input('value' in r ? r.value : ''), unit = input('unit' in r ? r.unit : ''), day = input('target_day' in r && r.target_day != null ? fromDay(r.target_day) : '', 'date');
        td(tr, title);
        if (isB || isD)
            td(tr, value);
        if (isB)
            td(tr, unit);
        [owner, st, ev].forEach(x => td(tr, x));
        if (!isD)
            td(tr, day);
        const action = el('div', 'row');
        action.append(btn('저장', () => void save(tableName, [{ id: r.id, title: title.value, owner: owner.value, status: st.value, evidence: ev.value, ...(isB || isD ? { value: value.value } : {}), ...(isB ? { unit: unit.value } : {}), ...(!isD ? { target_day: day.value ? toDay(day.value) : null } : {}) }])), btn('삭제', () => { if (confirm('삭제합니까?'))
            void save(tableName, [{ id: r.id, deleted: true }]); }));
        td(tr, action);
        body.append(tr);
    } main.append(wrap); if (isD) {
        const h = el('div', 'body');
        h.append(el('h2', '', '변경이력'));
        for (const r of data!.history.slice(0, 100))
            h.append(el('div', 'muted', `${r.created_at} · ${r.entity} · ${r.before_json ? '변경' : '생성'}${r.after_json ? '' : ' / 삭제'}`));
        main.append(h);
    } }
    function newActivity(group: string, start = today(), end = start + 7, m = 0) { const name = prompt('Activity 업무명'); if (!name?.trim())
        return; const patch = { id: crypto.randomUUID(), group_name: group, name, start_day: start, end_day: m ? start : end, milestone: m, sort_order: Math.max(0, ...data!.activities.map(a => a.sort_order)) + 10 }; void command({ op: 'save', table: 'activities', patches: [patch] }, { before: [{ id: patch.id, deleted: true }], after: [patch] }); }
    function activities() { heading('Activities', '일정 및 체크리스트 연결'); const t = el('div', 'toolbar'); t.append(btn('+ Activity', () => newActivity('설계 총괄'), 'primary')); main.append(t); const { wrap, body } = table(['공종', 'Activity', '착수', '종료 (exclusive)', '상태', '연결', '']); for (const a of data!.activities) {
        const tr = el('tr');
        for (const v of [a.group_name, a.name, fromDay(a.start_day), fromDay(a.end_day), a.status, String(data!.links.filter(x => x.activity_id === a.id).length)])
            td(tr, v);
        td(tr, btn('일정 편집', () => { selected = a.id; menu = 'Master Schedule'; render(); }));
        body.append(tr);
    } main.append(wrap); }
    function cpm() {
        heading('CPM', '저장 일정의 기간으로 계산한 달력일 기준 네트워크 분석');
        const p = data!;
        const info = el('div','body');
        info.append(el('p','muted','프로젝트 시작은 적용 Activity 중 가장 이른 저장 착수일입니다. 계산 일정은 원본을 변경하지 않으며, 근무일 달력과 실제 진척은 아직 반영하지 않습니다. 종료일은 미포함 경계일입니다.'));
        main.append(info);
        const names = new Map(p.activities.map(a=>[a.id,a.group_name+' / '+a.name]));
        const activitySelect = (id:string) => {
            const control=el('select');
            const empty=el('option','','선택');empty.value='';control.append(empty);
            for(const a of p.activities){const o=el('option','',names.get(a.id)!);o.value=a.id;control.append(o);}
            control.value=id;return control;
        };
        const relations = table(['선행 Activity','후행 Activity','유형','Lag (일)','저장 일정 위반','']);
        let result: ReturnType<typeof analyzeCpm> | undefined;
        try {result=analyzeCpm(p.activities,p.dependencies);}catch(e){info.append(el('p','status error',String(e)));}
        const deficits = new Map(result?.violations.map(v=>[v.id,v.deficit])??[]);
        const excluded = new Set(result?.excludedEdges??[]);
        function relationRow(id:string,from:string,to:string,kind:string,lag:number){
            const tr=el('tr'), pred=activitySelect(from),succ=activitySelect(to),k=sel(['FS','SS','FF','SF'],kind,()=>{}),l=input(String(lag),'number');
            l.step='1'; [pred,succ,k,l].forEach(c=>td(tr,c));
            td(tr,!id?'—':excluded.has(id)?'미적용':deficits.has(id)?String(deficits.get(id))+'일':'—');
            const actions=el('div','row');
            actions.append(btn(id?'저장':'추가',()=>{
                if(!pred.value||!succ.value||pred.value===succ.value||!l.value.trim()||!Number.isSafeInteger(Number(l.value))){say('선후행 대상과 정수 Lag를 확인하세요.',true);return;}
                void save('dependencies',[{...(id?{id}:{}),predecessor_id:pred.value,successor_id:succ.value,kind:k.value,lag_days:Number(l.value)}]);
            }));
            if(id)actions.append(btn('삭제',()=>void save('dependencies',[{id,deleted:true}])));
            td(tr,actions);relations.body.append(tr);
        }
        for(const d of p.dependencies)relationRow(d.id,d.predecessor_id,d.successor_id,d.kind,d.lag_days);
        relationRow('','','','FS',0);
        const relHeading=el('div','body');relHeading.append(el('h2','','선후행 관계'));main.append(relHeading,relations.wrap);
        if(!result)return;
        const summaryBox=el('div','body');
        summaryBox.append(el('h2','','계산 결과'),el('p','',result.start===null||result.finish===null?'적용 Activity 없음':fromDay(result.start)+' ~ '+fromDay(result.finish)+' / '+(result.finish-result.start)+'일'),el('p','muted','저장 일정 위반 '+result.violations.length+'건 / 미적용 관계 '+result.excludedEdges.length+'건'));
        main.append(summaryBox);
        const output=table(['Activity','기간','ES','EF','LS','LF','TF','FF','주공정']);
        for(const row of result.rows){
            const tr=el('tr');if(row.critical)tr.className='critical-row';
            [names.get(row.id)??row.id,String(row.duration),fromDay(row.earlyStart),fromDay(row.earlyFinish),fromDay(row.lateStart),fromDay(row.lateFinish),String(row.totalFloat),String(row.freeFloat),row.critical?'Critical':''].forEach(v=>td(tr,v));
            output.body.append(tr);
        }
        main.append(output.wrap);
    }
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
        const all = data!.activities.filter(a => (!hideNA || a.applicable) && (!printOnly || a.printable));
        const origin = originOverride ?? monday(Math.min(today(), ...all.map(a => a.start_day))) - 7;
        const end = Math.max(origin + 140, today() + 42, ...all.map(a => a.end_day + 35));
        const ppd = ({ day: 30, week: 12, month: 4 }[scale]) * zoom;
        const left = 274, header = 66, rowH = 30;
        const w = Math.max(950, left + (end - origin) * ppd);
        type Row = {
            g: string;
            a?: Activity;
            y: number;
            group: boolean;
            items?: Activity[];
        };
        const rows: Row[] = [];
        let y = header;
        for (const g of groups) {
            const items = all.filter(a => a.group_name === g);
            rows.push({ g, y, group: true, items });
            y += rowH;
            if (!summary && !collapsed.has(g)) {
                for (const a of items) {
                    rows.push({ g, a, y, group: false });
                    y += rowH;
                }
            }
        }
        const height = y + 2;
        const s = svg('svg', { width: w, height, viewBox: `0 0 ${w} ${height}`, 'aria-label': '인터랙티브 간트차트' });
        pane.append(s);
        const x = (day: number) => left + dayToX(day, origin, ppd);
        const rect = (x: number, y: number, width: number, height: number, fill: string, extra: Record<string, string | number> = {}) => svg('rect', { x, y, width, height, fill, ...extra });
        const line = (x1: number, y1: number, x2: number, y2: number, stroke = 'var(--line)') => svg('line', { x1, y1, x2, y2, stroke, 'stroke-width': 1 });
        const text = (x: number, y: number, t: string, extra: Record<string, string | number> = {}) => svg('text', { x, y, fill: 'var(--chart-text)', ...extra }, t);
        s.append(rect(0, 0, w, height, 'var(--surface)'), rect(0, 0, w, header, 'var(--chart-header)'));
        for (const row of rows)
            s.append(rect(0, row.y, w, rowH, row.group ? (row.g === '인허가' ? 'var(--chart-permit)' : 'var(--chart-group)') : (row.a?.id === selected ? 'var(--chart-selected)' : 'var(--surface)')), line(0, row.y + rowH, w, row.y + rowH));
        for (const [i, heads] of [yearHeaders(origin, end), monthHeaders(origin, end), weekHeaders(origin, end, scale)].entries()) {
            const yy = i * 22;
            for (const v of heads) {
                s.append(line(x(v.start), yy, x(v.start), i === 2 ? height : yy + 22), text((x(v.start) + x(v.end)) / 2, yy + 15, v.label, { 'text-anchor': 'middle', 'font-size': 11 }));
            }
            s.append(line(left, yy + 22, w, yy + 22));
        }
        const now = x(today());
        s.append(svg('line', { x1: now, y1: header, x2: now, y2: height, stroke: 'var(--chart-today)', 'stroke-dasharray': '4 3' }));
        s.append(rect(0, 0, left, header, 'var(--chart-label-bg)'), text(12, 18, '공종 / Activity'), text(12, 44, '주요일정 · 설계일정'), line(left, 0, left, height, 'var(--chart-divider)'));
        function shape(a: Activity, y: number, preview = false) { const start = x(a.start_day), finish = x(a.end_day), mid = y + 15; const g = svg('g', { 'data-id': a.id }); const color = preview ? 'var(--chart-preview)' : a.group_name === '인허가' ? 'var(--chart-permit-bar)' : a.status === '완료' ? 'var(--chart-done)' : 'var(--chart-bar)'; if (a.milestone) {
            const p = svg('polygon', { points: `${start},${mid - 8} ${start + 8},${mid} ${start},${mid + 8} ${start - 8},${mid}`, fill: color, class: 'milestone', tabindex: 0, 'aria-label': a.name, 'data-mode': 'move' });
            g.append(p);
            if (showLabel)
                g.append(text(start + 12, mid + 4, a.name));
        }
        else {
            const ww = Math.max(2, finish - start), tip = Math.min(7, ww / 4);
            const p = svg('polygon', { points: `${start},${mid} ${start + tip},${mid - 9} ${finish - tip},${mid - 9} ${finish},${mid} ${finish - tip},${mid + 9} ${start + tip},${mid + 9}`, fill: color, class: 'bar', tabindex: 0, 'aria-label': a.name, 'data-mode': 'move' });
            g.append(p);
            const hw = Math.min(9, ww / 3);
            g.append(rect(start, mid - 12, hw, 24, 'transparent', { class: 'handle', 'data-mode': 'start' }), rect(finish - hw, mid - 12, hw, 24, 'transparent', { class: 'handle', 'data-mode': 'end' }));
            if (showLabel && ww > 25) {
                const max = Math.floor((ww - 12) / 12);
                const label = a.name.length > max ? a.name.slice(0, Math.max(1, max - 1)) + '…' : a.name;
                g.append(text(start + ww / 2, mid + 4, label, { 'text-anchor': 'middle', fill: 'var(--chart-bar-text)' }));
            }
        } return g; }
        for (const row of rows) {
            const yy = row.y;
            if (row.group) {
                const bg = rect(left, yy, w - left, rowH, 'transparent', { class: 'empty-row', 'data-group': row.g });
                s.append(bg);
                if ((summary || collapsed.has(row.g)) && row.items?.length) {
                    const lo = Math.min(...row.items.map(a => a.start_day)), hi = Math.max(...row.items.map(a => a.end_day));
                    s.append(rect(x(lo), yy + 11, Math.max(4, x(hi) - x(lo)), 8, 'var(--chart-summary)', { 'pointer-events': 'none' }));
                }
                const label = rect(0, yy, left, rowH, 'transparent', { class: 'row-label' });
                label.onclick = () => { collapsed.has(row.g) ? collapsed.delete(row.g) : collapsed.add(row.g); render(); };
                s.append(label, text(10, yy + 19, (collapsed.has(row.g) || summary ? '▸ ' : '▾ ') + row.g, { 'font-weight': 600 }), text(left - 12, yy + 19, String(row.items?.length ?? 0), { 'text-anchor': 'end' }));
            }
            else if (row.a) {
                const a = row.a, lab = rect(0, yy, left, rowH, 'transparent', { class: 'row-label' });
                lab.onclick = () => { selected = a.id; render(); };
                s.append(lab, text(20, yy + 19, a.name.length > 19 ? a.name.slice(0, 19) + '…' : a.name), rect(left - 24, yy + 3, 20, rowH - 6, 'transparent', { class: 'reorder', 'data-reorder': a.id }), text(left - 13, yy + 19, '≡', { 'text-anchor': 'middle', fill: 'var(--chart-reorder)' }), shape(a, yy));
            }
        }
        // Single pointer gesture: preview only; server mutation occurs at pointerup.
        type Gesture = {
            id: number;
            mode: DragMode | 'create' | 'reorder';
            a?: Activity;
            g: string;
            rowY: number;
            startX: number;
            startY: number;
            startScrollX: number;
            startScrollY: number;
            preview?: ReturnType<typeof dateRange>;
            node?: SVGElement;
            capture: Element;
            old?: SVGElement;
        };
        let gesture: Gesture | undefined;
        const px = (e: PointerEvent) => e.clientX - pane.getBoundingClientRect().left + pane.scrollLeft;
        const py = (e: PointerEvent) => e.clientY - pane.getBoundingClientRect().top + pane.scrollTop;
        function drawPreview(t: Gesture) { t.node?.remove(); if (t.mode === 'reorder') {
            const target = rows.find(r => t.rowY >= r.y && t.rowY < r.y + rowH);
            if (target)
                t.node = line(0, target.y, w, target.y, 'var(--chart-drop)');
        }
        else if (t.preview) {
            if (t.a) {
                t.node = shape({ ...t.a, ...t.preview }, t.rowY, true);
                t.old?.setAttribute('opacity', '.2');
            }
            else
                t.node = rect(x(t.preview.start_day), t.rowY + 6, Math.max(2, x(t.preview.end_day) - x(t.preview.start_day)), 18, 'var(--chart-preview)', { 'pointer-events': 'none' });
        } if (t.node) {
            t.node.setAttribute('pointer-events', 'none');
            s.append(t.node);
        } }
        s.addEventListener('pointerdown', e => { if (e.button !== 0 || busy)
            return; const target = e.target as SVGElement; const id = target.closest('[data-id]')?.getAttribute('data-id') ?? target.getAttribute('data-reorder'); const a = all.find(a => a.id === id); const g = target.getAttribute('data-group'); const mode = target.getAttribute('data-mode') as DragMode | null; if (!g && !a)
            return; if (a && !mode && !target.hasAttribute('data-reorder'))
            return; const row = rows.find(r => a ? r.a?.id === a.id : r.group && r.g === g); if (!row)
            return; gesture = { id: e.pointerId, mode: g ? 'create' : target.hasAttribute('data-reorder') ? 'reorder' : mode!, a, g: row.g, rowY: row.y, startX: px(e), startY: py(e), startScrollX: pane.scrollLeft, startScrollY: pane.scrollTop, capture: s, old: a ? target.closest('[data-id]') as SVGElement : undefined }; s.setPointerCapture(e.pointerId); e.preventDefault(); });
        function update(e: PointerEvent) { const t = gesture; if (!t || e.pointerId !== t.id)
            return; const delta = (px(e) - t.startX) / ppd; if (t.mode === 'reorder') {
            t.rowY = py(e);
        }
        else if (t.mode === 'create') {
            const a = Math.round(xToDay(t.startX - left, origin, ppd)), b = a + snapDelta(delta, snap);
            t.preview = dateRange(a, b);
        }
        else if (t.a)
            t.preview = dragDates(t.a, t.mode, delta, snap); drawPreview(t); if (t.preview)
            say(`미리보기 · ${fromDay(t.preview.start_day)} → ${fromDay(t.preview.end_day)}`); }
        s.addEventListener('pointermove', update);
        function clear() { const t = gesture; if (!t)
            return; gesture = undefined; t.node?.remove(); t.old?.removeAttribute('opacity'); if (s.hasPointerCapture(t.id))
            s.releasePointerCapture(t.id); return t; }
        s.addEventListener('pointerup', e => { if (!gesture || e.pointerId !== gesture.id)
            return; const moved = Math.abs(px(e) - gesture.startX) > 3 || Math.abs(py(e) - gesture.startY) > 3; if (moved)
            update(e); const t = clear(); if (!t)
            return; if (!moved) {
            if (t.a) {
                selected = t.a.id;
                render();
            }
            return;
        } if (t.mode === 'create' && t.preview)
            newActivity(t.g, t.preview.start_day, t.preview.end_day);
        else if (t.mode === 'reorder' && t.a) {
            const target = rows.find(r => r.a && r.g === t.g && t.rowY >= r.y && t.rowY < r.y + rowH)?.a;
            if (target && target.id !== t.a.id) {
                const ordered = data!.activities.filter(a => a.group_name === t.g);
                const from = ordered.findIndex(a => a.id === t.a!.id), to = ordered.findIndex(a => a.id === target.id);
                const [item] = ordered.splice(from, 1);
                if (item) {
                    ordered.splice(to, 0, item);
                    void activityPatch(ordered.map((a, i) => ({ id: a.id, sort_order: i * 10 })));
                }
            }
        }
        else if (t.a && t.preview && (t.preview.start_day !== t.a.start_day || t.preview.end_day !== t.a.end_day))
            void activityPatch([{ id: t.a.id, ...t.preview }]);
        else
            say('변경 없음'); });
        s.addEventListener('pointercancel', () => { clear(); say('일정 변경 취소'); });
        s.addEventListener('lostpointercapture', () => { if (gesture) {
            clear();
            say('일정 변경 취소');
        } });
        s.addEventListener('dblclick', e => { const id = (e.target as SVGElement).closest('[data-id]')?.getAttribute('data-id'); if (id) {
            selected = id;
            render();
        } });
        s.addEventListener('keydown', e => { if (e.key === 'Escape') {
            clear();
            say('일정 변경 취소');
            return;
        } const id = (e.target as SVGElement).closest('[data-id]')?.getAttribute('data-id'); const a = all.find(a => a.id === id); if (!a || !['ArrowLeft', 'ArrowRight', 'Enter'].includes(e.key))
            return; e.preventDefault(); if (e.key === 'Enter') {
            selected = a.id;
            render();
            return;
        } const n = (e.key === 'ArrowLeft' ? -1 : 1) * (snap === 'week' ? 7 : snap === 'half-week' ? 3 : 1); const mode = e.shiftKey ? 'end' : e.altKey ? 'start' : 'move'; void activityPatch([{ id: a.id, ...dragDates(a, mode, n, 'day') }]).then(() => { const target = main.querySelector<SVGElement>(`[data-id="${a.id}"] [data-mode="move"]`); target?.focus(); }); });
        pane.scrollLeft = scrollX;
        pane.scrollTop = scrollY;
        pane.addEventListener('scroll', () => { scrollX = pane.scrollLeft; scrollY = pane.scrollTop; });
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
    return () => { disposed = true; root.replaceChildren(); };
}
