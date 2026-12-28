'use strict';
const root = document.querySelector('#main');
const methods = {original:'CCI only', repair:'CCI + repair', fresh:'CCI + replay'};
const pages = {fallback:'Model + tools fallback', overview:'Benchmark overview', cases:'Conversations', cost:'Cost & latency', method:'How to read the results'};
const names = {jev:'Jev', calibrated:'Liquid'};
const longNames = {jev:'Jev 1.14', calibrated:'Liquid D1.3 Ultra'};
const labels = {pass:'Correct', recovered:'After clarification', 'wrong offer':'Wrong proposal', stuck:'Incomplete'};
const reviewers = {gemma:'Gemma 4 31B','standard-pro':'DeepSeek V4 Pro'};
const checks = {coverage:'Omission',constraints:'Constraint conflict',changes:'Ignored change',questions:'Unanswered question',progress:'Stalled progress',overall:'Overall judgment'};
const categories = {salon:'Salon', restaurant:'Restaurant', shopping:'Shopping', yoga:'Yoga'};
const sources = {missed:'Missed by review',unresolved:'Still wrong',regression:'New error'};
const arms = Object.keys(names);
const columnNames={...names,deepseek:'DeepSeek'};
const replayOnly=()=>mode==='fresh'&&page==='cases'&&query.get('scope')==='replays';
const columns=()=>replayOnly()?['deepseek']:arms;
const listSize=()=>replayOnly()?count(rows,c=>c.replay):rows.length;
const opening=c=>replayOnly()?c.replay.dialogue.find(t=>'customer' in t).customer:c.runs.jev.turns[0].customer;
const listResult=(c,a)=>{
  if(a!=='deepseek')return c.pair[a];
  const r=c.replay;
  return {next:r,ok:yes(r),usd:r.cost,time:r.seconds,used:true};
};
const esc = x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const costText = benchmarkCost.display;
const secs = n=>n.toFixed(2)+' s';
const num = n=>n.toLocaleString('en-US');
const sum = a=>a.reduce((x,y)=>x+y,0);
const pct = (n,d)=>d?(100*n/d).toFixed(1)+'%':'—';
const mean = a=>sum(a)/a.length;
const tile = (label,value)=>`<div><small>${esc(label)}</small><strong>${esc(value)}</strong></div>`;
const pill = (text,cls='neutral')=>`<span class="pill ${cls}">${esc(text)}</span>`;
const yes = r=>r.outcome==='pass'||r.outcome==='recovered';
const anchor = (href,text,cls='')=>`<a href="${esc(href)}" class="${cls}">${esc(text)}</a>`;
const pretty = value=>`<pre>${esc(JSON.stringify(value,null,2))}</pre>`;
const title = (a,suffix='')=>`<span class="model ${a}"><i></i>${longNames[a]}${suffix}</span>`;
const stageTitle = a=>title(a,mode==='original'?'':' + DeepSeek');
const count = (rows,fn)=>rows.filter(fn).length;
let data, rows, mode, query, current, page, selected;
const queryURL=(tab,opts={})=>{
  const p=new URLSearchParams({mode,...opts});
  for(const [k,v] of [...p])if(!v || (k==='mode'&&v==='repair') || (k==='page'&&v==='1'))p.delete(k);
  return '#'+tab+(p.size?'?'+p:'');
};
const listURL=(model='',status='',opts={})=>queryURL('cases',{model,status,...opts});
const allParams=()=>Object.fromEntries(query);
const pick=(a,status,value,cls='',extra={})=>anchor(listURL(a,status,extra),value,cls);
const fallbackActions={review:'Revised proposal',answer:'Additional answer',keep:'No change',withdraw:'Withdrawal'};
const fallbackOnly=['fixed','regression','unresolved','retained','fallback','failedFallback'];
const stageLabel=()=>mode==='fresh'?'DeepSeek replay':'DeepSeek repair';
const changeLabels={fixed:'Fixed',retained:'Stayed correct',unresolved:'Still wrong',regression:'New error',missed:'Missed by review',clear:'Unchanged'};

