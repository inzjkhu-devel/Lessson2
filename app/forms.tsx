'use client';
import {useState} from 'react';
import {ArrowDownToLine,FileUp,Plus} from 'lucide-react';
import {z} from 'zod';
import type {Locale,Plan,Profile,Scenario,Topic,WorkspaceData} from '../lib/model';
import type {Word} from '../lib/i18n';
import {metrics} from '../lib/engine.mjs';
import {cloud} from '../lib/cloud';
import {Button} from './ui/button';
type T=(key:Word)=>string;
const topicInput=z.object({title:z.string().trim().min(1),section:z.string(),goals:z.string(),hours:z.coerce.number().int().min(1).max(100),min:z.coerce.number().int().min(1),priority:z.coerce.number().int().min(1).max(5),difficulty:z.coerce.number().int().min(1).max(5),kind:z.enum(['lesson','assessment']),date:z.union([z.iso.date(),z.literal('')])}).refine(row=>row.min<=row.hours);
const fresh={title:'',section:'',goals:'',hours:1,min:1,priority:3,difficulty:3,kind:'lesson'};
function addTopic(plan:Plan,topic:Topic,date:string){
 const next={...plan,topics:[...plan.topics.filter(t=>t.id!==topic.id),topic]};
 if(!date)return next;
 const lesson={id:crypto.randomUUID(),topic:topic.id,date,hours:topic.hours,status:'planned' as const,fixed:topic.kind==='assessment'};
 const lessons=plan.lessons.some(l=>l.topic===topic.id)?plan.lessons:[...plan.lessons,lesson];
 const slots=plan.lessons.some(l=>l.topic===topic.id)?plan.slots:[...plan.slots,...Array.from({length:Math.min(plan.dailyLimit,topic.hours)},()=>({date,extra:false}))];
 return {...next,lessons,slots};
}
export function Curriculum({plan,t,onSave,notify}:{plan:Plan;t:T;onSave:(plan:Plan)=>void;notify:()=>void}){
 const [editing,setEditing]=useState<Topic|null>(null);
 const [preview,setPreview]=useState<z.infer<typeof topicInput>[]>([]);
 async function read(file:File){
   try{
     const x=await import('xlsx');const book=x.read(await file.arrayBuffer(),{type:'array',cellDates:true});
     const sheet=book.Sheets[book.SheetNames[0]];
     const rows=x.utils.sheet_to_json<Record<string,unknown>>(sheet,{defval:''});
     const parsed=rows.map(raw=>{
       const row=Object.fromEntries(Object.entries(raw).map(([key,value])=>[key.toLowerCase().trim(),value]));
       const date=row.date||row[t('date').toLowerCase()]||'';
       return topicInput.parse({title:row.title||row.topic||row[t('topic').toLowerCase()]||'',section:String(row.section||''),goals:String(row.goals||''),hours:row.hours||1,min:row.min||row.hours||1,priority:row.priority||3,difficulty:row.difficulty||3,kind:row.kind==='assessment'?'assessment':'lesson',date:date instanceof Date?date.toISOString().slice(0,10):String(date)});
     });
     if(!parsed.length)throw Error();
     setPreview(parsed);
   }catch{setPreview([]);notify();}
 }
 const inputs=[['title','topic','text'],['section','section','text'],['goals','goals','text'],['hours','total','number'],['min','minimum','number'],['priority','priority','number'],['difficulty','difficulty','number']] as const;
 return <><section className="panel"><div className="panel-heading"><h2>{t('plan')}</h2><label className="button outline file-label"><FileUp size={16}/>{t('import')} Excel / CSV<input type="file" accept=".csv,.xlsx,.xls" onChange={e=>{const f=e.target.files?.[0];if(f)void read(f);e.target.value='';}}/></label></div><div className="table-scroll"><table><thead><tr>{(['topic','section','total','minimum','date','edit'] as const).map(key=><th key={key}>{t(key)}</th>)}</tr></thead><tbody>{plan.topics.map(topic=><tr key={topic.id}><td><b>{topic.title}</b></td><td>{topic.section}</td><td>{topic.hours}</td><td>{topic.min}</td><td>{plan.lessons.find(l=>l.topic===topic.id)?.date||'—'}</td><td><Button variant="outline" onClick={()=>setEditing(topic)}>{t('edit')}</Button></td></tr>)}</tbody></table></div>{!plan.topics.length&&<p>{t('blank')}</p>}</section>
 {preview.length>0&&<section className="panel"><h2>{t('import')}</h2><form onSubmit={e=>{e.preventDefault();try{const next=preview.reduce((p,row)=>{const {date,...values}=topicInput.parse(row);return addTopic(p,{...values,id:crypto.randomUUID(),deps:[]},date);},plan);onSave(next);setPreview([]);}catch{notify();}}}>
 <div className="table-scroll"><table><thead><tr>{[...inputs.map(([,label])=>label),'date'].map(label=><th key={label}>{t(label as Word)}</th>)}</tr></thead><tbody>{preview.map((row,i)=><tr key={i}>{[...inputs,['date','date','date'] as const].map(([field,label,type])=><td key={field}><input aria-label={t(label)} type={type} value={row[field]} onChange={e=>setPreview(preview.map((r,index)=>index===i?{...r,[field]:type==='number'?Number(e.target.value):e.target.value}:r))}/></td>)}</tr>)}</tbody></table></div><div className="button-row"><Button>{t('save')}</Button><Button type="button" variant="outline" onClick={()=>setPreview([])}>{t('close')}</Button></div></form></section>}
 <section className="panel"><h2>{t(editing?'edit':'add')}</h2><form className="form-grid" key={editing?.id||'new'} onSubmit={e=>{e.preventDefault();const form=e.currentTarget;const raw=Object.fromEntries(new FormData(form));const parsed=topicInput.safeParse({...raw,date:raw.date??''});
 if(!parsed.success){notify();return;}const {date,...values}=parsed.data;onSave(addTopic(plan,{...values,id:editing?.id||crypto.randomUUID(),deps:editing?.deps||[]},date));setEditing(null);form.reset();}}>
 {inputs.map(([field,label,type])=><label key={field}>{t(label)}<input type={type} name={field} defaultValue={(editing||fresh)[field]} required={field==='title'||type==='number'} min={type==='number'?1:undefined}/></label>)}
 <label>{t('type')}<select name="kind" defaultValue={editing?.kind||'lesson'}><option value="lesson">{t('lesson')}</option><option value="assessment">{t('assessment')}</option></select></label>
 {!editing&&<label>{t('date')}<input type="date" name="date"/></label>}
 <Button><Plus size={16}/>{t(editing?'save':'add')}</Button>{editing&&<Button type="button" variant="outline" onClick={()=>setEditing(null)}>{t('close')}</Button>}</form></section></>;
}
const fields=[['name','teacher'],['school','school'],['subject','subject'],['classes','classes'],['language','language'],['year','year']] as const;
export function ProfilePane({profile,t,user,save,notify,signOut}:{profile:Profile;t:T;user:string;save:(p:Profile)=>void;notify:(s:string)=>void;signOut:()=>void}){
 const [register,setRegister]=useState(false);
 const [pending,setPending]=useState(false);
 if(cloud&&!user)return <section className="panel"><h2>{t(register?'signUp':'signIn')}</h2><form className="form-grid" onSubmit={async e=>{
   e.preventDefault();if(!cloud)return;const values=Object.fromEntries(new FormData(e.currentTarget));
   const email=String(values.email),password=String(values.password);
   const metadata=Object.fromEntries(fields.map(([key])=>[key,String(values[key]||'')]));
   setPending(true);
   try{const res=register?await cloud.auth.signUp({email,password,options:{data:metadata}}):await cloud.auth.signInWithPassword({email,password});notify(res.error?t('invalid'):res.data.session?t('saved'):t('confirmEmail'));}catch{notify(t('invalid'));}finally{setPending(false);}
 }}>
 <label>{t('email')}<input name="email" required type="email" autoComplete="email"/></label><label>{t('password')}<input name="password" required type="password" minLength={8} autoComplete={register?'new-password':'current-password'}/></label>
 {register&&fields.map(([key,label])=><label key={key}>{t(label)}<input name={key} required/></label>)}
 <Button disabled={pending}>{t(register?'signUp':'signIn')}</Button><Button type="button" variant="outline" onClick={()=>setRegister(!register)}>{t(register?'signIn':'signUp')}</Button></form></section>;
 return <section className="panel"><h2>{t('profile')}</h2><form className="form-grid" key={JSON.stringify(profile)} onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);save(Object.fromEntries(fields.map(([key])=>[key,String(f.get(key)||'').trim()])) as Profile);}}>
 {fields.map(([key,label])=><label key={key}>{t(label)}<input name={key} required defaultValue={profile[key]}/></label>)}
 <Button>{t('save')}</Button>{user&&<Button type="button" variant="outline" onClick={signOut}>{t('signOut')}</Button>}</form></section>;
}
const reportTypes=['original','current','cancelled','history','recovery','deficit'] as const;
export function Reports({data,scenarios,t,lang,notify}:{data:WorkspaceData;scenarios:Scenario[];t:T;lang:Locale;notify:()=>void}){
 const [report,setReport]=useState<typeof reportTypes[number]>('current');

 function rows(){
   const plan=report==='original'?data.original:data.plan;
   const date=new Date().toLocaleString(lang);
   const header=[[t(report)],[t('date'),date],[t('signoff'),'________________'],[t('history'),data.history.map(h=>t(h.action as Word)).join(', ')||t('blank')]];
   if(report==='deficit'){const m=metrics(plan);return [...header,...(['total','done','available','deficit'] as const).map(k=>[t(k),String(m[k])])];}
   if(report==='history')return [...header,...data.history.map(h=>[new Date(h.date).toLocaleString(lang),t(h.action as Word)])];
   if(report==='recovery')return [...header,[t('recovery'),t('moved'),t('changed'),t('extra'),t('completion'),t('end')],...scenarios.map(s=>[t(s.mode as Word),String(s.moved),String(s.changed),String(s.extra),s.completion+'%',s.end])];
   return [...header,[t('topic'),t('date'),t('hour'),t('type'),t('reasons')],...plan.lessons.filter(l=>report!=='cancelled'||l.status==='cancelled').map(l=>[plan.topics.find(x=>x.id===l.topic)?.title||'',l.date,String(l.hours),t(l.status),l.reason?t(l.reason as Word):''])];
 }
 async function download(format:'xlsx'|'docx'|'pdf'){
   try{
     const content=rows();
     if(format==='xlsx'){
       const x=await import('xlsx');const book=x.utils.book_new();x.utils.book_append_sheet(book,x.utils.aoa_to_sheet(content),'LessonRecovery');x.writeFile(book,'LessonRecovery-'+report+'.xlsx');
     }else if(format==='pdf'){
       const {reportPdf}=await import('../lib/pdf');
       saveBlob(await reportPdf(content),'pdf');
     }else{
       const {Document,Packer,Paragraph,TextRun}=await import('docx');
       const doc=new Document({sections:[{children:content.map((r,i)=>new Paragraph({children:[new TextRun({text:r.join(' · '),font:'Arial',bold:i===0})]}))}]});
       saveBlob(await Packer.toBlob(doc),'docx');
     }
   }catch{notify();}
 }
 function saveBlob(blob:Blob,extension:string){const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download='LessonRecovery-'+report+'.'+extension;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 return <section className="panel"><h2>{t('reports')}</h2><div className="form-grid"><label>{t('type')}<select value={report} onChange={e=>{setReport(e.target.value as typeof report);}}>{reportTypes.map(r=><option key={r} value={r}>{t(r)}</option>)}</select></label><Button onClick={()=>void download('xlsx')}><ArrowDownToLine size={16}/>Excel</Button><Button onClick={()=>void download('docx')}><ArrowDownToLine size={16}/>Word</Button><Button onClick={()=>void download('pdf')}><ArrowDownToLine size={16}/>PDF</Button></div>
 </section>;
}
