export function metrics(plan) {
  const total = plan.topics.reduce((sum,t)=>sum+t.hours,0);
  const sum = (status)=>plan.lessons.filter(l=>l.status===status).reduce((n,l)=>n+l.hours,0);
  const done = sum('done');
  const available = [...new Set(plan.slots.map(s=>s.date))].filter(date=>!plan.blocked.includes(date)).reduce((n,date)=>{
    const regular=plan.slots.filter(s=>s.date===date&&!s.extra).length;
    const occupied=plan.lessons.filter(l=>l.status==='done'&&(l.actual||l.date)===date).reduce((sum,l)=>sum+l.hours,0);
    return n+Math.max(0,Math.min(plan.dailyLimit,regular)-occupied);
  },0);
  return {total,done,cancelled:sum('cancelled'),recovered:sum('recovered'),available:Math.max(0,available),deficit:Math.max(0,total-done-available)};
}

export function topology(topics) {
  const pending = [...topics];
  const order = [];
  while (pending.length) {
    const index = pending.findIndex(t=>t.deps.every(id=>order.some(d=>d.id===id)));
    if(index<0) return null;
    order.push(pending.splice(index,1)[0]);
  }
  return order;
}

export function recover(plan, limit=70000) {
  const order=topology(plan.topics);
  if(!order) return {scenarios:[],issues:['dependency'],deficit:metrics(plan).deficit};
  const historic=plan.lessons.filter(l=>l.status==='done');
  const active=plan.lessons.filter(l=>l.status==='planned'||l.status==='recovered');
  const fixed=active.filter(l=>l.fixed);
  if(plan.lessons.some(l=>l.status==='cancelled'&&l.transfer===false)) return {scenarios:[],issues:['transferIssue'],deficit:metrics(plan).deficit};
  const used=new Map();
  for(const l of historic) {const date=l.actual||l.date;used.set(date,(used.get(date)||0)+l.hours);}
  const scenarios=[];
  const issues=new Set();
  for(const mode of ['A','B','C']) {
    const counts=order.map(t=>historic.filter(l=>l.topic===t.id).reduce((n,l)=>n+l.hours,0));
    const ends=order.map(t=>historic.filter(l=>l.topic===t.id) .map(l=>l.actual||l.date).sort().at(-1)||'');
    const dates=plan.slots.filter(s=>!plan.blocked.includes(s.date)&&(!s.extra||mode==='C')).map(s=>s.date);
    const slots=[...new Set(dates)].sort().flatMap(date=>{
      const capacity=Math.min(plan.dailyLimit,dates.filter(d=>d===date).length);
      const locked=fixed.filter(l=>l.date===date).flatMap(l=>Array(l.hours).fill(l));
      return Array.from({length:Math.max(0,capacity-(used.get(date)||0))},(_,index)=>({date,locked:locked[index],extra:index+(used.get(date)||0)>=plan.slots.filter(s=>s.date===date&&!s.extra).length}));
    });
    if(fixed.some(l=>slots.filter(s=>s.locked?.id===l.id).length!==l.hours)){issues.add('fixed');continue;}
    const minima=order.map(t=>mode==='B'?t.min:t.hours);
    const need=minima.reduce((n,m,i)=>n+Math.max(0,m-counts[i]),0);
    if(need>slots.length){issues.add(mode==='B'?'minimum':'capacity');continue;}
    const choice=[];
    let best=null;
    let steps=0;
    const wanted=order.map(t=>{
      const map=new Map();
      for(const l of active.filter(l=>l.topic===t.id)) map.set(l.date,(map.get(l.date)||0)+l.hours);
      return map;
    });
    function visit(index,cost) {
      if(++steps>limit || (best && cost>=best.score)) return;
      const required=minima.reduce((n,m,i)=>n+Math.max(0,m-counts[i]),0);
      if(required>slots.length-index) return;
      if(index===slots.length){
        const lost=order.reduce((n,t,i)=>n+(t.hours-counts[i])*(8+t.priority*4+t.difficulty*2),0);
        const score=cost+lost;
        if(!best||score<best.score) best={score,choices:[...choice],counts:[...counts]};
        return;
      }
      const s=slots[index];
      const allowed=order.map((t,i)=>i).filter(i=>{
        const t=order[i];
        if(counts[i]>=t.hours || (s.locked&&s.locked.topic!==t.id)) return false;
        if(!t.deps.every(id=>{
          const j=order.findIndex(d=>d.id===id);
          return counts[j]>=minima[j] && ends[j]<s.date;
        })) return false;
        return !order.some((d,j)=>d.deps.includes(t.id)&&counts[j]>0);
      }).sort((i,j)=>Number(wanted[j].has(s.date))-Number(wanted[i].has(s.date))||order[j].priority-order[i].priority||i-j);
      for(const i of allowed){
        const previous=ends[i];
        const keep=(wanted[i].get(s.date)||0)>choice.filter((value,j)=>value===i&&slots[j].date===s.date).length;
        counts[i]++;ends[i]=s.date;choice.push(i);
        visit(index+1,cost+(keep?0:2)+(s.extra?3:0));
        choice.pop();counts[i]--;ends[i]=previous;
      }
      if(!s.locked){choice.push(-1);visit(index+1,cost);choice.pop();}
    }
    visit(0,0);
    if(steps>limit) issues.add('limit');
    if(!best){if(steps<=limit) issues.add('sequence');continue;}
    let moved=0;
    let extra=0;
    const scheduled=[];
    for(const [index,i] of best.choices.entries()){
      if(i<0)continue;
      const s=slots[index];
      const left=wanted[i].get(s.date)||0;
      if(left)wanted[i].set(s.date,left-1);else moved++;
      if(s.extra)extra++;
      const entry=scheduled.find(l=>l.date===s.date&&l.topic===order[i].id&&(s.locked?l.id===s.locked.id:!l.fixed)&&l.status===(left||s.locked?'planned':'recovered'));
      if(entry)entry.hours++;
      else scheduled.push({id:s.locked?.id||'recovery-'+s.date+'-'+index,topic:order[i].id,date:s.date,hours:1,status:left||s.locked?'planned':'recovered',fixed:Boolean(s.locked)});
    }
    const changed=order.reduce((n,t,i)=>n+t.hours-best.counts[i],0);
    if(mode==='C'&&!extra)continue;
    scenarios.push({mode,moved,extra,changed,completion:Math.round(100*(1-changed/Math.max(1,metrics(plan).total))),end:scheduled.at(-1)?.date||ends.sort().at(-1)||'',scheduled,score:best.score});
  }
  return {scenarios,issues:[...issues],deficit:metrics(plan).deficit};
}
export function approve(plan,scenario){
  return {...plan,lessons:[...plan.lessons.filter(l=>l.status==='done'||l.status==='cancelled'),...scenario.scheduled]};
}
export function cancel(plan,id,hours,reason,transfer=true,notes=''){
  const lesson=plan.lessons.find(l=>l.id===id);
  if(!lesson||lesson.fixed||!['planned','recovered'].includes(lesson.status)||!Number.isInteger(hours)||hours<1||hours>lesson.hours) return plan;
  let removed=0;
  return {...plan,
    lessons:plan.lessons.flatMap(l=>l.id!==id?[l]:[
      {...l,id:l.id+'-cancelled-'+(plan.lessons.filter(item=>item.status==='cancelled').length+1),hours,status:'cancelled',reason,notes,transfer},
      ...(hours<l.hours?[{...l,hours:l.hours-hours}]:[])
    ]),
    slots:plan.slots.filter(s=>s.date!==lesson.date||s.extra||removed++>=hours)
  };
}
export function undo(history,current){
  return history.length?{plan:history.at(-1).plan,history:history.slice(0,-1),...(history.at(-1).original?{original:history.at(-1).original}:{})}:{plan:current,history};
}