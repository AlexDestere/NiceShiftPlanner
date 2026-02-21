import React, { useState, useRef, useCallback, useMemo } from "react";

/* ═══════════════════════════════════════════════════════
CONSTANTS & PURE HELPERS
═══════════════════════════════════════════════════════ */
const DAYS_FULL  = ["Lundi","Mardi","Mercredi","Jeudi","Vendredi","Samedi","Dimanche"];
const DAYS_SHORT = ["Lun","Mar","Mer","Jeu","Ven","Sam","Dim"];
const MONTHS_FR  = ["Janvier","Février","Mars","Avril","Mai","Juin","Juillet","Août","Septembre","Octobre","Novembre","Décembre"];
const PALETTE    = ["#E84393","#00ACC1","#FF6B35","#43A047","#7B2FF7","#FB8C00","#1E88E5","#EF5350","#00897B","#C0CA33","#F06292","#26A69A","#FFA726","#66BB6A","#AB47BC","#5C6BC0","#FF7043","#8D6E63"];
const SVC_ICONS  = ["🏥","🏭","🏢","🔧","⚡","🚨","🏗","🌿","🔬","🚀"];

const uid          = () => Math.random().toString(36).slice(2,9);
const calcH        = (s,e) => { const [sh,sm]=s.split(":").map(Number),[eh,em]=e.split(":").map(Number); let m=eh*60+em-(sh*60+sm); if(m<=0)m+=1440; return Math.round(m/6)/10; };
const getMonday    = d => { const r=new Date(d),day=r.getDay(); r.setDate(r.getDate()-(day===0?6:day-1)); r.setHours(0,0,0,0); return r; };
const addDays      = (d,n) => { const r=new Date(d); r.setDate(r.getDate()+n); return r; };
const fmtShort     = d => d.toLocaleDateString("fr-FR",{day:"2-digit",month:"2-digit"});
const fmtFull      = d => d.toLocaleDateString("fr-FR",{day:"2-digit",month:"2-digit",year:"numeric"});
const fmtISO       = d => d.toISOString().slice(0,10);
const isoToDate    = s => { if(!s)return null; const[y,m,dd]=s.split("-").map(Number); return new Date(y,m-1,dd); };
const daysBetween  = (a,b) => { const f=isoToDate(a),t=isoToDate(b); return(!f||!t)?0:Math.max(0,Math.round((t-f)/86400000)+1); };
const hexToRgb     = h => { const r=parseInt(h.slice(1,3),16),g=parseInt(h.slice(3,5),16),b=parseInt(h.slice(5,7),16); return`${r},${g},${b}`; };
const isWeekend    = dIdx => dIdx>=5;
const isNightShift = sh => { const h=parseInt(sh.start); return h>=20||h<6; };

const shiftStyle = (val,shifts) => {
if(val==="leave") return{icon:"✈",lbl:"CONGÉ",  bg:"rgba(30,136,229,.1)", fg:"#1565C0",br:"rgba(30,136,229,.4)"};
if(val==="off")   return{icon:"–",lbl:"REPOS",   bg:"rgba(0,0,0,.03)",    fg:"#AAA",   br:"rgba(0,0,0,.07)"};
const sh=shifts.find(s=>s.id===val);
if(!sh)           return{icon:"?",lbl:"?",        bg:"#f5f5f5",            fg:"#999",   br:"#ddd"};
const rgb=hexToRgb(sh.color);
return{icon:sh.icon,lbl:sh.name.slice(0,6).toUpperCase(),bg:`rgba(${rgb},.12)`,fg:sh.color,br:`rgba(${rgb},.45)`};
};

/* ═══════════════════════════════════════════════════════
DEFAULT FACTORIES
═══════════════════════════════════════════════════════ */
const mkShifts = () => [
{id:"sh1",name:"Matin",      start:"06:00",end:"14:00",color:"#FB8C00",icon:"🌅",weight:1},
{id:"sh2",name:"Après-midi", start:"14:00",end:"22:00",color:"#E84393",icon:"☀", weight:1},
{id:"sh3",name:"Nuit",       start:"22:00",end:"06:00",color:"#7B2FF7",icon:"☾", weight:3},
];
const mkCovReqs = (shifts) => Array.from({length:7},(_,d)=>{
const o={}; shifts.forEach(s=>{o[s.id]=d<5?2:1;}); return o;
});
const mkSettings = (shifts) => ({cycleWeeksPerShift:2,numWeeks:4,startWeek:0,coverageReqs:mkCovReqs(shifts)});
const mkSectors  = () => [{id:"s1",name:"Secteur A",color:"#E84393"},{id:"s2",name:"Secteur B",color:"#00ACC1"},{id:"s3",name:"Secteur C",color:"#43A047"}];
const mkTechs    = () => {
const shifts=mkShifts();
return [
{id:uid(),name:"Alice Martin", sectorIds:["s1","s2"],eligibleShiftIds:[shifts[0].id,shifts[1].id],weeklyHours:35,maxWeeklyHours:40,annualLeaveDays:25,color:PALETTE[0],leaves:[]},
{id:uid(),name:"Bob Dupont",   sectorIds:["s2"],     eligibleShiftIds:[shifts[2].id],              weeklyHours:35,maxWeeklyHours:40,annualLeaveDays:25,color:PALETTE[1],leaves:[]},
{id:uid(),name:"Clara Petit",  sectorIds:["s1","s3"],eligibleShiftIds:shifts.map(s=>s.id),         weeklyHours:40,maxWeeklyHours:48,annualLeaveDays:30,color:PALETTE[2],leaves:[]},
{id:uid(),name:"David Moreau", sectorIds:["s3"],     eligibleShiftIds:[shifts[1].id,shifts[2].id], weeklyHours:35,maxWeeklyHours:40,annualLeaveDays:25,color:PALETTE[3],leaves:[]},
{id:uid(),name:"Emma Laurent", sectorIds:["s2","s3"],eligibleShiftIds:[shifts[0].id,shifts[1].id], weeklyHours:35,maxWeeklyHours:40,annualLeaveDays:25,color:PALETTE[4],leaves:[]},
];
};
const mkService = (name="Service Principal",icon="🏥",color="#E84393") => {
const shifts=mkShifts();
return{id:uid(),name,icon,color,shifts,sectors:mkSectors(),settings:mkSettings(shifts)};
};
const mkUsers = (svcId) => [
{id:"u1",name:"Responsable",username:"admin",password:"admin1234",role:"cadre",   serviceIds:["all"]},
{id:"u2",name:"Tech Demo",  username:"tech", password:"tech1234", role:"technicien",serviceIds:[svcId]},
];

/* ═══════════════════════════════════════════════════════
PLANNING ENGINE
═══════════════════════════════════════════════════════ */
function generate(techs,shifts,settings){
const{cycleWeeksPerShift,numWeeks,startWeek}=settings;
const baseMon=getMonday(new Date());
baseMon.setDate(baseMon.getDate()+startWeek*7);

const techWeekShift={};
for(const t of techs){
techWeekShift[t.id]={};
const elig=(t.eligibleShiftIds||[]).filter(id=>shifts.find(s=>s.id===id));
for(let w=0;w<numWeeks;w++){
if(!elig.length){techWeekShift[t.id][w]=null;continue;}
if(elig.length===1){techWeekShift[t.id][w]=elig[0];continue;}
const abs=startWeek+w;
techWeekShift[t.id][w]=elig[Math.floor((abs%(elig.length*cycleWeeksPerShift))/cycleWeeksPerShift)%elig.length];
}
}

const planning={};
for(let w=0;w<numWeeks;w++){
planning[w]={};
for(let d=0;d<7;d++){
planning[w][d]={};
for(const t of techs){
const date=addDays(baseMon,w*7+d);
planning[w][d][t.id]=isOnLeave(t,date)?"leave":"off";
}
}
}

for(const t of techs){
let prev=null;
for(let w=0;w<numWeeks;w++){
const shId=techWeekShift[t.id][w]; if(!shId)continue;
const sh=shifts.find(s=>s.id===shId);
const shH=sh?calcH(sh.start,sh.end):8;
let weekH=0,cap=t.maxWeeklyHours||999;
for(let d=0;d<7;d++){
if(planning[w][d][t.id]==="leave"){prev=null;continue;}
if(prev!==null&&prev!==shId){prev=null;continue;}
if(weekH+shH>cap+.01)continue;
planning[w][d][t.id]=shId;prev=shId;weekH+=shH;
}
}
}
return{planning,techWeekShift,baseMon,lockedWeeks:[]};
}

/* ═══════════════════════════════════════════════════════
LEAVE UTILS
═══════════════════════════════════════════════════════ */
const isOnLeave=(t,date)=>{
for(const lv of(t.leaves||[])){
const f=isoToDate(lv.from),to=isoToDate(lv.to);if(!f||!to)continue;
const d=new Date(date);d.setHours(0,0,0,0);if(d>=f&&d<=to)return true;
}return false;
};
const usedLeaveDays=t=>(t.leaves||[]).reduce((a,lv)=>a+daysBetween(lv.from,lv.to),0);

/* ═══════════════════════════════════════════════════════
EQUITY SCORE
═══════════════════════════════════════════════════════ */
function computeEquity(techs,shifts,data,settings){
if(!data)return{};
const scores={};
for(const t of techs){
let hard=0,total=0;
for(let w=0;w<settings.numWeeks;w++)
for(let d=0;d<7;d++){
const v=data.planning[w][d][t.id];
if(v==="leave"||v==="off")continue;
total++;
const sh=shifts.find(s=>s.id===v);
const wt=sh?.weight||1;
const weWt=isWeekend(d)?1.5:1;
hard+=wt*weWt;
}
scores[t.id]={hard:Math.round(hard*10)/10,total,idx:total>0?Math.round(hard/total*100):0};
}
return scores;
}

/* ═══════════════════════════════════════════════════════
LOCAL STORAGE
═══════════════════════════════════════════════════════ */
const LS={
services:"sp4_services",
techsFor:id=>`sp4_techs_${id}`,
planFor: id=>`sp4_plan_${id}`,
users:"sp4_users",
history:"sp4_history",
};
const SS_KEY="sp4_session";
const lsGet=(k,def)=>{try{const d=localStorage.getItem(k);return d?JSON.parse(d):def;}catch{return def;}};
const lsSet=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));}catch{}};

/* ═══════════════════════════════════════════════════════
EXPORT HELPERS
═══════════════════════════════════════════════════════ */
function exportCSV(data,techs,shifts,settings){
const rows=[["Technicien","Semaine",...DAYS_FULL,"Total heures"]];
for(let w=0;w<settings.numWeeks;w++){
const mon=addDays(data.baseMon,w*7);
for(const t of techs){
let tot=0;
const cells=Array.from({length:7},(_,d)=>{
const v=data.planning[w][d][t.id],sh=shifts.find(s=>s.id===v);
if(sh)tot+=calcH(sh.start,sh.end);
return sh?sh.name:v==="leave"?"CONGÉ":"REPOS";
});
rows.push([t.name,`Sem.${w+1}(${fmtShort(mon)})`,...cells,`${Math.round(tot*10)/10}h`]);
}
}
const csv=rows.map(r=>r.map(c=>`"${c}"`).join(";")).join("\n");
dlBlob("\uFEFF"+csv,"text/csv",`planning_${fmtISO(new Date())}.csv`);
}

function exportFullJSON(services,techsByService,planByService,users){
const snap={version:4,exportedAt:new Date().toISOString(),services,techsByService,planByService,users};
dlBlob(JSON.stringify(snap,null,2),"application/json",`shiftplanner_${fmtISO(new Date())}.json`);
}

function dlBlob(content,type,name){
const a=document.createElement("a");
a.href=URL.createObjectURL(new Blob([content],{type}));
a.download=name;a.click();
}

/* ── Monthly Report ── */
function generateMonthlyReport(svc,techs,data,month,year){
if(!data)return;
const{planning,baseMon}=data;
const {shifts,settings}=svc;
const daysInMonth=new Date(year,month+1,0).getDate();

// Collect planning rows for this month
const techRows=techs.map(t=>{
const bySh={};shifts.forEach(s=>{bySh[s.id]=0;});
let leaveD=0,offD=0,totalH=0;
for(let day=1;day<=daysInMonth;day++){
const date=new Date(year,month,day);
const diff=Math.round((date-baseMon)/86400000);
if(diff<0||diff>=settings.numWeeks*7)continue;
const wIdx=Math.floor(diff/7),dIdx=diff%7;
const v=planning[wIdx]?.[dIdx]?.[t.id];
if(!v)continue;
if(v==="leave")leaveD++;
else if(v==="off")offD++;
else{bySh[v]=(bySh[v]||0)+1;const sh=shifts.find(s=>s.id===v);if(sh)totalH+=calcH(sh.start,sh.end);}
}
const worked=Object.values(bySh).reduce((a,b)=>a+b,0);
const cap=(t.maxWeeklyHours/5)*(daysInMonth/7*5); // approx working days contract
return{t,bySh,leaveD,offD,worked,totalH:Math.round(totalH*10)/10,cap:Math.round(cap*10)/10};
});

// Coverage alerts
const alerts=[];
for(let day=1;day<=daysInMonth;day++){
const date=new Date(year,month,day);
const diff=Math.round((date-baseMon)/86400000);
if(diff<0||diff>=settings.numWeeks*7)continue;
const wIdx=Math.floor(diff/7),dIdx=diff%7;
const row=planning[wIdx]?.[dIdx]||{};
const reqs=(settings.coverageReqs||[])[dIdx]||{};
const bads=[];
shifts.forEach(sh=>{
const cnt=Object.values(row).filter(v=>v===sh.id).length;
const req=reqs[sh.id]||0;
if(cnt<req)bads.push(`${sh.icon}${sh.name}: ${cnt}/${req}`);
});
if(bads.length)alerts.push({date:fmtFull(date),bads});
}

// Equity
const equity=computeEquity(techs,shifts,data,settings);
const sorted=[...techs].sort((a,b)=>(equity[b.id]?.idx||0)-(equity[a.id]?.idx||0));

const html=`<!DOCTYPE html>

<html lang="fr"><head><meta charset="UTF-8">
<title>Rapport ${MONTHS_FR[month]} ${year} — ${svc.name}</title>
<style>
*{box-sizing:border-box;margin:0;padding:0;font-family:'Segoe UI',Arial,sans-serif}
body{padding:24px;color:#1A1A2E;font-size:12px}
h1{font-size:22px;font-weight:900;color:${svc.color};margin-bottom:4px}
h2{font-size:14px;font-weight:800;margin:20px 0 10px;padding-bottom:6px;border-bottom:2px solid ${svc.color}22}
.meta{color:#8896AE;font-size:11px;margin-bottom:24px}
table{width:100%;border-collapse:collapse;margin-bottom:16px;font-size:11px}
th{background:${svc.color}18;color:${svc.color};padding:7px 10px;text-align:left;font-size:10px;text-transform:uppercase;letter-spacing:.5px;border-bottom:2px solid ${svc.color}30}
td{padding:7px 10px;border-bottom:1px solid #F0F2F8;vertical-align:top}
tr:nth-child(even) td{background:#FAFBFF}
.ok{color:#2E7D32;font-weight:700}.warn{color:#C62828;font-weight:700}.neu{color:#8896AE}
.alert-row{background:#FFF8F0!important}
.badge{display:inline-block;padding:2px 7px;border-radius:20px;font-size:9px;font-weight:700;margin:1px 2px}
.eq-bar{height:6px;border-radius:3px;background:#E8EBF5;margin-top:3px}
.eq-fill{height:100%;border-radius:3px}
.footer{margin-top:30px;padding-top:12px;border-top:1px solid #E4E8F2;color:#8896AE;font-size:10px;text-align:right}
@media print{body{padding:10px}.no-print{display:none}}
</style></head>
<body>
<div style="display:flex;justify-content:space-between;align-items:flex-start">
  <div>
    <div style="font-size:11px;color:#8896AE;margin-bottom:4px">${svc.icon} ${svc.name}</div>
    <h1>Rapport mensuel — ${MONTHS_FR[month]} ${year}</h1>
    <div class="meta">Généré le ${fmtFull(new Date())} · ${techs.length} technicien(s) · ${settings.numWeeks} semaine(s) planifiée(s)</div>
  </div>
  <button class="no-print" onclick="window.print()" style="padding:8px 18px;background:${svc.color};color:#fff;border:none;border-radius:8px;cursor:pointer;font-weight:700;font-size:13px">🖨 Imprimer / PDF</button>
</div>

<h2>📊 Activité par technicien</h2>
<table>
  <thead><tr>
    <th>Technicien</th>
    ${shifts.map(s=>`<th>${s.icon} ${s.name}</th>`).join("")}
    <th>Total jours</th><th>Congés</th><th>Heures</th><th>Solde congés</th>
  </tr></thead>
  <tbody>
    ${techRows.map(({t,bySh,leaveD,worked,totalH})=>{
      const used=usedLeaveDays(t),quota=t.annualLeaveDays||25,rem=quota-used;
      return`<tr>
        <td style="font-weight:700">${t.name}</td>
        ${shifts.map(s=>`<td>${bySh[s.id]||0} j.</td>`).join("")}
        <td class="ok">${worked} j.</td>
        <td class="${leaveD>0?"neu":""}">✈ ${leaveD} j.</td>
        <td style="font-weight:700">${totalH}h</td>
        <td class="${rem<3?"warn":rem<7?"neu":"ok"}">${rem}/${quota} j.</td>
      </tr>`;
    }).join("")}
  </tbody>
</table>

<h2>⚖ Score d'équité — vacations difficiles</h2>
<table>
  <thead><tr><th>Rang</th><th>Technicien</th><th>Points de charge</th><th>Jours travaillés</th><th>Indice</th><th>Charge relative</th></tr></thead>
  <tbody>
    ${sorted.map((t,i)=>{
      const eq=equity[t.id]||{hard:0,total:0,idx:0};
      const maxIdx=Math.max(...techs.map(tt=>equity[tt.id]?.idx||0))||1;
      const pct=Math.round(eq.idx/maxIdx*100);
      const col=pct>70?"#C62828":pct>40?"#E65100":"#2E7D32";
      return`<tr>
        <td style="font-weight:900;color:${i===0?"#C62828":i===1?"#E65100":"#2E7D32"}">#${i+1}</td>
        <td style="font-weight:700">${t.name}</td>
        <td style="font-weight:700;color:${col}">${eq.hard}</td>
        <td>${eq.total} j.</td>
        <td style="font-weight:900;color:${col}">${eq.idx}</td>
        <td><div class="eq-bar"><div class="eq-fill" style="width:${pct}%;background:${col}"></div></div></td>
      </tr>`;
    }).join("")}
  </tbody>
</table>
<p style="font-size:10px;color:#8896AE;margin-bottom:16px">Indice = (jours nuit × poids vacation × coeff. week-end) / jours travaillés × 100. Plus l'indice est élevé, plus la charge est difficile.</p>

${alerts.length>0?`

<h2>⚠ Alertes de couverture (${alerts.length} jour(s))</h2>
<table>
  <thead><tr><th>Date</th><th>Vacations en sous-effectif</th></tr></thead>
  <tbody>
    ${alerts.map(a=>`<tr class="alert-row"><td style="font-weight:700">${a.date}</td><td>${a.bads.map(b=>`<span class="badge" style="background:#FFEBEE;color:#C62828">${b}</span>`).join(" ")}</td></tr>`).join("")}
  </tbody>
</table>`:"<h2>✅ Couverture</h2><p style='color:#2E7D32;font-weight:700;margin-bottom:20px'>Aucune alerte de couverture pour ce mois.</p>"}

<div class="footer">ShiftPlanner · ${svc.name} · Rapport ${MONTHS_FR[month]} ${year}</div>
</body></html>`;

const w=window.open("","_blank","width=1100,height=850");
w.document.write(html);w.document.close();
}

