'use client';
import {useState} from 'react';
import FullCalendar from '@fullcalendar/react';
import dayGrid from '@fullcalendar/daygrid';
import timeGrid from '@fullcalendar/timegrid';
import interaction from '@fullcalendar/interaction';
import ru from '@fullcalendar/core/locales/ru';
import kk from '@fullcalendar/core/locales/kk';
import {Background,Controls,ReactFlow} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {Link2,Plus,Trash2} from 'lucide-react';
import type {Lesson,Locale,Plan} from '../lib/model';
import type {Word} from '../lib/i18n';
import {topology} from '../lib/engine.mjs';
import {Button} from './ui/button';
type Common={plan:Plan;t:(key:Word)=>string;save:(plan:Plan)=>void};
export function CalendarPane({plan,t,save,lang,select,move}:Common&{lang:Locale;select:(l:Lesson)=>void;move:(id:string,date:string)=>boolean}){
 const [date,setDate]=useState('');
 const [error,setError]=useState('');
 const [eventType,setEventType]=useState('extra');
 const kazakhMonths=['Қаңтар','Ақпан','Наурыз','Сәуір','Мамыр','Маусым','Шілде','Тамыз','Қыркүйек','Қазан','Қараша','Желтоқсан'];
 const kazakhDays=['Жс','Дс','Сс','Ср','Бс','Жм','Сб'];
 const events=[
   ...plan.lessons.map(l=>({id:l.id,title:plan.topics.find(topic=>topic.id===l.topic)?.title||t('lesson'),start:l.date,allDay:true,editable:!l.fixed&&['planned','recovered'].includes(l.status),color:{planned:'#365be0',recovered:'#ad620f',done:'#08795d',cancelled:'#bd354d'}[l.status]})),
   ...(plan.schoolEvents||[]).map((event,i)=>({id:'school-'+i,title:event.name,start:event.date,allDay:true,editable:false,color:event.kind==='event'?'#7759b0':'#bd354d'})),
   ...plan.blocked.map(d=>({id:'blocked-'+d,start:d,allDay:true,display:'background',color:'#ef4444'})),
   ...[...new Set(plan.slots.filter(s=>s.extra).map(s=>s.date))].map(d=>({id:'extra-'+d,start:d,title:t('extra'),allDay:true,editable:false,color:'#7759b0'}))
 ];
 return <section className="panel calendar-panel"><FullCalendar plugins={[dayGrid,timeGrid,interaction]} locales={[ru,kk]} locale={lang} initialView="dayGridMonth" initialDate={plan.lessons.find(l=>l.status==='planned')?.date||undefined} height="auto" editable eventStartEditable eventDurationEditable={false} events={events}
 headerToolbar={{left:'prev,next today',center:'title',right:'dayGridMonth,timeGridWeek,timeGridDay'}}
 titleFormat={lang==='kk'?({start,end})=>end?start.day+' '+kazakhMonths[start.month]+' – '+end.day+' '+kazakhMonths[end.month]+' '+end.year:kazakhMonths[start.month]+' '+start.year:undefined}
 dayHeaderContent={arg=>lang==='kk'?kazakhDays[arg.date.getDay()]+(arg.view.type==='dayGridMonth'?'':' '+arg.date.getDate()):arg.text}
 buttonText={{today:t('today'),dayGridMonth:t('month'),timeGridWeek:t('week'),timeGridDay:t('day')}}
 dateClick={e=>setDate(e.dateStr.slice(0,10))}
 eventClick={e=>{const lesson=plan.lessons.find(l=>l.id===e.event.id);if(lesson)select(lesson);}}
 eventDrop={e=>{if(!move(e.event.id,e.event.startStr.slice(0,10)))e.revert();}}/>
 <form className="form-grid calendar-form" onSubmit={e=>{
   e.preventDefault();
   const f=new FormData(e.currentTarget);
   const type=String(f.get('type'));
   const hours=Number(f.get('hours'));
   if(['event','holiday','vacation'].includes(type)){
     const name=String(f.get('name')||'').trim();
     if(!name || (type!=='event'&&plan.lessons.some(l=>l.date===date&&l.fixed&&l.status!=='cancelled'))){setError(t('invalid'));return;}
     save({...plan,schoolEvents:[...(plan.schoolEvents||[]),{date,name,kind:type as 'event'|'holiday'|'vacation'}],blocked:type==='event'?[...plan.blocked]:[...new Set([...plan.blocked,date])]});setError('');return;
   }
   if(type==='lesson'){
     const topic=plan.topics.find(item=>item.id===f.get('topic'));
     const occupied=plan.lessons.filter(l=>l.date===date&&l.status!=='cancelled').reduce((n,l)=>n+l.hours,0);
     const assigned=plan.lessons.filter(l=>l.topic===topic?.id&&l.status!=='cancelled').reduce((n,l)=>n+l.hours,0);
     const capacity=Math.min(plan.dailyLimit,plan.slots.filter(s=>s.date===date&&!s.extra).length);
     if(!topic||plan.blocked.includes(date)||occupied+hours>capacity||assigned+hours>topic.hours){setError(t('invalid'));return;}
     save({...plan,lessons:[...plan.lessons,{id:crypto.randomUUID(),date,topic:topic.id,hours,status:'planned',fixed:topic.kind==='assessment'}]});setError('');return;
   }
   if(type==='blocked'){
     if(plan.lessons.some(l=>l.date===date&&l.fixed&&l.status!=='cancelled')){setError(t('fixedIssue'));return;}
     const blocked=plan.blocked.includes(date)?plan.blocked.filter(item=>item!==date):[...plan.blocked,date];
     save({...plan,blocked});setError('');return;
   }
   if(plan.blocked.includes(date)||plan.slots.filter(s=>s.date===date).length+hours>plan.dailyLimit){setError(t('invalid'));return;}
   setError('');save({...plan,slots:[...plan.slots,...Array.from({length:hours},()=>({date,extra:type==='extra'}))]});
 }}>
 <label>{t('date')}<input type="date" required value={date} onChange={e=>setDate(e.target.value)}/></label><label>{t('type')}<select name="type" value={eventType} onChange={e=>setEventType(e.target.value)}>{(['extra','regular','lesson','blocked','holiday','vacation','event'] as const).map(type=><option key={type} value={type}>{t(type)}</option>)}</select></label>{eventType==='lesson'&&<label>{t('topic')}<select name="topic" required>{plan.topics.map(topic=><option key={topic.id} value={topic.id}>{topic.title}</option>)}</select></label>}{['holiday','vacation','event'].includes(eventType)&&<label>{t(eventType as Word)}<input name="name" required/></label>}{['extra','regular','lesson'].includes(eventType)&&<label>{t('hour')}<input name="hours" type="number" min="1" max={plan.dailyLimit} defaultValue="1" required/></label>}<Button><Plus size={16}/>{t('add')}</Button></form>{error&&<p role="alert">{error}</p>}</section>;
}
export function DependencyPane({plan,t,save}:Common){
 const [error,setError]=useState('');
 function add(source:string|null,target:string|null){
   if(!source||!target)return;
   const topics=plan.topics.map(topic=>topic.id===target?{...topic,deps:[...new Set([...topic.deps,source])]}:topic);
   if(!topology(topics)){setError(t('dependency'));return;}
   setError('');save({...plan,topics});
 }
 const nodes=plan.topics.map((topic,i)=>{
  const entries=plan.lessons.filter(l=>l.topic===topic.id);
  const status=entries.some(l=>l.status==='recovered')?'recovered':entries.some(l=>l.status==='cancelled')?'cancelled':entries.some(l=>l.status==='done')?'done':'planned';
  return {id:topic.id,position:{x:(i%4)*215,y:Math.floor(i/4)*115},data:{label:topic.title},className:'flow-node '+status,draggable:false};
 });
 const edges=plan.topics.flatMap(topic=>topic.deps.map(dep=>({id:dep+'-'+topic.id,source:dep,target:topic.id})));
 return <section className="panel"><div style={{height:425}}><ReactFlow nodes={nodes} edges={edges} onConnect={e=>add(e.source,e.target)} fitView><Background/><Controls/></ReactFlow></div>
 <form className="form-grid" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);add(String(f.get('source')),String(f.get('target')));}}><label>{t('graph')}<select name="source">{plan.topics.map(topic=><option key={topic.id} value={topic.id}>{topic.title}</option>)}</select></label><label>{t('topic')}<select name="target">{plan.topics.map(topic=><option key={topic.id} value={topic.id}>{topic.title}</option>)}</select></label><Button><Link2 size={16}/>{t('add')}</Button></form>{error&&<p role="alert">{error}</p>}
 <div className="edge-list">{edges.map(edge=><div key={edge.id}>{plan.topics.find(x=>x.id===edge.source)?.title} → {plan.topics.find(x=>x.id===edge.target)?.title}<button className="icon-button" aria-label={t('edit')} onClick={()=>save({...plan,topics:plan.topics.map(x=>x.id===edge.target?{...x,deps:x.deps.filter(d=>d!==edge.source)}:x)})}><Trash2 size={15}/></button></div>)}</div></section>;
}