import {sensorFlags} from './sensors.js';
export const byId=(list,id)=>list.find(x=>x.id===id);
export const active=(t)=>['In Progress','At Risk'].includes(t.status);
export const uid=(prefix)=>`${prefix}-${Date.now().toString(36).toUpperCase().slice(-6)}${Math.floor(Math.random()*90+10)}`;
export const fmt=(date)=>date && !Number.isNaN(new Date(date).getTime())?new Date(date).toLocaleString([], {month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}):'—';
export const duration=(date,now=Date.now())=>date?`${Math.floor(Math.max(0,now-new Date(date).getTime())/3600000)}h ${Math.floor(Math.max(0,now-new Date(date).getTime())%3600000/60000)}m`:'—';
export const taskForMachine=(s,id)=>s.tasks.find(t=>active(t)&&t.machineId===id);
export const taskForWorker=(s,id)=>s.tasks.find(t=>active(t)&&t.workerId===id);
export function eligible(s,task,machineId,workerId){
  const m=byId(s.machines,machineId),w=byId(s.workers,workerId);
  return !!(m&&w&&m.status==='Idle'&&m.operations.includes(task.operation)&&w.attendance==='Present'&&w.shiftId===task.shiftId&&w.skills.includes(m.skill)&&!s.tasks.some(t=>active(t)&&t.id!==task.id&&(t.workerId===workerId||t.machineId===machineId)));
}
export function recommend(s,task){
  if(!task||!active(task))return null;
  const machines=s.machines.filter(m=>m.status==='Idle'&&m.operations.includes(task.operation)&&!s.tasks.some(t=>active(t)&&t.machineId===m.id)).sort((a,b)=>a.hours/a.interval-b.hours/b.interval);
  for(const m of machines){
    const workers=s.workers.filter(w=>eligible(s,task,m.id,w.id)).sort((a,b)=>Number(b.id===task.workerId)-Number(a.id===task.workerId)||a.name.localeCompare(b.name));
    if(workers.length)return {machine:m,worker:workers[0],checks:[`${m.name} is idle and supports ${task.operation}`,`${workers[0].name} is present in ${byId(s.shifts,task.shiftId)?.name||'the assigned'} shift`,`${workers[0].name} has ${m.skill} skill and no conflicting active task`]};
  }
  return null;
}
export function alerts(s,now=Date.now()){
  const a=[];
  for(const t of s.tasks){if(!active(t))continue;const start=new Date(t.start).getTime(),end=new Date(t.deadline).getTime();if(Number.isFinite(start)&&Number.isFinite(end)&&end>start){const expected=Math.round(t.target*Math.max(0,Math.min(1,(now-start)/(end-start))));if(t.completed<expected-20)a.push({type:'Production',title:`${t.id} below expected output`,detail:`${t.completed} produced · about ${expected} expected at a constant rate`,to:'/production',id:t.id});}}
  for(const f of s.faults.filter(x=>!x.resolvedAt)){if(now-new Date(f.at).getTime()>30*60000)a.push({type:'Downtime',title:`${f.machineId} down over 30 minutes`,detail:`Fault active for ${duration(f.at,now)}`,to:'/machines',id:f.machineId});}
  for(const sh of s.shifts){const present=s.workers.filter(w=>w.shiftId===sh.id&&w.attendance==='Present').length;if(present<sh.required)a.push({type:'Staffing',title:`${sh.name} shift shortage`,detail:`${present} present of ${sh.required} required`,to:'/workers',id:sh.id});}
  for(const m of s.machines){const days=(new Date(m.nextMaintenance).getTime()-now)/86400000;if(days<=7||m.hours>=m.interval*.9)a.push({type:'Maintenance',title:`${m.id} service due ${days<0?'now':'soon'}`,detail:`${m.hours}/${m.interval} operating hours · next ${fmt(m.nextMaintenance)}`,to:'/maintenance',id:m.id});}
  for(const m of s.machines){const flags=sensorFlags(m);if(flags.length)a.push({type:'Maintenance',title:`${m.id} sensor review recommended`,detail:`Simulated: ${flags.map(f=>`${f.label} ${f.value} ${f.unit}`).join(' · ')}`,to:'/maintenance',id:m.id});}
  for(const i of s.incidents.filter(x=>x.status!=='Resolved'))a.push({type:'Safety',title:i.title,detail:`${i.severity} severity · ${i.location}`,to:'/safety',id:i.id});
  return a;
}
export function handover(s){const present=s.workers.filter(w=>w.attendance==='Present');const open=s.incidents.filter(i=>i.status!=='Resolved');const faults=s.faults.filter(f=>!f.resolvedAt);const pending=s.tickets.filter(t=>t.status!=='Completed');return [`PRECISION COMPONENTS FACTORY — SHIFT HANDOVER`, `Generated ${new Date().toLocaleString()} · Simulated data`, '',`TEAM: ${present.length} workers present. ${s.shifts.map(sh=>`${sh.name} ${s.workers.filter(w=>w.shiftId===sh.id&&w.attendance==='Present').length}/${sh.required}`).join('; ')}.`, `PRODUCTION: ${s.tasks.reduce((n,t)=>n+t.completed,0)} units complete; ${s.tasks.reduce((n,t)=>n+Math.max(0,t.target-t.completed),0)} units remaining.`,...s.tasks.map(t=>`• ${t.id} ${t.product}: ${t.completed}/${t.target} (${t.status})`),`FAULTS: ${faults.length ? faults.map(f=>`${f.machineId} — ${f.issue}`).join('; '):'None active'}.`,`SAFETY: ${open.length ? open.map(i=>`${i.id} ${i.title} (${i.status})`).join('; '):'No open incidents'}.`,`MAINTENANCE: ${pending.length ? pending.map(t=>`${t.id} ${t.machineId} (${t.status})`).join('; '):'No pending tickets'}.`,`REASSIGNMENTS: ${s.reassignments.length ? s.reassignments.map(r=>`${r.taskId} → ${r.machineId} / ${r.workerId}`).join('; '):'None'}.`,`PENDING ACTIONS: ${alerts(s).map(a=>a.title).join('; ')||'None'}.`].join('\n');}
