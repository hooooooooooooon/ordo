import { groups,type Activity } from '../../core/model.ts';
import { dayToX,monday,type Scale } from '../../core/timeline.ts';

export type ScheduleRow={g:string;a?:Activity;y:number;group:boolean;items?:Activity[]};
export type ScheduleLayout={all:Activity[];origin:number;end:number;ppd:number;left:number;header:number;rowH:number;w:number;height:number;rows:ScheduleRow[];x(day:number):number};
export type LayoutOptions={hideNA:boolean;printOnly:boolean;summary:boolean;collapsed:ReadonlySet<string>;scale:Scale;zoom:number;originOverride?:number;labelWidth?:number;today:number};

export const LABEL_WIDTH = { min: 180, max: 440, initial: 274 } as const;
export function clampLabelWidth(width = LABEL_WIDTH.initial as number): number {
  return Number.isFinite(width) ? Math.round(Math.max(LABEL_WIDTH.min, Math.min(LABEL_WIDTH.max, width))) : LABEL_WIDTH.initial;
}

export function buildScheduleLayout(activities:readonly Activity[], options:LayoutOptions):ScheduleLayout {
  const {hideNA,printOnly,summary,collapsed,scale,zoom,originOverride,today}=options;
  const all=activities.filter(a=>(!hideNA||a.applicable)&&(!printOnly||a.printable));
  const origin=originOverride??monday(all.reduce((n,a)=>Math.min(n,a.start_day),today))-7;
  const end=all.reduce((n,a)=>Math.max(n,a.end_day+35),Math.max(origin+140,today+42));
  const ppd=({day:30,week:12,month:4}[scale])*zoom;
  const left=clampLabelWidth(options.labelWidth),header=66,rowH=30;
  const w=Math.max(950,left+(end-origin)*ppd);
  const rows:ScheduleRow[]=[];
  let y=header;
  const grouped=new Map<string,Activity[]>();
  for(const a of all){const items=grouped.get(a.group_name)??[];items.push(a);grouped.set(a.group_name,items);}
  for(const g of groups){
    const items=grouped.get(g)??[];
    rows.push({g,y,group:true,items});y+=rowH;
    if(!summary&&!collapsed.has(g)){for(const a of items){rows.push({g,a,y,group:false});y+=rowH;}}
  }
  return {all,origin,end,ppd,left,header,rowH,w,height:y+2,rows,x:day=>left+dayToX(day,origin,ppd)};
}
