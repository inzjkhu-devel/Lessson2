'use client';
import {useEffect,useMemo,useState} from 'react';
import {Activity,BookOpen,CalendarDays,ChartNoAxesCombined,ChevronRight,Clock3,GitFork,LayoutDashboard,Menu,Moon,Plus,RotateCcw,Sparkles,Sun,TriangleAlert,UserRound,X,FileText,CircleCheck,PanelTop,CalendarX2} from 'lucide-react';
import {motion} from 'framer-motion';
import {Area,AreaChart,CartesianGrid,ResponsiveContainer,Tooltip,XAxis,YAxis,PieChart,Pie,Cell,BarChart,Bar} from 'recharts';
import type {Locale,WorkspaceData,Plan,Lesson,Scenario} from '../lib/model';
import {translate,type Word} from '../lib/i18n';
import {demo} from '../lib/demo';
import {approve,cancel,metrics,recover,topology,undo} from '../lib/engine.mjs';
import {CalendarPane,DependencyPane} from './visuals';
import {Curriculum,ProfilePane,Reports} from './forms';
import {cloud} from '../lib/cloud';
import {Button} from './ui/button';
const pages=[['overview',LayoutDashboard],['plan',BookOpen],['calendar',CalendarDays],['recovery',Sparkles],['graph',GitFork],['simulator',Activity],['analytics',ChartNoAxesCombined],['reports',FileText]] as const;
type Page=typeof pages[number][0]|'profile'|'landing';
const colors=['#4f6cf0','#f5a74c','#10b981','#ed617a'];
const localeCodes={kk:'kk-KZ',ru:'ru-KZ',en:'en-GB'};
const months={kk:['қаң.','ақп.','нау.','сәу.','мам.','мау.','шіл.','там.','қыр.','қаз.','қар.','жел.'],ru:['янв.','февр.','мар.','апр.','мая','июня','июля','авг.','сент.','окт.','нояб.','дек.'],en:['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']};
const storage='lessonrecovery-v1-';
const recoveryLabels={
 kk:{batch:'Бірнеше сабақты болдырмау',start:'Басталу күні',end:'Аяқталу күні',preview:'Болдырылатын сабақтар',protected:'Өткізілген және бекітілген сабақтар сақталады.',before:'Өзгеріске дейін',after:'Өзгерістен кейін',compare:'Кестені салыстыру',changed:'Өзгерді',lessons:'сабақ',empty:'Бұл аралықта болдырылатын сабақ жоқ.'},
 ru:{batch:'Отменить несколько уроков',start:'Начало периода',end:'Конец периода',preview:'Уроки к отмене',protected:'Проведённые уроки и занятия с фиксированной датой сохраняются.',before:'До восстановления',after:'После восстановления',compare:'Сравнить расписание',changed:'Изменено',lessons:'уроков',empty:'В этом периоде нет уроков, которые можно отменить.'},
 en:{batch:'Cancel multiple lessons',start:'Start date',end:'End date',preview:'Lessons to cancel',protected:'Completed and fixed lessons are kept.',before:'Before recovery',after:'After recovery',compare:'Compare schedules',changed:'Changed',lessons:'lessons',empty:'No eligible lessons in this date range.'}
};

const riskLabels={
 kk:{title:'Бақылау жұмысына дейінгі қор',intro:'Бақылау жұмысы мен оған қажет тақырыптардың кестесін тексереміз. Әр оқу күні жеке қаралады.',assessment:'Бекітілген бағалау',none:'Алдағы бекітілген бағалау жоқ.',ready:'Ағымдағы кестеде бағалау күнін сақтауға болады.',already:'Қазіргі сағаттармен бағалау күніне дейінгі жоспар табылмады.',unknown:'Іздеу шегіне жетті. Нәтиже анықталмады.',safe:'Бағалау күнін сақтауға болады',risk:'Бағалау күніне қауіп төнеді',chain:'Қажетті тақырыптар',days:'Қауіпсіз күндер',advice:'Бағалауға дейін қосымша сағаттарды растаңыз немесе оқу жоспарын қарап шығыңыз.',noDays:'Бағалауға дейін тексерілетін жоспарланған күндер жоқ.'},
 ru:{title:'Запас до срыва контрольной',intro:'Проверяем контрольную и необходимые для неё темы. Потеря каждого учебного дня моделируется отдельно.',assessment:'Фиксированное оценивание',none:'Нет предстоящих контрольных с фиксированными датами.',ready:'На текущем расписании контрольную можно сохранить.',already:'При текущей доступности часов выполнить подготовку к контрольной не удаётся.',unknown:'Поиск достиг лимита. Результат не определён.',safe:'Дату контрольной можно сохранить',risk:'Дата контрольной под угрозой',chain:'Необходимые темы',days:'Безопасных дней',advice:'Подтвердите дополнительные часы до контрольной или проверьте учебный план.',noDays:'До контрольной нет запланированных учебных дней для проверки.'},
 en:{title:'Assessment disruption buffer',intro:'Checks the assessment and its prerequisites. Each teaching day is tested as a separate loss.',assessment:'Fixed assessment',none:'There are no upcoming assessments with fixed dates.',ready:'The date can be kept under the current schedule.',already:'The available hours do not support preparation by this date.',unknown:'The search reached its limit. The result is unknown.',safe:'The assessment date can be kept',risk:'The assessment date is at risk',chain:'Prerequisite topics',days:'Safe days',advice:'Confirm additional hours before the assessment or review the curriculum.',noDays:'There are no scheduled teaching days to test before this assessment.'}
};

