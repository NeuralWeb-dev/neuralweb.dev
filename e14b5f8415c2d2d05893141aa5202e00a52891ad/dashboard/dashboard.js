'use strict';
async function read(file){
  const response=await fetch(file);
  if(!response.ok)throw new Error(file);
  return response.json();
}
async function start(){
const [D,L]=await Promise.all([read('results.json?v=34ffbdf658ff'), read('live-checks.json')]);
if(!L.revision.startsWith(D.revision))throw new Error('Inconsistent data');

const $=id=>document.getElementById(id),S=D.summary,R=D.rows;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pct=(n,d)=>(100*n/d).toFixed(1)+'%';
const n=x=>x.toLocaleString('en-IN');

const names={'mtr-indiranagar':'MTR · Indiranagar',spa:'Lotus Salon',yoga:'Banyan Yoga',mtr:'MTR · Lalbagh Road',earth:'Good Happy Earth',birds:'Allbirds',parcels:'Neela Threads',hotel:'Kabini Hotel'};
const shop=r=>r.business||names[r.shop]||r.shop;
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
function turnNumber(r,index){
 return r.dialogue[index-1]?.number||index;
}
function pill(r){
 const text=r.ok?(r.outcome==='recovered'?'Passed after follow-up':'Passed'):
    (r.final?'Earlier step failed':'Final check failed');
 return '<span class="pill '+(r.ok?'':r.final?'wait':'bad')+'">'+text+'</span>';
}
const metric=(key,a,b,c='')=>'<div class="metric '+c+'"><div class="label">'+key+'</div><strong>'+a+'</strong><small>'+b+'</small></div>';
const defaults={tab:'all',conversationType:'',business:'',q:'',sort:'mixed'};
const filter={...defaults};
const options=(map,current)=>Object.keys(map).map(k=>'<option value="'+esc(k)+'" '+(current===k?'selected':'')+'>'+esc(map[k])+'</option>').join('');
const controls={all:'All',passed:'Passed',errors:'Failed a check',stock:'Catalog issues'};
const matches=(r,t)=>t==='all'||t==='passed'&&r.result.ok||t==='errors'&&!r.result.ok||t==='stock'&&r.stock;
const resultHints={
 all:'Open a conversation to see each reply’s cost in Indian paise and latency in seconds.',
 passed:'CCI met every requirement. A follow-up means the test supplied an extra reply, such as a confirmation.',
 errors:'Each conversation missed at least one requirement. Open it to see which message caused the failure.',
 stock:'The live catalog had unavailable sizes or more than one matching product. The original checks still count in the score.'
};
let list=[];
function table(){
 const filtered=R.filter(r=>(!filter.conversationType||filter.conversationType===r.conversationType)&&(!filter.business||filter.business===r.business)&&(!filter.q||[r.id,r.business,r.conversationType,...r.result.dialogue.flatMap(d=>[d.q,d.a])].join(' ').toLowerCase().includes(filter.q.toLowerCase())));
 $('tabs').innerHTML=Object.keys(controls).map(k=>'<button data-tab="'+k+'" aria-pressed="'+(filter.tab===k)+'">'+controls[k]+' '+n(filtered.filter(r=>matches(r,k)).length)+'</button>').join('');
 $('tabs').querySelectorAll('button').forEach(b=>b.onclick=()=>{filter.tab=b.dataset.tab;table()});
 list=filtered.filter(r=>matches(r,filter.tab)).sort((a,b)=>filter.sort==='mixed'?mix(a.key)-mix(b.key):filter.sort==='id'?a.key.localeCompare(b.key):b.result[filter.sort]-a.result[filter.sort]);
 $('count').textContent=list.length===R.length?n(R.length):n(list.length)+' of '+n(R.length);
 $('hint').textContent=resultHints[filter.tab];
 $('clear').hidden=!(filter.q||filter.business||filter.conversationType||filter.tab!=='all');
 $('results').innerHTML=list.length?'<table><thead><tr><th rowspan="2">Conversation</th><th rowspan="2">Initial request</th><th rowspan="2">Result</th><th rowspan="2" class="num">Turns</th><th colspan="2" class="unit" scope="colgroup">Mean per turn</th><th colspan="2" class="unit" scope="colgroup">Conversation total</th></tr>'+
 '<tr><th class="num start">Cost</th><th class="num">Latency</th><th class="num start">Cost</th><th class="num">Latency</th></tr></thead><tbody>'+
 list.map(r=>{
   const v=r.result;
   const reason=r.review?'<small class="reason"><b>Turn '+turnNumber(v,r.review.turn)+'</b> · '+esc(r.review.note)+'</small>':'';
   return '<tr><td><a href="#case/'+r.key+'">'+esc(r.id)+'</a><small>'+esc(shop(r))+' · '+esc(r.conversationType)+'</small></td><td>'+esc(v.dialogue.find(t=>t.q)?.q||'')+reason+'</td>'+
    '<td data-label="Result">'+pill(v)+'</td><td class="num" data-label="Turns">'+v.turns+'</td>'+
    '<td class="num start" data-label="Cost per turn">'+amount(v.costPerTurn)+'</td><td class="num" data-label="Latency per turn">'+secs(v.secondsPerTurn)+'</td>'+
    '<td class="num start" data-label="Total cost">'+amount(v.cost)+'</td><td class="num" data-label="Total latency">'+secs(v.seconds)+'</td></tr>';
 }).join('')+'</tbody></table>':'<div class="empty">No matching conversations.</div>';
 $('results').querySelectorAll('tbody tr').forEach(tr=>tr.onclick=e=>{if(!e.target.closest('a')&&!window.getSelection().toString())tr.querySelector('a').click()});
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
 $('page').innerHTML='<div class="kicker">CCI · '+esc(D.model)+'</div><h1>Conversation benchmark</h1>'+
 '<p class="sub">CCI handled '+n(S.turns)+' customer turns across '+n(S.n)+' conversations. A conversation passes if CCI meets every requirement. Cost is in Indian paise. Latency is in seconds.</p>'+
 '<div class="stats">'+metric('Passed',pct(S.passed,S.n),n(S.passed)+' of '+n(S.n)+' conversations','hero')+
 '<button id="show-errors" class="metric bad" aria-label="Show conversations that failed a check"><span class="label">Failed a check ↘</span><strong>'+n(failed.length)+'</strong><small>'+n(finalMisses)+' failed the final check.<br>'+n(earlierOnly)+' failed only an earlier step.</small></button>'+
 measures(S)+'</div>'+
 accuracyCharts(D.byBusiness,D.byConversationType)+
 '<details class="card method"><summary>How we scored the conversations</summary>'+
 '<p>The final check compares the outcome and any required answers with the test’s expectations. For example, choosing Saturday when the customer asked for Sunday fails that check. Some tests also check individual steps, such as whether a side question changed an order. If a later reply fixes the order, the final check can pass even though the earlier step failed.</p>'+
 '<p>Asking a follow-up is allowed. A pass means the conversation met the tested requirements. Some tests check specific wording, and a missed check can reflect a difference between the test and the live catalog. Open a conversation to read the replies and the reason for any failure.</p>'+
 '<p>One turn is a customer message and CCI’s reply. We add the charges for all model calls in that turn and measure how long CCI took to respond. Conversation totals add up all turns, excluding customer thinking time. We divide the totals by '+n(S.turns)+' for the per-turn averages and by '+n(S.n)+' for the per-conversation averages.</p>'+
 '<p>Each conversation counts once in each chart. We use the customer’s intended request to assign its type, even if CCI misunderstood it. The final request takes priority. Orders and bookings for different recipients count under multiple people. Several selections for one recipient count under multiple items or visits. Two copies of the same item count as one selection.</p>'+
 '<p>For the remaining requests, edits, cancellations and declined proposals count as changes. Waitlists, opening hours and unavailable requests share a category. Other requests for information count under questions and searches. A question during a purchase or booking stays with that order or booking.</p>'+
 '<p>Live product information differed from the test’s expectations in '+R.filter(r=>r.stock).length+' cases. They remain in the score. We ran '+n(R.filter(r=>r.result.total>1).length)+' conversations three times and used the majority result. '+S.unstable+' cases varied across repeats.</p>'+
 '<p>The '+n(S.attempts)+' runs used live model calls. We averaged repeated measurements for each turn before adding them up, so each script counts once. We converted model charges at '+n(D.paisePerUSD)+' paise per US dollar. Latency includes the effects of concurrent requests. Product prices in the conversations keep the shop’s original currency.</p>'+
 '<p>CCI used live shopping catalogs and MTR’s published menu. Other providers used simulated data. No live transactions were approved.</p></details>'+
 '<div class="row section" id="list"><h2>Conversations <small id="count" aria-live="polite"></small></h2><div id="tabs" class="tools"></div></div><p id="hint" class="sub" aria-live="polite"></p><div class="tools">'+
 '<input aria-label="Search" id="q" value="'+esc(filter.q)+'" placeholder="Search text or ID"><select id="business" aria-label="Business">'+options({'':'All businesses',...Object.fromEntries(D.byBusiness.map(g=>[g.label,g.label]))},filter.business)+'</select><select id="conversationType" aria-label="Conversation type">'+options({'':'All conversation types',...Object.fromEntries(D.byConversationType.map(g=>[g.label,g.label]))},filter.conversationType)+'</select><select id="sort" aria-label="Sort">'+options({mixed:'Mixed order',id:'By ID',cost:'Highest total cost',seconds:'Highest total latency',costPerTurn:'Highest cost per turn',secondsPerTurn:'Highest latency per turn',turns:'Most turns'},filter.sort)+'</select><button id="clear" hidden>Clear filters</button></div><div class="tablebox" id="results"></div>';
 ['business','conversationType','sort','q'].forEach(k=>$(k).oninput=e=>{filter[k]=e.target.value;table()});
 function showCases(selection){
  Object.assign(filter,defaults,selection);
  for(const k of ['business','conversationType','sort','q'])$(k).value=filter[k];
  table();
  $('list').scrollIntoView();
  document.querySelector('#tabs button[aria-pressed=true]').focus({preventScroll:true});
 }
 $('clear').onclick=()=>showCases({});
 $('show-errors').onclick=()=>showCases({tab:'errors'});
 document.querySelectorAll('button.score-row').forEach(b=>b.onclick=()=>showCases({[b.dataset.axis]:b.dataset.value}));
 table();
}
function notes(a){
 if(!a.length)return '';
 return '<details><summary>Benchmark details</summary>'+a.map(t=>'<p>'+esc(typeof t==='string'?t:JSON.stringify(t))+'</p>').join('')+'</details>';
}
function thread(r,review){
 const counts=r.turns+(r.turns===1?' turn':' turns')+' · '+n(r.calls)+' model calls';
 const head='<article class="thread card"><div><div class="row"><h2>Conversation</h2>'+pill(r)+'</div><div class="sub">'+counts+(r.total>1?' · Cost and latency averaged across '+r.total+' runs':'')+'</div>'+measures(r,false)+'</div>';
 const topics=r.dialogue.map((t,i)=>{
   const flags=r.why.filter(w=>w.turn===i+1);const note=review?.turn===i+1?review:null;
   const heading=t.number?'Turn '+t.number+(t.link?' · Review link issued':''):'New call';
   const usage=t.number?'<small class="turn-usage">Cost '+amount(t.cost)+' · Latency '+secs(t.seconds)+'</small>':'';
   return '<div class="turn '+(flags.length||note?'fail':'')+'"><div class="row"><span class="label">'+heading+'</span>'+usage+'</div>'+
   (t.q?'<p class="customer">Customer: '+esc(t.q)+'</p><div class="reply"><div class="label">CCI</div><p class="speech">'+esc(t.a)+'</p></div>':'')+(note?'<div class="note"><b>Failed check · '+esc(note.kind)+'</b></div>':'')+notes(flags)+
   (t.calls.length?'<details><summary>'+t.calls.length+' model calls</summary><p>'+esc(t.calls.join(' → '))+'</p>'+
   Object.entries(t.check).map(([k,a])=>'<p>'+esc(k)+' · '+esc(JSON.stringify(a))+'</p>').join('')+
   t.decisions.map(a=>'<p>'+esc(a.kind)+' · '+esc(JSON.stringify(a.votes))+'</p>').join('')+'</details>':'')+'</div>';
 }).join('');
 const end=r.why.filter(w=>!w.turn);
 return head+topics+(end.length?'<div class="turn fail"><b>Overall checks</b>'+notes(end)+'</div>':'')+'</article>';
}
function render(){
 const [view,id]=location.hash.slice(1).split('/');
 document.title='CCI · Benchmark dashboard';
 if(view==='live'){showLive(id);return}
 const r=view==='case'&&R.find(c=>c.key===id);
 if(!r){if(view==='overview')Object.assign(filter,defaults);home();if(view==='cases')$('list').scrollIntoView();else scrollTo(0,0);return}
 document.title=r.id+' · CCI benchmark';
 const i=list.indexOf(r);
 const link=(r,s)=>r?'<a href="#case/'+r.key+'" class="button">'+s+'</a>':'';
 $('page').innerHTML='<div class="row"><a href="#cases">← Conversations</a><div class="tools">'+(i<0?'':link(list[i-1],'Previous')+link(list[i+1],'Next'))+'</div></div>'+
 '<div class="casehead"><p class="kicker">'+esc(r.conversationType)+'</p><h1>'+esc(r.id)+' · '+esc(shop(r))+'</h1>'+
 (r.review?'<div class="note"><b>Why this failed · Turn '+turnNumber(r.result,r.review.turn)+'</b><br>'+esc(r.review.note)+(r.result.final?' The final check passed.':'')+'</div>':'')+
 (r.stock?'<details><summary>Live catalog at the start of the test</summary><p>'+esc(r.stock)+'</p></details>':'')+'</div>'+thread(r.result,r.review);
 scrollTo(0,0);
}

// Use a stable mixed order when browsing cases, including after a round trip to a transcript.
function mix(key){
 let value=0;
 for(const ch of key) value=Math.imul(value ^ ch.charCodeAt(0), 0x9e3779b1);
 return value>>>0;
}
const groupNames={branches:'MTR branches',variants:'Requested changes',switches:'Topic changes',chains:'Follow-up questions',additional:'Combined requests',conversation:'Menu conversation',inquiries:'Individual questions'};
const liveRows=Object.entries(L.groups).flatMap(([key,group])=>group.results.map((v,i)=>({
 ...v,group:groupNames[key]?key:'inquiries',ref:key+'-'+(i+1),prompt:v.question||v.customer,
})));
const liveFilter={group:'',shop:'',q:''};
function liveItem(t){
 const detail=t.want?'<details><summary>What was checked</summary><p>Expected '+t.want.map(s=>'“'+esc(s)+'”').join(', ')+'.</p>'+
   (t.avoid.length?'<p>Excluded '+t.avoid.map(s=>'“'+esc(s)+'”').join(', ')+'.</p>':'')+
   '<p>Expected no review link. '+(t.hasLink?'CCI issued one.':'No link issued.')+'</p></details>':'';
 const stats=Number.isFinite(t.costInPaise)?amount(t.costInPaise)+' · '+secs(t.seconds)+' · '+t.calls+' calls':'';
 return '<article class="card turn" id="'+t.ref+'"><div class="row"><a class="label" href="#live/'+t.ref+'">'+esc(shop(t))+' · '+groupNames[t.group]+(t.conversation?' · Chat '+t.conversation:'')+' ↗</a>'+
 '<div class="legend"><small>'+stats+'</small><span class="pill '+(t.ok?'':'bad')+'">'+(t.ok?'Passed':'Failed check')+'</span></div></div>'+
 '<p class="customer">Customer: '+esc(t.prompt)+'</p><div class="reply"><div class="label">CCI</div><p class="speech">'+esc(t.answer)+'</p></div>'+detail+'</article>';
}
function showLive(ref){
 const anchor=liveRows.find(t=>t.ref===ref);
 if(anchor)Object.assign(liveFilter,{group:'',shop:'',q:''});
 const shops=Object.fromEntries([...new Set(liveRows.map(t=>t.shop))].sort().map(key=>[key,names[key]||key]));
 document.title='CCI · Live checks';
 $('page').innerHTML='<div class="row"><a href="#overview">← Overview</a><a href="live-checks.json" download>Live checks JSON ↓</a></div>'+
 '<div class="casehead"><p class="kicker">Cloud Run</p><h1>Live checks</h1><p class="sub">'+L.totals.passed+' of '+L.totals.tested+' replies passed. A conversation can include several checks. The MTR branch tests are included here.</p></div>'+
 '<div class="tools"><input id="live-q" aria-label="Search live checks" placeholder="Search a question or reply" value="'+esc(liveFilter.q)+'"><select id="live-shop" aria-label="Business">'+options({"":"All businesses",...shops},liveFilter.shop)+'</select>'+
 '<select id="live-group" aria-label="Test group">'+options({"":"All live checks",...groupNames},liveFilter.group)+'</select><button id="reset">Reset</button></div>'+
 '<div class="row"><small id="live-count" aria-live="polite"></small><a href="../topics/#branches">Compare MTR menus ↗</a></div><div id="live-list"></div>';
 function display(){
  const selected=liveRows.filter(t=>(!liveFilter.group||t.group===liveFilter.group)&&(!liveFilter.shop||t.shop===liveFilter.shop)&&
  [shop(t),t.prompt,t.answer].join(' ').toLowerCase().includes(liveFilter.q.toLowerCase().trim()));
  $('live-count').textContent=selected.length+' replies · '+selected.filter(t=>!t.ok).length+' failed a check';
  $('live-list').innerHTML=selected.map(liveItem).join('')||'<div class="empty">No matching replies.</div>';
 }
 for(const k of Object.keys(liveFilter))$('live-'+k).oninput=e=>{liveFilter[k]=e.target.value;display()};
 $('reset').onclick=()=>{for(const k of Object.keys(liveFilter))liveFilter[k]=$('live-'+k).value='';display()};
 display();
 if(anchor)$(anchor.ref).scrollIntoView();else scrollTo(0,0);
}

window.addEventListener('hashchange',render);
render();
}
start().catch(error=>{
 console.error(error);
 document.getElementById('page').innerHTML='<h1>Couldn’t load the results</h1><p><a href="./">Try again</a> or download the <a href="results.json">benchmark results</a> and <a href="live-checks.json">live checks</a>.</p>';
});