/* ═══════════════════════════════════════════════════════
CSS
═══════════════════════════════════════════════════════ */
const CSS=`
@import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@300;400;500;600;700;800;900&display=swap');
*{box-sizing:border-box;margin:0;padding:0}
html,body,input,select,button,textarea{font-family:'DM Sans','Helvetica Neue',sans-serif}
:root{--bg:#F0F2F8;--surface:#fff;--border:#E4E8F2;--text:#1A1A2E;--muted:#8896AE;}
::-webkit-scrollbar{height:4px;width:4px}
::-webkit-scrollbar-thumb{background:#C4CADE;border-radius:2px}

.tab{background:none;border:none;cursor:pointer;padding:10px 13px;font-size:12px;font-weight:600;color:var(--muted);border-bottom:2.5px solid transparent;transition:.2s;white-space:nowrap;flex-shrink:0}
.tab.on{color:var(--accent,#E84393);border-bottom-color:var(--accent,#E84393)}
.tab:hover:not(.on){color:#444}

.card{background:var(--surface);border-radius:14px;box-shadow:0 1px 4px rgba(0,0,0,.06),0 0 0 1px var(--border);padding:20px}

.btn{border:none;cursor:pointer;border-radius:9px;font-weight:600;font-size:13px;transition:all .15s;display:inline-flex;align-items:center;gap:6px;padding:8px 16px;white-space:nowrap;font-family:inherit}
.btn-accent{background:linear-gradient(135deg,var(--accent,#E84393),var(--accent-dk,#c51d73));color:#fff;box-shadow:0 3px 10px rgba(0,0,0,.18)}
.btn-accent:hover{transform:translateY(-1px);filter:brightness(1.05)}
.btn-ghost{background:#F2F4FA;color:#444;border:1.5px solid var(--border)}
.btn-ghost:hover{background:#E8EBF5}
.btn-red{background:#FFF0F0;color:#C62828;border:1.5px solid #FFCDD2}
.btn-red:hover{background:#FFEBEE}
.btn-blue{background:rgba(30,136,229,.08);color:#1565C0;border:1.5px solid rgba(30,136,229,.3)}
.btn-blue:hover{background:rgba(30,136,229,.14)}
.btn-sm{padding:5px 10px;font-size:11px;border-radius:7px}
.btn-xs{padding:3px 8px;font-size:10px;border-radius:6px}

.ifield{background:#F5F7FC;border:1.5px solid var(--border);color:var(--text);padding:7px 10px;border-radius:9px;font-size:13px;outline:none;transition:border-color .2s;width:100%;font-family:inherit}
.ifield:focus{border-color:var(--accent,#E84393);background:#fff}
.ifield-sm{padding:5px 9px;font-size:12px;border-radius:7px}

.toggle{position:relative;display:inline-block;width:36px;height:20px;flex-shrink:0}
.toggle input{opacity:0;width:0;height:0}
.sl{position:absolute;cursor:pointer;inset:0;background:#D0D8E8;border-radius:20px;transition:.25s}
.sl:before{content:'';position:absolute;height:14px;width:14px;left:3px;bottom:3px;background:#fff;border-radius:50%;transition:.25s}
input:checked+.sl{background:var(--accent,#E84393)}
input:checked+.sl:before{transform:translateX(16px)}

.cell{border-radius:7px;padding:3px 4px;font-size:8.5px;font-weight:700;text-align:center;cursor:grab;transition:all .12s;border:1.5px solid transparent;min-width:50px;display:inline-block;user-select:none;line-height:1.7;white-space:nowrap}
.cell:hover:not(.ro):not(.lk){filter:brightness(.87);transform:scale(1.05)}
.cell.ro{cursor:default}.cell.lk{cursor:not-allowed;opacity:.75}
.cell.dov{transform:scale(1.08);box-shadow:0 0 0 2px var(--accent,#E84393)}

.bok{background:#E8F5E9;color:#2E7D32;padding:2px 5px;border-radius:4px;font-size:8.5px;font-weight:700;white-space:nowrap}
.bko{background:#FFEBEE;color:#C62828;padding:2px 5px;border-radius:4px;font-size:8.5px;font-weight:700;white-space:nowrap}

.role-c{background:linear-gradient(135deg,rgba(123,47,247,.15),rgba(232,67,147,.12));color:#7B2FF7;border:1.5px solid rgba(123,47,247,.3);padding:3px 9px;border-radius:20px;font-size:10px;font-weight:700;display:inline-flex;align-items:center;gap:4px}
.role-t{background:rgba(0,172,193,.1);color:#00838F;border:1.5px solid rgba(0,172,193,.3);padding:3px 9px;border-radius:20px;font-size:10px;font-weight:700;display:inline-flex;align-items:center;gap:4px}

.modal-bg{position:fixed;inset:0;background:rgba(10,15,35,.52);z-index:999;display:flex;align-items:center;justify-content:center;backdrop-filter:blur(3px);padding:16px}
.modal{background:#fff;border-radius:18px;padding:24px;box-shadow:0 28px 70px rgba(0,0,0,.22);max-height:90vh;overflow-y:auto;width:100%}

.warn-bar{background:#FFF3E0;border:1.5px solid #FFCC80;border-radius:10px;padding:10px 14px;font-size:12px;color:#BF360C;display:flex;align-items:center;gap:10px;margin-bottom:14px;flex-wrap:wrap}
.info-box{padding:10px 12px;border-radius:9px;font-size:12px;font-weight:500;margin-top:8px;line-height:1.5}
.sec-title{font-size:10px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:1.2px;margin-bottom:8px}
.tag{display:inline-flex;align-items:center;gap:4px;padding:2px 8px;border-radius:20px;font-size:10px;font-weight:700;cursor:pointer;transition:all .12s;border:1.5px solid transparent}
.progress-bar{height:5px;background:#E8EBF5;border-radius:3px;overflow:hidden;margin:3px 0}
.progress-fill{height:100%;border-radius:3px;transition:width .4s}
.leave-bar{height:7px;border-radius:4px;background:#E8EBF5;overflow:hidden;margin-top:3px}
.leave-fill{height:100%;border-radius:4px;transition:width .3s}
.lock-btn{background:none;border:1.5px solid var(--border);border-radius:7px;padding:3px 8px;font-size:10px;font-weight:700;cursor:pointer;transition:all .15s;display:inline-flex;align-items:center;gap:4px;color:var(--muted)}
.lock-btn.locked{background:#FFF3E0;border-color:#FFCC80;color:#E65100}
.import-zone{border:2.5px dashed var(--border);border-radius:12px;padding:24px;text-align:center;transition:all .2s;cursor:pointer}
.import-zone:hover,.import-zone.dac{border-color:var(--accent,#E84393);background:#FFF5FA}

/* ── Service Tabs ── */
.svc-tab{border:none;cursor:pointer;border-radius:10px;padding:8px 14px;font-size:12px;font-weight:700;transition:all .15s;display:inline-flex;align-items:center;gap:7px;white-space:nowrap;font-family:inherit;background:#F0F2F8;color:#666;border:1.5px solid transparent}
.svc-tab.on{color:#fff;border-color:transparent}
.svc-tab:hover:not(.on){background:#E4E8F2}

/* ── Filters ── */
.filter-bar{display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:10px 14px;background:#F7F8FC;border-radius:10px;border:1.5px solid var(--border);margin-bottom:14px}
.filter-chip{border:1.5px solid var(--border);border-radius:20px;padding:3px 10px;font-size:10.5px;font-weight:600;cursor:pointer;background:#fff;color:#666;transition:all .12s;display:inline-flex;align-items:center;gap:4px}
.filter-chip.on{color:#fff;border-color:transparent}

/* ── Equity ── */
.eq-meter{height:10px;border-radius:5px;background:#E8EBF5;overflow:hidden}
.eq-fill{height:100%;border-radius:5px;transition:width .4s}

/* ── Monthly view ── */
.month-grid{display:grid;grid-template-columns:repeat(7,1fr);gap:3px}
.month-cell{border-radius:6px;padding:4px;min-height:52px;border:1.5px solid transparent;transition:all .12s}
.month-cell.other{opacity:.3}.month-cell.today{border-color:var(--accent,#E84393)!important}

/* ── Cov table ── */
.cov-table{width:100%;border-collapse:collapse;font-size:11.5px}
.cov-table th,.cov-table td{padding:7px 8px;border:1px solid var(--border);text-align:center}
.cov-table th{background:#F5F7FC;font-size:9.5px;font-weight:700;text-transform:uppercase;letter-spacing:.5px;color:var(--muted)}
.cov-input{width:40px;border:1.5px solid var(--border);border-radius:6px;padding:3px 4px;font-size:12px;font-weight:700;text-align:center;background:#F5F7FC;outline:none;transition:border-color .15s}
.cov-input:focus{border-color:var(--accent,#E84393);background:#fff}

/* ── Login ── */
.login-wrap{min-height:100vh;background:linear-gradient(135deg,#0F0C29,#302B63,#24243E);display:flex;align-items:center;justify-content:center;padding:20px}
.login-box{background:rgba(255,255,255,.05);backdrop-filter:blur(20px);border:1px solid rgba(255,255,255,.1);border-radius:20px;padding:40px 36px;width:100%;max-width:380px;box-shadow:0 40px 80px rgba(0,0,0,.4)}
.lfield{background:rgba(255,255,255,.07);border:1.5px solid rgba(255,255,255,.15);color:#fff;padding:11px 14px;border-radius:10px;font-size:14px;outline:none;width:100%;transition:border-color .2s;font-family:inherit}
.lfield:focus{border-color:rgba(232,67,147,.7)}
.lfield::placeholder{color:rgba(255,255,255,.3)}
.lbtn{background:linear-gradient(135deg,#E84393,#7B2FF7);color:#fff;border:none;border-radius:10px;padding:12px;font-size:15px;font-weight:700;width:100%;cursor:pointer;font-family:inherit;margin-top:8px}
.lbtn:hover{filter:brightness(1.1)}
.lerr{background:rgba(239,83,80,.15);border:1px solid rgba(239,83,80,.4);border-radius:8px;padding:9px 12px;font-size:12px;color:#EF9A9A;margin-top:10px;text-align:center}

@media(max-width:900px){.hide-md{display:none!important}.card{padding:14px}}
@media(max-width:600px){.hide-sm{display:none!important}.tab{padding:8px 7px;font-size:10.5px}.card{padding:10px;border-radius:10px}.btn{padding:7px 10px;font-size:11.5px}.btn-sm{padding:4px 7px;font-size:10px}}
`;

/* ═══════════════════════════════════════════════════════
LOGIN PAGE
═══════════════════════════════════════════════════════ */
function LoginPage({users,onLogin}){
const [u,   setU]   = useState("");
const [pw,  setPw]  = useState("");
const [err, setErr] = useState("");
const [shown, setShow] = useState(false);
const go=()=>{
const user=users.find(x=>x.username===u.trim()&&x.password===pw);
if(!user){setErr("Identifiant ou mot de passe incorrect.");return;}
onLogin(user);
};
return(
<div className="login-wrap">
<style>{CSS}</style>
<div className="login-box">
<div style={{textAlign:"center",marginBottom:30}}>
<div style={{width:56,height:56,background:"linear-gradient(135deg,#E84393,#7B2FF7)",borderRadius:16,display:"flex",alignItems:"center",justifyContent:"center",fontSize:26,margin:"0 auto 12px"}}>⚡</div>
<div style={{fontSize:22,fontWeight:900,color:"#fff",letterSpacing:"-.5px"}}>ShiftPlanner</div>
<div style={{fontSize:12,color:"rgba(255,255,255,.4)",marginTop:3}}>Connectez-vous pour accéder au planning</div>
</div>
<div style={{display:"flex",flexDirection:"column",gap:10}}>
<div>
<label style={{fontSize:10,fontWeight:600,color:"rgba(255,255,255,.4)",display:"block",marginBottom:5,textTransform:"uppercase",letterSpacing:".7px"}}>Identifiant</label>
<input className="lfield" placeholder="login" value={u} onChange={e=>{setU(e.target.value);setErr("");}} onKeyDown={e=>e.key==="Enter"&&go()}/>
</div>
<div>
<label style={{fontSize:10,fontWeight:600,color:"rgba(255,255,255,.4)",display:"block",marginBottom:5,textTransform:"uppercase",letterSpacing:".7px"}}>Mot de passe</label>
<div style={{position:"relative"}}>
<input className="lfield" type={shown?"text":"password"} placeholder="••••••••" value={pw} style={{paddingRight:40}} onChange={e=>{setPw(e.target.value);setErr("");}} onKeyDown={e=>e.key==="Enter"&&go()}/>
<button onClick={()=>setShow(s=>!s)} style={{position:"absolute",right:12,top:"50%",transform:"translateY(-50%)",background:"none",border:"none",cursor:"pointer",color:"rgba(255,255,255,.35)",fontSize:14}}>{shown?"🙈":"👁"}</button>
</div>
</div>
</div>
{err&&<div className="lerr">⚠ {err}</div>}
<button className="lbtn" onClick={go} style={{marginTop:16}}>Se connecter →</button>
<div style={{marginTop:18,padding:"12px 14px",background:"rgba(255,255,255,.04)",borderRadius:10,border:"1px solid rgba(255,255,255,.08)"}}>
<div style={{fontSize:10,color:"rgba(255,255,255,.35)",marginBottom:6,fontWeight:600,textTransform:"uppercase",letterSpacing:".5px"}}>Comptes</div>
{users.map(uu=>(
<div key={uu.id} style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:4}}>
<span style={{fontSize:12,color:"rgba(255,255,255,.55)",fontWeight:600}}>{uu.name} <span style={{color:"rgba(255,255,255,.25)"}}>({uu.username})</span></span>
<span className={uu.role==="cadre"?"role-c":"role-t"}>{uu.role==="cadre"?"👑 Cadre":"👤 Tech"}</span>
</div>
))}
</div>
</div>
</div>
);
}