function projectAssessment(plan:Plan,assessment:Lesson){
 const relevant=new Set<string>();
 const byId=new Map(plan.topics.map(topic=>[topic.id,topic]));
 function addPrerequisites(id:string){
   if(relevant.has(id))return;
   relevant.add(id);
   byId.get(id)?.deps.forEach(addPrerequisites);
 }
 addPrerequisites(assessment.topic);
 const topics=plan.topics.filter(topic=>relevant.has(topic.id));
 const occupied=new Map<string,number>();
 for(const lesson of plan.lessons){
   if(relevant.has(lesson.topic)||!(lesson.status==='done'||(lesson.fixed&&lesson.status!=='cancelled')))continue;
   const date=lesson.status==='done'?lesson.actual||lesson.date:lesson.date;
   occupied.set(date,(occupied.get(date)||0)+lesson.hours);
 }
 const counted=new Map<string,number>();
 const slots=plan.slots.filter(slot=>slot.date<=assessment.date).sort((a,b)=>Number(a.extra)-Number(b.extra)).filter(slot=>{
   const count=(counted.get(slot.date)||0)+1;
   counted.set(slot.date,count);
   if(count>plan.dailyLimit)return false;
   const used=occupied.get(slot.date)||0;
   if(used===0)return true;
   occupied.set(slot.date,used-1);
   return false;
 });
 const scoped:Plan={...plan,topics,slots,lessons:plan.lessons.filter(lesson=>relevant.has(lesson.topic)&&(lesson.status==='done'||lesson.date<=assessment.date))};
 const protectsDate=(input:Plan)=>{
   const result=recover(input,10000);
   const feasible=result.scenarios.filter(scenario=>scenario.scheduled.some(lesson=>lesson.id===assessment.id&&lesson.date===assessment.date));
   return {state:feasible.length?'safe':result.issues.includes('limit')?'unknown':'risk',feasible} as const;
 };
 const baseline=protectsDate(scoped);
 const dates=[...new Set(plan.lessons.filter(lesson=>!lesson.fixed&&(lesson.status==='planned'||lesson.status==='recovered')&&lesson.date<assessment.date&&!plan.blocked.includes(lesson.date)&&slots.some(slot=>slot.date===lesson.date)).map(lesson=>lesson.date))]
   .filter(date=>!plan.lessons.some(lesson=>lesson.date===date&&lesson.fixed&&lesson.status!=='cancelled')).sort();
 const cases=dates.map(date=>({date,...protectsDate({...scoped,blocked:[...scoped.blocked,date]})}));
 return {baseline,cases,topics:(topology(topics)||topics).filter(topic=>topic.id!==assessment.topic)};
}

function AssessmentForecast({plan,lang,t,pretty,openRecovery}:{plan:Plan;lang:Locale;t:(key:Word)=>string;pretty:(date:string)=>string;openRecovery:()=>void}){
 const [open,setOpen]=useState(false);
 const [choice,setChoice]=useState('');
 const copy=riskLabels[lang];
 const assessments=plan.lessons.filter(lesson=>lesson.fixed&&(lesson.status==='planned'||lesson.status==='recovered')).sort((a,b)=>a.date.localeCompare(b.date));
 const selected=assessments.find(lesson=>lesson.id===choice)||assessments[0];
 const forecast=open&&selected?projectAssessment(plan,selected):null;
 return <details className="panel" onToggle={event=>setOpen(event.currentTarget.open)}>
   <summary className="font-semibold">{copy.title}</summary>
   <p className="mt-2">{copy.intro}</p>
   {!selected?<p className="mt-3">{copy.none}</p>:<div className="form-grid"><label>{copy.assessment}<select value={selected.id} onChange={event=>setChoice(event.target.value)}>{assessments.map(lesson=><option key={lesson.id} value={lesson.id}>{pretty(lesson.date)} · {plan.topics.find(topic=>topic.id===lesson.topic)?.title}</option>)}</select></label></div>}
   {forecast&&<div className="mt-3 grid gap-3">
     <p role="status">{copy[forecast.baseline.state==='safe'?'ready':forecast.baseline.state==='risk'?'already':'unknown']}</p>
     {forecast.topics.length>0&&<p><strong>{copy.chain}</strong> · {forecast.topics.map(topic=>topic.title).join(' · ')}</p>}
     {forecast.cases.length===0?<p>{copy.noDays}</p>:<>
       <p><strong>{copy.days} · {forecast.cases.filter(item=>item.state==='safe').length} / {forecast.cases.length}</strong></p>
       <ul className="grid gap-2">{forecast.cases.map(item=><li key={item.date}><details className="rounded-md border border-[var(--border)] p-2">
         <summary className={item.state==='risk'?'font-semibold text-[var(--amber)]':'font-semibold'}>{pretty(item.date)} · {copy[item.state]}</summary>
         <p className="mt-2">{item.state==='safe'?item.feasible.map(scenario=>t(scenario.mode as Word)).join(' · '):item.state==='risk'?copy.advice:copy.unknown}</p>
       </details></li>)}</ul>
     </>}
     <Button variant="outline" onClick={openRecovery}><Sparkles size={16}/>{t('recovery')}</Button>
   </div>}
 </details>;
}

