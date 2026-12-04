import {useState,useRef} from 'react';
import {today,type Snapshot} from '../../core/model.ts';
import {monday} from '../../core/timeline.ts';
import type {WorkspaceState,WorkspaceActions} from '../../client/workspace-contract.ts';
import {WorkspaceHeading} from '../../components/layout/workspace-heading.tsx';
import {Button} from '../../components/ui/button.tsx';
import {ScheduleToolbar,type ScheduleView} from './schedule-toolbar.tsx';
import {GanttTimeline} from './gantt-timeline.tsx';
import {ActivityDetailPanel} from './activity-detail-panel.tsx';
import type {ActivitySeed} from './activity-create-dialog.tsx';

const defaults:ScheduleView={scale:'week',snap:'half-week',zoom:1,hideNA:true,printOnly:false,summary:false,showLabel:true};
export function ScheduleWorkspace({state,snapshot,actions,onCreate}:{state:WorkspaceState;snapshot:Snapshot;actions:WorkspaceActions;onCreate(seed:ActivitySeed):void}){
  const [view,setView]=useState(defaults),[collapsed,setCollapsed]=useState<ReadonlySet<string>>(new Set()),[resetKey,setResetKey]=useState(0);
  const scroll=useRef({x:0,y:0});
  const selected=snapshot.activities.find(a=>a.id===state.selectedActivityId);
  function reset(originOverride?:number){scroll.current={x:0,y:scroll.current.y};setView(v=>({...v,originOverride}));setResetKey(k=>k+1);}
  return <section className="react-workspace schedule-workspace">
    <WorkspaceHeading title="Master Schedule" description="설계 마스터스케줄 · 실제 달력 기반"><div className="row"><Button variant="primary" disabled={state.busy} onClick={()=>onCreate({group:'설계 총괄'})}>+ Activity</Button><Button disabled={state.busy} onClick={()=>onCreate({group:'설계 총괄',start:today(),end:today(),milestone:true})}>+ 마일스톤</Button></div></WorkspaceHeading>
    <ScheduleToolbar view={view} busy={state.busy} canUndo={state.canUndo} canRedo={state.canRedo} onChange={patch=>setView(v=>({...v,...patch}))} onUndo={actions.undo} onRedo={actions.redo} onToday={()=>reset(monday(today())-7)} onFit={()=>reset()}/>
    <div className="schedule">
      <GanttTimeline activities={snapshot.activities} view={view} selected={state.selectedActivityId} collapsed={collapsed} busy={state.busy} scroll={scroll} resetKey={resetKey} onSelect={actions.editActivity} onToggle={g=>setCollapsed(previous=>{const next=new Set(previous);next.has(g)?next.delete(g):next.add(g);return next;})} onCreate={onCreate} onPatch={actions.updateActivities} onStatus={actions.report}/>
      {selected&&<ActivityDetailPanel key={JSON.stringify(selected)} activity={selected} snapshot={snapshot} busy={state.busy} actions={actions}/>}
    </div>
  </section>;
}