/* ═══════════════════════════════════════════════════════
MAIN APP
═══════════════════════════════════════════════════════ */
export default function App(){
/* ── Auth ── */
const[session,setSession]=useState(()=>{try{return JSON.parse(sessionStorage.getItem(SS_KEY));}catch{return null;}});
const[users,setUsers]=useState(()=>{
const stored=lsGet(LS.users,null);
if(stored)return stored;
const svc=lsGet(LS.services,null)?.[0];
return mkUsers(svc?.id||"");
});
const isCadre=session?.role==="cadre";
const isSuperAdmin=isCadre&&(session?.serviceIds||[]).includes("all");
const login =u=>{sessionStorage.setItem(SS_KEY,JSON.stringify(u));setSession(u);};
const logout=()=>{sessionStorage.removeItem(SS_KEY);setSession(null);};
const setUsersPersist=u=>{setUsers(p=>{const n=typeof u==="function"?u(p):u;lsSet(LS.users,n);return n;});};

/* ── Services ── */
const[services,setServices]=useState(()=>{
const s=lsGet(LS.services,null);
if(s&&s.length)return s;
const svc=mkService();lsSet(LS.services,[svc]);return[svc];
});
const[activeSvcId,setActiveSvcId]=useState(()=>{
const svcs=lsGet(LS.services,null);return svcs?.[0]?.id||"";
});

const svc=services.find(s=>s.id===activeSvcId)||services[0];
const accSvcs=isSuperAdmin?services:services.filter(s=>(session?.serviceIds||[]).includes(s.id));

const setSvcsPersist=u=>{setServices(p=>{const n=typeof u==="function"?u(p):u;lsSet(LS.services,n);return n;});};
const updSvc=(id,patch)=>setSvcsPersist(p=>p.map(s=>s.id===id?{...s,...patch}:s));
const updSvcShifts=(id,upd)=>updSvc(id,{shifts:upd(svc.shifts)});
const updSvcSettings=(id,upd)=>updSvc(id,{settings:upd(svc.settings)});
const updSvcSectors=(id,upd)=>updSvc(id,{sectors:upd(svc.sectors)});

/* ── Techs (per service) ── */
const[techsByService,setTechsByService]=useState(()=>{
const out={};
const svcs=lsGet(LS.services,[]);
svcs.forEach(s=>{out[s.id]=lsGet(LS.techsFor(s.id),s.id===svcs[0]?.id?mkTechs():[]);});
return out;
});
const techs=techsByService[svc?.id]||[];
const setTechs=useCallback((svcId,upd)=>{
setTechsByService(prev=>{
const cur=prev[svcId]||[];
const next=typeof upd==="function"?upd(cur):upd;
lsSet(LS.techsFor(svcId),next);
return{...prev,[svcId]:next};
});
},[]);

/* ── Planning (per service) ── */
const[planByService,setPlanByService]=useState(()=>{
const out={};
const svcs=lsGet(LS.services,[]);
svcs.forEach(s=>{
const raw=lsGet(LS.planFor(s.id),null);
if(raw){out[s.id]={...raw,baseMon:new Date(raw.baseMon)};}
});
return out;
});
const data=planByService[svc?.id]||null;
const setData=(svcId,val)=>{
setPlanByService(prev=>{
const next={...prev,[svcId]:val};
if(val){const serialized={...val,baseMon:val.baseMon.toISOString()};lsSet(LS.planFor(svcId),serialized);}
return next;
});
};

/* ── History ── */
const[history,setHistory]=useState(()=>lsGet(LS.history,[]));
const saveHistory=h=>{setHistory(h);lsSet(LS.history,h);};

/* ── UI state ── */
const[tab,setTab]=useState("planning");
const[viewMode,setViewMode]=useState("week");
const[monthDate,setMonthDate]=useState(new Date());
const[editModal,setEditModal]=useState(null);
const[leaveModal,setLeaveModal]=useState(null);
const[reportMonth,setReportMonth]=useState(new Date().getMonth());
const[reportYear,setReportYear]=useState(new Date().getFullYear());
const[newSvc,setNewSvc]=useState({name:"",icon:"🏥",color:PALETTE[3]});
const[newTech,setNewTech]=useState({name:"",sectorIds:[],eligibleShiftIds:[],weeklyHours:35,maxWeeklyHours:40,annualLeaveDays:25});
const[newSector,setNewSector]=useState({name:"",color:PALETTE[5]});
const[newShift,setNewShift]=useState({name:"",start:"08:00",end:"16:00",color:"#00ACC1",icon:"⏰",weight:1});
const[newUser,setNewUser]=useState({name:"",username:"",password:"",role:"technicien",serviceIds:[]});
const[importErr,setImportErr]=useState("");
const fileRef=useRef(null);
const dragSrc=useRef(null);
const[dragOver,setDragOver]=useState(null);

/* ── Filters ── */
const[filterText,setFilterText]=useState("");
const[filterShift,setFilterShift]=useState(null);
const[filterSector,setFilterSector]=useState(null);

/* ── CSS accent based on active service ── */
const accent=svc?.color||"#E84393";
const accentDk=accent; // could darken but keep simple

/* ── Derived ── */
const{shifts,sectors,settings}=svc||{shifts:[],sectors:[],settings:{numWeeks:4,startWeek:0,cycleWeeksPerShift:2,coverageReqs:[]}};
const calcShiftH=id=>{const sh=shifts.find(s=>s.id===id);return sh?calcH(sh.start,sh.end):0;};
const totalH=techId=>{if(!data)return 0;let tot=0;for(let w=0;w<settings.numWeeks;w++)for(let d=0;d<7;d++)tot+=calcShiftH(data.planning[w][d][techId]);return Math.round(tot*10)/10;};
const weekStats=(wIdx,techId)=>{if(!data)return{tot:0,diff:0};let tot=0;for(let d=0;d<7;d++)tot+=calcShiftH(data.planning[wIdx][d][techId]);const t=techs.find(x=>x.id===techId);const cap=t?.maxWeeklyHours||35;return{tot:Math.round(tot*10)/10,diff:Math.round((tot-cap)*10)/10};};
const getCov=(wIdx,dIdx)=>{if(!data)return null;const row=data.planning[wIdx][dIdx];const reqs=(settings.coverageReqs||[])[dIdx]||{};const results=shifts.map(sh=>{const cnt=Object.values(row).filter(v=>v===sh.id).length;const req=reqs[sh.id]||0;return{sh,cnt,req,ok:cnt>=req};});return{results,allOk:results.every(r=>r.ok)};};
const equity=useMemo(()=>computeEquity(techs,shifts,data,settings),[techs,shifts,data,settings]);
const isLocked=wIdx=>(data?.lockedWeeks||[]).includes(wIdx);
const wLabel=wIdx=>{if(!data?.baseMon)return`Semaine ${wIdx+1}`;const m=addDays(data.baseMon,wIdx*7),su=addDays(m,6);return`Sem.${wIdx+1} — ${fmtShort(m)} au ${fmtShort(su)}`;};
const secTags=t=>(t.sectorIds||[]).map(id=>sectors.find(s=>s.id===id)).filter(Boolean);
const shiftTags=t=>(t.eligibleShiftIds||[]).map(id=>shifts.find(s=>s.id===id)).filter(Boolean);

const hasWarn=()=>{if(!data)return false;for(let w=0;w<settings.numWeeks;w++){for(let d=0;d<7;d++){const c=getCov(w,d);if(c&&!c.allOk)return true;}for(const t of techs){if(weekStats(w,t.id).diff>0.5)return true;}}return false;};

/* ── Filtered techs for planning ── */
const filteredTechs=useMemo(()=>{
let res=[...techs];
if(filterText.trim())res=res.filter(t=>t.name.toLowerCase().includes(filterText.toLowerCase()));
if(filterSector)res=res.filter(t=>(t.sectorIds||[]).includes(filterSector));
if(filterShift&&data)res=res.filter(t=>{
for(let w=0;w<settings.numWeeks;w++)for(let d=0;d<7;d++)if(data.planning[w][d][t.id]===filterShift)return true;
return false;
});
return res;
},[techs,filterText,filterSector,filterShift,data,settings.numWeeks]);

/* ── Ops ── */
const doGenerate=()=>{
if(!svc)return;
const d=generate(techs,shifts,settings);
const prev=data;
if(prev?.lockedWeeks?.length){d.lockedWeeks=prev.lockedWeeks;for(const w of prev.lockedWeeks)if(prev.planning[w])d.planning[w]=prev.planning[w];}
setData(svc.id,d);
const snap={id:uid(),date:new Date().toISOString(),label:`${svc.icon} ${svc.name} — ${fmtFull(new Date())}`,svcId:svc.id,svcName:svc.name,numWeeks:settings.numWeeks,techCount:techs.length,planning:d.planning,techWeekShift:d.techWeekShift,baseMon:d.baseMon.toISOString(),lockedWeeks:d.lockedWeeks||[],settings:{...settings},technicians:JSON.parse(JSON.stringify(techs)),sectors:JSON.parse(JSON.stringify(sectors)),shifts:JSON.parse(JSON.stringify(shifts))};
saveHistory([snap,...history].slice(0,20));
};

const toggleLock=wIdx=>{if(!isCadre||!data)return;setPlanByService(prev=>{const cur=prev[svc.id];const lk=cur?.lockedWeeks||[];const next={...cur,lockedWeeks:lk.includes(wIdx)?lk.filter(w=>w!==wIdx):[...lk,wIdx]};const ser={...next,baseMon:next.baseMon.toISOString()};lsSet(LS.planFor(svc.id),ser);return{...prev,[svc.id]:next};});};

const applyEdit=(wIdx,dIdx,techId,val)=>{if(!isCadre||isLocked(wIdx))return;setPlanByService(prev=>{const cur=prev[svc.id];const p=JSON.parse(JSON.stringify(cur.planning));p[wIdx][dIdx][techId]=val;const next={...cur,planning:p};const ser={...next,baseMon:next.baseMon.toISOString()};lsSet(LS.planFor(svc.id),ser);return{...prev,[svc.id]:next};});setEditModal(null);};

/* Drag */
const onDragStart=(e,wIdx,dIdx,techId,val)=>{if(!isCadre||isLocked(wIdx)){e.preventDefault();return;}dragSrc.current={wIdx,dIdx,techId,val};e.dataTransfer.effectAllowed="copy";};
const onDragOver=(e,wIdx,dIdx,techId)=>{e.preventDefault();if(!isCadre||isLocked(wIdx))return;const v=data?.planning[wIdx]?.[dIdx]?.[techId];if(v==="leave")return;e.dataTransfer.dropEffect="copy";setDragOver(`${wIdx}-${dIdx}-${techId}`);};
const onDrop=(e,wIdx,dIdx,techId)=>{e.preventDefault();setDragOver(null);if(!dragSrc.current||!isCadre||isLocked(wIdx))return;const v=data?.planning[wIdx]?.[dIdx]?.[techId];if(v==="leave")return;applyEdit(wIdx,dIdx,techId,dragSrc.current.val);dragSrc.current=null;};
const onDragEnd=()=>{dragSrc.current=null;setDragOver(null);};

/* Techs CRUD */
const addTech=()=>{if(!newTech.name.trim())return;setTechs(svc.id,p=>[...p,{...newTech,id:uid(),color:PALETTE[p.length%PALETTE.length],leaves:[]}]);setNewTech({name:"",sectorIds:[],eligibleShiftIds:[],weeklyHours:35,maxWeeklyHours:40,annualLeaveDays:25});};
const rmTech=id=>setTechs(svc.id,p=>p.filter(t=>t.id!==id));
const updTech=(id,f,v)=>setTechs(svc.id,p=>p.map(t=>t.id===id?{...t,[f]:v}:t));
const toggleShiftOnTech=(tid,sid)=>{const t=techs.find(x=>x.id===tid);if(!t)return;const ids=t.eligibleShiftIds||[];updTech(tid,"eligibleShiftIds",ids.includes(sid)?ids.filter(i=>i!==sid):[...ids,sid]);};
const toggleSecOnTech=(tid,sid)=>{const t=techs.find(x=>x.id===tid);if(!t)return;const ids=t.sectorIds||[];updTech(tid,"sectorIds",ids.includes(sid)?ids.filter(i=>i!==sid):[...ids,sid]);};

/* Leaves */
const addLeave=(tid,from,to)=>{if(!from||!to)return;const t=techs.find(x=>x.id===tid);updTech(tid,"leaves",[...(t?.leaves||[]),{id:uid(),from,to}]);};
const rmLeave=(tid,lvId)=>{const t=techs.find(x=>x.id===tid);updTech(tid,"leaves",(t?.leaves||[]).filter(l=>l.id!==lvId));};

/* Sectors */
const addSector=()=>{if(!newSector.name.trim())return;updSvcSectors(svc.id,p=>[...p,{id:uid(),...newSector}]);setNewSector({name:"",color:PALETTE[Math.floor(Math.random()*PALETTE.length)]});};
const rmSector=id=>updSvcSectors(svc.id,p=>p.filter(s=>s.id!==id));

/* Shifts */
const addShift=()=>{
if(!newShift.name.trim())return;
const sh={id:uid(),...newShift};
updSvcShifts(svc.id,p=>[...p,sh]);
updSvcSettings(svc.id,prev=>{const reqs=prev.coverageReqs.map(d=>({...d,[sh.id]:1}));return{...prev,coverageReqs:reqs};});
setNewShift({name:"",start:"08:00",end:"16:00",color:"#00ACC1",icon:"⏰",weight:1});
};
const rmShift=id=>{
updSvcShifts(svc.id,p=>p.filter(s=>s.id!==id));
setTechs(svc.id,p=>p.map(t=>({...t,eligibleShiftIds:(t.eligibleShiftIds||[]).filter(i=>i!==id)})));
updSvcSettings(svc.id,prev=>{const reqs=prev.coverageReqs.map(d=>{const dd={...d};delete dd[id];return dd;});return{...prev,coverageReqs:reqs};});
};
const updShift=(id,f,v)=>updSvcShifts(svc.id,p=>p.map(s=>s.id===id?{...s,[f]:v}:s));

/* Coverage */
const setCovReq=(di,shId,val)=>updSvcSettings(svc.id,prev=>{const reqs=[...prev.coverageReqs];reqs[di]={...reqs[di],[shId]:Math.max(0,parseInt(val)||0)};return{...prev,coverageReqs:reqs};});

/* Services */
const addService=()=>{
if(!newSvc.name.trim())return;
const s=mkService(newSvc.name,newSvc.icon,newSvc.color);
setSvcsPersist(p=>[...p,s]);
setTechs(s.id,()=>[]);
setActiveSvcId(s.id);
setNewSvc({name:"",icon:"🏥",color:PALETTE[3]});
};
const rmService=id=>{if(services.length<=1){alert("Impossible de supprimer le dernier service.");return;}setSvcsPersist(p=>p.filter(s=>s.id!==id));if(activeSvcId===id)setActiveSvcId(services.find(s=>s.id!==id)?.id||"");};

/* Users */
const addUser=()=>{
if(!newUser.name.trim()||!newUser.username.trim()||!newUser.password.trim())return;
if(users.find(u=>u.username===newUser.username.trim())){alert("Identifiant déjà utilisé");return;}
setUsersPersist(p=>[...p,{...newUser,id:uid(),username:newUser.username.trim()}]);
setNewUser({name:"",username:"",password:"",role:"technicien",serviceIds:[]});
};
const rmUser=id=>{if(id===session?.id){alert("Impossible de supprimer votre propre compte.");return;}setUsersPersist(p=>p.filter(u=>u.id!==id));};

/* Import */
const handleImport=file=>{
setImportErr("");
const r=new FileReader();
r.onload=e=>{
try{
const snap=JSON.parse(e.target.result);
if(!snap.version||!snap.services)throw new Error("Format invalide");
setSvcsPersist(snap.services);
Object.entries(snap.techsByService||{}).forEach(([sid,ts])=>setTechs(sid,()=>ts));
const newPlan={};
Object.entries(snap.planByService||{}).forEach(([sid,d])=>{if(d)newPlan[sid]={...d,baseMon:new Date(d.baseMon)};});
setPlanByService(newPlan);
setActiveSvcId(snap.services[0]?.id||"");
setTab("planning");
}catch(err){setImportErr(err.message);}
};
r.readAsText(file);
};

/* ─ Guard ─ */
if(!session)return<LoginPage users={users} onLogin={login}/>;

/* ─ Tabs ─ */
const tabs=[
["planning","📅 Planning"],
["stats","📊 Stats"],
["report","📑 Rapport"],
...(isCadre?[["technicians","👥 Techniciens"],["sectors","🏷 Secteurs"],["history","🕑 Historique"],["settings","⚙ Paramètres"]]:[["history","🕑 Historique"]]),
];

/* ════════════════════════════════════════════
SUB-COMPONENTS
════════════════════════════════════════════ */

/* ── Filters Bar ── */
const FiltersBar=()=>(
<div className="filter-bar">
<div style={{position:"relative",flex:"1 1 180px"}}>
<span style={{position:"absolute",left:10,top:"50%",transform:"translateY(-50%)",color:"var(--muted)",fontSize:13}}>🔍</span>
<input className="ifield ifield-sm" placeholder="Rechercher un technicien..." value={filterText} onChange={e=>setFilterText(e.target.value)} style={{paddingLeft:30}}/>
</div>
<div style={{display:"flex",gap:5,flexWrap:"wrap",alignItems:"center"}}>
<span style={{fontSize:10,color:"var(--muted)",fontWeight:600,whiteSpace:"nowrap"}}>Vacation :</span>
<span className={`filter-chip${filterShift===null?" on":""}`} style={filterShift===null?{background:accent,color:"#fff",borderColor:accent}:{}} onClick={()=>setFilterShift(null)}>Toutes</span>
{shifts.map(sh=>{const rgb=hexToRgb(sh.color);return<span key={sh.id} className={`filter-chip${filterShift===sh.id?" on":""}`} style={filterShift===sh.id?{background:sh.color,color:"#fff",borderColor:sh.color}:{}} onClick={()=>setFilterShift(filterShift===sh.id?null:sh.id)}>{sh.icon} {sh.name}</span>;})}
</div>
<div style={{display:"flex",gap:5,flexWrap:"wrap",alignItems:"center"}}>
<span style={{fontSize:10,color:"var(--muted)",fontWeight:600,whiteSpace:"nowrap"}}>Secteur :</span>
<span className={`filter-chip${filterSector===null?" on":""}`} style={filterSector===null?{background:accent,color:"#fff",borderColor:accent}:{}} onClick={()=>setFilterSector(null)}>Tous</span>
{sectors.map(s=><span key={s.id} className={`filter-chip${filterSector===s.id?" on":""}`} style={filterSector===s.id?{background:s.color,color:"#fff",borderColor:s.color}:{}} onClick={()=>setFilterSector(filterSector===s.id?null:s.id)}>{s.name}</span>)}
</div>
{(filterText||filterShift||filterSector)&&<button className="btn-xs btn-red btn" onClick={()=>{setFilterText("");setFilterShift(null);setFilterSector(null);}}>✕ Reset</button>}
{(filterText||filterShift||filterSector)&&<span style={{fontSize:10,color:"var(--muted)"}}>{filteredTechs.length}/{techs.length} tech.</span>}
</div>
);

/* ── Coverage Editor ── */
const CoverageEditor=()=>(
<div className="card" style={{marginBottom:18}}>
<div style={{fontWeight:800,fontSize:14,marginBottom:4}}>👥 Besoins minimum par vacation / jour</div>
<p style={{fontSize:11,color:"var(--muted)",marginBottom:12}}>Nombre de techniciens requis par type de vacation et par jour de la semaine.</p>
<div style={{overflowX:"auto"}}>
<table className="cov-table">
<thead><tr>
<th style={{textAlign:"left",paddingLeft:12,minWidth:110}}>Vacation</th>
{DAYS_FULL.map((d,i)=><th key={i} style={{background:i>=5?"#F3EEFF":"#F5F7FC",color:i>=5?"#7B2FF7":"var(--muted)",minWidth:52}}>{DAYS_SHORT[i]}</th>)}
</tr></thead>
<tbody>
{shifts.map(sh=>{const rgb=hexToRgb(sh.color);return(
<tr key={sh.id}>
<td style={{textAlign:"left",paddingLeft:12,background:"#FAFBFF"}}>
<div style={{fontWeight:700,fontSize:11,color:sh.color}}>{sh.icon} {sh.name}</div>
<div style={{fontSize:9,color:"var(--muted)"}}>{sh.start}–{sh.end}</div>
</td>
{(settings.coverageReqs||[]).map((req,i)=>(
<td key={i} style={{background:i>=5?"#FAF6FF":"transparent"}}>
<input className="cov-input" type="number" min="0" max="20" disabled={!isCadre}
value={req[sh.id]??0} onChange={e=>setCovReq(i,sh.id,e.target.value)}
style={{borderColor:(req[sh.id]||0)>0?`rgba(${rgb},.5)`:"var(--border)",color:(req[sh.id]||0)>0?sh.color:"var(--text)"}}/>
</td>
))}
</tr>
);})}
</tbody>
</table>
</div>
</div>
);

/* ── Leave Modal ── */
const LeaveModalContent=()=>{
const t=techs.find(x=>x.id===leaveModal);if(!t)return null;
const[nf,setNf]=useState(""),[nt,setNt]=useState("");
const used=usedLeaveDays(t),quota=t.annualLeaveDays||25,rem=quota-used,pct=Math.min(100,Math.round(used/quota*100));
return(
<div className="modal" style={{maxWidth:480}} onClick={e=>e.stopPropagation()}>
<div style={{fontWeight:800,fontSize:16,marginBottom:4}}>✈ Congés — {t.name}</div>
<div style={{background:"#F0F7FF",borderRadius:10,padding:"12px 14px",marginBottom:14,border:"1.5px solid rgba(30,136,229,.25)"}}>
<div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:6}}>
<div>
<div style={{fontSize:9.5,fontWeight:700,color:"#8896AE",textTransform:"uppercase",marginBottom:2}}>Solde congés</div>
<div style={{fontSize:12,fontWeight:700,color:"#1565C0"}}><span style={{fontSize:20,fontWeight:900}}>{rem}</span> j. restants / {quota} j.</div>
</div>
<div style={{textAlign:"right"}}>
<div style={{fontSize:9.5,color:"#8896AE",marginBottom:2}}>Quota / an</div>
<div style={{display:"flex",alignItems:"center",gap:5}}>
<input type="number" min="0" max="60" value={quota} style={{width:44,border:"1.5px solid rgba(30,136,229,.35)",borderRadius:6,padding:"2px 5px",fontSize:12,fontWeight:700,textAlign:"center",background:"#fff",outline:"none"}} onChange={e=>updTech(t.id,"annualLeaveDays",Math.max(0,+e.target.value))}/>
<span style={{fontSize:10,color:"#8896AE"}}>j.</span>
</div>
</div>
</div>
<div className="leave-bar"><div className="leave-fill" style={{width:`${pct}%`,background:pct>90?"#EF5350":pct>70?"#FB8C00":"#1E88E5"}}/></div>
<div style={{display:"flex",justifyContent:"space-between",fontSize:9.5,color:"#8896AE",marginTop:3}}><span>{used} j. posés</span><span>{pct}%</span></div>
</div>
{isCadre&&<>
<div style={{background:"#F7F8FC",borderRadius:10,padding:"12px 14px",marginBottom:12,border:"1.5px solid #E8EBF5"}}>
<div className="sec-title">Ajouter une période</div>
<div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:8}}>
<div><label style={{fontSize:10,color:"#8896AE",display:"block",marginBottom:3,fontWeight:600}}>DU</label><input className="ifield ifield-sm" type="date" value={nf} style={{width:"100%"}} onChange={e=>setNf(e.target.value)}/></div>
<div><label style={{fontSize:10,color:"#8896AE",display:"block",marginBottom:3,fontWeight:600}}>AU</label><input className="ifield ifield-sm" type="date" value={nt} style={{width:"100%"}} onChange={e=>setNt(e.target.value)}/></div>
</div>
{nf&&nt&&<div style={{fontSize:10.5,color:"#555",marginBottom:7}}>📅 {daysBetween(nf,nt)} jour(s)</div>}
<button className="btn btn-blue btn-sm" style={{width:"100%",justifyContent:"center"}} onClick={()=>{addLeave(t.id,nf,nt);setNf("");setNt("");}}>Ajouter</button>
</div>
{data?.baseMon&&<div style={{background:"#F7F8FC",borderRadius:10,padding:"12px 14px",marginBottom:12,border:"1.5px solid #E8EBF5"}}>
<div className="sec-title">Sélection rapide — semaines planifiées</div>
<div style={{display:"flex",flexDirection:"column",gap:5}}>
{Array.from({length:settings.numWeeks}).map((_,wi)=>{
const mon=addDays(data.baseMon,wi*7),sun=addDays(mon,6);
const fi=fmtISO(mon),ti=fmtISO(sun);
const on=(t.leaves||[]).some(l=>l.from===fi&&l.to===ti);
return(<label key={wi} style={{display:"flex",alignItems:"center",gap:8,padding:"7px 10px",borderRadius:7,border:`1.5px solid ${on?"rgba(30,136,229,.4)":"#E8EBF5"}`,background:on?"rgba(30,136,229,.07)":"#fff",cursor:"pointer"}}>
<input type="checkbox" checked={on} style={{accentColor:"#1565C0"}} onChange={e=>{if(e.target.checked)addLeave(t.id,fi,ti);else{const lv=(t.leaves||[]).find(l=>l.from===fi&&l.to===ti);if(lv)rmLeave(t.id,lv.id);}}}/>
<div style={{flex:1}}><div style={{fontWeight:700,fontSize:11.5,color:on?"#1565C0":"#333"}}>Semaine {wi+1}</div><div style={{fontSize:9.5,color:"#8896AE"}}>{fmtShort(mon)} → {fmtShort(sun)}</div></div>
{on&&<span style={{fontSize:10.5,color:"#1565C0",fontWeight:700}}>✈</span>}
</label>);
})}
</div>
</div>}
</>}
{(t.leaves||[]).length>0&&<div style={{marginBottom:12}}>
<div className="sec-title">Périodes enregistrées</div>
<div style={{display:"flex",flexDirection:"column",gap:5}}>
{(t.leaves||[]).map(lv=>(
<div key={lv.id} style={{display:"flex",alignItems:"center",gap:8,padding:"7px 10px",background:"rgba(30,136,229,.07)",borderRadius:7,border:"1.5px solid rgba(30,136,229,.2)"}}>
<span>✈</span><span style={{fontSize:11.5,fontWeight:600,color:"#1565C0",flex:1}}>{lv.from} → {lv.to}</span>
<span style={{fontSize:10,color:"#8896AE"}}>{daysBetween(lv.from,lv.to)} j.</span>
{isCadre&&<button className="btn btn-red btn-xs" onClick={()=>rmLeave(t.id,lv.id)}>✕</button>}
</div>
))}
</div>
</div>}
<button className="btn btn-accent" style={{width:"100%",justifyContent:"center","--accent":accent,"--accent-dk":accentDk}} onClick={()=>setLeaveModal(null)}>Fermer</button>
</div>
);
};

