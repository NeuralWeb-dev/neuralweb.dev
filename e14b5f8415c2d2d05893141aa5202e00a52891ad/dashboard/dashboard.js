'use strict';
async function read(file){
  const response=await fetch(file);
  if(!response.ok)throw new Error(file);
  return response.json();
}
async function start(){
const D=await read('results.json?v=179eb6cb4d6d');
const $=id=>document.getElementById(id),S=D.summary,R=D.rows;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pct=(n,d)=>(100*n/d).toFixed(2).replace(/0$/,'')+'%';
const n=x=>x.toLocaleString('en-IN');
const amount=c=>c.toFixed(2)+' p';
const secs=c=>c.toFixed(2)+' s';
function measures(values,average=true){
 const scope=average?'Per conversation':'Conversation total';
 const label=average?'Per turn':'Mean per turn';
 const cost=average?values.costPerConversation:values.cost;
 const elapsed=average?values.secondsPerConversation:values.seconds;
 return '<div class="performance" role="group" aria-label="Cost in Indian paise and latency in seconds">'+
  '<div class="measure"><span class="label">'+label+'</span><div><small>Cost</small><strong>'+amount(values.costPerTurn)+'</strong></div><div><small>Latency</small><strong>'+secs(values.secondsPerTurn)+'</strong></div></div>'+
  '<div class="measure"><span class="label">'+scope+'</span><div><small>Cost</small><strong>'+amount(cost)+'</strong></div><div><small>Latency</small><strong>'+secs(elapsed)+'</strong></div></div></div>';
}
function pill(r){
 const text=r.ok?(r.outcome==='recovered'?'Passed after follow-up':'Passed'):
    (r.final?'Earlier step failed':'Final check failed');
 return '<span class="pill '+(r.ok?'':r.final?'wait':'bad')+'">'+text+'</span>';
}
const metric=(key,a,b,c='')=>'<div class="metric '+c+'"><div class="label">'+key+'</div><strong>'+a+'</strong><small>'+b+'</small></div>';
const defaults={tab:'all',conversationType:'',business:'',scope:'',model:'',q:'',sort:'mixed',page:1};
const filter={...defaults};
const options=(map,current)=>Object.keys(map).map(k=>'<option value="'+esc(k)+'" '+(current===k?'selected':'')+'>'+esc(map[k])+'</option>').join('');
const controls={all:'All',passed:'Passed',errors:'Failed a check'};
const matches=(r,k)=>k==='all'||(k==='passed'?r.result.ok:!r.result.ok);
const pageSize=30;
const fields=['business','conversationType','scope','model','sort','q'];
function listHref(){
 const query=new URLSearchParams(Object.entries(filter).filter(([k,v])=>v!==defaults[k]));
 return '#cases'+(query.size?'?'+query.toString():'');
}
function parseFilters(params){
 const query=new URLSearchParams(params);
 Object.assign(filter,defaults);
 for(const [k,choices] of Object.entries({business:D.byBusiness.map(g=>g.label),conversationType:D.byConversationType.map(g=>g.label),scope:D.scopes.map(g=>g.label),model:D.models.map(g=>g.name),sort:['mixed','id','cost','seconds','costPerTurn','secondsPerTurn','turns'],tab:Object.keys(controls)})){
  if(choices.includes(query.get(k)))filter[k]=query.get(k);
 }
 filter.q=query.get('q')||'';
 filter.page=Math.max(1,parseInt(query.get('page'),10)||1);
}
const search=new Map(R.map(r=>[r.key,[r.id,r.business,r.conversationType,...r.goals,...r.result.dialogue.flatMap(d=>[d.q,d.a])].join(' ').toLowerCase()]));
let list=[];
function table(sync=true){
 const filtered=R.filter(r=>['conversationType','business','scope'].every(k=>!filter[k]||r[k]===filter[k])&&
   (!filter.model||r.result.models[filter.model])&&(!filter.q||search.get(r.key).includes(filter.q.toLowerCase().trim())));
 $('tabs').innerHTML=Object.keys(controls).map(k=>'<button data-tab="'+k+'" aria-pressed="'+(filter.tab===k)+'">'+controls[k]+' '+n(filtered.filter(r=>matches(r,k)).length)+'</button>').join('');
 $('tabs').querySelectorAll('button').forEach(b=>b.onclick=()=>{filter.tab=b.dataset.tab;filter.page=1;table()});
 list=filtered.filter(r=>matches(r,filter.tab)).sort((a,b)=>filter.sort==='mixed'?mix(a.key)-mix(b.key):filter.sort==='id'?a.id.localeCompare(b.id):b.result[filter.sort]-a.result[filter.sort]);
 const pages=Math.max(1,Math.ceil(list.length/pageSize));
 filter.page=Math.min(pages,Math.max(1,filter.page));
 if(sync)history.replaceState(null,'',listHref());
 const offset=(filter.page-1)*pageSize;
 const rows=list.slice(offset,offset+pageSize);
 $('count').textContent=n(list.length)+' of '+n(R.length);
 const passed=list.filter(r=>r.result.ok).length;
 $('hint').textContent=(list.length&&filter.tab==='all'?n(passed)+' passed ('+pct(passed,list.length)+'). '+n(list.length-passed)+' failed a check. ':'')+'Open a row to read the conversation and inspect individual model calls.';
 $('clear').hidden=fields.every(k=>filter[k]===defaults[k])&&filter.tab==='all';
 $('results').innerHTML=rows.length?'<table><thead><tr><th rowspan="2">Conversation</th><th rowspan="2">Request &amp; expected result</th><th rowspan="2">Result</th><th rowspan="2" class="num">Turns</th><th colspan="2" class="unit" scope="colgroup">Mean per turn</th><th colspan="2" class="unit" scope="colgroup">Conversation total</th></tr>'+
 '<tr><th class="num start">Cost</th><th class="num">Latency</th><th class="num start">Cost</th><th class="num">Latency</th></tr></thead><tbody>'+
 rows.map(r=>{
   const v=r.result,w=v.why[0];
   const reason=w?'<small class="reason"><b>'+(w.turn?'Turn '+w.turn:'Final check')+'</b> · '+esc(w.note)+'</small>':'';
   const goals=r.goals.length?'<small>'+esc(r.goals.join(' · '))+'</small>':'';
   return '<tr><td><a href="#case/'+r.key+'">'+esc(r.id)+'</a><small>'+esc(r.business)+' · '+esc(r.conversationType)+'</small></td><td>'+esc(v.dialogue[0].q)+goals+reason+'</td>'+
    '<td data-label="Result">'+pill(v)+'</td><td class="num" data-label="Turns">'+v.turns+'</td>'+
    '<td class="num start" data-label="Cost per turn">'+amount(v.costPerTurn)+'</td><td class="num" data-label="Latency per turn">'+secs(v.secondsPerTurn)+'</td>'+
    '<td class="num start" data-label="Total cost">'+amount(v.cost)+'</td><td class="num" data-label="Total latency">'+secs(v.seconds)+'</td></tr>';
 }).join('')+'</tbody></table>':'<div class="empty">No matching conversations.</div>';
 $('results').querySelectorAll('tbody tr').forEach(tr=>tr.onclick=e=>{if(!e.target.closest('a')&&!window.getSelection().toString())tr.querySelector('a').click()});
 $('paging').innerHTML=pages===1?'':'<button id="prev" '+(filter.page===1?'disabled':'')+'>← Previous</button><span>Page '+filter.page+' of '+pages+'</span><button id="next" '+(filter.page===pages?'disabled':'')+'>Next →</button>';
 if(pages>1)for(const k of ['prev','next'])$(k).onclick=()=>{filter.page+=k==='next'?1:-1;table();$('list').scrollIntoView()};
}
function accuracyCharts(businesses,types){
 function chart(title,key,groups){
  const body=groups.map(({label,passed,n})=>{
   const score=(100*passed/n).toFixed(1).replace(/\.0$/,'')+'%';
   return '<button class="score-row" data-axis="'+key+'" data-value="'+esc(label)+'" aria-label="'+esc(label)+', '+passed+' of '+n+' passed, '+score+'. Show conversations">'+
    '<span>'+esc(label)+'</span><span class="track" aria-hidden="true"><i style="width:'+score+'"></i></span>'+
    '<b>'+score+'</b><span class="tally">'+passed+' / '+n+'</span></button>';
  }).join('');
  return '<section class="card accuracy-card"><h2>'+title+'</h2>'+
   '<div class="score-heading"><span>Select a row to view conversations</span><span>Passed / total</span></div>'+
   '<div class="score-rows">'+body+'</div></section>';
 }
 return '<div class="grid breakdown">'+chart('Accuracy by business','business',businesses)+
  chart('Accuracy by conversation type','conversationType',types)+'</div>';
}
function home(){
 const failed=R.filter(r=>!r.result.ok);
 const finalMisses=failed.filter(r=>!r.result.final).length;
 const earlierOnly=failed.length-finalMisses;
 const select=(key,label,groups)=>'<select id="'+key+'" aria-label="'+label+'">'+options({'':label,...Object.fromEntries(groups.map(g=>[g.label,g.label]))},filter[key])+'</select>';
 $('page').innerHTML='<div class="kicker">CCI · Regression results · 31 December 2026</div><h1>Conversation benchmark</h1>'+
 '<p class="sub">CCI processed '+n(S.turns)+' customer messages across '+n(D.byBusiness.length)+' businesses. A conversation passes when it meets every tested requirement. Costs are in Indian paise (p).</p>'+
 '<div class="stats">'+metric('Passed',pct(S.passed,S.n),n(S.passed)+' of '+n(S.n)+' conversations','hero')+
 '<button id="show-errors" class="metric bad" aria-label="Show conversations that failed a check"><span class="label">Failed a check ↘</span><strong>'+n(failed.length)+'</strong><small>'+n(finalMisses)+' failed the final check.<br>'+n(earlierOnly)+' failed only an earlier step.</small></button>'+
 measures(S)+'</div>'+
 accuracyCharts(D.byBusiness,D.byConversationType)+
 '<div class="routing"><div><span class="label">Models used</span><small>'+n(S.calls)+' calls across all conversations</small></div>'+
 D.models.map(m=>'<button data-model="'+m.name+'"><b>'+m.name+' ↘</b><small>'+n(m.chats)+' conversations · '+n(m.calls)+' calls</small></button>').join('')+'</div>'+
 '<details class="card method"><summary>How to read these results</summary>'+
 '<p>These are scripted regression tests used during development. Some scripts share a starting point and then take different paths. Accuracy here measures performance on these scripts. A new, independently written test set would be needed to estimate performance on unfamiliar requests.</p>'+
 '<p>The final check compares CCI’s outcome and any required answers with the expected result. Some tests also check individual steps, such as whether a side question changed the order. A correct final result can still fail an earlier check. Each conversation counts once, including those that needed a follow-up. A follow-up means the test supplied an extra customer reply.</p>'+
 '<p>Checks can depend on wording or on what was available in the catalog. A failed check warrants a look at the transcript. Where the test identifies a specific step, the transcript marks that turn. Otherwise the discrepancy appears under the final check.</p>'+
 '<p>Each chart groups conversations by the intended request. Orders for different recipients count under multiple people. Several selections for one recipient count under multiple items or visits. A question during a booking stays with that booking.</p>'+
 '<p>Liquid D1.3 Ultra made the primary decisions. Jev provided a second opinion on uncertain decisions. DeepSeek Flash handled complex revisions. A single conversation can use several models. Select a model to see the conversations it handled.</p>'+
 '<p>One turn is a customer message and CCI’s reply. Costs include the model calls in scored turns at '+n(D.paisePerUSD)+' paise per US dollar. Latency measures elapsed response time under concurrent benchmark load, including retries. The run recorded '+n(D.retriesByStatus[429]||0)+' retries after rate limits. Individual chat response times can differ. A conversation total sums its turns and excludes customer thinking time. Product prices keep the original currency.</p>'+
 '<p>Tests used live model calls, shop catalogs and MTR’s published menu. Other business systems used simulated data. No live transactions were approved. CCI build '+esc(D.revision)+'.</p></details>'+
 '<div class="row section" id="list"><h2>Conversations <small id="count" aria-live="polite"></small></h2><div id="tabs" class="tools"></div></div><p id="hint" class="sub" aria-live="polite"></p><div class="tools filters">'+
 '<input aria-label="Search" id="q" value="'+esc(filter.q)+'" placeholder="Search text or ID">'+select('business','All businesses',D.byBusiness)+select('conversationType','All conversation types',D.byConversationType)+select('scope','All scenarios',D.scopes)+select('model','All models',D.models.map(m=>({label:m.name})))+
 '<select id="sort" aria-label="Sort">'+options({mixed:'Mixed order',id:'By ID',cost:'Highest total cost',seconds:'Highest total latency',costPerTurn:'Highest cost per turn',secondsPerTurn:'Highest latency per turn',turns:'Most turns'},filter.sort)+'</select><button id="clear" hidden>Clear filters</button></div><div class="tablebox" id="results"></div><div id="paging"></div>';
 fields.forEach(k=>$(k).oninput=e=>{filter[k]=e.target.value;filter.page=1;table()});
 function showCases(selection){
  Object.assign(filter,defaults,selection);
  for(const k of fields)$(k).value=filter[k];
  table();
  $('list').scrollIntoView();
  document.querySelector('#tabs button[aria-pressed=true]').focus({preventScroll:true});
 }
 $('clear').onclick=()=>showCases({});
 $('show-errors').onclick=()=>showCases({tab:'errors'});
 document.querySelectorAll('button.score-row').forEach(b=>b.onclick=()=>showCases({[b.dataset.axis]:b.dataset.value}));
 document.querySelectorAll('button[data-model]').forEach(b=>b.onclick=()=>showCases({model:b.dataset.model}));
 table(false);
}
function callDetails(t){
 if(!t.calls.length)return '';
 const types=[...new Set(t.calls.map(c=>c[0]))];
 return '<details class="calls"><summary>'+t.calls.length+' model '+(t.calls.length===1?'call':'calls')+' · '+types.join(' / ')+'</summary>'+
 (t.checks.length?'<p>Jev second opinion · '+t.checks.join(' · ')+'</p>':'')+
 t.calls.map(([model,task,cost,ms])=>'<div class="callrow"><b>'+esc(model)+'</b><span>'+esc(task)+'</span><span>'+cost.toFixed(4)+' p</span><span>'+n(ms)+' ms</span></div>').join('')+'</details>';
}
function thread(r){
 const counts=r.turns+(r.turns===1?' turn':' turns')+' · '+n(r.calls)+' model calls';
 const head='<article class="thread card"><div><div class="row"><h2>Conversation</h2>'+pill(r)+'</div><div class="sub">'+counts+'</div>'+measures(r,false)+'</div>';
 const notes=ws=>ws.map(w=>'<div class="note"><b>'+(w.turn?'Missed check':'Final check')+'</b> · '+esc(w.note)+'</div>').join('');
 const topics=r.dialogue.map(t=>{
   const flags=r.why.filter(w=>w.turn===t.number);
   const heading='Turn '+t.number+(t.link?' · Review link issued':'');
   const usage='<small class="turn-usage">Cost '+amount(t.cost)+' · Latency '+secs(t.seconds)+'</small>';
   return '<div id="turn-'+t.number+'" class="turn '+(flags.length?'fail':'')+'"><div class="row"><span class="label">'+heading+'</span>'+usage+'</div>'+
   '<p class="customer">Customer: '+esc(t.q)+'</p><div class="reply"><div class="label">CCI</div><p class="speech">'+esc(t.a)+'</p></div>'+
   (t.products.length?'<details><summary>Products shown ('+t.products.length+')</summary>'+t.products.map(p=>'<p>'+esc(p)+'</p>').join('')+'</details>':'')+
   notes(flags)+callDetails(t)+'</div>';
 }).join('');
 const end=r.why.filter(w=>!w.turn);
 return head+topics+(end.length?'<div class="turn fail" id="final">'+notes(end)+'</div>':'')+'</article>';
}
function render(){
 const [path,params]=location.hash.slice(1).split('?');
 const [view,id]=path.split('/');
 if(view==='cases'&&params)parseFilters(params);
 document.title='CCI · Benchmark dashboard';
 const r=view==='case'&&R.find(c=>c.key===id);
 if(!r){
   if(view==='overview')Object.assign(filter,defaults);
   home();
   if(view==='cases')$('list').scrollIntoView();else scrollTo(0,0);
   if(view==='case')$('page').insertAdjacentHTML('afterbegin','<p class="note">This conversation is no longer in the benchmark. Search the current results below.</p>');
   return;
 }
 document.title=r.id+' · CCI benchmark';
 if(!list.includes(r))list=[...R].sort((a,b)=>mix(a.key)-mix(b.key));
 const i=list.indexOf(r),v=r.result;
 filter.page=Math.floor(i/pageSize)+1;
 const link=(item,s)=>item?'<a href="#case/'+item.key+'" class="button">'+s+'</a>':'';
 const misses=[...new Set(v.why.map(w=>w.turn))].map(k=>'<button data-to="'+(k?'turn-'+k:'final')+'">'+(k?'Turn '+k:'Final check')+' ↓</button>').join('');
 $('page').innerHTML='<div class="row"><a href="'+esc(listHref())+'">← Conversations</a><div class="tools">'+link(list[i-1],'Previous')+link(list[i+1],'Next')+'</div></div>'+
 '<div class="casehead"><p class="kicker">'+esc(r.conversationType)+' · '+esc(r.scope)+'</p><h1>'+esc(r.id)+' · '+esc(r.business)+'</h1>'+
 (r.goals.length?'<p><b>Expected result</b> · '+esc(r.goals.join(' · '))+'</p>':'')+
 (misses?'<div class="notice"><b>Missed checks</b>'+misses+'</div>':'')+'</div>'+thread(v);
 document.querySelectorAll('[data-to]').forEach(b=>b.onclick=()=>$(b.dataset.to).scrollIntoView({block:'center'}));
 scrollTo(0,0);
}
function mix(key){
 let value=0;
 for(const ch of key) value=Math.imul(value ^ ch.charCodeAt(0), 0x9e3779b1);
 return value>>>0;
}
document.querySelector('nav a[href="#cases"]').addEventListener('click',e=>{
 if(location.hash==='#cases'&&$('list')){e.preventDefault();$('list').scrollIntoView();}
});
window.addEventListener('hashchange',render);
render();
}
start().catch(e=>{
 document.getElementById('page').innerHTML='<p class="note">The benchmark could not be loaded. <a href="">Reload this page</a></p>';
 console.error(e);
});