function BatchCancellation({plan,lang,t,onCancel}:{plan:Plan;lang:Locale;t:(key:Word)=>string;onCancel:(next:Plan)=>void}){
 const [start,setStart]=useState('');
 const [end,setEnd]=useState('');
 const copy=recoveryLabels[lang];
 const matching=start&&end&&start<=end?plan.lessons.filter(lesson=>!lesson.fixed&&(lesson.status==='planned'||lesson.status==='recovered')&&lesson.date>=start&&lesson.date<=end).sort((a,b)=>a.date.localeCompare(b.date)):[];
 const hours=matching.reduce((total,lesson)=>total+lesson.hours,0);
 return <details className="panel">
   <summary className="font-semibold">{copy.batch}</summary>
   <p className="mt-2">{copy.protected}</p>
   <form onSubmit={event=>{
     event.preventDefault();
     if(!matching.length)return;
     const form=new FormData(event.currentTarget);
     const reason=String(form.get('reason'));
     const notes=String(form.get('notes')||'').trim();
     onCancel(matching.reduce((current,lesson)=>cancel(current,lesson.id,lesson.hours,reason,form.has('transfer'),notes),plan));
   }}>
     <div className="form-grid">
       <label>{copy.start}<input type="date" required value={start} max={end||undefined} onChange={event=>setStart(event.target.value)}/></label>
       <label>{copy.end}<input type="date" required value={end} min={start||undefined} onChange={event=>setEnd(event.target.value)}/></label>
       <label>{t('reasons')}<select name="reason">{(['weather','event','illness','other'] as const).map(key=><option key={key} value={key}>{t(key)}</option>)}</select></label>
       <label>{t('notes')}<input name="notes"/></label>
       <label className="check"><input type="checkbox" name="transfer" defaultChecked/>{t('transfer')}</label>
     </div>
     <div className="my-3" aria-live="polite">
       {matching.length>0?<><strong>{copy.preview} · {matching.length} {copy.lessons} · {hours} {t('hour')}</strong><ul className="mt-2 space-y-1">{matching.map(lesson=><li key={lesson.id}>{lesson.date} · {plan.topics.find(topic=>topic.id===lesson.topic)?.title} · {lesson.hours} {t('hour')}</li>)}</ul></>:start&&end?<p>{copy.empty}</p>:null}
     </div>
     <Button disabled={!matching.length}><CalendarX2 size={16}/>{copy.batch}</Button>
   </form>
 </details>;
}