/* ── Month View ── */
const MonthView=()=>{
const y=monthDate.getFullYear(),mo=monthDate.getMonth();
const first=new Date(y,mo,1),sdow=first.getDay()===0?6:first.getDay()-1,dim=new Date(y,mo+1,0).getDate();
const today=new Date();today.setHours(0,0,0,0);
const cells=[];
for(let i=0;i<sdow;i++)cells.push({date:addDays(first,-sdow+i),other:true});
for(let d=1;d<=dim;d++)cells.push({date:new Date(y,mo,d),other:false});
while(cells.length%7!==0)cells.push({date:addDays(new Date(y,mo+1,1),cells.length-dim-sdow),other:true});
const getRow=date=>{if(!data?.baseMon)return{};const diff=Math.round((date-data.baseMon)/86400000);if(diff<0||diff>=settings.numWeeks*7)return{};return data.planning[Math.floor(diff/7)]?.[diff%7]||{};};
return(
<div>
<div style={{display:"flex",alignItems:"center",gap:14,marginBottom:14}}>
<button className="btn btn-ghost btn-sm" onClick={()=>setMonthDate(d=>{const n=new Date(d);n.setMonth(n.getMonth()-1);return n;})}>‹</button>
<h2 style={{flex:1,textAlign:"center",fontSize:16,fontWeight:800}}>{MONTHS_FR[mo]} {y}</h2>
<button className="btn btn-ghost btn-sm" onClick={()=>setMonthDate(d=>{const n=new Date(d);n.setMonth(n.getMonth()+1);return n;})}>›</button>
</div>
<div className="month-grid" style={{marginBottom:4}}>
{["L","M","M","J","V","S","D"].map((d,i)=><div key={i} style={{textAlign:"center",fontSize:9.5,fontWeight:700,color:i>=5?"#7B2FF7":"#8896AE",padding:"3px 0"}}>{d}</div>)}
</div>
{Array.from({length:cells.length/7}).map((_,ri)=>(
<div key={ri} className="month-grid" style={{marginBottom:3}}>
{cells.slice(ri*7,ri*7+7).map(({date,other},ci)=>{
const row=getRow(date),isToday=!other&&date.getTime()===today.getTime();
const items=filteredTechs.map(t=>({t,v:row[t.id]})).filter(x=>x.v&&x.v!=="off");
return(
<div key={ci} className={`month-cell${other?" other":""}${isToday?" today":""}`} style={{background:ci>=5?"#FAF6FF":"#F8F9FC"}}>
<div style={{fontSize:10,fontWeight:isToday?800:600,color:isToday?accent:other?"#CCC":ci>=5?"#7B2FF7":"#333",marginBottom:2,textAlign:"center"}}>{date.getDate()}</div>
{items.slice(0,3).map(({t,v})=>{const s=shiftStyle(v,shifts);return<div key={t.id} style={{background:s.bg,color:s.fg,borderRadius:3,fontSize:8,fontWeight:700,padding:"1px 3px",overflow:"hidden",whiteSpace:"nowrap",textOverflow:"ellipsis"}}>{s.icon} {t.name.split(" ")[0]}</div>;})}
{items.length>3&&<div style={{fontSize:7.5,color:"#8896AE",textAlign:"center"}}>+{items.length-3}</div>}
</div>
);
})}
</div>
))}
</div>
);
};

