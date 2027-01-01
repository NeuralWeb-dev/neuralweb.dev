'use strict';
async function read(file){
  const response=await fetch(file);
  if(!response.ok)throw new Error(file);
  return response.json();
}
async function start(){
const D=await read('results.json?v=9abc50b22b28');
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
 const text=r.audited?'Passed after audit':r.ok?(r.outcome==='recovered'?'Passed after follow-up':'Passed'):
    (r.final?'Earlier step failed':'Final check failed');
 return '<span class="pill '+(r.ok?'':r.final?'wait':'bad')+'">'+text+'</span>';
}
const metric=(key,a,b,c='')=>'<div class="metric '+c+'"><div class="label">'+key+'</div><strong>'+a+'</strong><small>'+b+'</small></div>';
const defaults={tab:'all',conversationType:'',business:'',scope:'',model:'',q:'',sort:'mixed',page:1};
const filter={...defaults};
const options=(map,current)=>Object.keys(map).map(k=>'<option value="'+esc(k)+'" '+(current===k?'selected':'')+'>'+esc(map[k])+'</option>').join('');
const controls={all:'All',strict:'Strict passes',audited:'Passed after audit',errors:'Missed'};
const matches=(r,k)=>k==='all'||(k==='audited'?r.result.audited:k==='strict'?r.result.strict:!r.result.ok);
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
const search=new Map(R.map(r=>[r.key,[r.id,r.business,r.conversationType,r.review?.title,r.review?.postmortem,r.review?.category,r.review?.area,...r.goals,...r.result.dialogue.flatMap(d=>[d.q,d.a])].join(' ').toLowerCase()]));
let list=[];
function table(sync=true){
 const filtered=R.filter(r=>['conversationType','business','scope'].every(k=>!filter[k]||r[k]===filter[k])&&
   (!filter.model||r.result.models[filter.model])&&(!filter.q||search.get(r.key).includes(filter.q.toLowerCase().trim())));
 $('tabs').innerHTML=Object.keys(controls).map(k=>'<button data-tab="'+k+'" aria-pressed="'+(filter.tab===k)+'">'+controls[k]+' '+n(filtered.filter(r=>matches(r,k)).length)+'</button>').join('');
 $('tabs').querySelectorAll('button').forEach(b=>b.onclick=()=>{filter.tab=b.dataset.tab;filter.page=1;table()});
 list=filtered.filter(r=>matches(r,filter.tab)).sort((a,b)=>filter.sort==='mixed'?mix(a.key)-mix(b.key):filter.sort==='id'?a.id.localeCompare(b.id):b.result[filter.sort]-a.result[filter.sort]);
 const pages=Math.max(1,Math.ceil(list.length/pageSize));
 filter.page=Math.min(pages,Math.max(1,filter.page));
 if(sync){history.replaceState(null,'',listHref());navState('cases')}
 const offset=(filter.page-1)*pageSize;
 const rows=list.slice(offset,offset+pageSize);
 $('count').textContent=n(list.length)+' of '+n(R.length);
 const passed=list.filter(r=>r.result.ok).length;
 $('hint').textContent=(list.length&&filter.tab==='all'?n(passed)+' passed ('+pct(passed,list.length)+'). '+n(list.length-passed)+' missed. ':'')+'Open a row to read the conversation and inspect individual model calls.';
 $('clear').hidden=fields.every(k=>filter[k]===defaults[k])&&filter.tab==='all';
 $('results').innerHTML=rows.length?'<table><thead><tr><th rowspan="2">Conversation</th><th rowspan="2">Request &amp; expected result</th><th rowspan="2">Result</th><th rowspan="2" class="num">Turns</th><th colspan="2" class="unit" scope="colgroup">Mean per turn</th><th colspan="2" class="unit" scope="colgroup">Conversation total</th></tr>'+
 '<tr><th class="num start">Cost</th><th class="num">Latency</th><th class="num start">Cost</th><th class="num">Latency</th></tr></thead><tbody>'+
 rows.map(r=>{
   const v=r.result,w=v.why[0];
   const reason=r.review?'<small class="reason"><b>Turn '+r.review.turn+'</b> · '+esc(r.review.title)+'</small>':v.audited?'<small class="verifiedText">'+(v.calendar?'Grading date changed at midnight':'Selection and provider draft unchanged')+'</small>':w?'<small class="reason"><b>'+(w.turn?'Turn '+w.turn:'Final check')+'</b> · '+esc(w.note)+'</small>':'';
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
const reviews=R.filter(r=>r.review).sort((a,b)=>a.review.number-b.review.number);
const simple=D.scopes.find(x=>x.label==='Simple');
const reviewHref=params=>'#postmortems'+(params.size?'?'+params.toString():'');
function reviewLink(r,params){
 return '#case/'+r.key+'?'+new URLSearchParams({from:'postmortems',...Object.fromEntries(params)});
}
function reportPage(params){
 document.title='CCI · Conversation postmortems';
 const query=new URLSearchParams(params);
 const business=Object.fromEntries(D.byBusiness.filter(g=>g.passed<g.n).map(g=>[g.label,g.label+' ('+(g.n-g.passed)+')']));
 const categories=Object.fromEntries(Object.entries(D.areas).map(([k,v])=>[k,k+' ('+v+')']));
 const scope=query.get('scope')==='Simple';
 $('page').innerHTML='<div class="kicker"><a href="#overview">Overview</a> &nbsp; / &nbsp; Postmortems</div>'+
 '<h1>'+reviews.length+' conversation postmortems</h1>'+
 '<p class="sub">Each analysis identifies the first significant issue and explains its effect. Some cases reflect a test expectation or a limit in the available information. Open a transcript to see the conversation, state transitions and relevant model calls.</p>'+
 '<div class="diagnoses">'+Object.entries(D.areas).map(([k,v])=>'<button data-area="'+esc(k)+'"><strong>'+v+'</strong><span>'+esc(k)+'</span></button>').join('')+'</div>'+
 '<div class="tools filters"><input id="searchReviews" aria-label="Search postmortems" placeholder="Search analyses, IDs or dialogue" value="'+esc(query.get("q")||"")+'">'+
 '<select id="businessReview" aria-label="Business">'+options({"":"All businesses",...business},query.get("business"))+'</select>'+
 '<select id="areaReview" aria-label="Diagnosis">'+options({"":"All diagnoses",...categories},query.get("area"))+'</select>'+
 '<button id="onlySimple" aria-pressed="'+scope+'">Simple only ('+(simple.n-simple.passed)+')</button><button id="clearReview">Reset</button></div>'+
 '<p class="sub" id="reviewCount" aria-live="polite"></p><div id="reviews"></div>';
 function refresh(sync=true){
  const area=$('areaReview').value,shop=$('businessReview').value,text=$('searchReviews').value.trim(),onlySimple=$('onlySimple').getAttribute('aria-pressed')==='true';
  const shown=reviews.filter(r=>(!area||r.review.area===area)&&(!shop||r.business===shop)&&(!onlySimple||r.scope==='Simple')&&search.get(r.key).includes(text.toLowerCase()));
  const selected=new URLSearchParams();
  if(area)selected.set('area',area);
  if(shop)selected.set('business',shop);
  if(onlySimple)selected.set('scope','Simple');
  if(text)selected.set('q',text);
  if(sync)history.replaceState(null,'',reviewHref(selected));
  document.querySelectorAll('.diagnoses button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.area===area)));
  $('reviewCount').textContent=shown.length+' of '+reviews.length+' postmortems';
  $('reviews').innerHTML=shown.map(r=>{
   const p=r.review,link=esc(reviewLink(r,selected));
   return '<article class="card report" id="report-'+r.key+'"><div class="row"><div class="kicker">'+esc(r.id)+' · '+esc(r.business)+'</div><span class="pill gray">'+esc(p.category)+'</span></div>'+
   '<h2><a href="'+link+'">'+esc(p.title)+'</a></h2><p>'+esc(p.postmortem)+'</p>'+
   '<div class="row"><small>'+esc(r.scope)+' · Turn '+p.turn+' of '+r.result.turns+'</small><a href="'+link+'">View conversation ↗</a></div></article>'
  }).join('')||'<div class="empty">No matching reports. Reset the filters to see every case.</div>';
 }
 for(const id of ['businessReview','areaReview','searchReviews'])$(id).oninput=()=>refresh();
 $('onlySimple').onclick=()=>{$('onlySimple').setAttribute('aria-pressed',String($('onlySimple').getAttribute('aria-pressed')!=='true'));refresh()};
 $('clearReview').onclick=()=>{$('areaReview').value=$('businessReview').value=$('searchReviews').value='';$('onlySimple').setAttribute('aria-pressed','false');refresh()};
 document.querySelectorAll('.diagnoses button').forEach(b=>b.onclick=()=>{$('areaReview').value=b.getAttribute('aria-pressed')==='true'?'':b.dataset.area;refresh()});
 refresh(false);
 const focus=$('report-'+query.get('focus'));
 if(focus)focus.scrollIntoView({block:'start'});else scrollTo(0,0);
}
function diagnostic(r){
 const dates=r.result.calendar;
 if(dates)return '<div class="note verified"><b>Passed after date review.</b> The conversation began on '+esc(dates.first_message_date)+' in Bengaluru. The grader used '+esc(dates.graded_date)+' after midnight. The conversation, selections and review links matched the previous passing run. A separate replay also passed. The original checks appear below.</div>';
 if(r.result.audited)return '<div class="note verified"><b>Passed after audit.</b> The automated check detected a change in how CCI tracked a pending edit. The customer’s selections and the draft sent to the business stayed identical, and the final result passed.</div>';
 if(!r.review)return '';
 const p=r.review;
 return '<section class="card report diagnosis"><div class="kicker">Postmortem · '+esc(p.category)+'</div><h2>'+esc(p.title)+'</h2><p>'+esc(p.postmortem)+'</p>'+
 '<div class="row"><button data-to="turn-'+p.turn+'">Go to turn '+p.turn+' ↓</button><a href="#postmortems?focus='+r.key+'">Browse postmortems</a></div></section>';
}

function home(){
 const failed=R.filter(r=>!r.result.ok);
 const finalMisses=failed.filter(r=>!r.result.final).length;
 const earlierOnly=failed.length-finalMisses;
 const select=(key,label,groups)=>'<select id="'+key+'" aria-label="'+label+'">'+options({'':label,...Object.fromEntries(groups.map(g=>[g.label,g.label]))},filter[key])+'</select>';
 $('page').innerHTML='<div class="kicker">CCI · '+new Date(D.date+'T00:00:00Z').toLocaleDateString('en-GB',{dateStyle:'long',timeZone:'UTC'})+'</div><h1>Conversation benchmark</h1>'+
 '<p class="sub">CCI processed '+n(S.turns)+' customer messages across '+n(D.byBusiness.length)+' businesses. Costs are in Indian paise (p). Latency includes all model calls during each turn.</p>'+
 '<div class="stats">'+metric('Overall after audit',pct(S.passed,S.n),n(S.passed)+' of '+n(S.n)+' passed','hero')+
 '<button id="show-simple" class="metric" aria-label="Show all simple conversations"><span class="label">Simple cases ↘</span><strong>'+pct(simple.passed,simple.n)+'</strong><small>'+n(simple.passed)+' of '+n(simple.n)+' passed</small></button>'+
 '<button id="show-errors" class="metric bad" aria-label="Show missed conversations"><span class="label">Missed ↘</span><strong>'+n(failed.length)+'</strong><small>'+n(finalMisses)+' final checks<br>'+n(earlierOnly)+' earlier steps only</small></button>'+
 measures(S)+'</div>'+
 '<div class="auditline"><span>Strict score <b>'+pct(S.strictPassed,S.n)+'</b> ('+n(S.strictPassed)+' passed). <a href="#cases?tab=audited">'+S.auditPassed+' more passed audit</a> · '+S.trackingPassed+' tracking checks'+(S.calendarPassed?' and '+S.calendarPassed+' date checks':'')+'.</span>'+
 '<a class="reviewsLink" href="#postmortems">Read all '+S.failed+' postmortems →</a></div>'+
 accuracyCharts(D.byBusiness,D.byConversationType)+
 '<div class="routing"><div><span class="label">Models used</span><small>'+n(S.calls)+' calls across all conversations</small></div>'+
 D.models.map(m=>'<button data-model="'+m.name+'"><b>'+m.name+' ↘</b><small>'+n(m.chats)+' conversations · '+n(m.calls)+' calls</small></button>').join('')+'</div>'+
 '<details class="card method"><summary>How to read these results</summary>'+
 '<p>Scores, charts and conversation filters include the audit. The strict score requires every automated check to pass. A tracking check counts as a pass when the selections and business drafts stayed identical, only internal tracking changed and the final check passed. The original checks remain visible in the transcript and JSON.</p>'+
 (S.calendarPassed?'<p>In '+S.calendarPassed+' more cases the grader changed dates at midnight in Bengaluru. The conversation, selections and review links matched an earlier passing run. Each also passed a separate replay. The dashboard uses the original conversations and costs and excludes the diagnostic replay.</p>':'')+
 (S.unpriced?'<p>Costs exclude calls without a reported price ('+n(S.unpriced)+' of '+n(S.calls)+').</p>':'')+
 '<p>These are scripted regression tests used during development. Some scripts share a starting point and then take different paths. Accuracy here measures performance on these scripts. A new, independently written test set would be needed to estimate performance on unfamiliar requests.</p>'+
 '<p>The final check compares CCI’s outcome and any required answers with the expected result. Some tests also check individual steps, such as whether a side question changed the order. A correct final result can still fail an earlier check. Each conversation counts once, including those that needed a follow-up. A follow-up means the test supplied an extra customer reply.</p>'+
 '<p>The postmortems describe the most likely cause in each case. A marked model call is evidence for that diagnosis and can be a correct decision that CCI mishandled. Checks can depend on wording or on what was available in the catalog. A failed check warrants a look at the transcript. Where the test identifies a specific step, the transcript marks that turn. Otherwise the discrepancy appears under the final check.</p>'+
 '<p>Each chart groups conversations by the intended request. Orders for different recipients count under multiple people. Several selections for one recipient count under multiple items or visits. A question during a booking stays with that booking.</p>'+
 '<p>Liquid D1.3 Ultra made the primary decisions. Jev provided a second opinion on uncertain decisions. DeepSeek Flash handled complex revisions. A single conversation can use several models. Select a model to see the conversations it handled.</p>'+
 '<p>One turn is a customer message and CCI’s reply. Costs include the model calls in scored turns at '+n(D.paisePerUSD)+' paise per US dollar. Latency measures elapsed response time under concurrent benchmark load, including retries. The run recorded '+n(D.retriesByStatus[429]||0)+' retries after rate limits. Individual chat response times can differ. A conversation total sums its turns and excludes customer thinking time. Product prices keep the original currency.</p>'+
 '<p>Tests used live model calls, shop catalogs and MTR’s published menu. Other business systems used simulated data. No live transactions were approved. This report shows a recorded run. The interactive demo can use a different build. Benchmark revision '+esc(D.revision)+'.</p></details>'+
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
 $('show-simple').onclick=()=>showCases({scope:'Simple'});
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
 t.calls.map(([model,task,cost,ms],i)=>'<div class="callrow '+(t.reviewCalls?.includes(i+1)?'evidence':'')+'"><b>'+esc(model)+'</b><span>'+esc(task)+(t.reviewCalls?.includes(i+1)?' · <em>Postmortem</em>':'')+'</span><span>'+(cost==null?'Unpriced':cost.toFixed(4)+' p')+'</span><span>'+n(ms)+' ms</span></div>').join('')+'</details>';
}
function thread(r,p){
 const counts=r.turns+(r.turns===1?' turn':' turns')+' · '+n(r.calls)+' model calls';
 const head='<article class="thread card"><div><div class="row"><h2>Conversation</h2>'+pill(r)+'</div><div class="sub">'+counts+'</div>'+measures(r,false)+'</div>';
 const notes=ws=>ws.map(w=>'<div class="note'+(r.calendar?' verified':'')+'"><b>'+(r.calendar?'Original date check':w.turn?'Missed check':'Final check')+'</b> · '+esc(w.note)+'</div>').join('');
 const topics=r.dialogue.map(t=>{
   const flags=r.why.filter(w=>w.turn===t.number);
   const focal=p?.turn===t.number;
   const heading='Turn '+t.number+(t.link?' · Review link issued':'');
   const usage='<small class="turn-usage">Cost '+amount(t.cost)+' · Latency '+secs(t.seconds)+'</small>';
   return '<div id="turn-'+t.number+'" class="turn '+(t.audited||r.calendar&&flags.length?'extra':flags.length||focal?'fail':'')+'"><div class="row"><span class="label">'+heading+'</span>'+usage+'</div>'+
   '<p class="customer">Customer: '+esc(t.q)+'</p><div class="reply"><div class="label">CCI</div><p class="speech">'+esc(t.a)+'</p></div>'+
   (t.products.length?'<details><summary>Products shown ('+t.products.length+')</summary>'+t.products.map(p=>'<p>'+esc(p)+'</p>').join('')+'</details>':'')+
   (focal?'<div class="note"><b>Postmortem</b> · '+esc(p.title)+'</div>':'')+
   (t.audited?'<div class="note verified"><b>Audit pass</b> · The automated check detected a new edit record. The selections and business draft were unchanged.</div>':notes(flags))+
   (t.states.length?'<div class="states">Conversation states · '+esc(t.states.join(' → '))+'</div>':'')+callDetails(t)+'</div>';
 }).join('');
 const end=r.why.filter(w=>!w.turn);
 return head+topics+(end.length?'<div class="turn '+(r.calendar?'extra':'fail')+'" id="final">'+notes(end)+'</div>':'')+'</article>';
}
function navState(view){
 document.querySelectorAll('.navlinks a[href^="#"]').forEach(a=>{
   if(a.hash==='#'+view)a.setAttribute('aria-current','page');
   else a.removeAttribute('aria-current');
 });
}
function render(){
 const [path,params]=location.hash.slice(1).split('?');
 const [view,id]=path.split('/');
 if(view==='cases')parseFilters(params);
 navState(view==='case'?(new URLSearchParams(params).get('from')==='postmortems'?'postmortems':'cases'):view||'overview');
 if(view==='postmortems'){reportPage(params);return}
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
 const source=new URLSearchParams(params);
 const fromReview=source.get('from')==='postmortems'&&r.review;
 source.delete('from');
 if(fromReview){
  list=reviews.filter(c=>(!source.get('area')||c.review.area===source.get('area'))&&(!source.get('business')||c.business===source.get('business'))&&(!source.get('scope')||c.scope===source.get('scope'))&&search.get(c.key).includes((source.get('q')||'').toLowerCase()));
  if(!list.includes(r))list=reviews;
 }else if(!list.includes(r))list=[...R].sort((a,b)=>mix(a.key)-mix(b.key));
 const i=list.indexOf(r),v=r.result;
 filter.page=Math.floor(i/pageSize)+1;
 const back=new URLSearchParams(source);
 back.set('focus',r.key);
 const link=(item,s)=>item?'<a href="'+(fromReview?esc(reviewLink(item,source)):'#case/'+item.key)+'" class="button">'+s+'</a>':'';
 const misses=[...new Set(v.why.map(w=>w.turn))].map(k=>'<button data-to="'+(k?'turn-'+k:'final')+'">'+(k?'Turn '+k:'Final check')+' ↓</button>').join('');
 $('page').innerHTML='<div class="row"><a href="'+esc(fromReview?reviewHref(back):listHref())+'">← '+(fromReview?'Postmortems':'Conversations')+'</a><div class="tools">'+link(list[i-1],'Previous')+link(list[i+1],'Next')+'</div></div>'+
 '<div class="casehead"><p class="kicker">'+esc(r.conversationType)+' · '+esc(r.scope)+'</p><h1>'+esc(r.id)+' · '+esc(r.business)+'</h1>'+
 (r.goals.length?'<p><b>Expected result</b> · '+esc(r.goals.join(' · '))+'</p>':'')+
 (misses?'<div class="notice"><b>'+(v.audited?'Audited steps':'Missed checks')+'</b>'+misses+'</div>':'')+'</div>'+diagnostic(r)+thread(v,r.review);
 document.querySelectorAll('[data-to]').forEach(b=>b.onclick=()=>$(b.dataset.to).scrollIntoView({block:'center'}));
 scrollTo(0,0);
}
function mix(key){
 let value=0;
 for(const ch of key) value=Math.imul(value ^ ch.charCodeAt(0), 0x9e3779b1);
 return value>>>0;
}
document.querySelectorAll('nav a[href^="#"]').forEach(a=>a.addEventListener('click',e=>{
 if(location.hash===a.hash){e.preventDefault();render()}
}));
window.addEventListener('hashchange',render);
render();
}
start().catch(e=>{
 document.getElementById('page').innerHTML='<p class="note">The benchmark could not be loaded. <a href="">Reload this page</a></p>';
 console.error(e);
});