function result(r){
  const attempt = mode==='original'?null:r[mode];
  const used = Boolean(attempt);
  const next = attempt || r;
  const [g,d] = data.reviewers.map(k=>r.reviews[k]);
  const flag = g.flag && d.flag;
  const ok = yes(next), before = yes(r);
  const change = next!==r ? (before?(ok?'retained':'regression'):(ok?'fixed':'unresolved')) : (before?'clear':'missed');
  const stages = [r];
  if(mode!=='original'){
    stages.push(g);
    if(g.flag)stages.push(d);
    if(used)stages.push(attempt);
  }
  return {r,next,used,ok,before,flag,change,g,d,stages,usd:sum(stages.map(x=>x.cost)),time:sum(stages.map(x=>x.seconds))};
}
// Define groups from the authored benchmark alone. Both models and every
// fallback view use identical membership, even if a model missed the request.
const conversationTypes={
  order:      ['Simple order',             {simple:['cart','list']}],
  booking:    ['Simple booking',           {simple:['booked','enrolled']}],
  multiple:   ['Multiple items or visits', {scope:'several'}],
  people:     ['Multiple people',          {scope:'people'}],
  changes:    ['Changes & cancellations',  {tags:['change','move','cancel'],actions:['released','movedclass','leftwaitlist']}],
  followup:   ['Follow-up calls',          {tags:['later call']}],
  memory:     ['Memory',                   {tags:['memory']}],
  questions:  ['Questions & searches',     {tags:['question','search','openings','balance']}],
  prices:     ['Prices & comparisons',     {tags:['price','compare']}],
  availability:['Hours & availability',    {tags:['hours','days','closed','unavailable','size unavailable','not offered','full','waiting list','cancelled class','already booked'],actions:['waitlisted']}],
  conditions: ['Conditions & exclusions',  {tags:['condition','negation','alternatives']}],
  quantity:   ['Quantities',               {tags:['quantity']}],
  reasoning:  ['Reasoning',                {tags:['reasoning']}],
  decline:    ['Declined offers',          {tags:['decline']}],
  greeting:   ['Greetings',                {tags:['social']}]
};
const typeNames=Object.fromEntries(Object.entries(conversationTypes).map(([key,[name]])=>[key,name]));
function typesFor(c){
  const recipients=new Set(c.targets.map(t=>t[1]));
  const scope=recipients.size>1?'people':c.targets.length>1?'several':'single';
  const simple=c.tags.includes('simple')&&c.targets.length===1;
  return Object.keys(conversationTypes).filter(key=>{
    const rule=conversationTypes[key][1];
    return rule.scope===scope || (simple&&rule.simple?.includes(c.targets[0][0])) ||
      rule.tags?.some(tag=>c.tags.includes(tag)) || rule.actions?.some(action=>c.targets.some(t=>t[0]===action));
  });
}
function makeRows(){
  return data.cases.map(c=>{
    const pair=Object.fromEntries(arms.map(a=>[a,result(c.runs[a])]));
    const both=pair.jev.ok===pair.calibrated.ok;
    const same=both?(pair.jev.ok?'bothGood':'bothBad'):(pair.jev.ok?'jevGood':'liquidGood');
    const replay=Object.values(c.runs).find(r=>r.fresh)?.fresh;
    return {...c,pair,same,replay,types:typesFor(c)};
  });
}
function methodTabs(){
  if(replayOnly())return anchor(queryURL(current,{status:'fallback'}),'Compare both CCI runs →');
  return Object.entries(methods).filter(([k])=>page!=='fallback'||k!=='original').map(([k,v])=>`<a ${mode===k?'aria-current="true"':''} href="${esc(queryURL(current,{...allParams(),mode:k,page:''}))}">${v}</a>`).join('');
}
function heading(subtitle){
  const tabs=methodTabs();
  return `<div class="head"><div><div class="kicker">Revised holdout &nbsp; / &nbsp; 27 Dec 2026</div><h1>${replayOnly()?'DeepSeek replays':pages[page]}</h1><p class="sub">${subtitle}</p></div>
  ${page==='method'?'':`<div class="tabs" aria-label="Scoring method">${tabs}</div>`}</div>`;
}
function totals(a,subset=rows){
  const rr=subset.map(c=>c.pair[a]);
  const n=rr.length, ok=count(rr,x=>x.ok), before=count(rr,x=>x.before);
  const changes=Object.fromEntries(Object.keys(changeLabels).map(k=>[k,count(rr,x=>x.change===k)]));
  return {n,ok,before,bad:n-ok,flag:count(rr,x=>x.flag),caught:count(rr,x=>x.flag&&!x.before),
    first:count(rr,x=>x.g.flag),usd:sum(rr.map(x=>x.usd)),seconds:mean(rr.map(x=>x.time)),
    p95:stat(rr.map(x=>x.time),.95),...changes};
}
const costPerChat = t => tile('Cost per chat',costText(t.usd/t.n));
function performanceSummary(t){
  return `<a class="performance" href="${queryURL('cost')}" aria-label="See the cost and latency breakdown">
    ${costPerChat(t)}
    ${tile('Mean latency',secs(t.seconds))}
    ${tile('P95 latency',secs(t.p95))}
  </a>`;
}
// A replay belongs to a script. Its grade replaces the original only in
// the runs that triggered it. Count its cost and outcome once in isolation.
function replaySummary(nextHeading){
  if(mode!=='fresh')return '';
  const replays=rows.map(c=>c.replay).filter(Boolean);
  const n=replays.length;
  if(!n)return '';
  const ok=count(replays,yes), times=replays.map(r=>r.seconds);
  const shared=count(rows,c=>arms.every(a=>c.pair[a].used));
  const link=(status,text,cls='')=>pick('',status,text,cls,{scope:'replays'});
  return `<section class="panel standalone deepseek">
    <div><div class="kicker">Independent replays</div>
      <h2>DeepSeek V4 Pro + tools</h2>
      <div class="score"><strong>${pct(ok,n)}</strong><div>
      ${link('correct',ok+' of '+n+' correct')}${link('errors',(n-ok)+' replay errors →','err')}</div></div>
    </div>
    <div><p>DeepSeek handled each flagged script from the first message, without CCI. Reviewers flagged ${shared} scripts in both CCI runs. Each script counts once here.</p>
      <div class="performance">${tile('Cost per replay',costText(mean(replays.map(r=>r.cost))))}${tile('Mean latency',secs(mean(times)))}${tile('P95 latency',secs(stat(times,.95)))}</div>
      ${link('','Inspect all '+n+' scripts →','cta')}</div>
    </section>
    <div class="combined"><h2>${nextHeading}</h2><p class="hint">Each starting model keeps its unflagged CCI results. DeepSeek replaces only its flagged results.</p></div>`;
}
function scoreBreakdown(a,t){
  if(mode!=='fresh')return '';
  const used=fallbackStats(a), passed=used.n-used.failed;
  return `<p class="composition"><span>CCI <b>${t.ok-passed} of ${t.n-used.n}</b> correct</span><span>DeepSeek <b>${passed} of ${used.n}</b> correct</span></p>`;
}
function scoreCard(a){
  const t=totals(a), delta=t.ok-t.before;
  const metric=(name,n,filter,style='')=>`<a class="${style}" href="${listURL(a,filter)}"><span>${name}</span><b>${n}</b></a>`;
  const methodsRan=mode!=='original';
  return `<article class="panel ${a}">
  <div class="row">${stageTitle(a)}${methodsRan?pill((delta>0?'+':'')+delta+' correct',delta>=0?'good':'bad'):pill('Baseline')}</div>
  <div class="score"><strong>${pct(t.ok,t.n)}</strong><div>${pick(a,'correct',t.ok+' correct')}${pick(a,'errors',t.bad+' errors →','err')}</div>
  <div class="baseline">${methodsRan?'CCI alone':'Conversations'}<b>${methodsRan?pct(t.before,t.n):num(t.n)}</b></div></div>
  ${scoreBreakdown(a,t)}<div class="metrics">${methodsRan?
     metric('Initial errors',t.n-t.before,'initial')+metric(mode==='fresh'?'Replays':'Repairs',fallbackStats(a).n,'fallback')+metric('Fixed',t.fixed,'fixed','win')+metric('New errors',t.regression,'regression','err'):
     metric('Direct',count(rows,c=>c.pair[a].r.outcome==='pass'),'pass')+metric('Clarified',count(rows,c=>c.pair[a].r.outcome==='recovered'),'recovered')+
     metric('Wrong proposal',count(rows,c=>c.pair[a].r.outcome==='wrong offer'),'wrong offer','err')+metric('Incomplete',count(rows,c=>c.pair[a].r.outcome==='stuck'),'stuck','err')}</div>
  ${performanceSummary(t)}
  ${methodsRan?fallbackStrip(a):''}
  </article>`;
}
function accuracyPanel(dimension,label,groups){
  const byType=dimension==='type';
  const heading=byType?'Accuracy by conversation type':'Accuracy by business';
  const link=byType?anchor(queryURL('method'),'Definitions →','cta'):anchor(listURL('','errors'),'Review errors →','cta');
  return `<article class="panel accuracy ${byType?'byType':'byBusiness'}"><div class="row"><h2>${heading}</h2>${link}</div>
    <div class="scroll"><table><thead><tr><th>${label}</th><th>Cases</th>${arms.map(a=>'<th>'+names[a]+'</th>').join('')}</tr></thead><tbody>
    ${Object.entries(groups).map(([key,name])=>{
      const group=rows.filter(c=>byType?c.types.includes(key):c.business===key);
      const filter={[dimension]:key};
      const url=listURL('','',filter);
      return `<tr data-group="${key}"><td>${anchor(url,name)}</td><td>${anchor(url,num(group.length))}</td>${arms.map(a=>{
        const correct=count(group,c=>c.pair[a].ok), total=group.length, bad=total-correct;
        const errors=bad+' '+(bad===1?'error':'errors');
        const title=names[a]+' · '+correct+' of '+total+' correct · '+errors;
        const score=`<span class="mini"><i data-width="${total?100*correct/total:0}"></i></span>${pct(correct,total)}`;
        const cell=bad?`<a href="${esc(listURL(a,'errors',filter))}" title="${title}" aria-label="${esc(name)} · ${title}">${score}</a>`:`<span title="${title}">${score}</span>`;
        return `<td class="${a}">${cell}${byType?'':'<small>'+errors+'</small>'}</td>`;
      }).join('')}</tr>`;
    }).join('')}</tbody></table></div>
    ${byType?'<p class="hint">Types can overlap. Select a case count for all conversations of that type or a percentage below 100% for the errors.</p>':''}
  </article>`;
}
function errors(){
  const compare=mode!=='original';
  const reasons=compare?sources:{'wrong offer':'Wrong proposal',stuck:'Incomplete'};
  const dist=arms.map(a=>totals(a));
  const max=Math.max(...dist.map(t=>t.bad),1);
  const n=(a,k)=>compare?dist[arms.indexOf(a)][k]:count(rows,c=>c.pair[a].next.outcome===k);
  const keys=Object.keys(reasons);
  const color=k=>Object.keys(sources)[keys.indexOf(k)];
  return `<article class="panel"><div class="row"><h2>${compare?'Remaining errors':'Original errors'}</h2>${anchor(queryURL('method'),'Definitions →','cta')}</div>
   <div class="bands">${arms.map((a,i)=>`<div><div class="row prebar"><span>${names[a]}</span>${pick(a,'errors',dist[i].bad+' errors','err')}</div>
      <div class="band">${keys.filter(k=>n(a,k)).map(k=>`<a class="${color(k)}" data-width="${100*n(a,k)/max}" title="${reasons[k]} · ${n(a,k)}" aria-label="${names[a]} · ${reasons[k]} · ${n(a,k)}" href="${listURL(a,k)}"></a>`).join('')}</div></div>`).join('')}</div>
   <table><thead><tr><th>${compare?'Source':'Grade'}</th><th>Jev</th><th>Liquid</th></tr></thead><tbody>
   ${keys.map(k=>`<tr><td><span class="legend ${color(k)}"><i class="dot"></i>${reasons[k]}</span></td>${arms.map(a=>`<td>${pick(a,k,n(a,k))}</td>`).join('')}</tr>`).join('')}</tbody></table></article>`;
}
const pairFilters={bothBad:'Both wrong',jevGood:'Only Jev correct',liquidGood:'Only Liquid correct',bothGood:'Both correct',disagree:'Models disagree'};
function matchesComparison(c,key){
  if(!key)return true;
  return key==='disagree'?c.pair.jev.ok!==c.pair.calibrated.ok:c.same===key;
}
function comparisonCount(key){
  return count(rows,c=>matchesComparison(c,key));
}
function comparisonLink(key){
  return pick('','',pairFilters[key]+' · '+num(comparisonCount(key)),'',{pair:key});
}
function funnel(){
  const columns=[['Gemma flags','gemma',t=>t.first],['Both flagged','flagged',t=>t.flag],['True alerts','caught',t=>t.caught],['False alarms','false',t=>t.flag-t.caught],['Missed','missed',t=>t.missed],['Detection rate','caught',t=>pct(t.caught,t.n-t.before)],['Precision','flagged',t=>pct(t.caught,t.flag)]];
  return `<section class="panel"><div class="row"><h2>How well did verification work?</h2><a class="cta" href="./web/deepseek-verifiers-20261227.html">Compare verifiers →</a></div>
  <div class="scroll"><table><thead><tr><th>Model</th>${columns.map(([name])=>'<th>'+name+'</th>').join('')}</tr></thead><tbody>
  ${arms.map(a=>`<tr><td>${names[a]}</td>${columns.map(([,filter,get])=>`<td>${pick(a,filter,get(totals(a)))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
  <p class="hint">Gemma 4 31B raises the first alert. DeepSeek V4 Pro must also flag the same conversation. Detection rate measures the share of original failures caught. Precision measures the share of joint alerts that correspond to benchmark failures.</p></section>`;
}
// Fallback metrics count only recorded attempts. A flag, by itself, is not an attempt.
function fallbackStats(a, subset=rows){
  const used=subset.map(c=>c.pair[a]).filter(x=>x.used);
  const changes=Object.fromEntries(['fixed','retained','unresolved','regression'].map(k=>[k,count(used,x=>x.change===k)]));
  return {...changes, n:used.length, failed:count(used,x=>!x.ok), caught:count(used,x=>!x.before),
    usd:sum(used.map(x=>x.next.cost)), seconds:used.length?mean(used.map(x=>x.next.seconds)):null,
    calls:sum(used.map(x=>x.next.calls)), tools:sum(used.map(x=>x.next.tools.length))};
}
function fallbackStrip(a){
  const t=fallbackStats(a);
  return `<div class="fbstrip">${anchor(queryURL('fallback'),'Fallback details →','cta')}
    <span>${t.n?costText(t.usd/t.n)+' · '+secs(t.seconds)+' per fallback':'No fallback calls'}</span></div>`;
}
function fallbackCard(a){
  const t=fallbackStats(a), total=totals(a);
  const item=(name,filter,value,cls='')=>`<a href="${listURL(a,filter)}" class="${cls}"><span>${name}</span><b>${value}</b></a>`;
  const delta=t.fixed-t.regression;
  return `<article class="panel ${a}">
    <div class="row">${title(a,' · flagged chats')}${pill((delta>0?'+':'')+delta+' correct overall',delta>=0?'good':'bad')}</div>
    <div class="score"><strong>${pct(t.fixed,t.caught)}</strong>
    <div>${pick(a,'fixed',t.fixed+' of '+t.caught+' failures fixed')}${pick(a,'fallback',t.n+' fallbacks →')}</div></div>
    <div class="metrics">
      ${item('Fixed','fixed',t.fixed,'win')}${item('Still wrong','unresolved',t.unresolved,'err')}
      ${item('Kept correct','retained',t.retained)}${item('New errors','regression',t.regression,'err')}
    </div>
    <div class="fbstrip"><b>${pct(total.before,total.n)} → ${pct(total.ok,total.n)} overall</b>${pick(a,'failedFallback',t.failed+' errors after fallback →','err')}</div>
    <div class="hint">${t.n?'Mean per fallback · '+costText(t.usd/t.n)+' · '+secs(t.seconds):'No fallback calls'}</div>
    <p class="hint">${pick(a,'missed',total.missed+' other failures')} did not trigger fallback.</p>
  </article>`;
}
function fallback(){
  const replay=mode==='fresh';
  const attempts=sum(arms.map(a=>fallbackStats(a).n));
  const unique=count(rows,c=>arms.some(a=>c.pair[a].used));
  const actions=[...new Set(rows.flatMap(c=>arms.map(a=>c.pair[a].next.action)).filter(Boolean))].sort();
  const compareByBusiness=Object.entries(categories).map(([k,v])=>{
    const group=rows.filter(c=>c.business===k);
    return `<tr><td>${pick('','fallback',v,'',{business:k})}</td>${arms.map(a=>{
      const t=fallbackStats(a,group);
      const entry=(s,n)=>`<td>${pick(a,s,n,'',{business:k})}</td>`;
      return entry('fallback',t.n)+entry('fixed',t.fixed+' / '+t.caught)+entry('regression',t.regression)+entry('failedFallback',t.failed);
    }).join('')}</tr>`;
  }).join('');
  root.innerHTML=heading(replay?'DeepSeek starts over with each flagged script.':'DeepSeek V4 Pro uses tools for one final response to the original conversation.')+
    replaySummary('How many original errors did the replay fix?')+
    `<section class="grid">${arms.map(fallbackCard).join('')}</section>
    ${replay?'':`<section class="callout row"><div>${attempts} repairs across ${unique} distinct scripts. Each repair uses its own CCI transcript.</div>
      ${pick('','fallback','Inspect all '+unique+' scripts →','cta')}</section>`}
    <section class="panel"><div class="row"><h2>Fallback by business</h2>${pick('','failedFallback','Inspect errors →','cta')}</div>
      <div class="scroll"><table><thead><tr><th rowspan="2">Business</th>${arms.map(a=>`<th colspan="4" class="group ${a}">${names[a]}</th>`).join('')}</tr>
        <tr>${arms.map(()=>'<th>Runs</th><th>Fixed</th><th>New errors</th><th>Errors left</th>').join('')}</tr></thead>
        <tbody>${compareByBusiness}</tbody></table></div>
      <p class="hint">Fixed counts original failures corrected by DeepSeek. Errors left includes unsuccessful repairs and new errors, within those attempts only.</p>
    </section>
    <section class="panel"><div class="row"><h2>Fallback cost and time</h2>${anchor(queryURL('cost'),'Full cost breakdown →','cta')}</div>
    <div class="scroll"><table><thead><tr><th>Starting model</th><th>Model calls</th><th>Tool calls</th><th>Total cost</th><th>Per fallback</th><th>Mean time</th><th>Added per script</th></tr></thead>
    <tbody>${arms.map(a=>{
      const t=fallbackStats(a);
      return `<tr><td>${names[a]}</td><td>${num(t.calls)}</td><td>${num(t.tools)}</td><td>${costText(t.usd)}</td><td>${t.n?costText(t.usd/t.n):'—'}</td><td>${t.n?secs(t.seconds):'—'}</td><td>${secs(t.n*t.seconds/rows.length)}</td></tr>`;
    }).join('')}</tbody></table></div>
    <p class="hint">These figures cover the fallback alone. Added time per script averages the fallback delay across all ${num(rows.length)} scripts for each model. ${replay?'Overlapping scripts count toward each model’s estimate. The '+unique+' unique replays cost '+costText(data.usage.fresh.usd)+' in total.':''}</p></section>
    ${actions.length?`<section class="panel"><div class="row"><h2>What DeepSeek did</h2></div><div class="scroll"><table><thead><tr><th>Model</th>${actions.map(k=>`<th>${esc(fallbackActions[k]||k)}</th>`).join('')}</tr></thead>
    <tbody>${arms.map(a=>`<tr><td>${names[a]}</td>${actions.map(k=>`<td>${pick(a,'fallback',count(rows,c=>c.pair[a].next.action===k),'',{action:k})}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
    <p class="hint">The benchmark stopped at the approval link. No transaction was executed.</p></section>`:''}
    ${funnel()}`;
}
function overview(){
  const subtitle={original:'CCI results before verification',repair:'DeepSeek gets one final reply on flagged chats',fresh:'DeepSeek restarts flagged chats from the beginning'};
  root.innerHTML=heading(`${num(rows.length)} scripts per model · ${subtitle[mode]}`)+
    replaySummary('Combined accuracy · '+num(rows.length)+' scripts per starting model')+
   `<section class="grid">${arms.map(scoreCard).join('')}</section>
    <div class="row costnote"><span>Costs in Indian paise. ${benchmarkCost.caption}. ${mode==='original'?'CCI responses only.':'Includes sequential verification and any fallback.'}</span>${anchor(queryURL('cost'),'Cost & latency breakdown →','cta')}</div>
    <section class="grid breakdowns">
      ${accuracyPanel('business','Business',categories)}
      ${accuracyPanel('type','Type',typeNames)}
      ${errors()}
    </section>
    <section class="panel"><div class="row"><h2>Same script, two models</h2>${anchor(listURL(),'All conversations →','cta')}</div>
    <div class="pair">${Object.keys(pairFilters).filter(k=>k!=='disagree').map(comparisonLink).join('')}</div>
    <p class="hint">${comparisonLink('disagree')} &nbsp; Exactly one model passed the benchmark checks for these conversations.</p></section>
    ${mode==='original'?'':funnel()}

    <p class="hint">Automated grades cover required answers and proposals at the approval link. No bookings, purchases or payments were executed. ${anchor(queryURL('method'),'About the benchmark')} &nbsp; · &nbsp; <a href="./web/holdout-20261227-full.json.gz" download>Download full traces (.json.gz)</a></p>`;
}
function stat(values,p){
  const v=values.slice().sort((a,b)=>a-b);
  const place=(v.length-1)*p, low=Math.floor(place);
  return v[low]+(place-low)*(v[Math.ceil(place)]-v[low]);
}
function businessCosts(){
  const columns = arms.map(()=>'<th>Cost / chat</th><th>Mean latency</th><th>P95 latency</th>').join('');
  return `<section class="panel"><h2>Cost and latency by business</h2>
  <div class="scroll"><table><thead><tr><th rowspan="2">Business</th><th rowspan="2">Chats</th>${arms.map(a=>`<th colspan="3" class="group ${a}">${names[a]}</th>`).join('')}</tr><tr>${columns}</tr></thead>
  <tbody>${Object.entries(categories).map(([business,label])=>{
    const group=rows.filter(c=>c.business===business);
    return `<tr><td>${pick('','',label,'',{business})}</td><td>${num(group.length)}</td>${arms.map(a=>{
      const t=totals(a,group);
      const cell=(sort,value)=>`<td>${pick(a,'',value,'',{business,sort})}</td>`;
      return cell('cost',costText(t.usd/t.n))+cell('time',secs(t.seconds))+cell('time',secs(t.p95));
    }).join('')}</tr>`;
  }).join('')}</tbody></table></div>
  <p class="hint">P95 is the time by which 95% of conversations finished processing. Select a cost or time to inspect the most expensive or slowest conversations first.</p></section>`;
}
function costs(){
  const namesForStage=['CCI', 'Gemma review', 'DeepSeek review',stageLabel()];
  function costCard(a){
    const xs=rows.map(c=>c.pair[a]);
    const cuts=namesForStage.map((_,i)=>xs.map(x=>x.stages[i]).filter(Boolean));
    const total=totals(a),times=xs.map(x=>x.time);
    const stageCost = cut => sum(cut.map(s=>s.cost))/total.n;
    const turnTimes=xs.flatMap(x=>x.r.turns.map(t=>t.seconds));
    return `<article class="panel"><div class="row">${stageTitle(a)}${pick(a,'','Inspect costs →','cta',{sort:'cost'})}</div>
      <div class="windows">${costPerChat(total)}${tile('Mean latency',secs(total.seconds))}</div>
      <div class="stage">${cuts.map((cut,i)=>cut.length?`<i class="s${i}" data-width="${100*sum(cut.map(s=>s.cost))/total.usd}" title="${namesForStage[i]} · ${costText(stageCost(cut))}"></i>`:'').join('')}</div>
      <div class="scroll"><table><thead><tr><th>Stage</th><th>Chats</th><th>Calls</th><th>Cost / chat</th><th>Mean time</th></tr></thead>
      <tbody>${cuts.map((cut,i)=>cut.length?`<tr><td><span class="legend s${i}"><i class="dot"></i>${namesForStage[i]}</span></td><td>${num(cut.length)}</td><td>${num(sum(cut.map(s=>s.calls??1)))}</td><td>${costText(stageCost(cut))}</td><td>${secs(mean(cut.map(s=>s.seconds)))}</td></tr>`:'').join('')}</tbody></table></div>
      <h3 class="space">Response time</h3>
      <div class="scroll"><table><thead><tr><th>Unit</th><th>Mean</th><th>Median</th><th>95th pct.</th></tr></thead>
      <tbody>${[['CCI message',turnTimes],['Whole script',times],['Fallback only',cuts[3].map(x=>x.seconds)]].filter(([,t])=>t.length).map(([k,t])=>`<tr><td>${k}</td><td>${secs(mean(t))}</td><td>${secs(stat(t,.5))}</td><td>${secs(stat(t,.95))}</td></tr>`).join('')}</tbody></table></div>
      <p class="hint">${num(turnTimes.length)} CCI responses to ${num(total.n)} scripts. ${pick(a,'','See slowest conversations →','',{sort:'time'})}</p></article>`;
  }
  root.innerHTML=heading(`Costs in Indian paise. ${benchmarkCost.caption}.`)+
    replaySummary('Combined cost and latency · '+num(rows.length)+' scripts per starting model')+
  `<section class="grid">${arms.map(costCard).join('')}</section>
    ${businessCosts()}
    <section class="panel prose"><h2>How these figures are calculated</h2>
    <p>${mode==='original'?'Only the original CCI calls count here.':'Each estimate starts with CCI and one Gemma review per script. It adds a DeepSeek review only when Gemma flags a problem, then the selected fallback only when both models flag it.'} A call is one model request. A script can include several messages and model calls.</p>
    <p>Each stage’s cost per chat is its total charge divided by all chats, including those that skipped the stage. We round only after calculating the averages. CSV exports use paise. Raw JSON preserves the original provider charges.</p>
    <p>Times are estimates formed by adding recorded durations for the selected stages, excluding customer think time. Each stage mean covers only scripts reaching that stage. Whole-script times include every CCI response. The replay experiment also counts the entire second conversation.</p>
    <p>For the research comparison both verifiers actually reviewed every transcript. Experimental fallback charges were ${costText(data.usage.repair.usd)} for ${data.usage.repair.n} repairs and ${costText(data.usage.fresh.usd)} for ${data.usage.fresh.n} unique replays. The same replay is attributed to each eligible model when estimating the combined cost of each configuration.</p></section>`;
}


const statusNames={fallback:'Fallback used',failedFallback:'Errors after fallback',errors:'All errors',correct:'All correct',initial:'Initial errors',fixed:'Fixed',regression:'New errors',unresolved:'Still wrong after fallback',retained:'Stayed correct after fallback',flagged:'Both flagged',gemma:'Gemma flagged',caught:'True alerts',false:'False alarms',missed:'Missed by review','wrong offer':'Wrong proposal',stuck:'Incomplete',pass:'Pass without clarification',recovered:'After clarification'};
function match(x,k){
  const filters={fallback:x.used,failedFallback:x.used&&!x.ok,errors:!x.ok,correct:x.ok,initial:!x.before,flagged:x.flag,gemma:x.g?.flag,caught:x.flag&&!x.before,false:x.flag&&x.before,missed:!x.flag&&!x.before};
  return !k || (Object.hasOwn(filters,k)?filters[k]:x.next.outcome===k||x.change===k);
}
function controls(name,label,options,selectedValue=query.get(name)){
  return `<select name="${name}" aria-label="${label}"><option value="">${label}</option>${Object.entries(options).map(([k,v])=>`<option value="${esc(k)}" ${selectedValue===k?'selected':''}>${esc(v)}</option>`).join('')}</select>`;
}
// The shop filter accepts individual shops and multi-shop categories from
// dashboard drill-downs. Keep a single selected value even for legacy links.
function shopFilter(){
  const options={};
  let selectedShop=query.get('shop');
  for(const [business,label] of Object.entries(categories)){
    const shops=new Set(rows.filter(c=>c.business===business).map(c=>c.shop));
    const group='business/'+business;
    if(shops.size>1)options[group]='All '+label.toLowerCase()+' shops';
    for(const shop of shops)options[shop]=data.shops[shop];
    if(!selectedShop&&business===query.get('business'))
      selectedShop=shops.size===1?[...shops][0]:group;
  }
  return controls('shop','All shops',options,selectedShop);
}
// Service labels from run_benchmark.SERVICES for this benchmark edition.
const serviceNames={"mens": "Men's Haircut", "womens": "Women's Haircut", "facial": "Classic Facial", "manicure": "Gel Manicure", "massage": "Head Massage"};
const classActions={enrolled:'Book',released:'Cancel',waitlisted:'Join waitlist',leftwaitlist:'Leave waitlist'};
const dayLabel=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',timeZone:'UTC'});
const when=(date,time)=>dayLabel.format(new Date(date))+' · '+time;
function selectionText([kind,person,...values]){
  const [a,b,c,d,e]=values;
  const forWhom=person&&person!=='self'?' · '+person:'';
  let text;
  if(kind==='list')text=`${b} × ${a}`;
  else if(kind==='cart')text=`${b} × ${c} · size ${a}`;
  else if(kind==='booked')text=`${serviceNames[a]||a} · ${when(b,c)}`;
  else if(kind==='movedclass')text=`Move ${e} · ${when(a,b)} → ${when(c,d)}`;
  else if(Object.hasOwn(classActions,kind))text=`${classActions[kind]} ${c} · ${when(a,b)}`;
  else text=[kind,...values].join(' · ');
  return text+forWhom;
}
function selectionSummary(items,empty){
  return items.length?items.map(selectionText).join(' / '):empty;
}
function selectionLines(items,empty){
  return items.length?items.map(t=>'<span>'+esc(selectionText(t))+'</span>').join(''):'<span class="muted">'+esc(empty)+'</span>';
}
function differs(expected,actual){
  const key=items=>items.map(t=>JSON.stringify(t)).sort();
  return JSON.stringify(key(expected))!==JSON.stringify(key(actual));
}
// Each customer message starts one turn. Replay logs also have boundary
// markers, which are not exchanges. A repair adds no new customer turn.
function turnCount(x){
  return x.used&&mode==='fresh'?count(x.next.dialogue,t=>'customer' in t):x.r.turns.length;
}
function turnCell(c){
  const counts=columns().map(a=>turnCount(listResult(c,a)));
  return counts.every(n=>n===counts[0])?String(counts[0]):
    arms.map((a,i)=>`<span>${names[a]} <b>${counts[i]}</b></span>`).join('');
}
const pageSize=25;
const newSeed=()=>1+Math.floor(Math.random()*2147483646);
const defaultSeed=newSeed();
// Shuffle the two groups, then give each page its share of the filtered
// population. Round cumulative counts so leftovers reach the last page.
// A seed in the link keeps pagination, detail navigation and CSV in sync.
function mixDifficulty(items,seed){
  let state=seed;
  function shuffle(group){
    for(let i=group.length-1;i>0;i--){
      state=state*16807%2147483647;
      const j=Math.floor(state/2147483647*(i+1));
      [group[i],group[j]]=[group[j],group[i]];
    }
    return group;
  }
  const harder=[],simple=[],mixed=[];
  for(const c of items)(c.tags.includes('harder')?harder:simple).push(c);
  shuffle(harder);
  shuffle(simple);
  let used=0;
  for(let start=0;start<items.length;start+=pageSize){
    const end=Math.min(start+pageSize,items.length);
    const n=Math.round(end*harder.length/items.length);
    const batch=harder.slice(used,n).concat(simple.slice(start-used,end-n));
    mixed.push(...shuffle(batch));
    used=n;
  }
  return mixed;
}
const costOrders=Object.fromEntries(Object.entries(columnNames).flatMap(([a,name])=>[
  ['cost-'+a+'-desc',{arm:a,direction:-1,label:name+' cost · high first'}],
  ['cost-'+a+'-asc',{arm:a,direction:1,label:name+' cost · low first'}]
]));
function sortOptions(){
  const costs=Object.entries(costOrders).filter(([,o])=>columns().includes(o.arm));
  return {id:'Sort by ID',...Object.fromEntries(costs.map(([k,o])=>[k,o.label])),time:'Longest duration',turns:'Most turns'};
}
function costHeader(a){
  const key=query.get('sort');
  const desc=key==='cost-'+a+'-desc',asc=key==='cost-'+a+'-asc';
  const next='cost-'+a+(desc?'-asc':'-desc');
  const order=desc?'descending':asc?'ascending':'none';
  return `<th scope="col" aria-sort="${order}"><button type="button" data-sort="${next}" aria-label="Sort by ${columnNames[a]} cost, ${desc?'lowest':'highest'} first">${columnNames[a]} <span>Cost ${desc?'↓':asc?'↑':'↕'}</span></button></th>`;
}
function getSubset(){
  const q=(query.get('q')||'').trim().toLowerCase();
  const k=query.get('model'), sub=columns().includes(k)?[k]:columns();
  const status=query.get('status'), pair=query.get('pair'), sort=query.get('sort');
  const filtered=rows.filter(c=>{
    if(replayOnly()&&!c.replay)return false;
    if(query.get('business')&&query.get('business')!==c.business)return false;
    if(query.get('shop')&&query.get('shop')!==c.shop)return false;
    if(!matchesComparison(c,pair))return false;
    if(query.get('type')&&!c.types.includes(query.get('type')))return false;
    if(query.get('tag')&&!c.tags.includes(query.get('tag')))return false;
    return sub.some(a=>{
      const x=listResult(c,a);
      if(!match(x,status))return false;
      if(query.get('action') && x.next.action!==query.get('action'))return false;
      if(!q)return true;
      return [c.id,c.business,data.shops[c.shop],c.tags,c.targets,selectionSummary(c.targets,''),selectionSummary(x.next.offers,''),...(x.r?.turns||[]).flatMap(t=>[t.customer,t.business,...t.products]),x.r?.why,x.next.why,x.next.reply,...(x.next.dialogue||[]).flatMap(t=>[t.customer,t.business]),...(x.g?.issues||[]),...(x.d?.issues||[]),...(x.next.tools||[]).map(t=>t.tool)].join(' ').toLowerCase().includes(q);
    });
  });
  if(!sort)return mixDifficulty(filtered,Number(query.get('mix'))||defaultSeed);
  const cost=Object.hasOwn(costOrders,sort)?costOrders[sort]:null;
  const byId=(a,b)=>a.id.localeCompare(b.id);
  if(cost)return filtered.sort((a,b)=>cost.direction*(listResult(a,cost.arm).usd-listResult(b,cost.arm).usd)||byId(a,b));
  if(sort==='turns'||sort==='time'){
    const value=c=>Math.max(...sub.map(a=>sort==='turns'?turnCount(listResult(c,a)):listResult(c,a).time));
    return filtered.sort((a,b)=>value(b)-value(a)||byId(a,b));
  }
  return filtered.sort(byId);
}
const pageIndex=()=>Math.min(Math.max(1,parseInt(query.get('page'),10)||1),Math.max(1,Math.ceil(selected.length/pageSize)));
function caseURL(c,i){
  return queryURL('case/'+c.id,{...allParams(),page:1+Math.floor(i/pageSize)});
}
function exportCSV(){
  const fields=['ID','Business','Shop','Conversation types','Model','Method','Turns','Customer request','Final proposal','Initial grade','Gemma alert','DeepSeek alert','Both flagged','Fallback used','Fallback model','Fallback action','Fallback calls','Fallback tool calls','Fallback paise','Fallback seconds','Change','Final grade','Reasons','Estimated paise','Estimated seconds','Opening message (prices in paise)','Details'];
  const cells=[replayOnly()?['ID','Business','Shop','Model','Turns','Customer request','Final proposal','Grade','Reasons','Calls','Tools','Cost in paise','Seconds','Opening message (prices in paise)','Details']:fields];
  if(replayOnly()){
    for(const c of selected){
      const r=c.replay;
      cells.push([c.id,c.business,data.shops[c.shop],data.fallback,turnCell(c),selectionSummary(c.targets,'No transaction expected'),
        selectionSummary(r.offers,'No proposal'),r.outcome,r.why.join(' · '),r.calls,r.tools.length,benchmarkCost.toPaise(r.cost).toFixed(6),
        r.seconds.toFixed(3),benchmarkCost.preview(opening(c)),location.origin+location.pathname+queryURL('case/'+c.id,{scope:'replays'})]);
    }
  }else for(const c of selected)for(const a of arms){
    const x=c.pair[a];
    cells.push([c.id,c.business,data.shops[c.shop],c.types.map(key=>typeNames[key]).join(' / '),names[a],methods[mode],turnCount(x),selectionSummary(c.targets,'No transaction expected'),selectionSummary(x.next.offers,'No proposal'),x.r.outcome,x.g.flag,x.d.flag,x.flag,x.used,x.used?data.fallback:'',x.used?(x.next.action||mode):'',x.used?x.next.calls:0,x.used?x.next.tools.length:0,x.used?benchmarkCost.toPaise(x.next.cost).toFixed(6):0,x.used?x.next.seconds.toFixed(3):0,mode==='original'?'Baseline':changeLabels[x.change],x.next.outcome,x.next.why.join(' · '),benchmarkCost.toPaise(x.usd).toFixed(6),x.time.toFixed(3),benchmarkCost.preview(x.r.turns[0].customer),location.origin+location.pathname+queryURL('case/'+c.id)]);
  }
  const quote=v=>'"'+String(v).replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"';
  save(replayOnly()?'deepseek-replays.csv':'cci-'+mode+'.csv',cells.map(r=>r.map(quote).join(',')).join('\r\n'),'text/csv;charset=utf-8');
}
function save(name,body,type){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([body],{type}));a.download=name;a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
function caseGrid(){
  selected=getSubset();
  const n=selected.length, index=pageIndex(), start=(index-1)*pageSize;
  const reset=listURL('','',replayOnly()?{scope:'replays'}:{});
  const comparison=query.get('pair');
  const total=Object.hasOwn(pairFilters,comparison)?comparisonCount(comparison):0;
  const allMatches=total>n?anchor(listURL('','',{pair:comparison,sort:query.get('sort'),mix:query.get('mix')}),
    'Show all '+num(total)+' '+(comparison==='disagree'?'disagreements':'matches')+' →'):'';
  const comparisonNote=comparison==='disagree'?
    `<div class="comparisonNote">Only Jev correct · ${count(selected,c=>c.same==='jevGood')} &nbsp; · &nbsp; Only Liquid correct · ${count(selected,c=>c.same==='liquidGood')} ${allMatches}</div>`:allMatches;
  const pagination=`<div class="pages"><span>${n?num(start+1)+'–'+num(Math.min(n,start+pageSize))+' of '+num(n):'No results'}</span>
    <div class="inline">${[[-1,'← Previous'],[1,'Next →']].map(([dir,nm])=>index+dir>=1&&index+dir<=Math.ceil(n/pageSize)?anchor(queryURL('cases',{...allParams(),page:index+dir}),nm,'btn'):`<button class="btn" disabled>${nm}</button>`).join('')}</div></div>`;
  const resultCell=(c,a)=>{
    const x=listResult(c,a), v=x.next;
    let note=labels[v.outcome];
    if(!replayOnly()&&mode!=='original'){
      if(x.used)note=(mode==='fresh'?'Replay':'Repair')+' · '+changeLabels[x.change];
      else if(!x.ok)note='Missed by review';
    }
    const difference=differs(c.targets,v.offers)?
      `<div class="proposal">${v.offers.length?'Proposed '+esc(selectionSummary(v.offers,'')):'No proposal'}</div>`:'';
    return `<td data-label="${columnNames[a]}">${pill(note,x.ok?'good':'bad')}<small class="caseCost"><b>${costText(x.usd)}</b> · ${secs(x.time)}</small>${difference}</td>`;
  };
  document.querySelector('#results').innerHTML=`<div class="row filterrow"><b aria-live="polite">${num(n)} of ${num(listSize())} ${replayOnly()?'replays':'conversations'}</b>
    <div class="inline">${columns().map(a=>'<span class="err">'+columnNames[a]+' errors · '+count(selected,c=>!listResult(c,a).ok)+'</span>').join('')}<button class="btn" id="export" ${n?'':'disabled'}>Export CSV</button></div></div>
    ${n?comparisonNote:''}
    ${n?`<div class="scroll"><table class="cases"><thead><tr><th>ID / Shop</th><th>Opening preview</th><th>Customer request</th><th>Turns</th>${columns().map(costHeader).join('')}</tr></thead><tbody>${selected.slice(start,start+pageSize).map((c,i)=>{
      const link=caseURL(c,i+start);
      return `<tr data-url="${esc(link)}"><td>${anchor(link,c.id)}<small>${esc(data.shops[c.shop])}</small></td>
      <td>${anchor(link,benchmarkCost.preview(opening(c)),'snippet')}<small>${esc(c.tags.join(' · '))}</small></td>
      <td data-label="Customer request" class="requested">${selectionLines(c.targets,'No transaction expected')}</td>
      <td data-label="Turns" class="turnCount">${turnCell(c)}</td>
      ${columns().map(a=>resultCell(c,a)).join('')}</tr>`;
    }).join('')}</tbody></table></div>${pagination}`:`<div class="empty">No conversations match these filters. ${allMatches||anchor(reset,'Clear filters')}</div>`}`;
  document.querySelector('#export').onclick=exportCSV;
  const form=document.querySelector('#filters');
  for(const button of document.querySelectorAll('.cases [data-sort]')){
    button.onclick=()=>{
      form.elements.sort.value=button.dataset.sort;
      form.elements.sort.dispatchEvent(new Event('change',{bubbles:true}));
      document.querySelector('.cases [aria-sort]:not([aria-sort="none"]) button').focus({preventScroll:true});
    };
  }
  document.querySelector('#shuffle').hidden=Boolean(form.elements.sort.value)||n<2;
}
function conversations(){
  const tags=[...new Set(rows.flatMap(c=>c.tags))].sort();
  const only=replayOnly();
  const states=only?Object.fromEntries(['correct','errors',...Object.keys(labels)].map(k=>[k,statusNames[k]])):{...statusNames};
  if(mode==='original')for(const k of fallbackOnly)delete states[k];
  if(mode==='fresh'&&!only)Object.assign(states,{fallback:'DeepSeek replays',failedFallback:'Replay errors'});
  root.innerHTML=heading(only?'One row per script. Cost and latency cover DeepSeek V4 Pro with tools alone.':mode==='fresh'?'Each column starts with CCI. Replay rows use DeepSeek’s answer. Costs include both stages.':'Each turn starts with a customer message. Per-chat costs and preview prices are in Indian paise.')+
   `<section class="panel"><form id="filters">
    <div class="filters"><input type="search" name="q" aria-label="Search conversations" placeholder="Search IDs, messages, tools or errors" value="${esc(query.get('q'))}">
    ${only?'<input type="hidden" name="scope" value="replays">':controls('model','Either model',names)}${controls('status','All outcomes',states)}${only?'':controls('pair','All comparisons',pairFilters)}</div>
    <div class="filters">${shopFilter()}${controls('type','All types',typeNames)}${controls('tag','All tags',Object.fromEntries(tags.map(t=>[t,t])))}
    ${mode==='repair'?controls('action','All actions',fallbackActions):''}
    ${controls('sort','Mixed difficulty',sortOptions())}
    <button type="button" id="shuffle" class="quiet">Shuffle again</button>${anchor(listURL('','',only?{scope:'replays'}:{}),'Reset filters','quiet')}</div>
    </form><div id="results"></div></section>
    <p class="hint">${only?'Open a replay for the full conversation, tool calls and model responses.':`Requests show the benchmark’s final goal. Each model’s proposal is shown when it differs. Separate turn counts appear when the two conversations differ in length. ${mode==='fresh'?'For replayed chats, turns count the replay. ':''}Prices in previews are converted to paise. Open a conversation for the original wording.`}</p>`;
  const form=document.querySelector('#filters');
  form.onsubmit=e=>e.preventDefault();
  form.elements.sort.setAttribute('aria-label','Sort conversations');
  // Native dropdowns commit a change, while text search updates on each input.
  form.onchange=e=>{if(e.target.tagName==='SELECT')applyFilters()};
  form.oninput=e=>{if(e.target.type==='search')applyFilters()};
  document.querySelector('#shuffle').onclick=()=>{
    query.set('mix',newSeed());
    applyFilters();
  };
  function applyFilters(){
    const filters=Object.fromEntries(new FormData(form));
    filters.mix=query.get('mix')||defaultSeed;
    if(filters.shop.startsWith('business/')){
      filters.business=filters.shop.slice('business/'.length);
      delete filters.shop;
    }
    history.replaceState(null,'',queryURL('cases',filters));
    query=new URLSearchParams(location.hash.split('?')[1]);
    document.querySelector('.tabs').innerHTML=methodTabs();
    caseGrid();
  }
  caseGrid();
}
function reasonText(why){
  const map={'not done: ':'Missing proposal · ','not offered: ':'Missing proposal · ','says: ':'Required answer missing · ','never: ':'Unexpected wording · ','unexpected selection: ':'Unexpected selection · ','offered ':'Unexpected proposal · '};
  for(const [prefix,text] of Object.entries(map))if(why.startsWith(prefix))return text+why.slice(prefix.length);
  return why;
}
function lists(terms,otherwise){
  return terms.length?terms.map(t=>`<div class="lineitem">${esc(selectionText(t))}</div>`).join(''):`<div class="lineitem">${otherwise}</div>`;
}
function reviewTable(x,a){
  const mark=b=>pill(b?'Yes':'No',b?'warn':'neutral');
  return `<details class="details"><summary>Verifier decisions · ${x.flag?'Both flagged':x.g.flag?'Gemma only':x.d.flag?'DeepSeek only':'Neither flagged'}</summary>
  <table><thead><tr><th>Issue</th><th>Gemma</th><th>DeepSeek</th></tr></thead><tbody>
   ${Object.keys(checks).map(k=>`<tr><td title="${esc(data.questions[k].instructions)}">${checks[k]}</td>${[x.g,x.d].map(v=>`<td>${mark(k==='overall'?v.overall:v.issues.includes(k))}</td>`).join('')}</tr>`).join('')}</tbody></table>
  <p class="hint">The first five checks determine each flag. ${!x.g.flag?'DeepSeek’s recorded verdict is shown for comparison. In sequential review this call is skipped.':''}</p>
  ${traceBlock(a,'reviews','Verifier requests and replies')}</details>`;
}
function traceBlock(a,part,text){
  return `<details class="trace" data-arm="${a}" data-part="${part}"><summary>${esc(text)}</summary><div></div></details>`;
}
function billing(x){
  const stageNames=['CCI','Gemma','DeepSeek review',stageLabel()];
  return `<details class="details"><summary>${costText(x.usd)} · ${secs(x.time)} · ${sum(x.stages.map(s=>s.calls??1))} model calls</summary>
    <table><thead><tr><th>Stage</th><th>Calls</th><th>Cost</th><th>Time</th></tr></thead><tbody>${x.stages.map((s,i)=>`<tr><td>${stageNames[i]}</td><td>${s.calls??1}</td><td>${costText(s.cost)}</td><td>${secs(s.seconds)}</td></tr>`).join('')}</tbody></table><p class="hint">Estimated from logged usage and elapsed time per stage.</p></details>`;
}
// A replay starts again from the first customer message. A repair can only
// add a final response to the existing exchange, without another customer turn.
function replayTurns(dialogue){
  return dialogue.flatMap((t,i,all)=>'customer' in t?
    [{...t,new:i>0&&!!all[i-1].conversation}]:[]);
}
function message(role,text,products=[]){
  const shown=role==='Customer'?text:replyText(text);
  const original=shown!==text?` data-original="${esc(text)}"`:'';
  return `<div class="utterance"><b>${esc(role)}</b><div><span class="words"${original}>${esc(shown)}</span>${products.map(p=>`<div class="productLine">${esc(p)}</div>`).join('')}</div></div>`;
}
function transcript(turns,speaker){
  return turns.map((t,i)=>`${t.new?'<div class="conversationBreak">New conversation</div>':''}
    <div class="exchange">
      ${message('Customer',t.customer)}
      ${message(speaker,t.business,t.products||t.displayed_products)}
      ${t.link||t.review_link_issued?'<small class="issued">Review link issued</small>':''}
    </div>`).join('');
}
function conversationPanel(c,a){
  const x=c.pair[a], replay=x.used&&mode==='fresh';
  const turns=replay?replayTurns(x.next.dialogue):x.r.turns;
  const supplement=x.used&&mode==='repair'?x.next.reply:'';
  const count=turns.length+' '+(turns.length===1?'turn':'turns');
  const source=replay?'DeepSeek V4 Pro + tools':longNames[a]+' · CCI';
  const attribution=arms.filter(k=>c.pair[k].used).map(k=>names[k]).join(' and ');
  return `<article class="panel transcript ${replay?'deepseek':a}">
    <div class="row"><span class="model"><i></i>${source}</span><small>${count}</small></div>
    ${replay?`<p class="replaySource">${replayOnly()?'Independent replay':'Replaces the CCI result for '+attribution} · ${costText(x.next.cost)} · ${secs(x.next.seconds)}</p>`:''}
    ${transcript(turns,replay?'DeepSeek':'CCI')}
    ${supplement?`<div class="supplement">${message('DeepSeek',supplement)}${x.next.action==='review'?'<small class="issued">Review link issued</small>':''}</div>`:''}
  </article>`;
}
function stepDiagnostics(r,a){
  return r.turns.map((t,i)=>{
    const notes=r.errors.filter(z=>z.step===i+1);
    return `<div class="turn ${notes.length?'problem':''}" id="${a}-${i+1}">
     <div class="row"><span class="caption">Step ${i+1}${t.new?' · New conversation':''}${t.clarification?' · Clarification':''}</span>
     ${t.link?pill('Review link issued','good'):t.preview?pill('Preview'):''}</div>
     <div class="stepText">${esc(t.customer)}</div>
     ${notes.map(z=>`<div class="tip bad">${esc(reasonText(z.reason))}</div>`).join('')}
     ${t.calls?traceBlock(a,'turns-'+i,t.calls+' model calls · '+costText(t.cost)+' · '+secs(t.seconds)):''}
     </div>`;
  }).join('');
}
function tools(next,a){
  return `<details class="details"><summary>Tool calls and results · ${next.tools.length}</summary>${next.tools.map((t,i)=>`<details class="trace"><summary>${i+1}. ${esc(t.tool)}${t.result?.error?' · Error':''}</summary><b>Arguments</b>${pretty(t.arguments)}<b>Result</b>${pretty(t.result)}</details>`).join('')||'<small>No business tools called.</small>'}</details>
   ${traceBlock(a,mode,'DeepSeek requests and replies · '+next.calls+' calls')}`;
}
function detailPanel(c,a){
  const x=c.pair[a],r=x.r,v=x.next;
  const original=stepDiagnostics(r,a);
  const used=x.used;
  const assessment=mode==='original'?'CCI only':used?changeLabels[x.change]:!x.ok?'Missed by review':'No fallback';
  const reasons=v.why.map((why,i)=>{
    const step=!used?r.errors[i]?.step:null;
    const where=step?'Step '+step:used?stageLabel():'Final check';
    return `<div class="tip bad space"><b>${where}</b><br>${esc(reasonText(why))}</div>`;
  }).join('');
  return `<article class="panel ${a}">
    <div class="row">${title(a," · CCI")}${pill(assessment,x.ok?'good':'bad')}</div>
    <div class="sub">${used?'CCI · '+labels[r.outcome]+' &nbsp; → &nbsp; '+stageLabel()+' · ':''}<b>${labels[v.outcome]}</b></div>
    ${reasons}
    <div class="space caption">${used?'Final proposal':'CCI proposal'}</div>${lists(v.offers,'No selection on offer')}
    ${used?`<details class="details"><summary>Original proposal and grade</summary>${lists(r.offers,'No selection on offer')}${r.errors.map(er=>`<p class="hint">${er.step?'Step '+er.step:'Final check'} · ${esc(reasonText(er.reason))}</p>`).join('')}</details>`:''}
    ${reviewTable(x,a)}${billing(x)}
    ${used&&mode==='repair'?`<div class="details"><div class="row"><h3>Fallback · DeepSeek V4 Pro</h3>${pill(fallbackActions[v.action]||v.action)}</div><p class="hint">${v.calls} model calls · ${v.tools.length} tool calls · ${costText(v.cost)} · ${secs(v.seconds)}</p>${v.reply?'':'<p class="hint">No additional message was sent.</p>'}${tools(v,a)}</div>`:''}
    ${used&&mode==='fresh'?`<h3 class="space">Fallback · DeepSeek replay</h3><p class="hint">${v.calls} model calls · ${v.tools.length} tool calls · ${costText(v.cost)} · ${secs(v.seconds)}</p>${tools(v,a)}<details class="details"><summary>Original CCI conversation</summary>${transcript(r.turns,'CCI')}${original}</details>`:
    `<h3 class="space">CCI conversation · step details</h3>${original}`}
    ${r.errors.filter(x=>!x.step).map(er=>`<div class="tip bad"><b>End of conversation</b><br>${esc(reasonText(er.reason))}</div>`).join('')}
  </article>`;
}


function renderTrace(log,part){
  if(part==='reviews')return data.reviewers.map(key=>`<details class="trace"><summary>${reviewers[key]}</summary>${pretty(log.reviews[key])}</details>`).join('');
  if(part.startsWith('turns-')){
    const turn=log.turns[Number(part.split('-')[1])];
    return turn.calls.map((c,i)=>{
      const fields=Object.entries(c.output).filter(([,v])=>v.type==='choice');
      const choices=fields.map(([k,v])=>{
        const score=v.probabilities[v.choice];
        const adj=c.adjusted_output?.[k]?.probabilities?.[v.choice];
        return `<div class="lineitem"><b>${esc(k)}</b> · ${esc(v.choice)} <small>${pct(score,1)}${adj!==undefined?' → '+pct(adj,1)+' calibrated':''}</small></div>`;
      }).join('');
      return `<details class="trace"><summary>${i+1}. ${esc(c.kind)} · ${costText(c.cost)}</summary>${choices}<p class="hint">${esc(c.served_model)} · ${num(c.total_tokens)} tokens</p><details><summary>Request</summary>${pretty(c.sent_input)}</details><details><summary>Response</summary>${pretty(c.output)}</details>${c.adjusted_output?`<details><summary>Calibrated scores</summary>${pretty(c.adjusted_output)}</details>`:''}</details>`;
    }).join('')+(turn.storefront.length?`<details class="trace"><summary>Storefront requests</summary>${pretty(turn.storefront)}</details>`:'');
  }
  return log[part].map((m,i)=>`<details class="trace"><summary>Call ${i+1} · ${secs(m.ms/1000)} · ${costText(m.usage.cost)}</summary><b>Request</b>${pretty(m.request)}<b>Reply</b>${pretty(m.response)}<b>Recorded usage</b>${pretty({...m.usage,cost:costText(m.usage.cost)})}</details>`).join('');
}
async function fetchJSON(url){
  const res=await fetch(url);
  if(!res.ok)throw Error('HTTP '+res.status);
  return res.json();
}
function replayDetail(c,a){
  const v=c.replay;
  return `<section class="panel deepseek">
    <div class="row"><h2>DeepSeek V4 Pro + tools</h2>${pill(labels[v.outcome],yes(v)?'good':'bad')}</div>
    ${v.why.map(why=>`<div class="tip bad">${esc(reasonText(why))}</div>`).join('')}
    <div class="space caption">Final proposal</div>${lists(v.offers,'No selection on offer')}
    <p class="hint">${v.calls} model calls · ${v.tools.length} tool calls · ${costText(v.cost)} · ${secs(v.seconds)}</p>
    ${tools(v,a)}</section>`;
}
function comparisonDetail(c,shared){
  const note=shared?'Both runs use the same DeepSeek replay.':'Only the flagged run uses the DeepSeek replay.';
  const heading=mode==='fresh'&&c.replay?`<div class="combined"><h2>Impact on each CCI run</h2>
    <p class="hint">${note} Costs below include CCI, verification and any replay.</p></div>`:'';
  return heading+`<section class="grid compare">${arms.map(a=>detailPanel(c,a)).join('')}</section>`;
}
function caseDetail(){
  const id=current.slice('case/'.length);
  const c=rows.find(x=>x.id===id);
  if(!c||(replayOnly()&&!c.replay)){
    root.innerHTML=`<p class="empty">This script was not found. ${anchor(listURL(),'Browse conversations')}</p>`;
    return;
  }
  selected=getSubset();
  const pos=selected.indexOf(c);
  const back=queryURL('cases',{...allParams(),page:pos<0?'':1+Math.floor(pos/pageSize)});
  document.title=c.id+' · CCI conversations';
  const notes=[];
  for(const [n,options] of c.checks.says||[])notes.push((n?'Reply '+n:'Last reply')+' should include '+options.join(' or '));
  for(const [n,options] of c.checks.never||[])notes.push((n?'Reply '+n:'Last reply')+' should omit '+options.join(' and '));
  for(const [person,text] of c.checks.facts||[])notes.push('Remember for '+person+' · '+text);
  const nav=`<div class="pager">${anchor(back,replayOnly()?'← Replays':'← Conversations')}<div class="inline">
    ${pos>=0?num(pos+1)+' of '+num(selected.length):'Outside current filters'}
    ${pos>0?anchor(caseURL(selected[pos-1],pos-1),'Previous','btn'):''}
    ${pos>=0&&pos+1<selected.length?anchor(caseURL(selected[pos+1],pos+1),'Next','btn'):''}</div></div>`;
  const tabs=methodTabs();
  // When both runs triggered the same replay, show its dialogue only once.
  const shared=mode==='fresh'&&arms.every(a=>c.pair[a].used);
  const panels=replayOnly()?[arms.find(a=>c.pair[a].used)]:shared?arms.slice(0,1):arms;
  root.innerHTML=nav+`<div class="head"><div><div class="kicker">${esc(data.shops[c.shop])} · ${esc(c.tags.join(' · '))}</div>
    <h1>${esc(c.id)}</h1></div><div class="tabs">${tabs}</div></div>
    <section class="grid transcripts" aria-label="Full conversation">${panels.map(a=>conversationPanel(c,a)).join('')}</section>
    <section class="panel"><div class="row"><h2>Benchmark expectations</h2><button class="btn" id="savecase">Download case JSON</button></div>
    ${lists(c.targets,'No transaction expected') }${notes.length?`<ul class="checklist">${notes.map(n=>'<li>'+esc(n)+'</li>').join('')}</ul>`:''}
    <p class="hint">Business date · ${esc(c.today)}. Steps mark where a failed check is visible. A final check covers the whole dialogue.</p></section>
    ${replayOnly()?replayDetail(c,panels[0]):comparisonDetail(c,shared)}
    <div class="space">${nav}</div>`;
  const shortened=root.querySelectorAll('.words[data-original]');
  if(shortened.length){
    const notice=document.createElement('div');
    notice.className='notice row';
    notice.innerHTML='<span>Personal meal list only · Repeated demo notice hidden</span><button type="button" class="quiet" aria-pressed="false">Show original wording</button>';
    const toggle=notice.querySelector('button');
    toggle.onclick=()=>{
      const original=toggle.getAttribute('aria-pressed')==='false';
      for(const el of shortened)el.textContent=original?el.dataset.original:replyText(el.dataset.original);
      toggle.setAttribute('aria-pressed',String(original));
      toggle.textContent=original?'Hide repeated notice':'Show original wording';
      notice.firstChild.textContent=original?'Original transcript':'Personal meal list only · Repeated demo notice hidden';
    };
    root.querySelector('.transcripts').before(notice);
  }
  let lazy;
  function trace(){
    if(!lazy)lazy=fetchJSON(c.trace).then(chunk=>chunk[c.id]).catch(error=>{lazy=null;throw error});
    return lazy;
  }
  document.querySelectorAll('[data-part]').forEach(el=>{
    el.ontoggle=async()=>{
      if(!el.open||el.dataset.loaded)return;
      const holder=el.querySelector('div');
      holder.textContent='Reading model calls…';
      try{
        const d=await trace();holder.innerHTML=renderTrace(d[el.dataset.arm],el.dataset.part);el.dataset.loaded='yes';
      }catch{holder.textContent='Could not load the trace. Close and reopen to retry.'}
    };
  });
  document.querySelector('#savecase').onclick=async e=>{
    const btn=e.currentTarget;
    try{
      const log=await trace();
      const {pair,same,replay,types,...record}=c;
      save('cci-'+c.id+'.json',JSON.stringify({...record,details:log},null,2),'application/json');
    }catch{btn.textContent='Retry download'}
  };
}
function method(){
  root.innerHTML=heading('One set of scripts, two independent CCI runs and two fallback experiments.')+
  `<section class="panel prose"><h2>What was measured</h2>
    <p>Each CCI configuration ran the same 1,000 revised holdout scripts. The older development benchmark is excluded. Jev 1.14 and Liquid D1.3 Ultra made the decisions. Liquid’s choice probabilities were raised to the power ${data.power} and normalized, using a setting selected on the older benchmark.</p>
    <p>The automated checks compare proposed terms with the requested items, people, quantities and times, along with specified answers and memory checks. A proposed action stops at the review link. No order, payment or booking was submitted. Storefront reads used the live shops. The salon and yoga providers were simulated, and MTR used the published menu.</p>
    <p>Some judgments depend on particular words or normalized names. For example, two descriptions of the same person may receive different grades. The counts show benchmark grades, with no manual corrections.</p></section>
  <section class="grid"><article class="panel prose"><h2>When a conversation is flagged</h2>
    <p>Gemma 4 31B and DeepSeek V4 Pro independently reviewed the visible conversation. Each flags it when any of these checks returns yes.</p>
    <ol>${Object.entries(data.questions).filter(([k])=>k!=='overall').map(([,q])=>'<li>'+esc(q.instructions)+'</li>').join('')}</ol>
    <p>A fallback is triggered only when both models raise an alert. They can disagree about the issue. The separate overall judgment does not determine the flag.</p></article>
    <article class="panel prose"><h2>Three views of the same benchmark</h2>
    <h3>CCI only</h3><p>Original results. All verifier results are available for inspection, but the baseline includes only CCI cost and time.</p>
    <h3>CCI + repair</h3><p>DeepSeek V4 Pro receives the transcript and business tools for one final response. It can keep the proposal, answer a question, withdraw it or send revised terms. There is no new customer input. The model sees neither grades nor verifier explanations.</p>
    <h3>CCI + replay</h3><p>DeepSeek V4 Pro uses the business tools from the first customer message. The simulated customer may respond. Jev and Liquid play no part in the replay. The independent score covers only the ${data.usage.fresh.n} distinct scripts selected by verification, so it does not measure performance on the full holdout.</p>
    <p>Each combined score covers all ${num(rows.length)} scripts. It replaces every flagged result with the corresponding replay, even when that replay does worse. A script flagged in both runs uses the same replay in both scores.</p>
    <p>Unflagged results stay unchanged. DeepSeek is both a verifier and the fallback model, so its judgments can be correlated. No method selects the better of two answers after scoring.</p></article></section>
  <section class="panel prose"><h2>Conversation types</h2>
    <p>Both models are scored on the same scripts in each row. A script counts once in each applicable row. A follow-up call to change a booking, for example, counts under both follow-up calls and changes.</p>
    <p>A <b>simple order</b> covers one product or dish for one recipient. Several copies of the same item still count as one selection. A <b>simple booking</b> covers one appointment or class enrollment. Both groups use the benchmark’s simple tag.</p>
    <p><b>Multiple items or visits</b> means two or more selections for a single recipient. <b>Multiple people</b> means the final request names at least two distinct recipients. A booking made solely for someone else has one recipient.</p>
    <p>The other rows use the benchmark’s scenario tags. Class cancellations and moves also count as changes, and waitlist requests count under availability. The selected scoring method changes the grades, never the grouping.</p>
  </section>
  <section class="panel prose"><h2>Reading the counts</h2>
    <p><b>Correct</b> includes a direct pass or success after clarification. <b>Wrong proposal</b> means a different selection was offered. <b>Incomplete</b> means a required proposal, answer or other check was missing.</p>
    <p><b>False alarms</b> are originally correct results flagged by both verifiers. <b>Fixed</b> counts incorrect results that became correct. <b>New errors</b> count correct results that became incorrect.</p>
    <p><b>Missed by review</b> counts failures that did not receive both alerts. <b>Still wrong</b> counts flagged failures that stayed incorrect. Add these to new errors for the total remaining.</p>
    <p><a href="./web/holdout-20261227-full.json.gz" download>Download all conversations and model traces (.json.gz)</a></p><p>The header JSON contains all paired conversations, outcomes, verifier decisions, tool arguments, tool results and costs. Each case download also includes its model inputs and outputs. Session credentials and approval URLs are excluded.</p>
    <p>${anchor(queryURL('cases'),'Browse all conversations →')}</p></section>`;
}
function route(){
  const [path,params]=location.hash.slice(1).split('?');
  current=path||'overview';
  page=current.startsWith('case/')?'cases':current;
  query=new URLSearchParams(params);
  mode=Object.hasOwn(methods,query.get('mode'))?query.get('mode'):'repair';
  if(page==='fallback'&&mode==='original'){
    mode='repair';
    query.delete('mode');
  }
  if(mode==='original'&&fallbackOnly.includes(query.get('status')))query.delete('status');
  if(mode!=='repair')query.delete('action');
  if(!replayOnly())query.delete('scope');
  else for(const param of ['model','pair'])query.delete(param);
  if(page==='cases'){
    // Existing cost links from the comparison tables select a specific model.
    if(query.get('sort')==='cost')query.set('sort','cost-'+(query.get('model')||arms[0])+'-desc');
    if(!Object.hasOwn(sortOptions(),query.get('sort')))query.delete('sort');
    const seed=Number(query.get('mix'));
    if(!Number.isInteger(seed)||seed<1||seed>=2147483647)query.set('mix',defaultSeed);
  }
  if(current!=='overview'&&queryURL(current,allParams())!==location.hash)
    history.replaceState(null,'',queryURL(current,allParams()));
  for(const a of document.querySelectorAll('nav a')){
    const id=a.getAttribute('href').slice(1).split('?')[0];
    a.href=queryURL(id,id==='fallback'&&mode==='original'?{mode:'repair'}:{});
    if(id===page)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
  }
  rows=makeRows();document.title=(replayOnly()?'DeepSeek replays':pages[page])+' · CCI';
  if(current.startsWith('case/'))caseDetail();
  else ({overview,fallback,cases:conversations,cost:costs,method})[page]();
  root.querySelectorAll('[data-width]').forEach(el=>el.style.width=Number(el.dataset.width)+'%');
  window.scrollTo(0,0);
}
function legacy(){
  const path=location.hash.slice(1).split(/[/?]/)[0];
  if(!path||Object.hasOwn(pages,path)||path==='case')return false;
  location.replace('#overview');
  return true;
}
async function start(){
  if(legacy())return;
  data=await fetchJSON('./web/holdout-20261227.json');
  route();
  window.addEventListener('hashchange',()=>{if(!legacy())route()});
  root.addEventListener('click',e=>{
    const tr=e.target.closest('tr[data-url]');
    if(tr&&!e.target.closest('a')&&!window.getSelection().toString())location.hash=tr.dataset.url;
  });
}
start().catch(err=>{root.textContent='Could not load the holdout dashboard. '+err.message;console.error(err)});