/* ── Stats Tab ── */
const StatsTab=()=>{
if(!data)return(<div className="card" style={{textAlign:"center",padding:"60px 20px"}}><div style={{fontSize:48,marginBottom:12}}>📊</div><div style={{fontSize:16,fontWeight:800,marginBottom:8}}>Aucun planning généré</div>{isCadre&&<button className="btn btn-accent" style={{"--accent":accent,"--accent-dk":accentDk}} onClick={doGenerate}>⚡ Générer</button>}</div>);
const totalDays=settings.numWeeks*7;
const eqMax=Math.max(...techs.map(t=>equity[t.id]?.idx||0))||1;
const sorted=[...techs].sort((a,b)=>(equity[b.id]?.idx||0)-(equity[a.id]?.idx||0));

return(<div>
  {/* ── Equity ranking ── */}
  <div style={{marginBottom:22}}>
    <div style={{display:"flex",alignItems:"center",gap:12,marginBottom:14}}>
      <h2 style={{fontSize:16,fontWeight:800}}>⚖ Score d'équité</h2>
      <div style={{flex:1,height:1,background:"#E0E6F0"}}/>
      <span style={{fontSize:10,color:"var(--muted)"}}>Nuit/WE × poids vacation · plus haut = charge plus difficile</span>
    </div>
    <div className="card" style={{padding:"14px 16px"}}>
      <div style={{display:"flex",flexDirection:"column",gap:8}}>
        {sorted.map((t,i)=>{
          const eq=equity[t.id]||{hard:0,total:0,idx:0};
          const pct=Math.round(eq.idx/eqMax*100);
          const col=pct>70?"#C62828":pct>40?"#E65100":"#2E7D32";
          return(
            <div key={t.id} style={{display:"flex",alignItems:"center",gap:12}}>
              <div style={{width:24,height:24,borderRadius:7,background:i===0?"#FFF0F0":i===1?"#FFF3E0":"#F0FFF0",display:"flex",alignItems:"center",justifyContent:"center",fontSize:12,fontWeight:900,color:i===0?"#C62828":i===1?"#E65100":"#2E7D32",flexShrink:0}}>#{i+1}</div>
              <div style={{width:6,height:6,borderRadius:"50%",background:t.color,flexShrink:0}}/>
              <span style={{fontWeight:700,fontSize:12,width:140,flexShrink:0,overflow:"hidden",whiteSpace:"nowrap",textOverflow:"ellipsis"}}>{t.name}</span>
              <div style={{flex:1,minWidth:60}}>
                <div className="eq-meter"><div className="eq-fill" style={{width:`${pct}%`,background:col}}/></div>
              </div>
              <span style={{fontSize:13,fontWeight:900,color:col,width:36,textAlign:"right",flexShrink:0}}>{eq.idx}</span>
              <span style={{fontSize:10,color:"var(--muted)",width:70,flexShrink:0}}>{eq.hard} pts · {eq.total} j.</span>
              {/* Shift breakdown chips */}
              <div style={{display:"flex",gap:3,flexWrap:"wrap",flex:"0 0 auto"}}>
                {shifts.map(sh=>{const c=Object.values(data.planning).reduce((a,week)=>Object.values(week).reduce((b,day)=>b+(day[t.id]===sh.id?1:0),a),0);return c>0?<span key={sh.id} style={{background:`${sh.color}15`,color:sh.color,border:`1px solid ${sh.color}30`,borderRadius:10,padding:"1px 6px",fontSize:9,fontWeight:700}}>{sh.icon}{c}</span>:null;})}
              </div>
            </div>
          );
        })}
      </div>
      <div style={{marginTop:10,padding:"8px 10px",background:"#F7F8FC",borderRadius:8,fontSize:10.5,color:"var(--muted)"}}>💡 Indice = somme(poids vacation × coeff. WE) / jours travaillés × 100. Les poids sont configurables dans Paramètres → Vacations.</div>
    </div>
  </div>

  {/* ── Per-tech cards ── */}
  <div style={{marginBottom:22}}>
    <div style={{display:"flex",alignItems:"center",gap:12,marginBottom:12}}>
      <h2 style={{fontSize:16,fontWeight:800}}>👤 Par technicien</h2>
      <div style={{flex:1,height:1,background:"#E0E6F0"}}/>
      <span style={{fontSize:10,color:"var(--muted)"}}>{settings.numWeeks} sem · {totalDays} j.</span>
    </div>
    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(270px,1fr))",gap:12}}>
      {techs.map(t=>{
        const bySh={};shifts.forEach(s=>{bySh[s.id]=0;});
        let lv=0,off=0;
        for(let w=0;w<settings.numWeeks;w++)for(let d=0;d<7;d++){const v=data.planning[w][d][t.id];if(v==="leave")lv++;else if(v==="off")off++;else if(bySh[v]!==undefined)bySh[v]++;}
        const worked=Object.values(bySh).reduce((a,b)=>a+b,0);
        const totalHrs=totalH(t.id);
        const used=usedLeaveDays(t),quota=t.annualLeaveDays||25,rem=quota-used;
        const eq=equity[t.id]||{hard:0,total:0,idx:0};
        const eqCol=eq.idx/eqMax>.7?"#C62828":eq.idx/eqMax>.4?"#E65100":"#2E7D32";
        return(
          <div key={t.id} style={{background:"var(--surface)",borderRadius:12,padding:14,border:"1.5px solid var(--border)"}}>
            <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:10}}>
              <div style={{width:34,height:34,borderRadius:10,background:`${t.color}15`,border:`2px solid ${t.color}30`,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>
                <div style={{width:9,height:9,borderRadius:"50%",background:t.color}}/>
              </div>
              <div style={{flex:1,overflow:"hidden"}}>
                <div style={{fontWeight:800,fontSize:12.5,overflow:"hidden",whiteSpace:"nowrap",textOverflow:"ellipsis"}}>{t.name}</div>
                <div style={{display:"flex",flexWrap:"wrap",gap:2,marginTop:2}}>
                  {secTags(t).map(s=><span key={s.id} style={{background:`${s.color}18`,color:s.color,padding:"0 4px",borderRadius:8,fontSize:8.5,fontWeight:700}}>{s.name}</span>)}
                </div>
              </div>
              <div style={{textAlign:"right",flexShrink:0}}>
                <div style={{fontSize:18,fontWeight:900,lineHeight:1}}>{totalHrs}h</div>
                <div style={{fontSize:8.5,color:"var(--muted)",fontWeight:600}}>TRAVAILLÉES</div>
              </div>
            </div>
            {/* Shift bars */}
            <div style={{marginBottom:10}}>
              {shifts.map(sh=>{const cnt=bySh[sh.id]||0;if(!cnt)return null;const pct=worked>0?Math.round(cnt/worked*100):0;return(
                <div key={sh.id} style={{marginBottom:4}}>
                  <div style={{display:"flex",justifyContent:"space-between",fontSize:9.5,marginBottom:2}}>
                    <span style={{fontWeight:700,color:sh.color}}>{sh.icon} {sh.name}</span>
                    <span style={{color:"var(--muted)"}}>{cnt}j · {pct}%</span>
                  </div>
                  <div style={{height:4,background:"#E8EBF5",borderRadius:2,overflow:"hidden"}}>
                    <div style={{height:"100%",width:`${pct}%`,background:sh.color,borderRadius:2}}/>
                  </div>
                </div>
              );})}
            </div>
            {/* KPIs */}
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:6,marginBottom:8}}>
              {[{v:worked,l:"Travaillés",c:"#2E7D32"},{v:lv,l:"Congés",c:"#1565C0"},{v:off,l:"Repos",c:"#8896AE"}].map(({v,l,c})=>(
                <div key={l} style={{background:"#F7F8FC",borderRadius:7,padding:"6px",textAlign:"center"}}>
                  <div style={{fontSize:16,fontWeight:900,color:c,lineHeight:1}}>{v}</div>
                  <div style={{fontSize:8.5,color:"var(--muted)",fontWeight:600,marginTop:1}}>{l}</div>
                </div>
              ))}
            </div>
            {/* Leave balance */}
            <div style={{background:rem<3?"#FFF0F0":rem<7?"#FFF8E1":"#F0F7FF",borderRadius:7,padding:"7px 9px",border:`1.5px solid ${rem<3?"#FFCDD2":rem<7?"#FFE0B2":"rgba(30,136,229,.2)"}`,marginBottom:8}}>
              <div style={{display:"flex",justifyContent:"space-between",marginBottom:3}}>
                <span style={{fontSize:10.5,fontWeight:700,color:rem<3?"#C62828":rem<7?"#E65100":"#1565C0"}}>✈ Solde congés</span>
                <span style={{fontSize:12,fontWeight:900,color:rem<3?"#C62828":rem<7?"#E65100":"#1565C0"}}>{rem} j.</span>
              </div>
              <div className="leave-bar"><div className="leave-fill" style={{width:`${Math.min(100,Math.round(usedLeaveDays(t)/quota*100))}%`,background:rem<3?"#EF5350":rem<7?"#FB8C00":"#1E88E5"}}/></div>
              <div style={{fontSize:9,color:"var(--muted)",marginTop:2}}>{usedLeaveDays(t)}/{quota} j. annuels</div>
            </div>
            {/* Equity chip */}
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
              <span style={{fontSize:10,color:"var(--muted)",fontWeight:600}}>Taux de présence</span>
              <span style={{fontSize:11,fontWeight:800,color:worked/totalDays>=.5?"#2E7D32":"#C62828"}}>{Math.round(worked/totalDays*100)}%</span>
            </div>
            <div className="progress-bar"><div className="progress-fill" style={{width:`${Math.round(worked/totalDays*100)}%`,background:worked/totalDays>=.5?"#43A047":"#EF5350"}}/></div>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginTop:6}}>
              <span style={{fontSize:10,color:"var(--muted)",fontWeight:600}}>Indice d'équité</span>
              <span style={{fontSize:13,fontWeight:900,color:eqCol}}>{eq.idx}</span>
            </div>
          </div>
        );
      })}
    </div>
  </div>

  {/* ── Sector stats ── */}
  <div>
    <div style={{display:"flex",alignItems:"center",gap:12,marginBottom:12}}>
      <h2 style={{fontSize:16,fontWeight:800}}>🏷 Par secteur</h2>
      <div style={{flex:1,height:1,background:"#E0E6F0"}}/>
    </div>
    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(220px,1fr))",gap:10}}>
      {sectors.map(sec=>{
        const st=techs.filter(t=>(t.sectorIds||[]).includes(sec.id));
        const risk=st.length<=1;
        let ok=0,total=0;
        if(data)for(let w=0;w<settings.numWeeks;w++)for(let d=0;d<7;d++){total++;if(st.some(t=>{const v=data.planning[w][d][t.id];return v!=="leave"&&v!=="off";}))ok++;}
        const pct=total?Math.round(ok/total*100):0;
        return(
          <div key={sec.id} style={{background:"var(--surface)",borderRadius:12,padding:14,border:"1.5px solid var(--border)",borderLeft:`4px solid ${sec.color}`}}>
            <div style={{display:"flex",alignItems:"center",gap:7,marginBottom:10}}>
              <div style={{width:9,height:9,borderRadius:"50%",background:sec.color,flexShrink:0}}/>
              <span style={{fontWeight:800,fontSize:14,flex:1}}>{sec.name}</span>
              {risk&&<span style={{background:"#FFF3E0",color:"#E65100",padding:"2px 6px",borderRadius:20,fontSize:8.5,fontWeight:700}}>⚠ 1 tech.</span>}
            </div>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:7,marginBottom:8}}>
              <div style={{background:"#F7F8FC",borderRadius:7,padding:"8px",textAlign:"center"}}><div style={{fontSize:20,fontWeight:900,color:sec.color,lineHeight:1}}>{st.length}</div><div style={{fontSize:8.5,color:"var(--muted)",fontWeight:600,marginTop:2}}>TECHS</div></div>
              <div style={{background:"#F7F8FC",borderRadius:7,padding:"8px",textAlign:"center"}}><div style={{fontSize:20,fontWeight:900,color:pct>=80?"#2E7D32":pct>=50?"#E65100":"#C62828",lineHeight:1}}>{pct}%</div><div style={{fontSize:8.5,color:"var(--muted)",fontWeight:600,marginTop:2}}>COUVERTURE</div></div>
            </div>
            <div className="progress-bar"><div className="progress-fill" style={{width:`${pct}%`,background:pct>=80?"#43A047":pct>=50?"#FB8C00":"#EF5350"}}/></div>
            <div style={{display:"flex",flexWrap:"wrap",gap:4,marginTop:8}}>
              {st.map(t=><span key={t.id} style={{background:`${t.color}12`,border:`1px solid ${t.color}25`,borderRadius:6,padding:"2px 7px",fontSize:10,fontWeight:700,color:t.color}}>{t.name.split(" ")[0]}</span>)}
            </div>
          </div>
        );
      })}
    </div>
  </div>
</div>);
};