function ScheduleComparison({plan,scenario,lang,t,pretty}:{plan:Plan;scenario:Scenario;lang:Locale;t:(key:Word)=>string;pretty:(date:string)=>string}){
 const copy=recoveryLabels[lang];
 const before=plan.lessons.filter(lesson=>lesson.status!=='done');
 const after=scenario.scheduled;
 const dates=[...new Set([...before,...after].map(lesson=>lesson.date))].sort();
 function summarize(lessons:Lesson[]){
   const hours=new Map<string,number>();
   for(const lesson of lessons)if(lesson.status!=='cancelled')hours.set(lesson.topic,(hours.get(lesson.topic)||0)+lesson.hours);
   return JSON.stringify([...hours].sort(([a],[b])=>a.localeCompare(b)));
 }
 function entries(lessons:Lesson[]){
   return lessons.length?<ul className="space-y-1">{lessons.map(lesson=><li key={lesson.id} className={lesson.status==='cancelled'?'opacity-70':''}>{plan.topics.find(topic=>topic.id===lesson.topic)?.title} · {lesson.hours} {t('hour')}{lesson.status==='cancelled'&&<small className="block">{t('cancelled')}</small>}</li>)}</ul>:'—';
 }
 return <details className="mt-3">
   <summary>{copy.compare}</summary>
   <div className="table-scroll"><table><thead><tr><th scope="col">{t('date')}</th><th scope="col">{copy.before}</th><th scope="col">{copy.after}</th></tr></thead><tbody>
     {dates.map(date=>{
       const left=before.filter(lesson=>lesson.date===date);
       const right=after.filter(lesson=>lesson.date===date);
       const changed=summarize(left)!==summarize(right)||left.some(lesson=>lesson.status==='cancelled')&&right.length>0;
       return <tr key={date} style={changed?{background:'var(--soft)'}:undefined}>
         <th scope="row">{pretty(date)}{changed&&<small className="block font-semibold text-[var(--accent)]">{copy.changed}</small>}</th>
         <td className="align-top">{entries(left)}</td><td className="align-top">{entries(right)}</td>
       </tr>;
     })}
   </tbody></table></div>
 </details>;
}
export default function Workspace(){
 const [lang,setLang]=useState<Locale>('kk');
 const [kind,setKind]=useState('algebra');
 const [data,setData]=useState<WorkspaceData>(()=>demo('algebra','kk'));
 const [page,setPage]=useState<Page>('overview');
 const [theme,setTheme]=useState(false);
 const [menu,setMenu]=useState(false);
 const [classPlans,setClassPlans]=useState<{id:string;subject:string;className:string}[]>([]);
 const addLabel={kk:'Сынып пен пән қосу',ru:'Добавить класс и предмет',en:'Add class and subject'}[lang];
 const [ready,setReady]=useState(false);
 const [toast,setToast]=useState('');
 const [selected,setSelected]=useState<Lesson|null>(null);
 const [user,setUser]=useState('');
 const [cloudData,setCloudData]=useState<WorkspaceData|null>(null);
 const [loss,setLoss]=useState(0);
 const [tail,setTail]=useState(false);
 const [simulations,setSimulations]=useState<{loss:number;deficit:number}[]>([]);
 const t=(key:Word)=>translate(lang,key);
 const {plan,original,history,profile}=data;
 const stats=useMemo(()=>metrics(plan),[plan]);
 const result=useMemo(()=>recover(plan),[plan]);
 const simulation=useMemo(()=>{let removed=0;const ordered=[...plan.slots].sort((a,b)=>tail?b.date.localeCompare(a.date):a.date.localeCompare(b.date));return recover({...plan,slots:ordered.filter(s=>s.extra||plan.blocked.includes(s.date)||removed++>=loss)});},[plan,loss,tail]);
 const upcoming=plan.lessons.filter(l=>l.status==='planned'||l.status==='recovered').sort((a,b)=>a.date.localeCompare(b.date));
 const cancelled=plan.lessons.filter(l=>l.status==='cancelled');
 const progress=Math.round(100*stats.done/Math.max(1,stats.total));
 const pretty=(date:string)=>date?Number(date.slice(8,10))+' '+months[lang][Number(date.slice(5,7))-1]:'—';
 useEffect(()=>{
   const settings=JSON.parse(localStorage.getItem(storage+'settings')||'{}');
   const entry=window.location.hash.slice(1);
   const routes:Page[]=[...pages.map(([key])=>key),'profile','landing'];
   const savedPlans=Object.keys(localStorage).filter(key=>key.startsWith(storage+'class-')).flatMap(key=>{try{const {plan}=JSON.parse(localStorage.getItem(key)||'null');return [{id:key.slice(storage.length),subject:String(plan.subject),className:String(plan.className)}];}catch{return [];}});
   const localKind=savedPlans.some(p=>p.id===settings.kind)||settings.kind==='python'?settings.kind:'algebra';
   const initial=localStorage.getItem(storage+localKind);
   Promise.resolve().then(()=>{
     if(routes.includes(entry as Page))setPage(entry as Page);
     setTheme(Boolean(settings.theme));setLang(settings.lang||'kk');setKind(localKind);
     setData(initial?JSON.parse(initial):demo(localKind,settings.lang||'kk'));
     setClassPlans(savedPlans);setReady(true);
   });
   if(!cloud)return;
   const {data:{subscription}}=cloud.auth.onAuthStateChange((_event,session)=>{
     const id=session?.user.id||'';
     setUser(id);
   });
   return ()=>subscription.unsubscribe();
 },[]);
 useEffect(()=>{
   if(!ready)return;
   if(!kind.startsWith('cloud-'))localStorage.setItem(storage+kind,JSON.stringify(data));
   localStorage.setItem(storage+'settings',JSON.stringify({kind:kind.startsWith('cloud-')?'algebra':kind,lang,theme}));
   document.documentElement.dataset.theme=theme?'dark':'light';
   document.documentElement.lang=lang;
 },[data,kind,lang,theme,ready]);
 useEffect(()=>{
   if(!user||!cloud)return;
   let active=true;
   void cloud.from('curriculum_plans').select('snapshot').eq('owner_id',user).eq('label','workspace').maybeSingle().then(({data,error})=>{
     if(!active)return;
     if(error){setToast(error.message);return;}
     if(data?.snapshot){setKind('cloud-'+user);setData(data.snapshot);setCloudData(data.snapshot);}
     else {void cloud?.auth.getUser().then(({data:{user:account}})=>{if(!active)return;const m=account?.user_metadata;const profile={name:String(m?.name||''),school:String(m?.school||''),subject:String(m?.subject||''),classes:String(m?.classes||''),language:String(m?.language||'kk'),year:String(m?.year||'')};const seed=demo('algebra','kk');const empty={...seed.plan,subject:profile.subject,className:profile.classes,topics:[],lessons:[],slots:[]};setKind('cloud-'+user);const accountData={profile,plan:empty,original:empty,history:[]};setData(accountData);setCloudData(accountData);});}
   });
   return ()=>{active=false;};
 },[user]);
 useEffect(()=>{
   if(!toast)return;
   const timer=setTimeout(()=>setToast(''),3300);
   return ()=>clearTimeout(timer);
 },[toast]);
 function persist(next:WorkspaceData){
   setData(next);setToast(t('saved'));
   if(user&&cloud&&kind==='cloud-'+user){
     setCloudData(next);
     void cloud.from('curriculum_plans').upsert({owner_id:user,label:'workspace',snapshot:next},{onConflict:'owner_id,label'}).then(({error})=>{if(error)setToast(error.message);});
   }
 }
 function commit(next:Plan,action:Word,baseline=false){
   if(!topology(next.topics)){setToast(t('dependency'));return;}
   const newTopics=new Set(next.topics.filter(topic=>!plan.topics.some(existing=>existing.id===topic.id)).map(topic=>topic.id));
   const basis=baseline?{...original,subject:next.subject,className:next.className,topics:next.topics,lessons:[...original.lessons,...next.lessons.filter(l=>newTopics.has(l.topic)).map(l=>({...l,status:'planned' as const}))]}:original;
   persist({...data,plan:next,original:basis,history:[...history,{date:new Date().toISOString(),action,plan,original}]});
 }
 function navigate(next:Page){setPage(next);setMenu(false);setSelected(null);window.history.replaceState(null,'','#'+next);window.scrollTo({top:0});}
 function addClass(form:HTMLFormElement){
   const fields=new FormData(form);
   const subject=String(fields.get('subject')||'').trim();
   const className=String(fields.get('className')||'').trim();
   if(!subject||!className){setToast(t('invalid'));return;}
   const existing=classPlans.find(p=>p.subject.toLowerCase()===subject.toLowerCase()&&p.className.toLowerCase()===className.toLowerCase());
   if(existing){switchDemo(existing.id);navigate('plan');return;}
   const id='class-'+crypto.randomUUID();
   const empty:Plan={subject,className,term:plan.term,dailyLimit:plan.dailyLimit,topics:[],lessons:[],slots:[],blocked:[]};
   const next:WorkspaceData={plan:empty,original:empty,history:[],profile:{...profile,subject,classes:className}};
   try{localStorage.setItem(storage+id,JSON.stringify(next));}catch{setToast(t('invalid'));return;}
   setClassPlans(previous=>[...previous,{id,subject,className}]);
   setKind(id);setData(next);navigate('plan');setToast(t('saved'));
 }
 function switchDemo(next:string){
   const saved=localStorage.getItem(storage+next);
   setKind(next);setData(saved?JSON.parse(saved):demo(next,lang));
 }
 function openCloud(next:string){if(cloudData){setKind(next);setData(cloudData);}navigate('profile');}
 function changeLanguage(next:Locale){
   setLang(next);
   if(!history.length&&['algebra','python'].includes(kind))setData(demo(kind,next));
 }
 function apply(s:Scenario){commit(approve(plan,s),'approve');}
 function move(id:string,date:string){
   const l=plan.lessons.find(x=>x.id===id);
   if(!l||l.fixed||l.status==='done'||l.status==='cancelled'||plan.blocked.includes(date))return false;
   const used=plan.lessons.filter(x=>x.id!==id&&x.date===date&&x.status!=='cancelled').reduce((n,x)=>n+x.hours,0);
   const capacity=Math.min(plan.dailyLimit,plan.slots.filter(x=>x.date===date&&!x.extra).length);
   const next=plan.lessons.map(x=>x.id===id?{...x,date,status:'recovered' as const}:x);
   const invalid=plan.topics.some(topic=>topic.deps.some(dep=>next.some(b=>b.topic===topic.id&&b.status!=='cancelled'&&next.some(a=>a.topic===dep&&a.status!=='cancelled'&&a.date>=b.date))));
   if(used+l.hours>capacity||invalid){setToast(t('invalid'));return false;}
   commit({...plan,lessons:next},'moved');return true;
 }
 const chartDates=[...new Set([...original.lessons,...plan.lessons].map(l=>l.date))].sort();
 const chart=chartDates.map(date=>({date:pretty(date),[t('original')]:original.lessons.filter(l=>l.date<=date).reduce((n,l)=>n+l.hours,0),[t('done')]:plan.lessons.filter(l=>l.status==='done'&&(l.actual||l.date)<=date).reduce((n,l)=>n+l.hours,0),[t('current')]:plan.lessons.filter(l=>l.status!=='cancelled'&&l.date<=date).reduce((n,l)=>n+l.hours,0)}));
 const weekly=chartDates.reduce<Record<string,{date:string;[key:string]:string|number}>>((weeks,date)=>{const day=new Date(date+'T12:00:00Z');day.setUTCDate(day.getUTCDate()-(day.getUTCDay()+6)%7);const week=day.toISOString().slice(0,10);const row=weeks[week]??{date:pretty(week),[t('original')]:0,[t('current')]:0};row[t('original')]=Number(row[t('original')])+original.lessons.filter(l=>l.date===date).reduce((n,l)=>n+l.hours,0);row[t('current')]=Number(row[t('current')])+plan.lessons.filter(l=>l.date===date&&l.status!=='cancelled').reduce((n,l)=>n+l.hours,0);weeks[week]=row;return weeks;},{});
 const reasons=['weather','event','illness','other'].map((key,index)=>({name:t(key as Word),value:cancelled.filter(l=>(l.reason||'other')===key).reduce((n,l)=>n+l.hours,0),color:colors[index]})).filter(r=>r.value);
 const cards=[['total',CalendarDays,'blue'],['done',CircleCheck,'green'],['cancelled',CalendarX2,'amber'],['available',Clock3,'purple']] as const;
 function logo(){return <button className="brand" onClick={()=>navigate('landing')}><span className="brand-icon"><BookOpen size={20}/><i/></span><span>Lesson<span>Recovery</span><small>{t('workspace')}</small></span></button>;}
 function scenarioCards(){return <div className="scenario-grid">{result.scenarios.map(s=><article className="panel scenario" key={s.mode}><span className="scenario-id">{s.mode}</span><h2>{t(s.mode as Word)}</h2><p>{t(s.mode==='A'?'AHelp':s.mode==='B'?'BHelp':'CHelp')}</p><dl>{([[t('moved'),s.moved],[t('changed'),s.changed],[t('completion'),s.completion+'%'],[t('extra'),s.extra],[t('end'),pretty(s.end)]]).map(([name,value])=><div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl><ScheduleComparison plan={plan} scenario={s} lang={lang} t={t} pretty={pretty}/><Button onClick={()=>apply(s)}>{t('approve')}</Button></article>)}</div>;}
 return <div className="shell">
  <aside className={'sidebar '+(menu?'open':'')}>{logo()}<div className="side-caption">{t('workspace')}</div>
  <div className="workspace-picker"><span className="workspace-icon"><BookOpen size={17}/></span><select aria-label={t('workspace')} value={kind} onChange={e=>e.target.value.startsWith('cloud-')?openCloud(e.target.value):switchDemo(e.target.value)}><option value="algebra">{demo('algebra',lang).plan.subject} · 8 «А»</option><option value="python">{demo('python',lang).plan.subject} · 8 «А»</option>{classPlans.map(p=><option key={p.id} value={p.id}>{p.subject} · {p.className}</option>)}{user&&<option value={'cloud-'+user}>{t('workspace')}</option>}</select></div>
  {([pages.slice(0,4),pages.slice(4)]).map((group,i)=><nav key={i} aria-label={t(i?'tools':'main')}><p>{t(i?'tools':'main')}</p>{group.map(([key,Icon])=><button key={key} className={page===key?'active':''} onClick={()=>navigate(key)}><Icon size={17}/>{t(key)}{page===key&&<ChevronRight className="chevron" size={14}/>}</button>)}</nav>)}
  <button className="profile-chip" onClick={()=>navigate('profile')}><span>{profile.name.slice(0,1)||<UserRound size={16}/>}</span><strong>{profile.name||t('profile')}<small>{t('teacher')}</small></strong><ChevronRight size={15}/></button></aside>
  <div className="main"><header className="topbar"><div className="breadcrumb"><button className="icon-button mobile" onClick={()=>setMenu(!menu)} aria-label={t('workspace')}><Menu size={20}/></button><PanelTop size={16}/><span>{t('workspace')}</span><ChevronRight size={14}/><strong>{t(page)}</strong></div><div className="top-actions">{['algebra','python'].includes(kind)&&<span className="demo"><i/>{t('demo')}</span>}<select aria-label={t('language')} value={lang} onChange={e=>changeLanguage(e.target.value as Locale)}><option value="kk">ҚАЗ</option><option value="ru">РУС</option><option value="en">ENG</option></select><button className="icon-button theme" onClick={()=>setTheme(!theme)} aria-label={theme?'Light / Ашық':'Dark / Қараңғы'}>{theme?<Sun size={17}/>:<Moon size={17}/>}</button></div></header>
  <motion.main className="content" key={page} initial={ready?{opacity:0,y:5}:false} animate={{opacity:1,y:0}} transition={{duration:.2}}>
  {page==='overview'&&<>
    <div className="overview-hero"><div className="eyebrow"><span/> {plan.subject||t('workspace')} <b>·</b> {plan.className} <b>·</b> {plan.term} {t('quarter')}</div><h1>{t('greeting')}{profile.name?', '+profile.name.split(' ')[0]:''}!</h1><p>{t('summary')}</p><Button onClick={()=>navigate('recovery')}><Sparkles size={16}/>{t('recovery')}</Button><div className="hero-art" aria-hidden="true"><div/><div/><CalendarDays size={104} strokeWidth={1}/><span><CircleCheck size={24}/></span></div></div>
    <div className="stat-grid">{cards.map(([key,Icon,tone])=><article className="panel stat" key={key}><span className={'tile '+tone}><Icon size={19}/></span><p>{t(key)}</p><strong>{stats[key]}</strong><small>{t('hour')}</small></article>)}</div>
    <div className={'alert '+(!stats.deficit?'clear':'')}><span className="tile amber">{stats.deficit?<TriangleAlert size={20}/>:<CircleCheck size={20}/>}</span><div><b>{t('deficit')} · {stats.deficit} {t('hour')}</b><p>{stats.total-stats.done} {t('total').toLowerCase()} · {stats.available} {t('available').toLowerCase()} · {stats.recovered} {t('recovered').toLowerCase()}</p></div><Button variant="outline" onClick={()=>navigate('recovery')}>{t('recovery')}<ChevronRight size={15}/></Button></div>
   </>}
   {!['overview','landing'].includes(page)&&<div className="page-heading"><div className="eyebrow"><span/> {plan.subject} · {plan.className}</div><h1>{t(page)}</h1></div>}
   {(page==='overview'||page==='analytics')&&<><div className="charts-grid"><section className="panel chart"><div className="panel-heading"><div><h2>{t('completion')}</h2><p>{t('trend')}</p></div><span className="percent">{progress}%</span></div><div className="chart-box"><ResponsiveContainer width="100%" height="100%"><AreaChart data={chart} margin={{left:-25,right:12,top:12}}><defs><linearGradient id="fill-chart" x2="0" y2="1"><stop offset="0%" stopColor="#4f6cf0" stopOpacity=".30"/><stop offset="100%" stopColor="#4f6cf0" stopOpacity=".02"/></linearGradient></defs><CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="4 5"/><XAxis dataKey="date" minTickGap={24} tickLine={false} axisLine={false} fontSize={11}/><YAxis tickLine={false} axisLine={false} fontSize={11} allowDecimals={false}/><Tooltip/><Area dataKey={t('original')} type="monotone" stroke="#a5b4fc" strokeDasharray="5 5" fill="transparent"/><Area dataKey={t('done')} type="monotone" stroke="#4f6cf0" strokeWidth={2.5} fill="url(#fill-chart)"/>{page==='analytics'&&<Area dataKey={t('current')} type="monotone" stroke="#10b981" fill="transparent"/>}</AreaChart></ResponsiveContainer></div><div className="chart-key"><span><i/>{t('done')}</span><span><i/>{t('original')}</span></div></section>
   <section className="panel chart"><div className="panel-heading"><div><h2>{t('reasons')}</h2><p>{t('cancelled')}</p></div></div>{reasons.length?<><div className="donut"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={reasons} dataKey="value" innerRadius={46} outerRadius={63} paddingAngle={5} cornerRadius={5} stroke="none">{reasons.map(r=><Cell key={r.name} fill={r.color}/>)}</Pie><Tooltip/></PieChart></ResponsiveContainer><div><strong>{stats.cancelled}</strong><small>{t('hour')}</small></div></div><div className="reason-list">{reasons.map(r=><div key={r.name}><i style={{background:r.color}}/>{r.name}<b>{r.value} {t('hour')}</b></div>)}</div></>:<p>{t('blank')}</p>}</section></div>
   <div className="charts-grid lists"><section className="panel"><div className="panel-heading"><h2>{t('upcoming')}</h2><Button variant="outline" onClick={()=>navigate('calendar')}><CalendarDays size={15}/>{t('calendar')}</Button></div>{upcoming.slice(0,4).map(l=><button className="list-row" key={l.id} onClick={()=>setSelected(l)}><span className="tile blue"><CalendarDays size={17}/></span><div><b>{plan.topics.find(x=>x.id===l.topic)?.title}</b><small>{pretty(l.date)} · {l.hours} {t('hour')}</small></div><ChevronRight size={16}/></button>)}{!upcoming.length&&<p>{t('blank')}</p>}</section><section className="panel"><div className="panel-heading"><h2>{t('affected')}</h2></div>{cancelled.filter(l=>!plan.lessons.some(x=>x.topic===l.topic&&x.status==='recovered')).map(l=><button className="list-row" key={l.id} onClick={()=>navigate('recovery')}><span className="tile amber"><Clock3 size={17}/></span><div><b>{plan.topics.find(x=>x.id===l.topic)?.title}</b><small>{l.hours} {t('hour')}</small></div><ChevronRight size={16}/></button>)}{!cancelled.length&&<p>{t('blank')}</p>}</section></div>
   {page==='analytics'&&<section className="panel"><div className="panel-heading"><h2>{t('workload')}</h2><p>{t('forecast')} · {Math.round(100*plan.lessons.filter(l=>l.status!=='cancelled').reduce((n,l)=>n+l.hours,0)/Math.max(1,stats.total))}%</p></div><div className="chart-box"><ResponsiveContainer width="100%" height="100%"><BarChart data={Object.values(weekly)}><XAxis dataKey="date"/><YAxis allowDecimals={false}/><Tooltip/><Bar dataKey={t('original')} fill="#a5b4fc"/><Bar dataKey={t('current')} fill="#10b981"/></BarChart></ResponsiveContainer></div></section>}{page==='analytics'&&<section className="panel"><h2>{t('history')}</h2>{history.length?history.map((h,i)=><p key={i}>{new Date(h.date).toLocaleString(localeCodes[lang])} · {t(h.action as Word)}</p>):<p>{t('blank')}</p>}</section>}</>}
   {page==='plan'&&<Curriculum plan={plan} t={t} onSave={next=>commit(next,'edit',true)} notify={()=>setToast(t('invalid'))}/>}
   {page==='calendar'&&<><AssessmentForecast key={kind} plan={plan} lang={lang} t={t} pretty={pretty} openRecovery={()=>navigate('recovery')}/><BatchCancellation key={kind} plan={plan} lang={lang} t={t} onCancel={next=>{commit(next,'cancel');navigate('recovery');}}/><CalendarPane plan={plan} t={t} lang={lang} select={setSelected} move={move} save={next=>commit(next,'calendar')}/></>}
   {page==='recovery'&&<><div className="panel panel-heading"><div><h2>{t('deficit')} · {result.deficit} {t('hour')}</h2><p>{t('extraTip')}</p></div><Button variant="outline" disabled={!history.length} onClick={()=>persist({...data,...undo(history,plan)})}><RotateCcw size={16}/>{t('undo')}</Button></div>{!result.scenarios.length&&<div className="alert"><TriangleAlert size={18}/>{t(result.issues.includes('limit')?'limit':'noScenario')}<Button variant="outline" onClick={()=>navigate('calendar')}>{t('calendar')}</Button></div>}{result.issues.length>0&&<ul className="issues">{result.issues.map(issue=><li key={issue}>{t((issue==='minimum'?'minimumIssue':issue==='fixed'?'fixedIssue':issue) as Word)}</li>)}</ul>}{scenarioCards()}</>}
   {page==='graph'&&<DependencyPane plan={plan} t={t} save={next=>commit(next,'graph')}/>}
   {page==='simulator'&&<section className="panel"><h2>{t('simulation')} · {loss}</h2><div className="button-row">{([['oneLesson',1,false],['oneWeek',4,false],['shortTerm',4,true],['closure',8,false]] as const).map(([key,hours,fromEnd])=><Button key={key} variant="outline" onClick={()=>{setLoss(Math.min(stats.available,hours));setTail(fromEnd);}}>{t(key)}</Button>)}</div><label>{t('simulation')}<input type="range" min="0" max={Math.max(1,stats.available)} value={loss} onChange={e=>setLoss(Number(e.target.value))}/></label><p>{t('deficit')} · {simulation.deficit} {t('hour')}</p><p>{simulation.scenarios.map(s=>t(s.mode as Word)).join(' · ')||t('noScenario')}</p><Button onClick={()=>setSimulations([...simulations,{loss,deficit:simulation.deficit}])}><Plus size={16}/>{t('compare')}</Button><div className="chart-box"><ResponsiveContainer width="100%" height="100%"><BarChart data={[...simulations,{loss,deficit:simulation.deficit}].map(v=>({name:v.loss+' '+t('hour'),[t('deficit')]:v.deficit}))}><XAxis dataKey="name"/><YAxis allowDecimals={false}/><Tooltip/><Bar dataKey={t('deficit')} fill="#4f6cf0" radius={5}/></BarChart></ResponsiveContainer></div></section>}
   {page==='reports'&&<Reports data={data} scenarios={result.scenarios} lang={lang} t={t} notify={()=>setToast(t('invalid'))}/>}
   {page==='profile'&&<><section className="panel"><h2>{addLabel}</h2><p>{({kk:'Әр сынып пен пәннің жоспары осы браузерде бөлек сақталады.',ru:'Планы классов и предметов сохраняются отдельно в этом браузере.',en:'Each class and subject has its own plan in this browser.'})[lang]}</p><form className="form-grid" onSubmit={event=>{event.preventDefault();addClass(event.currentTarget);}}><label>{t('subject')}<input name="subject" required maxLength={100}/></label><label>{t('classes')}<input name="className" required maxLength={60}/></label><Button><Plus size={16}/>{addLabel}</Button></form></section><ProfilePane profile={profile} t={t} user={user} notify={setToast} save={value=>{persist({...data,profile:value,plan:{...plan,subject:value.subject,className:value.classes}});if(kind.startsWith('class-'))setClassPlans(items=>items.map(p=>p.id===kind?{...p,subject:value.subject,className:value.classes}:p));}} signOut={()=>{void cloud?.auth.signOut();setCloudData(null);switchDemo('algebra');}}/></>}
   {page==='landing'&&<><div className="overview-hero landing-hero"><div className="eyebrow"><span/>LessonRecovery</div><h1>{t('slogan')}</h1><p>{t('landingText')}</p><div className="button-row"><Button onClick={()=>navigate('profile')}>{t('start')}</Button><Button variant="outline" onClick={()=>navigate('overview')}>{t('demoOpen')}</Button></div><div className="hero-art"><CalendarDays size={130} strokeWidth={1}/></div></div><div className="landing-steps">{(['plan','calendar','recovery'] as const).map((item,i)=><button className="panel" key={item} onClick={()=>navigate(item)}><span className="tile blue">{i===0?<BookOpen/>:i===1?<CalendarDays/>:<Sparkles/>}</span><h2>{t(item)}</h2></button>)}</div><CalendarPane plan={plan} lang={lang} t={t} select={setSelected} move={move} save={next=>commit(next,'calendar')}/><div className="charts-grid"><article className="panel"><h2>{t('manual')}</h2><p>{t('manualText')}</p></article><article className="panel"><h2>{t('automatic')}</h2><p>{t('automaticText')}</p></article></div><div className="panel"><h2>FAQ</h2><details><summary>{t('deficit')}</summary><p>{t('capacity')} {t('extraTip')}</p></details><details><summary>{t('demoOpen')}</summary><p>{t('demo')} · {demo('algebra',lang).plan.subject} / {demo('python',lang).plan.subject}</p></details></div></>}
   </motion.main></div>
   {selected&&<div className="modal-backdrop" onClick={()=>setSelected(null)}><section className="panel modal" role="dialog" aria-modal="true" aria-label={t('lesson')} onClick={e=>e.stopPropagation()}><div className="panel-heading"><div><h2>{plan.topics.find(x=>x.id===selected.topic)?.title}</h2><p>{pretty(selected.date)} · {selected.hours} {t('hour')} · {t(selected.status)}</p></div><button className="icon-button" aria-label={t('close')} onClick={()=>setSelected(null)}><X size={20}/></button></div>{selected.status==='cancelled'&&selected.transfer===false&&<Button type="button" onClick={()=>{commit({...plan,lessons:plan.lessons.map(l=>l.id===selected.id?{...l,transfer:true}:l)},'transfer');setSelected(null);}}>{t('transfer')}</Button>}{['planned','recovered'].includes(selected.status)&&<><form className="form-grid" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);commit({...plan,lessons:plan.lessons.map(l=>l.id===selected.id?{...l,status:'done',actual:String(f.get('actual'))}:l)},'mark');setSelected(null);}}><label>{t('date')}<input name="actual" type="date" defaultValue={selected.actual||selected.date} required/></label><Button variant="outline">{t('mark')}</Button></form>{!selected.fixed&&<form className="form-grid" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);commit(cancel(plan,selected.id,Number(f.get('hours')),String(f.get('reason')),f.has('transfer'),String(f.get('notes'))),'cancel');setSelected(null);}}><label>{t('cancelled')}<input type="number" min="1" max={selected.hours} required defaultValue={selected.hours} name="hours"/></label><label>{t('reasons')}<select name="reason">{(['weather','event','illness','other'] as const).map(k=><option key={k} value={k}>{t(k)}</option>)}</select></label><label>{t('notes')}<input name="notes"/></label><label className="check"><input type="checkbox" name="transfer" defaultChecked/>{t('transfer')}</label><Button>{t('cancel')}</Button></form>}</>}</section></div>}
   {toast&&<div className="toast" role="status"><CircleCheck size={18}/>{toast}</div>}
  </div>;
}
