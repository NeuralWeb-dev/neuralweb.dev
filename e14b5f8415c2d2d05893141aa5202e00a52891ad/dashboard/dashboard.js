'use strict';
async function read(file){
  const response=await fetch(file);
  if(!response.ok)throw new Error(file);
  return response.json();
}
async function start(){
const [D,L]=await Promise.all([read('results.json'), read('live-checks.json')]);
if(!L.revision.startsWith(D.revisions[1]))throw new Error('Version mismatch');

const $=id=>document.getElementById(id),S=D.summary,R=D.rows;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pct=(n,d)=>(100*n/d).toFixed(1)+'%';
const n=x=>x.toLocaleString('en-IN');
const label=k=>D.groups.find(g=>g.track===k).label;
const names={'mtr-indiranagar':'MTR · Indiranagar',spa:'Lotus Salon',yoga:'Banyan Yoga',mtr:'MTR · Lalbagh Road',earth:'Good Happy Earth',birds:'Allbirds',parcels:'Neela Threads',hotel:'Kabini Hotel'};
const shop=r=>names[r.shop]||r.shop;
const avg=k=>R.reduce((a,r)=>a+r.after[k],0)/R.length;
const amount=c=>c.toFixed(2)+' p';
const secs=c=>c.toFixed(2)+' s';
const results={kept:'Passed both versions',fixed:'Now passes',lost:'New failure',miss:'Failed in both versions'};
function pill(r){
 const text=r.ok?(r.outcome==='recovered'?'Passed after follow-up':'Passed'):
    (r.final?'Earlier step failed':'Final check failed');
 return '<span class="pill '+(r.ok?'':r.final?'wait':'bad')+'">'+text+'</span>';
}
const metric=(key,a,b,c='')=>'<div class="metric '+c+'"><div class="label">'+key+'</div><strong>'+a+'</strong><small>'+b+'</small></div>';
const defaults={tab:'all',track:'',shop:'',q:'',sort:'mixed'};
const filter={...defaults};
const options=(map,current)=>Object.keys(map).map(k=>'<option value="'+esc(k)+'" '+(current===k?'selected':'')+'>'+esc(map[k])+'</option>').join('');
const controls={all:'All',passed:'Passed',errors:'Failed a check',fixed:'Now pass',lost:'New failures',stock:'Catalog issues'};
const matches=(r,t)=>t==='all'||t==='passed'&&r.after.ok||t==='errors'&&!r.after.ok||t==='stock'&&r.stock||r.status===t;
const resultHints={
 all:'Open any conversation to compare both versions, reply by reply.',
 passed:'The current version met every requirement. A follow-up means the test supplied an extra reply, such as a confirmation.',
 errors:'Each conversation missed at least one requirement. Open it to see which message caused the failure.',
 fixed:'The earlier version failed at least one check. The current version passed them all.',
 lost:'The earlier version passed every check. The current version failed at least one.',
 stock:'The live catalog had unavailable sizes or more than one matching product. The original checks still count in the score.'
};
let list=[];
function table(){
 const filtered=R.filter(r=>(!filter.track||filter.track===r.track)&&(!filter.shop||r.shop===filter.shop)&&(!filter.q||[r.id,...r.after.dialogue.flatMap(d=>[d.q,d.a])].join(' ').toLowerCase().includes(filter.q.toLowerCase())));
 $('tabs').innerHTML=Object.keys(controls).map(k=>'<button data-tab="'+k+'" aria-pressed="'+(filter.tab===k)+'">'+controls[k]+' '+n(filtered.filter(r=>matches(r,k)).length)+'</button>').join('');
 $('tabs').querySelectorAll('button').forEach(b=>b.onclick=()=>{filter.tab=b.dataset.tab;table()});
 list=filtered.filter(r=>matches(r,filter.tab)).sort((a,b)=>filter.sort==='mixed'?mix(a.key)-mix(b.key):filter.sort==='id'?a.key.localeCompare(b.key):b.after[filter.sort]-a.after[filter.sort]);
 $('count').textContent=list.length===R.length?n(R.length):n(list.length)+' of '+n(R.length);
 $('hint').textContent=resultHints[filter.tab];
 $('results').innerHTML=list.length?'<table><thead><tr><th>Conversation</th><th>Initial request</th><th>Earlier</th><th>Current</th><th>Turns</th><th>Cost</th><th>Latency</th></tr></thead><tbody>'+
 list.map(r=>'<tr><td><a href="#case/'+r.key+'">'+esc(r.id)+'</a><small>'+esc(shop(r))+' · '+esc(label(r.track))+'</small></td><td>'+esc(r.after.dialogue.find(t=>t.q)?.q||'')+
 (r.review?'<small class="reason"><b>Message '+r.review.turn+'</b> · '+esc(r.review.note)+'</small>':r.status==='fixed'?'<small>Now passes</small>':'')+'</td><td data-label="Earlier">'+pill(r.before)+'</td><td data-label="Current">'+pill(r.after)+'</td><td class="num" data-label="Turns">'+r.after.turns+'</td><td class="num" data-label="Cost">'+amount(r.after.cost)+'</td><td class="num" data-label="Latency">'+secs(r.after.seconds)+'</td></tr>').join('')+'</tbody></table>':'<div class="empty">No matching conversations.</div>';
 $('results').querySelectorAll('tbody tr').forEach(tr=>tr.onclick=e=>{if(!e.target.closest('a')&&!window.getSelection().toString())tr.querySelector('a').click()});
}
function home(){
 const failed=R.filter(r=>!r.after.ok);
 const finalMisses=failed.filter(r=>!r.after.final).length;
 const earlierOnly=failed.length-finalMisses;
 $('page').innerHTML='<div class="kicker">CCI · '+esc(D.model)+'</div><h1>Conversation benchmark</h1>'+
 '<p class="sub">Both versions of CCI ran the same '+n(S.n)+' conversations. A conversation passes if CCI meets every requirement. For example, changing the size of two shirts should leave the quantity at two.</p>'+
 '<div class="stats">'+metric('Passed',pct(S.new,S.n),n(S.new)+' of '+n(S.n)+' conversations','hero')+
 '<button id="show-errors" class="metric bad" aria-label="Show conversations that failed a check"><span class="label">Failed a check ↘</span><strong>'+n(failed.length)+'</strong><small>'+n(finalMisses)+' failed the final check.<br>'+n(earlierOnly)+' failed only an earlier step.</small></button>'+
 metric('Version comparison',n(S.gained)+' now pass',n(S.lost)+' new failures')+
 metric('Cost per chat',amount(avg('cost')),'Mean in Indian paise')+metric('Latency per chat',secs(avg('seconds')),'Mean total response time')+'</div>'+
 '<section class="card"><div class="row"><h2>Accuracy by test set</h2><small>Click a row to see its conversations</small></div><div class="graph">'+
 D.groups.map(g=>'<button class="bar" data-track="'+g.track+'" title="'+pct(g.new,g.n)+'"><span class="cat">'+esc(g.label)+'</span><span class="track"><i style="width:'+pct(g.new,g.n)+'"></i></span><b>'+g.new+'/'+g.n+'</b></button>').join('')+'</div></section>'+
 '<details class="card method"><summary>How we scored the conversations</summary>'+
 '<p>The final check compares the outcome and any required answers with the test’s expectations. For example, choosing Saturday when the customer asked for Sunday fails that check. Some tests also check individual steps, such as whether a side question changed an order. If a later reply fixes the order, the final check can pass even though the earlier step failed.</p>'+
 '<p>Asking a follow-up is allowed. A pass means the conversation met the tested requirements. Some tests check specific wording, and a missed check can reflect a difference between the test and the live catalog. Open a conversation to read the replies and the reason for any failure.</p>'+
 '<p>Both versions use a flat state machine. The earlier version is '+esc(D.revisions[0])+' and the current version is '+esc(D.revisions[1])+'.</p>'+
 '<p>The standard benchmark includes '+R.filter(r=>r.stock).length+' cases where live product data differed from the test’s expectations before the run. These remain in the score. The other 393 cases exercise difficult edits, interruptions and references. Each of the 100 hard cases and its 40 controls ran three times. The majority determines their result, and the details show an actual example from the majority. '+S.unstable+' cases varied across repeats.</p>'+
 '<p>Each version ran '+n(S.attempts)+' chats. The charts use one result per script. Cost and latency use each script’s mean across its repeats, at 9,283.11 Indian paise per US dollar. Elapsed time includes simultaneous requests under load. This is a local benchmark with live model calls and live shopping catalogs. MTR used its published menu. Other providers used simulated data. No live transactions were approved. Prices in transcripts preserve the shop’s original currency. The previous <a href="../">holdout and fallback comparison</a> has its own dashboard.</p></details>'+
 '<div class="row section" id="list"><h2>Conversations <small id="count" aria-live="polite"></small></h2><div id="tabs" class="tools"></div></div><p id="hint" class="sub" aria-live="polite"></p><div class="tools">'+
 '<input aria-label="Search" id="q" value="'+esc(filter.q)+'" placeholder="Search text or ID"><select id="shop" aria-label="Shop">'+options({'':'All businesses',...Object.fromEntries(R.map(r=>[r.shop,shop(r)]))},filter.shop)+'</select><select id="track" aria-label="Set">'+options({'':'All sets',...Object.fromEntries(D.groups.map(g=>[g.track,g.label]))},filter.track)+'</select><select id="sort" aria-label="Sort">'+options({mixed:'Mixed order',id:'By ID',cost:'Highest cost',seconds:'Highest latency',turns:'Most turns'},filter.sort)+'</select></div><div class="tablebox" id="results"></div>';
 ['shop','track','sort','q'].forEach(k=>$(k).oninput=e=>{filter[k]=e.target.value;table()});
 function showCases(selection){
  Object.assign(filter,defaults,selection);
  for(const k of ['shop','track','sort','q'])$(k).value=filter[k];
  table();
  $('list').scrollIntoView();
  document.querySelector('#tabs button[aria-pressed=true]').focus({preventScroll:true});
 }
 $('show-errors').onclick=()=>showCases({tab:'errors'});
 document.querySelectorAll('button[data-track]').forEach(b=>b.onclick=()=>showCases({track:b.dataset.track}));
 table();
}
function notes(a){
 if(!a.length)return '';
 return '<details><summary>Benchmark details</summary>'+a.map(t=>'<p>'+esc(typeof t==='string'?t:JSON.stringify(t))+'</p>').join('')+'</details>';
}
function thread(r,v,review){
 const head='<article class="thread card"><div><div class="row"><h2>'+v+'</h2>'+pill(r)+'</div><div class="sub">'+r.turns+' turns · '+amount(r.cost)+' · '+secs(r.seconds)+(r.total>1?' · '+r.passed+'/'+r.total+' passed, showing run '+r.repeat:'')+'</div></div>';
 const topics=r.dialogue.map((t,i)=>{
   const flags=r.why.filter(w=>w.turn===i+1);const note=review?.turn===i+1?review:null;
   return '<div class="turn '+(flags.length||note?'fail':'')+'"><div class="label">'+(t.q?'Message '+(i+1):'Conversation boundary')+(t.link?' · Review link issued':'')+'</div>'+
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
 '<div class="casehead"><p class="kicker">'+esc(label(r.track))+' · '+esc(shop(r))+'</p><h1>'+esc(r.id)+' · '+results[r.status]+'</h1>'+
 (r.review?'<div class="note"><b>Why the current version failed · Message '+r.review.turn+'</b><br>'+esc(r.review.note)+(r.after.final?' The final check passed.':'')+'</div>':'')+
 (r.stock?'<details><summary>Live catalog at the start of the test</summary><p>'+esc(r.stock)+'</p></details>':'')+'</div><div class="grid">'+thread(r.after,'Current · '+D.revisions[1],r.review)+thread(r.before,'Earlier · '+D.revisions[0])+'</div>';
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
 '<div class="casehead"><p class="kicker">Cloud Run · '+esc(D.revisions[1])+'</p><h1>Live checks</h1><p class="sub">'+L.totals.passed+' of '+L.totals.tested+' replies passed. A conversation can include several checks. The MTR branch tests are included here.</p></div>'+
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
 document.getElementById('page').innerHTML='<h1>Couldn’t load the results</h1><p><a href="./">Try again</a> or download the <a href="results.json">comparison</a> and <a href="live-checks.json">live checks</a>.</p>';
});