/* ─── RENDER ─────────────────────────────── */
return(
<div style={{fontFamily:"'DM Sans','Helvetica Neue',sans-serif",background:"var(--bg)",minHeight:"100vh",color:"var(--text)","--accent":accent,"--accent-dk":accentDk}}>
<style>{CSS}</style>

  {/* ══ HEADER ══ */}
  <div style={{background:"#fff",borderBottom:"1.5px solid var(--border)",position:"sticky",top:0,zIndex:50}}>
    <div style={{maxWidth:1480,margin:"0 auto",padding:"0 14px",display:"flex",alignItems:"center",height:54,gap:8}}>
      {/* Logo */}
      <div style={{display:"flex",alignItems:"center",gap:7,flexShrink:0}}>
        <div style={{width:30,height:30,background:`linear-gradient(135deg,${accent},#7B1FCC)`,borderRadius:8,display:"flex",alignItems:"center",justifyContent:"center",fontSize:15,flexShrink:0}}>⚡</div>
        <span className="hide-sm" style={{fontSize:14,fontWeight:900,letterSpacing:"-.5px",whiteSpace:"nowrap"}}>ShiftPlanner</span>
      </div>

      {/* Service selector */}
      <div style={{display:"flex",gap:5,overflowX:"auto",padding:"4px 0",flexShrink:0,maxWidth:380}}>
        {accSvcs.map(s=>(
          <button key={s.id} className={`svc-tab${activeSvcId===s.id?" on":""}`}
            style={activeSvcId===s.id?{background:s.color,color:"#fff"}:{}}
            onClick={()=>{setActiveSvcId(s.id);setFilterText("");setFilterShift(null);setFilterSector(null);}}>
            {s.icon} <span className="hide-sm">{s.name}</span>
          </button>
        ))}
      </div>

      {data&&hasWarn()&&<span style={{background:"#FFF3E0",color:"#E65100",padding:"2px 7px",borderRadius:20,fontSize:9,fontWeight:700,flexShrink:0}}>⚠</span>}

      {/* Page tabs */}
      <div style={{display:"flex",overflowX:"auto",flex:1}}>
        {tabs.map(([k,l])=><button key={k} className={`tab${tab===k?" on":""}`} onClick={()=>setTab(k)}>{l}</button>)}
      </div>

      {/* Session info */}
      <div style={{display:"flex",alignItems:"center",gap:8,flexShrink:0}}>
        <span className={session.role==="cadre"?"role-c":"role-t"}>{session.role==="cadre"?"👑":"👤"} <span className="hide-sm">{session.name}</span></span>
        <button className="btn btn-ghost btn-sm" onClick={logout} title="Déconnexion">↩</button>
      </div>
    </div>
  </div>

  <div style={{maxWidth:1480,margin:"0 auto",padding:"18px 14px"}}>

    {/* Read-only banner */}
    {!isCadre&&<div style={{background:"rgba(0,172,193,.08)",border:"1.5px solid rgba(0,172,193,.3)",borderRadius:10,padding:"9px 14px",marginBottom:14,fontSize:12,color:"#00838F",display:"flex",alignItems:"center",gap:8}}>
      <span>👁</span><span>Mode <strong>consultation</strong> — vous pouvez voir le planning et les stats, mais pas modifier.</span>
    </div>}

    {/* ══ PLANNING ══ */}
    {tab==="planning"&&<div>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:14,flexWrap:"wrap",gap:10}}>
        <div>
          <h1 style={{fontSize:21,fontWeight:900,letterSpacing:"-.5px"}}>{svc.icon} {svc.name}</h1>
          <p style={{color:"var(--muted)",marginTop:3,fontSize:11.5}}>{techs.length} tech · {shifts.length} vacation(s) · {settings.numWeeks} sem.</p>
        </div>
        <div style={{display:"flex",gap:6,flexWrap:"wrap",alignItems:"center"}}>
          {data&&<>
            <div style={{display:"flex",background:"#F0F2F8",borderRadius:8,padding:3,gap:2}}>
              {[["week","📋"],["month","📅"]].map(([v,l])=><button key={v} onClick={()=>setViewMode(v)} style={{background:viewMode===v?"#fff":"transparent",border:viewMode===v?"1px solid var(--border)":"none",borderRadius:6,padding:"4px 9px",fontSize:12,fontWeight:700,color:viewMode===v?"#1A1A2E":"#8896AE",cursor:"pointer",transition:"all .15s"}}>{l} {v==="week"?"Sem.":"Mois"}</button>)}
            </div>
            {isCadre&&<>
              <button className="btn btn-ghost btn-sm" onClick={()=>exportCSV(data,techs,shifts,settings)}>📄 CSV</button>
              <button className="btn btn-ghost btn-sm" onClick={()=>exportFullJSON(services,techsByService,Object.fromEntries(Object.entries(planByService).map(([k,v])=>[k,v?{...v,baseMon:v.baseMon.toISOString()}:null])),users)}>💾 JSON</button>
              <button className="btn btn-red btn-sm" onClick={()=>setData(svc.id,null)}>🗑</button>
            </>}
          </>}
          {isCadre&&<button className="btn btn-accent" style={{"--accent":accent,"--accent-dk":accentDk}} onClick={doGenerate}>⚡ {data?"Régénérer":"Générer"}</button>}
        </div>
      </div>

      <FiltersBar/>

      {/* Legend */}
      <div style={{display:"flex",gap:6,marginBottom:12,flexWrap:"wrap",alignItems:"center"}}>
        {shifts.map(sh=>{const rgb=hexToRgb(sh.color);return<div key={sh.id} style={{background:`rgba(${rgb},.12)`,border:`1.5px solid rgba(${rgb},.4)`,borderRadius:6,padding:"2px 7px",fontSize:9,fontWeight:700,color:sh.color}}>{sh.icon} {sh.name}</div>;})}
        <div style={{background:"rgba(30,136,229,.1)",border:"1.5px solid rgba(30,136,229,.4)",borderRadius:6,padding:"2px 7px",fontSize:9,fontWeight:700,color:"#1565C0"}}>✈ CONGÉ</div>
        <div style={{background:"rgba(0,0,0,.03)",border:"1.5px solid rgba(0,0,0,.08)",borderRadius:6,padding:"2px 7px",fontSize:9,fontWeight:700,color:"#AAA"}}>– REPOS</div>
        {isCadre&&data&&viewMode==="week"&&<span style={{color:"#B8C0D2",fontSize:9.5,marginLeft:4}}>↔ drag · clic modif</span>}
        <div style={{marginLeft:"auto",display:"flex",gap:5}}><span className="bok">✓ OK</span><span className="bko">⚠ Sous-eff.</span></div>
      </div>

      {data&&hasWarn()&&<div className="warn-bar">⚠️ <span>Alertes de <strong>couverture ou dépassement horaire</strong> détectées.</span></div>}

      {!data?<div className="card" style={{textAlign:"center",padding:"60px 20px"}}>
        <div style={{fontSize:48,marginBottom:12}}>📋</div>
        <div style={{fontSize:18,fontWeight:800,marginBottom:8}}>Aucun planning</div>
        <div style={{color:"var(--muted)",fontSize:12,marginBottom:18}}>{isCadre?"Cliquez sur Générer pour créer le planning de ce service.":"En attente de génération par un responsable."}</div>
        {isCadre&&<button className="btn btn-accent" style={{"--accent":accent,"--accent-dk":accentDk}} onClick={doGenerate}>⚡ Générer</button>}
      </div>:<>
        {/* Hours summary bar */}
        <div className="card" style={{marginBottom:14,padding:"12px 14px"}}>
          <div style={{fontSize:9.5,fontWeight:700,color:"var(--muted)",textTransform:"uppercase",letterSpacing:".8px",marginBottom:8}}>Cumul heures — {settings.numWeeks} semaines</div>
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(130px,1fr))",gap:7}}>
            {filteredTechs.map(t=>{const tot=totalH(t.id),cap=t.maxWeeklyHours*settings.numWeeks,over=tot>cap+.5,pct=Math.min(100,Math.round(tot/cap*100));return(
              <div key={t.id} style={{background:"#F7F8FC",borderRadius:9,padding:"8px 10px",border:`1.5px solid ${over?"#FFCDD2":"var(--border)"}`}}>
                <div style={{display:"flex",alignItems:"center",gap:4,marginBottom:3}}><div style={{width:5,height:5,borderRadius:"50%",background:t.color,flexShrink:0}}/><span style={{fontWeight:700,fontSize:10.5,overflow:"hidden",whiteSpace:"nowrap",textOverflow:"ellipsis"}}>{t.name}</span></div>
                <div style={{height:3,background:"#E8EBF5",borderRadius:2,overflow:"hidden",marginBottom:2}}><div style={{height:"100%",width:`${pct}%`,background:over?"#EF5350":"#43A047",borderRadius:2}}/></div>
                <div style={{fontSize:9.5,fontWeight:700,color:over?"#C62828":"#2E7D32"}}>{tot}h/{cap}h{over?` (+${Math.round((tot-cap)*10)/10}h)`:""}</div>
              </div>
            );})}
          </div>
        </div>

        {viewMode==="month"&&<div className="card"><MonthView/></div>}

        {viewMode==="week"&&Array.from({length:settings.numWeeks}).map((_,wIdx)=>{
          const locked=isLocked(wIdx);
          return(
            <div key={wIdx} style={{marginBottom:18}}>
              <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:6,flexWrap:"wrap"}}>
                <h2 style={{fontSize:12.5,fontWeight:800,whiteSpace:"nowrap"}}>{wLabel(wIdx)}</h2>
                {isCadre&&<button className={`lock-btn${locked?" locked":""}`} onClick={()=>toggleLock(wIdx)}>{locked?"🔒 Verr.":"🔓 Verrouiller"}</button>}
                <div style={{flex:1,height:1,background:"#E0E6F0",minWidth:10}}/>
                <div style={{display:"flex",gap:3,flexWrap:"wrap"}}>
                  {filteredTechs.filter(t=>(t.eligibleShiftIds||[]).length>1).map(t=>{const shId=data.techWeekShift[t.id]?.[wIdx],sh=shifts.find(s=>s.id===shId);if(!sh)return null;const rgb=hexToRgb(sh.color);return<span key={t.id} style={{background:`rgba(${rgb},.1)`,color:sh.color,border:`1px solid rgba(${rgb},.3)`,padding:"1px 6px",borderRadius:20,fontSize:8.5,fontWeight:700}}><span style={{width:4,height:4,borderRadius:"50%",background:t.color,display:"inline-block",marginRight:3}}/>{ t.name.split(" ")[0]}: {sh.icon}</span>;})}
                </div>
              </div>
              <div className="card" style={{padding:0,overflow:"hidden",outline:locked?"2.5px solid #FFCC80":"none"}}>
                {locked&&<div style={{background:"#FFF3E0",padding:"4px 12px",fontSize:10.5,fontWeight:700,color:"#E65100",borderBottom:"1.5px solid #FFCC80"}}>🔒 Semaine verrouillée — protégée lors de la régénération</div>}
                <div style={{overflowX:"auto"}}>
                  <table style={{width:"100%",borderCollapse:"collapse",minWidth:520}}>
                    <thead>
                      <tr style={{borderBottom:"2px solid #EEF0F8"}}>
                        <th style={{padding:"8px 10px",textAlign:"left",fontSize:8.5,color:"var(--muted)",fontWeight:700,textTransform:"uppercase",letterSpacing:"1px",minWidth:140}}>Technicien</th>
                        <th className="hide-sm" style={{padding:"8px 7px",textAlign:"left",fontSize:8.5,color:"var(--muted)",fontWeight:700,textTransform:"uppercase",letterSpacing:"1px",minWidth:90}}>Secteurs</th>
                        {DAYS_FULL.map((d,i)=><th key={i} style={{padding:"8px 2px",textAlign:"center",fontSize:8.5,color:i>=5?"#7B2FF7":"var(--muted)",fontWeight:700,textTransform:"uppercase",minWidth:52,background:i>=5?"#FAF6FF":"transparent"}}>{DAYS_SHORT[i]}</th>)}
                        <th style={{padding:"8px 7px",textAlign:"center",fontSize:8.5,color:"var(--muted)",fontWeight:700,minWidth:52}}>H</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredTechs.map(t=>{
                        const{tot,diff}=weekStats(wIdx,t.id);
                        return(
                          <tr key={t.id} style={{borderBottom:"1px solid #F2F4FB"}} onMouseEnter={e=>e.currentTarget.style.background="#FAFBFF"} onMouseLeave={e=>e.currentTarget.style.background="transparent"}>
                            <td style={{padding:"6px 10px"}}>
                              <div style={{display:"flex",alignItems:"center",gap:5}}>
                                <div style={{width:6,height:6,borderRadius:"50%",background:t.color,flexShrink:0}}/>
                                <div>
                                  <div style={{fontWeight:700,fontSize:11.5}}>{t.name}</div>
                                  <div style={{fontSize:8.5,color:"var(--muted)"}}>{shiftTags(t).map(s=>s.icon).join(" ")} · max {t.maxWeeklyHours}h</div>
                                </div>
                              </div>
                            </td>
                            <td className="hide-sm" style={{padding:"6px 7px"}}>
                              <div style={{display:"flex",flexWrap:"wrap",gap:2}}>
                                {secTags(t).map(s=><span key={s.id} style={{background:`${s.color}18`,color:s.color,padding:"0 4px",borderRadius:8,fontSize:8.5,fontWeight:700}}>{s.name}</span>)}
                              </div>
                            </td>
                            {[...Array(7)].map((_,di)=>{
                              const v=data.planning[wIdx][di][t.id],s=shiftStyle(v,shifts);
                              const isLeave=v==="leave",editable=isCadre&&!isLeave&&!locked;
                              const ck=`${wIdx}-${di}-${t.id}`,isDov=dragOver===ck;
                              return(
                                <td key={di} style={{padding:"3px 2px",textAlign:"center",background:di>=5?"#FAF6FF":"transparent"}}>
                                  <div className={`cell${!editable?" ro":""}${locked?" lk":""}${isDov?" dov":""}`}
                                    style={{background:isDov?"rgba(232,67,147,.1)":s.bg,color:s.fg,border:`1.5px solid ${isDov?"var(--accent,#E84393)":s.br}`}}
                                    draggable={editable} onDragStart={e=>onDragStart(e,wIdx,di,t.id,v)}
                                    onDragOver={e=>onDragOver(e,wIdx,di,t.id)} onDrop={e=>onDrop(e,wIdx,di,t.id)}
                                    onDragEnd={onDragEnd} onDragLeave={()=>setDragOver(null)}
                                    onClick={()=>editable&&setEditModal({wIdx,dIdx:di,techId:t.id,cur:v,techName:t.name,day:DAYS_FULL[di]})}>
                                    {s.icon} {s.lbl}
                                  </div>
                                </td>
                              );
                            })}
                            <td style={{padding:"6px 7px",textAlign:"center"}}>
                              <span style={{background:diff>.5?"#FFEBEE":diff<-1?"#FFF8E1":"#E8F5E9",color:diff>.5?"#C62828":diff<-1?"#E65100":"#2E7D32",padding:"2px 6px",borderRadius:20,fontSize:9.5,fontWeight:700}}>{tot}h</span>
                              {Math.abs(diff)>.5&&<div style={{fontSize:8,color:diff>0?"#C62828":"#E65100",fontWeight:700,marginTop:1}}>{diff>0?"+":""}{diff}h</div>}
                            </td>
                          </tr>
                        );
                      })}
                      {filteredTechs.length===0&&<tr><td colSpan={10} style={{textAlign:"center",padding:"20px",color:"var(--muted)",fontSize:12}}>Aucun technicien ne correspond aux filtres</td></tr>}
                    </tbody>
                    <tfoot>
                      <tr style={{borderTop:"2px solid #EEF0F8",background:"#F7F9FF"}}>
                        <td colSpan={2} style={{padding:"5px 10px",fontSize:8.5,fontWeight:700,color:"var(--muted)",textTransform:"uppercase"}}>Couverture</td>
                        {[...Array(7)].map((_,di)=>{const c=getCov(wIdx,di);if(!c)return<td key={di}/>;return(
                          <td key={di} style={{padding:"3px 2px",textAlign:"center",background:di>=5?"#FAF6FF":"transparent"}}>
                            <div style={{display:"flex",flexDirection:"column",gap:2,alignItems:"center"}}>
                              {c.results.map(r=><span key={r.sh.id} className={r.ok?"bok":"bko"}>{r.sh.icon}{r.cnt}/{r.req}</span>)}
                            </div>
                          </td>
                        );})}
                        <td/>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            </div>
          );
        })}
      </>}
    </div>}

    {/* ══ STATS ══ */}
    {tab==="stats"&&<div>
      <div style={{marginBottom:18}}>
        <h1 style={{fontSize:21,fontWeight:900,letterSpacing:"-.5px"}}>📊 Statistiques — {svc.icon} {svc.name}</h1>
        <p style={{color:"var(--muted)",marginTop:3,fontSize:11.5}}>Charge, équité et couverture</p>
      </div>
      <StatsTab/>
    </div>}

    {/* ══ RAPPORT ══ */}
    {tab==="report"&&<div>
      <div style={{marginBottom:18}}>
        <h1 style={{fontSize:21,fontWeight:900,letterSpacing:"-.5px"}}>📑 Rapport mensuel</h1>
        <p style={{color:"var(--muted)",marginTop:3,fontSize:11.5}}>Générez un rapport complet pour impression ou archivage.</p>
      </div>
      <div className="card" style={{maxWidth:560,marginBottom:18}}>
        <div style={{fontWeight:800,fontSize:14,marginBottom:14}}>⚙ Paramètres du rapport</div>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:14,marginBottom:18}}>
          <div>
            <label style={{fontSize:10,color:"var(--muted)",display:"block",marginBottom:5,fontWeight:600,textTransform:"uppercase"}}>Mois</label>
            <select className="ifield ifield-sm" value={reportMonth} onChange={e=>setReportMonth(+e.target.value)}>
              {MONTHS_FR.map((m,i)=><option key={i} value={i}>{m}</option>)}
            </select>
          </div>
          <div>
            <label style={{fontSize:10,color:"var(--muted)",display:"block",marginBottom:5,fontWeight:600,textTransform:"uppercase"}}>Année</label>
            <input className="ifield ifield-sm" type="number" min="2020" max="2035" value={reportYear} onChange={e=>setReportYear(+e.target.value)}/>
          </div>
        </div>
        <div style={{background:"#F7F8FC",borderRadius:10,padding:"12px 14px",marginBottom:16,border:"1.5px solid #E8EBF5"}}>
          <div style={{fontWeight:700,fontSize:12,marginBottom:6}}>Le rapport contiendra :</div>
          {[["📊","Activité par technicien","Jours par vacation, heures totales, congés"],["⚖","Score d'équité","Classement et indice de charge par technicien"],["⚠","Alertes de couverture","Jours en sous-effectif sur le mois"]].map(([ic,t,d])=>(
            <div key={t} style={{display:"flex",gap:10,marginBottom:7,alignItems:"flex-start"}}>
              <span style={{fontSize:16,flexShrink:0}}>{ic}</span>
              <div><div style={{fontWeight:700,fontSize:12}}>{t}</div><div style={{fontSize:10.5,color:"var(--muted)"}}>{d}</div></div>
            </div>
          ))}
        </div>
        {!data&&<div className="warn-bar" style={{marginBottom:14}}>⚠ Aucun planning généré pour <strong>{svc.name}</strong>. Le rapport sera vide.</div>}
        <button className="btn btn-accent" style={{width:"100%",justifyContent:"center","--accent":accent,"--accent-dk":accentDk}}
          onClick={()=>generateMonthlyReport(svc,techs,data,reportMonth,reportYear)}>
          📑 Générer le rapport {MONTHS_FR[reportMonth]} {reportYear}
        </button>
      </div>
      {/* Rapport services list */}
      {isSuperAdmin&&services.length>1&&<div className="card">
        <div style={{fontWeight:700,fontSize:13,marginBottom:10}}>🏢 Générer pour tous les services</div>
        <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
          {services.map(s=>{const st=techsByService[s.id]||[];const pl=planByService[s.id]||null;return(
            <button key={s.id} className="btn btn-ghost btn-sm" style={{borderLeft:`3px solid ${s.color}`}}
              onClick={()=>generateMonthlyReport(s,st,pl,reportMonth,reportYear)}>
              {s.icon} {s.name}
            </button>
          );})}
        </div>
      </div>}
    </div>}

    {/* ══ TECHNICIANS ══ (cadre only) */}
    {tab==="technicians"&&isCadre&&<div>
      <div style={{marginBottom:18}}>
        <h1 style={{fontSize:21,fontWeight:900,letterSpacing:"-.5px"}}>👥 Techniciens — {svc.icon} {svc.name}</h1>
        <p style={{color:"var(--muted)",marginTop:3,fontSize:11.5}}>{techs.length} technicien(s)</p>
      </div>
      <div className="card" style={{marginBottom:12,background:"#FAFBFF",border:"1.5px dashed #C8D0E8"}}>
        <div className="sec-title">➕ Nouveau technicien</div>
        <div style={{display:"flex",flexDirection:"column",gap:10}}>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10}}>
            <div><label style={{fontSize:10,color:"var(--muted)",display:"block",marginBottom:4,fontWeight:600}}>NOM</label><input className="ifield ifield-sm" placeholder="Prénom Nom" value={newTech.name} onChange={e=>setNewTech(p=>({...p,name:e.target.value}))} onKeyDown={e=>e.key==="Enter"&&addTech()}/></div>
            <div><label style={{fontSize:10,color:"var(--muted)",display:"block",marginBottom:4,fontWeight:600}}>SECTEURS</label><div style={{display:"flex",flexWrap:"wrap",gap:3,paddingTop:3}}>{sectors.map(s=><span key={s.id} className="tag" style={{background:newTech.sectorIds.includes(s.id)?`${s.color}20`:"#F0F2F8",color:newTech.sectorIds.includes(s.id)?s.color:"var(--muted)",border:newTech.sectorIds.includes(s.id)?`1.5px solid ${s.color}50`:"1.5px solid transparent"}} onClick={()=>setNewTech(p=>({...p,sectorIds:p.sectorIds.includes(s.id)?p.sectorIds.filter(i=>i!==s.id):[...p.sectorIds,s.id]}))}>{s.name}</span>)}</div></div>
          </div>
          <div><label style={{fontSize:10,color:"var(--muted)",display:"block",marginBottom:5,fontWeight:600}}>VACATIONS ÉLIGIBLES</label><div style={{display:"flex",flexWrap:"wrap",gap:5}}>{shifts.map(sh=>{const rgb=hexToRgb(sh.color),on=newTech.eligibleShiftIds.includes(sh.id);return<span key={sh.id} className="tag" style={{background:on?`rgba(${rgb},.15)`:"#F0F2F8",color:on?sh.color:"var(--muted)",border:on?`1.5px solid rgba(${rgb},.4)`:"1.5px solid transparent",padding:"4px 9px",borderRadius:8,fontSize:11}} onClick={()=>setNewTech(p=>({...p,eligibleShiftIds:p.eligibleShiftIds.includes(sh.id)?p.eligibleShiftIds.filter(i=>i!==sh.id):[...p.eligibleShiftIds,sh.id]}))}>{sh.icon} {sh.name}</span>;})}
          </div></div>
          <div style={{display:"flex",gap:8,flexWrap:"wrap",alignItems:"flex-end"}}>
            {[{lb:"H théo.",k:"weeklyHours"},{lb:"H max",k:"maxWeeklyHours"},{lb:"Congés/an",k:"annualLeaveDays"}].map(({lb,k})=>(
              <div key={k}><label style={{fontSize:10,color:"var(--muted)",display:"block",marginBottom:3,fontWeight:600}}>{lb.toUpperCase()}</label><div style={{display:"flex",alignItems:"center",gap:3}}><input className="ifield ifield-sm" type="number" min="0" max="80" value={newTech[k]} style={{width:48}} onChange={e=>setNewTech(p=>({...p,[k]:+e.target.value}))}/><span style={{fontSize:9.5,color:"var(--muted)"}}>{k==="annualLeaveDays"?"j":"h"}</span></div></div>
            ))}
            <button className="btn btn-accent btn-sm" style={{marginLeft:"auto","--accent":accent,"--accent-dk":accentDk}} onClick={addTech}>Ajouter</button>
          </div>
        </div>
      </div>
      <div style={{display:"flex",flexDirection:"column",gap:6}}>
        {techs.map(t=>{
          const used=usedLeaveDays(t),quota=t.annualLeaveDays||25,rem=quota-used;
          return(
            <div key={t.id} className="card" style={{padding:"10px 14px"}}>
              <div style={{display:"flex",flexDirection:"column",gap:8}}>
                <div style={{display:"flex",alignItems:"center",gap:7,flexWrap:"wrap"}}>
                  <div style={{width:8,height:8,borderRadius:"50%",background:t.color,flexShrink:0}}/>
                  <input className="ifield ifield-sm" value={t.name} style={{fontWeight:700,flex:"1 1 140px",minWidth:100}} onChange={e=>updTech(t.id,"name",e.target.value)}/>
                  <div style={{display:"flex",flexWrap:"wrap",gap:3,flex:"1 1 150px"}}>{sectors.map(s=><span key={s.id} className="tag" style={{background:(t.sectorIds||[]).includes(s.id)?`${s.color}20`:"#F0F2F8",color:(t.sectorIds||[]).includes(s.id)?s.color:"#AAA",border:(t.sectorIds||[]).includes(s.id)?`1.5px solid ${s.color}50`:"1.5px solid transparent",fontSize:9.5}} onClick={()=>toggleSecOnTech(t.id,s.id)}>{s.name}</span>)}</div>
                  <div style={{background:rem<3?"#FFEBEE":rem<7?"#FFF3E0":"#E3F2FD",borderRadius:7,padding:"3px 8px",fontSize:10,fontWeight:700,color:rem<3?"#C62828":rem<7?"#E65100":"#1565C0",whiteSpace:"nowrap"}}>✈ {rem}/{quota}j</div>
                </div>
                <div style={{display:"flex",flexWrap:"wrap",gap:4}}>{shifts.map(sh=>{const rgb=hexToRgb(sh.color),on=(t.eligibleShiftIds||[]).includes(sh.id);return<span key={sh.id} className="tag" style={{background:on?`rgba(${rgb},.13)`:"#F0F2F8",color:on?sh.color:"#BBB",border:on?`1.5px solid rgba(${rgb},.35)`:"1.5px solid transparent",padding:"3px 8px",borderRadius:7,fontSize:10.5}} onClick={()=>toggleShiftOnTech(t.id,sh.id)}>{sh.icon} {sh.name} <span style={{fontSize:8.5,opacity:.6}}>{sh.start}–{sh.end}</span></span>;})}
                </div>
                <div style={{display:"flex",alignItems:"center",gap:8,flexWrap:"wrap"}}>
                  {[{lb:"H théo.",k:"weeklyHours"},{lb:"H max",k:"maxWeeklyHours"},{lb:"Congés/an",k:"annualLeaveDays"}].map(({lb,k})=>(
                    <div key={k} style={{display:"flex",alignItems:"center",gap:3}}><input className="ifield ifield-sm" type="number" min="0" max="80" value={t[k]||0} style={{width:44}} onChange={e=>updTech(t.id,k,+e.target.value)}/><span style={{fontSize:9.5,color:"var(--muted)",whiteSpace:"nowrap"}}>{lb}</span></div>
                  ))}
                  <div style={{marginLeft:"auto",display:"flex",gap:5}}>
                    <button className="btn btn-blue btn-sm" onClick={()=>setLeaveModal(t.id)}>✈{(t.leaves||[]).length>0&&<span style={{background:"#1565C0",color:"#fff",borderRadius:10,padding:"0 4px",fontSize:8.5,marginLeft:2}}>{t.leaves.length}</span>}</button>
                    <button className="btn btn-red btn-sm" onClick={()=>rmTech(t.id)}>✕</button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
        {techs.length===0&&<div className="card" style={{textAlign:"center",padding:36,color:"var(--muted)"}}>Aucun technicien dans ce service.</div>}
      </div>
    </div>}

    {/* ══ SECTORS ══ */}
    {tab==="sectors"&&isCadre&&<div>
      <div style={{marginBottom:18}}>
        <h1 style={{fontSize:21,fontWeight:900,letterSpacing:"-.5px"}}>🏷 Secteurs — {svc.icon} {svc.name}</h1>
      </div>
      <div className="card" style={{marginBottom:12,background:"#FAFBFF",border:"1.5px dashed #C8D0E8"}}>
        <div className="sec-title">➕ Nouveau secteur</div>
        <div style={{display:"flex",gap:8,alignItems:"flex-end",flexWrap:"wrap"}}>
          <div style={{flex:1,minWidth:140}}><label style={{fontSize:10,color:"var(--muted)",display:"block",marginBottom:4,fontWeight:600}}>NOM</label><input className="ifield ifield-sm" placeholder="ex : Secteur D" value={newSector.name} onChange={e=>setNewSector(p=>({...p,name:e.target.value}))} onKeyDown={e=>e.key==="Enter"&&addSector()}/></div>
          <div><label style={{fontSize:10,color:"var(--muted)",display:"block",marginBottom:4,fontWeight:600}}>COULEUR</label><input type="color" value={newSector.color} onChange={e=>setNewSector(p=>({...p,color:e.target.value}))} style={{width:36,height:32,border:"1.5px solid var(--border)",borderRadius:7,cursor:"pointer",padding:2,background:"#F5F7FC"}}/></div>
          <button className="btn btn-accent btn-sm" style={{"--accent":accent,"--accent-dk":accentDk}} onClick={addSector}>Ajouter</button>
        </div>
      </div>
      <div style={{display:"flex",flexDirection:"column",gap:6}}>
        {sectors.map(sec=>{const st=techs.filter(t=>(t.sectorIds||[]).includes(sec.id));return(
          <div key={sec.id} className="card" style={{padding:"12px 14px",borderLeft:`4px solid ${sec.color}`}}>
            <div style={{display:"flex",alignItems:"center",gap:10,flexWrap:"wrap"}}>
              <div style={{width:10,height:10,borderRadius:"50%",background:sec.color,flexShrink:0}}/>
              <span style={{fontWeight:800,fontSize:13}}>{sec.name}</span>
              <div style={{display:"flex",flexWrap:"wrap",gap:4,flex:1}}>{st.map(t=><span key={t.id} style={{background:`${t.color}15`,color:t.color,padding:"1px 8px",borderRadius:20,fontSize:10,fontWeight:700}}>{t.name}</span>)}{st.length===0&&<span style={{fontSize:11,color:"var(--muted)"}}>Aucun technicien</span>}</div>
              {st.length===0&&<button className="btn btn-red btn-sm" onClick={()=>rmSector(sec.id)}>✕</button>}
            </div>
          </div>
        );})}
      </div>
    </div>}

    {/* ══ HISTORY ══ */}
    {tab==="history"&&<div>
      <div style={{marginBottom:18}}>
        <h1 style={{fontSize:21,fontWeight:900,letterSpacing:"-.5px"}}>🕑 Historique</h1>
        <p style={{color:"var(--muted)",marginTop:3,fontSize:11.5}}>{history.length} planning(s) sauvegardé(s)</p>
      </div>
      {history.length===0?<div className="card" style={{textAlign:"center",padding:"60px 20px"}}><div style={{fontSize:44,marginBottom:12}}>🕑</div><div style={{fontSize:16,fontWeight:700}}>Aucun historique</div></div>:<div style={{display:"flex",flexDirection:"column",gap:7}}>
        {history.map(snap=>(
          <div key={snap.id} style={{borderRadius:10,padding:"11px 14px",background:"#F7F8FC",border:"1.5px solid #E8EBF5",cursor:isCadre?"pointer":"default",transition:"all .12s"}}
            onMouseEnter={e=>{if(isCadre)e.currentTarget.style.borderColor=accent;}}
            onMouseLeave={e=>e.currentTarget.style.borderColor="#E8EBF5"}
            onClick={()=>{if(!isCadre)return;const s=services.find(sv=>sv.id===snap.svcId);if(!s)return;setActiveSvcId(snap.svcId);const plan={planning:snap.planning,techWeekShift:snap.techWeekShift,baseMon:new Date(snap.baseMon),lockedWeeks:snap.lockedWeeks||[]};setData(snap.svcId,plan);setTechs(snap.svcId,()=>snap.technicians);setSvcsPersist(prev=>prev.map(sv=>sv.id===snap.svcId?{...sv,shifts:snap.shifts,sectors:snap.sectors,settings:snap.settings}:sv));setTab("planning");}}>
            <div style={{display:"flex",alignItems:"center",gap:10,flexWrap:"wrap"}}>
              <div style={{fontSize:22,flexShrink:0}}>📋</div>
              <div style={{flex:1}}>
                <div style={{fontWeight:700,fontSize:13,marginBottom:3}}>{snap.label}</div>
                <div style={{display:"flex",flexWrap:"wrap",gap:7,fontSize:10.5,color:"var(--muted)"}}><span>📅 {snap.numWeeks} sem.</span><span>👥 {snap.techCount} tech.</span>{(snap.lockedWeeks||[]).length>0&&<span>🔒 {snap.lockedWeeks.length}</span>}</div>
              </div>
              <div style={{display:"flex",gap:6,alignItems:"center",flexShrink:0}}>
                <span className="hide-sm" style={{fontSize:10.5,color:"var(--muted)"}}>{fmtFull(new Date(snap.date))}</span>
                {isCadre&&<button className="btn btn-red btn-xs" onClick={e=>{e.stopPropagation();saveHistory(history.filter(x=>x.id!==snap.id));}}>✕</button>}
              </div>
            </div>
          </div>
        ))}
      </div>}
    </div>}

    {/* ══ SETTINGS ══ */}
    {tab==="settings"&&isCadre&&<div>
      <div style={{marginBottom:18}}>
        <h1 style={{fontSize:21,fontWeight:900,letterSpacing:"-.5px"}}>⚙ Paramètres</h1>
        <p style={{color:"var(--muted)",marginTop:3,fontSize:11.5}}>Vacations, cycles, effectifs, services et utilisateurs</p>
      </div>

      {/* ── Services management (super-admin) ── */}
      {isSuperAdmin&&<div className="card" style={{marginBottom:18}}>
        <div style={{fontWeight:800,fontSize:14,marginBottom:14}}>🏢 Gestion des services</div>
        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(200px,1fr))",gap:8,marginBottom:14}}>
          {services.map(s=>(
            <div key={s.id} style={{padding:"12px 14px",borderRadius:10,border:`2px solid ${s.color}40`,background:`${s.color}08`}}>
              <div style={{display:"flex",alignItems:"center",gap:7,marginBottom:7}}>
                <span style={{fontSize:20}}>{s.icon}</span>
                <div style={{flex:1}}>
                  <input className="ifield ifield-sm" value={s.name} style={{fontWeight:800,borderColor:`${s.color}40`,background:"transparent"}} onChange={e=>updSvc(s.id,{name:e.target.value})}/>
                </div>
                <input type="color" value={s.color} onChange={e=>updSvc(s.id,{color:e.target.value})} style={{width:28,height:28,border:"none",borderRadius:6,cursor:"pointer",padding:1}}/>
              </div>
              <div style={{display:"flex",gap:4,flexWrap:"wrap",marginBottom:6}}>
                {SVC_ICONS.map(ic=><button key={ic} onClick={()=>updSvc(s.id,{icon:ic})} style={{background:s.icon===ic?s.color:"#F0F2F8",color:s.icon===ic?"#fff":"#666",border:"none",borderRadius:6,width:28,height:28,cursor:"pointer",fontSize:14}}>{ic}</button>)}
              </div>
              <div style={{fontSize:10.5,color:"var(--muted)",marginBottom:6}}>{(techsByService[s.id]||[]).length} tech · {(s.shifts||[]).length} vacations</div>
              {services.length>1&&<button className="btn btn-red btn-xs" onClick={()=>rmService(s.id)}>✕ Supprimer</button>}
            </div>
          ))}
        </div>
        <div style={{background:"#F7F8FC",borderRadius:10,padding:"12px 14px",border:"1.5px dashed #C8D0E8"}}>
          <div className="sec-title">➕ Nouveau service</div>
          <div style={{display:"flex",gap:8,alignItems:"flex-end",flexWrap:"wrap"}}>
            <div style={{flex:1,minWidth:140}}><label style={{fontSize:10,color:"var(--muted)",display:"block",marginBottom:4,fontWeight:600}}>NOM</label><input className="ifield ifield-sm" placeholder="ex : Service Urgences" value={newSvc.name} onChange={e=>setNewSvc(p=>({...p,name:e.target.value}))}/></div>
            <div><label style={{fontSize:10,color:"var(--muted)",display:"block",marginBottom:4,fontWeight:600}}>ICÔNE</label><div style={{display:"flex",gap:3,flexWrap:"wrap",maxWidth:200}}>{SVC_ICONS.map(ic=><button key={ic} onClick={()=>setNewSvc(p=>({...p,icon:ic}))} style={{background:newSvc.icon===ic?newSvc.color:"#F0F2F8",color:newSvc.icon===ic?"#fff":"#666",border:"none",borderRadius:6,width:28,height:28,cursor:"pointer",fontSize:14}}>{ic}</button>)}</div></div>
            <div><label style={{fontSize:10,color:"var(--muted)",display:"block",marginBottom:4,fontWeight:600}}>COULEUR</label><input type="color" value={newSvc.color} onChange={e=>setNewSvc(p=>({...p,color:e.target.value}))} style={{width:36,height:32,border:"1.5px solid var(--border)",borderRadius:7,cursor:"pointer",padding:2}}/></div>
            <button className="btn btn-accent btn-sm" style={{"--accent":accent,"--accent-dk":accentDk}} onClick={addService}>Créer le service</button>
          </div>
        </div>
      </div>}

      {/* ── Vacations (per service) ── */}
      <div className="card" style={{marginBottom:18}}>
        <div style={{fontWeight:800,fontSize:14,marginBottom:14}}>⏰ Vacations — {svc.icon} {svc.name}</div>
        <div style={{display:"flex",flexDirection:"column",gap:7,marginBottom:14}}>
          {shifts.map(sh=>{const rgb=hexToRgb(sh.color);return(
            <div key={sh.id} style={{display:"grid",gridTemplateColumns:"auto 1fr 80px 80px 50px 28px 60px auto",gap:8,alignItems:"center",padding:"9px 12px",background:"#FAFBFF",borderRadius:9,border:`1.5px solid rgba(${rgb},.3)`}}>
              <input type="color" value={sh.color} onChange={e=>updShift(sh.id,"color",e.target.value)} style={{width:28,height:28,border:"none",borderRadius:6,cursor:"pointer",padding:1}}/>
              <input className="ifield ifield-sm" value={sh.name} style={{fontWeight:700,color:sh.color}} onChange={e=>updShift(sh.id,"name",e.target.value)}/>
              <div><label style={{fontSize:8.5,color:"var(--muted)",display:"block",fontWeight:600}}>DÉBUT</label><input className="ifield ifield-sm" type="time" value={sh.start} onChange={e=>updShift(sh.id,"start",e.target.value)}/></div>
              <div><label style={{fontSize:8.5,color:"var(--muted)",display:"block",fontWeight:600}}>FIN</label><input className="ifield ifield-sm" type="time" value={sh.end} onChange={e=>updShift(sh.id,"end",e.target.value)}/></div>
              <input className="ifield ifield-sm" value={sh.icon} style={{textAlign:"center",fontSize:16}} onChange={e=>updShift(sh.id,"icon",e.target.value)}/>
              <div style={{textAlign:"center",fontSize:10.5,fontWeight:700,color:sh.color}}>{calcH(sh.start,sh.end)}h</div>
              <div><label style={{fontSize:8.5,color:"var(--muted)",display:"block",fontWeight:600}}>POIDS ⚖</label><input className="ifield ifield-sm" type="number" min="1" max="5" value={sh.weight||1} style={{width:"100%"}} onChange={e=>updShift(sh.id,"weight",Math.max(1,+e.target.value))}/></div>
              <button className="btn btn-red btn-xs" onClick={()=>rmShift(sh.id)}>✕</button>
            </div>
          );})}
        </div>
        <div style={{background:"#F7F8FC",borderRadius:10,padding:"12px 14px",border:"1.5px dashed #C8D0E8"}}>
          <div className="sec-title">➕ Nouvelle vacation</div>
          <div style={{display:"grid",gridTemplateColumns:"1fr 80px 80px 50px auto auto 60px auto",gap:8,alignItems:"flex-end"}}>
            <div><label style={{fontSize:9,color:"var(--muted)",display:"block",marginBottom:3,fontWeight:600}}>NOM</label><input className="ifield ifield-sm" placeholder="Astreinte" value={newShift.name} onChange={e=>setNewShift(p=>({...p,name:e.target.value}))}/></div>
            <div><label style={{fontSize:9,color:"var(--muted)",display:"block",marginBottom:3,fontWeight:600}}>DÉBUT</label><input className="ifield ifield-sm" type="time" value={newShift.start} onChange={e=>setNewShift(p=>({...p,start:e.target.value}))}/></div>
            <div><label style={{fontSize:9,color:"var(--muted)",display:"block",marginBottom:3,fontWeight:600}}>FIN</label><input className="ifield ifield-sm" type="time" value={newShift.end} onChange={e=>setNewShift(p=>({...p,end:e.target.value}))}/></div>
            <div><label style={{fontSize:9,color:"var(--muted)",display:"block",marginBottom:3,fontWeight:600}}>ICÔNE</label><input className="ifield ifield-sm" value={newShift.icon} style={{textAlign:"center",fontSize:15}} onChange={e=>setNewShift(p=>({...p,icon:e.target.value}))}/></div>
            <div><label style={{fontSize:9,color:"var(--muted)",display:"block",marginBottom:3,fontWeight:600}}>COULEUR</label><input type="color" value={newShift.color} onChange={e=>setNewShift(p=>({...p,color:e.target.value}))} style={{width:34,height:32,border:"1.5px solid var(--border)",borderRadius:7,cursor:"pointer",padding:2}}/></div>
            <div><label style={{fontSize:9,color:"var(--muted)",display:"block",marginBottom:3,fontWeight:600}}>POIDS ⚖</label><input className="ifield ifield-sm" type="number" min="1" max="5" value={newShift.weight} style={{width:42}} onChange={e=>setNewShift(p=>({...p,weight:Math.max(1,+e.target.value)}))}/></div>
            <div style={{fontSize:9,color:"var(--muted)",textAlign:"center"}}>{calcH(newShift.start,newShift.end)}h</div>
            <button className="btn btn-accent btn-sm" style={{"--accent":accent,"--accent-dk":accentDk}} onClick={addShift}>Ajouter</button>
          </div>
        </div>
        <div style={{marginTop:10,padding:"8px 10px",background:"#F7F8FC",borderRadius:8,fontSize:10.5,color:"var(--muted)"}}>💡 Le <strong>poids ⚖</strong> sert au calcul du score d'équité. Nuit = 3, Après-midi = 1.5, Matin normal = 1 par exemple.</div>
      </div>

      <CoverageEditor/>

      {/* ── Generation ── */}
      <div className="card" style={{marginBottom:18}}>
        <div style={{fontWeight:800,fontSize:14,marginBottom:12}}>📅 Génération du planning</div>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:16}}>
          <div>
            <label style={{fontSize:10,color:"var(--muted)",display:"block",marginBottom:5,fontWeight:600}}>SEM. CONSÉCUTIVES PAR VACATION</label>
            <div style={{display:"flex",alignItems:"center",gap:8}}>
              <input className="ifield ifield-sm" type="number" min="1" max="12" value={settings.cycleWeeksPerShift||2} style={{width:60}} onChange={e=>updSvcSettings(svc.id,p=>({...p,cycleWeeksPerShift:Math.max(1,+e.target.value)}))}/>
              <span style={{fontSize:11,color:"var(--muted)"}}>sem./vacation</span>
            </div>
          </div>
          <div>
            <label style={{fontSize:10,color:"var(--muted)",display:"block",marginBottom:5,fontWeight:600}}>SEMAINES À GÉNÉRER</label>
            <div style={{display:"flex",alignItems:"center",gap:8}}>
              <input className="ifield ifield-sm" type="number" min="1" max="52" value={settings.numWeeks||4} style={{width:60}} onChange={e=>updSvcSettings(svc.id,p=>({...p,numWeeks:Math.max(1,+e.target.value)}))}/>
              <span style={{fontSize:11,color:"var(--muted)"}}>semaines</span>
            </div>
          </div>
          <div>
            <label style={{fontSize:10,color:"var(--muted)",display:"block",marginBottom:5,fontWeight:600}}>DÉCALAGE DÉMARRAGE</label>
            <div style={{display:"flex",alignItems:"center",gap:8}}>
              <input className="ifield ifield-sm" type="number" min="0" max="99" value={settings.startWeek||0} style={{width:60}} onChange={e=>updSvcSettings(svc.id,p=>({...p,startWeek:Math.max(0,+e.target.value)}))}/>
              <span style={{fontSize:11,color:"var(--muted)"}}>semaines</span>
            </div>
          </div>
        </div>
      </div>

      {/* ── Users ── */}
      <div className="card" style={{marginBottom:18}}>
        <div style={{fontWeight:800,fontSize:14,marginBottom:14}}>👤 Utilisateurs</div>
        <div style={{display:"flex",flexDirection:"column",gap:6,marginBottom:14}}>
          {users.map(u=>(
            <div key={u.id} style={{display:"flex",alignItems:"center",gap:10,padding:"9px 12px",background:"#FAFBFF",borderRadius:9,border:"1.5px solid var(--border)",flexWrap:"wrap"}}>
              <div style={{flex:1,minWidth:120}}>
                <div style={{fontWeight:700,fontSize:12.5}}>{u.name} <span style={{fontSize:10.5,color:"var(--muted)",fontWeight:400}}>({u.username})</span></div>
                <span className={u.role==="cadre"?"role-c":"role-t"} style={{marginTop:3,display:"inline-flex"}}>{u.role==="cadre"?"👑 Cadre":"👤 Technicien"}</span>
              </div>
              <div style={{display:"flex",gap:6,alignItems:"center",flexWrap:"wrap"}}>
                <input className="ifield ifield-sm" type="password" placeholder="Nouveau mdp" style={{width:150}} onBlur={e=>{if(e.target.value.trim())setUsersPersist(p=>p.map(uu=>uu.id===u.id?{...uu,password:e.target.value.trim()}:uu));e.target.value="";}}/>
                {u.id!==session.id&&<button className="btn btn-red btn-xs" onClick={()=>rmUser(u.id)}>✕</button>}
                {u.id===session.id&&<span style={{fontSize:9.5,color:"var(--muted)"}}>(vous)</span>}
              </div>
            </div>
          ))}
        </div>
        <div style={{background:"#F7F8FC",borderRadius:10,padding:"12px 14px",border:"1.5px dashed #C8D0E8"}}>
          <div className="sec-title">➕ Nouvel utilisateur</div>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr auto auto",gap:8,alignItems:"flex-end"}}>
            <div><label style={{fontSize:9.5,color:"var(--muted)",display:"block",marginBottom:3,fontWeight:600}}>NOM</label><input className="ifield ifield-sm" placeholder="Prénom Nom" value={newUser.name} onChange={e=>setNewUser(p=>({...p,name:e.target.value}))}/></div>
            <div><label style={{fontSize:9.5,color:"var(--muted)",display:"block",marginBottom:3,fontWeight:600}}>LOGIN</label><input className="ifield ifield-sm" placeholder="login" value={newUser.username} onChange={e=>setNewUser(p=>({...p,username:e.target.value}))}/></div>
            <div><label style={{fontSize:9.5,color:"var(--muted)",display:"block",marginBottom:3,fontWeight:600}}>MOT DE PASSE</label><input className="ifield ifield-sm" type="password" placeholder="••••••" value={newUser.password} onChange={e=>setNewUser(p=>({...p,password:e.target.value}))}/></div>
            <div><label style={{fontSize:9.5,color:"var(--muted)",display:"block",marginBottom:3,fontWeight:600}}>RÔLE</label><select className="ifield ifield-sm" value={newUser.role} onChange={e=>setNewUser(p=>({...p,role:e.target.value}))}><option value="technicien">Technicien</option><option value="cadre">Cadre</option></select></div>
            <button className="btn btn-accent btn-sm" style={{"--accent":accent,"--accent-dk":accentDk}} onClick={addUser}>Ajouter</button>
          </div>
        </div>
      </div>

      {/* ── Import / Export ── */}
      <div className="card" style={{marginBottom:18}}>
        <div style={{fontWeight:800,fontSize:14,marginBottom:4}}>💾 Import / Export</div>
        <p style={{fontSize:11,color:"var(--muted)",marginBottom:14}}>Sauvegardez ou restaurez l'intégralité : tous les services, techniciens, plannings.</p>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:14}}>
          <div style={{background:"#F8F9FF",borderRadius:10,padding:"14px",border:"1.5px solid #E0E5FF"}}>
            <div style={{fontWeight:700,fontSize:12.5,marginBottom:8,color:"#3949AB"}}>📤 Exporter</div>
            <button className="btn btn-blue btn-sm" style={{width:"100%",justifyContent:"center",marginBottom:7}} onClick={()=>exportFullJSON(services,techsByService,Object.fromEntries(Object.entries(planByService).map(([k,v])=>[k,v?{...v,baseMon:v.baseMon.toISOString()}:null])),users)}>💾 Tout exporter (JSON)</button>
            {data&&<button className="btn btn-ghost btn-sm" style={{width:"100%",justifyContent:"center"}} onClick={()=>exportCSV(data,techs,shifts,settings)}>📄 Planning actif (CSV)</button>}
          </div>
          <div style={{background:"#F8FFF8",borderRadius:10,padding:"14px",border:"1.5px solid #C8E6C9"}}>
            <div style={{fontWeight:700,fontSize:12.5,marginBottom:8,color:"#2E7D32"}}>📥 Importer</div>
            <div className="import-zone" onClick={()=>fileRef.current?.click()} onDragOver={e=>{e.preventDefault();e.currentTarget.classList.add("dac");}} onDragLeave={e=>e.currentTarget.classList.remove("dac")} onDrop={e=>{e.preventDefault();e.currentTarget.classList.remove("dac");const f=e.dataTransfer.files[0];if(f)handleImport(f);}}>
              <div style={{fontSize:26,marginBottom:5}}>📂</div>
              <div style={{fontSize:11.5,fontWeight:600,color:"#555"}}>Glissez un JSON ici</div>
              <div style={{fontSize:10.5,color:"var(--muted)",marginTop:2}}>ou cliquez</div>
            </div>
            <input ref={fileRef} type="file" accept=".json" style={{display:"none"}} onChange={e=>{const f=e.target.files?.[0];if(f)handleImport(f);e.target.value="";}}/>
            {importErr&&<div style={{marginTop:7,padding:"7px 10px",background:"#FFEBEE",borderRadius:7,fontSize:10.5,color:"#C62828",fontWeight:600}}>⚠ {importErr}</div>}
          </div>
        </div>
      </div>

      {/* ── Reset ── */}
      <div className="card" style={{background:"#FFF8F8",border:"1.5px solid #FFCDD2"}}>
        <div style={{fontWeight:700,fontSize:12.5,marginBottom:8,color:"#C62828"}}>⚠ Réinitialisation</div>
        <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
          <button className="btn btn-red btn-sm" onClick={()=>{if(window.confirm("Vider les techniciens de ce service ?"))setTechs(svc.id,()=>[]);}}>Vider les techniciens</button>
          <button className="btn btn-red btn-sm" onClick={()=>{if(window.confirm("Reset vacations de ce service ?")){ const s=mkShifts();updSvc(svc.id,{shifts:s,settings:mkSettings(s)}); }}}>Reset vacations</button>
          <button className="btn btn-red btn-sm" onClick={()=>{if(window.confirm("Reset complet de tous les services ?")){ const svc0=mkService();setSvcsPersist([svc0]);setTechs(svc0.id,()=>mkTechs());setPlanByService({});setActiveSvcId(svc0.id); }}}>Reset complet</button>
        </div>
      </div>
    </div>}

  </div>

  {/* ══ EDIT MODAL ══ */}
  {editModal&&<div className="modal-bg" onClick={()=>setEditModal(null)}>
    <div className="modal" style={{maxWidth:340}} onClick={e=>e.stopPropagation()}>
      <div style={{fontWeight:800,fontSize:15,marginBottom:3}}>Modifier l'affectation</div>
      <div style={{color:"var(--muted)",fontSize:12.5,marginBottom:14}}><strong>{editModal.techName}</strong> · {editModal.day}</div>
      <div style={{display:"flex",flexDirection:"column",gap:6}}>
        {shifts.map(sh=>{const rgb=hexToRgb(sh.color),on=editModal.cur===sh.id;return(
          <button key={sh.id} onClick={()=>applyEdit(editModal.wIdx,editModal.dIdx,editModal.techId,sh.id)}
            style={{background:on?`rgba(${rgb},.12)`:"#F7F8FA",border:`2px solid ${on?`rgba(${rgb},.5)`:"#E8EBF0"}`,borderRadius:9,padding:"9px 12px",cursor:"pointer",textAlign:"left",display:"flex",alignItems:"center",gap:10,width:"100%"}}>
            <span style={{fontSize:20}}>{sh.icon}</span>
            <div style={{flex:1}}><div style={{fontWeight:700,fontSize:12.5,color:on?sh.color:"#333"}}>{sh.name}</div><div style={{fontSize:10.5,color:"var(--muted)"}}>{sh.start}–{sh.end} · {calcH(sh.start,sh.end)}h</div></div>
            {on&&<span style={{color:sh.color,fontWeight:700,fontSize:15}}>✓</span>}
          </button>
        );})}
        <button onClick={()=>applyEdit(editModal.wIdx,editModal.dIdx,editModal.techId,"off")}
          style={{background:editModal.cur==="off"?"#F7F8FA":"#F7F8FA",border:`2px solid ${editModal.cur==="off"?"#C5CBE0":"#E8EBF0"}`,borderRadius:9,padding:"9px 12px",cursor:"pointer",textAlign:"left",display:"flex",alignItems:"center",gap:10,width:"100%"}}>
          <span style={{fontSize:20}}>–</span>
          <div style={{flex:1}}><div style={{fontWeight:700,fontSize:12.5,color:"#555"}}>Repos / Absent</div></div>
          {editModal.cur==="off"&&<span style={{color:"#555",fontWeight:700}}>✓</span>}
        </button>
      </div>
      <button className="btn btn-ghost" style={{width:"100%",marginTop:10,justifyContent:"center"}} onClick={()=>setEditModal(null)}>Annuler</button>
    </div>
  </div>}

  {/* ══ LEAVE MODAL ══ */}
  {leaveModal&&<div className="modal-bg" onClick={()=>setLeaveModal(null)}><LeaveModalContent/></div>}
</div>
);
}