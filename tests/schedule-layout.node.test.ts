import test from 'node:test';
import assert from 'node:assert/strict';
import {buildScheduleLayout,type LayoutOptions} from '../app/features/schedule/schedule-layout.ts';
import {groups,type Activity} from '../app/core/model.ts';

const activity=(id:string,group:string,start:number,end:number,applicable=1,printable=1):Activity=>({id,project_id:'p',group_name:group,name:id,start_day:start,end_day:end,milestone:0,sort_order:0,applicable,printable,status:'미착수',note:''});
const defaults:LayoutOptions={hideNA:true,printOnly:false,summary:false,collapsed:new Set(),scale:'week',zoom:1,today:100};
test('schedule row and coordinate model preserves group order, filters and summary',()=>{
  const data=[activity('a','건축',90,120),activity('b','구조',100,130,0),activity('c','전기',95,105,1,0)];
  const layout=buildScheduleLayout(data,defaults);
  assert.deepEqual(layout.rows.filter(r=>r.group).map(r=>r.g),[...groups]);
  assert.deepEqual(layout.rows.flatMap(r=>r.a?[r.a.id]:[]),['a','c']);
  assert.equal(layout.x(layout.origin),274);
  assert.equal(layout.x(layout.origin+7)-layout.x(layout.origin),84);
  assert.equal(layout.height,66+(groups.length+2)*30+2);
  const collapsed=buildScheduleLayout(data,{...defaults,collapsed:new Set(['건축']),printOnly:true});
  assert.equal(collapsed.rows.filter(r=>r.a).length,0);
  assert.equal(collapsed.rows.find(r=>r.g==='건축')?.items?.[0]?.id,'a');
  assert.equal(buildScheduleLayout(data,{...defaults,summary:true}).rows.length,groups.length);
});

test('adjustable frozen label width preserves the day scale and clamps bounds',()=>{
  const data=[activity('a','건축',90,120)];
  for(const [requested,expected] of [[100,180],[320,320],[900,440],[NaN,274]]){
    const layout=buildScheduleLayout(data,{...defaults,labelWidth:requested});
    assert.equal(layout.left,expected);
    assert.equal(layout.x(layout.origin),expected);
    assert.equal(layout.x(layout.origin+7)-layout.x(layout.origin),84);
  }
});
