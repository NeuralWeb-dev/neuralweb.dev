'use strict';
const $=id=>document.getElementById(id);
const node=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
const link=(name,url)=>{const a=node('a',name);a.href=url;return a;};
function row(id,items){
 const tr=node('tr');
 for(const value of items){const td=node('td');td.append(value);tr.append(td);}
 $(id).append(tr);return tr;
}
const controls=['arm','mode','model','filter','first'];
let first='liquid-ultra';
const armNames={jev:'Jev',calibrated:'calibrated Liquid'};
const labels={coverage:'Omission',constraints:'Conflicting details',changes:'Ignored change',questions:'Unanswered question',progress:'Stalled progress'};
let data,models,meta;
const kind=v=>meta[v].kind==='outcome'?'Outcome':'Five checks';
const pretty=v=>meta[v].name+' · '+kind(v);
const url=(v,filter,mode=$('mode').value)=>'#'+[$('arm').value,mode,v,filter,first].join('/');
function tables(){
 const [a,m,v]=controls.map(k=>$(k).value);
 const source=data.summary[a][first],stats=source.comparisons,baseline=stats[first].alone;
 const firstName=pretty(first);
 $('lead').textContent=m==='alone'?'Each verifier reviews both sets of conversations independently.':m==='both'?'A conversation is flagged when '+firstName+' and the second reviewer both find an error.':'A flag from '+firstName+' or the second reviewer is enough to mark a case for review.';
 $('compare').replaceChildren();
 const focus=[first,'standard-flash','outcome-flash','standard-pro','outcome-pro','gemma','outcome-gemma'];
 for(const key of new Set(focus)){
  if(!stats[key])continue;
  const cells=[meta[key].name+(key===first?' alone':''),kind(key)];
  for(const arm of Object.keys(armNames)){
   const counts=data.summary[arm][first].comparisons[key][m];
   for(const [sub,n] of [['caught',counts.caught],['fp',counts.false_positives]]){
    cells.push(link(String(n),'#'+[arm,m,key,sub,first].join('/')));
   }
  }
  const tr=row('compare',cells);
  if(key===v)tr.className='selected';
 }
 $('intro').textContent=({both:meta[first].name+' sends '+stats[v].second_reviews+' flagged cases to a second verifier. A flag stands when both models report an error. They may identify different issues.',either:'Both models review every conversation. A flag from either model counts once.',alone:'Each model reviews all 1,000 conversations on its own.'})[m];
 $('scores').replaceChildren();$('overlap').replaceChildren();
 const ordered=Object.keys(stats).filter(x=>x!==first).sort((x,y)=>stats[y][m].caught-stats[x][m].caught||stats[x][m].false_positives-stats[y][m].false_positives);
 for(const key of [first,...ordered]){
  const st=stats[key],counts=st[m],cost=m==='both'?st.cost_sequential:st.cost_standalone+(m==='either'&&key!==first?stats[first].cost_standalone:0);
  const tr=row('scores',[meta[key].name+(key===first?' alone':''),kind(key),link(counts.caught+' / '+source.failures,url(key,'caught')),link(counts.false_positives+' / '+source.passes,url(key,'fp')),(100*counts.precision).toFixed(1)+'%',benchmarkCost.display(cost/(source.passes+source.failures))+(st.unpriced?'*':'')]);
  if(key===v)tr.className='selected';
  if(key!==first){
   const expectedMiss=baseline.missed*st.alone.missed/source.failures;
   row('overlap',[pretty(key),link(String(st.both.false_positives),url(key,'fp','both')),st.pass_overlap.expected_if_independent.toFixed(1),link(String(st.either.missed),url(key,'sharedMiss')),expectedMiss.toFixed(1)]);
  }
 }
}
function details(r,d,v){
 if(d.children.length>1)return;
 const box=node('div',undefined,'grid report'),left=node('article'),right=node('article');
 box.append(left,right);
 left.append(node('h3','Visible transcript'),node('small',r.today+' · '+r.domain));
 for(const t of r.dialogue){
  if(t.conversation){left.append(node('b','New conversation'));continue;}
  const turn=node('div',undefined,'turn');
  for(const [role,content] of [['Customer',t.customer],['CCI',replyText(t.business)]]){
   const p=node('p');p.append(node('b',role+' · '),content);turn.append(p);
  }
  if(t.displayed_products)turn.append(node('small',t.displayed_products.join(' / ')));
  if(t.review_link_issued)turn.append(node('span','Review link issued','ok'));
  left.append(turn);
 }
 for(const key of new Set([first,v])){
  const b=node('div',undefined,'verdict'),s=r.reviews[key];
  b.append(node('h3',pretty(key)),node('span',s.flag?'Flag':'Clear',s.flag?'bad':'ok'));
  if(s.issues)b.append(node('p',s.issues.map(k=>labels[k]).join(', ')||'No issue flagged.'));
  else{
   b.append(node('strong',' '+s.verdict.replaceAll('_',' ')));
   for(const [heading,text] of [['Requested',s.requested],['Delivered',s.delivered]]){
    b.append(node('p',heading,'caption'),node('p',text));
   }
  }
  right.append(b);
 }
 right.append(node('strong','Benchmark · '+r.outcome));
 for(const why of r.evaluation.why)right.append(node('p',why,'hint'));
 right.append(node('p',''),link('Link to this case',url(v,'case')+'/'+r.id),' · ',link('Full conversation','../#case/'+r.id));
 d.append(box);
}
function list(pick=''){
 const [arm,mode,v,f]=controls.map(k=>$(k).value),query=$('search').value.trim().toLowerCase();
 const results=data.cases.filter(x=>{
  if(x.arm!==arm)return false;
  const a=x.reviews[first].flag,b=x.reviews[v].flag,fail=x.failure;
  const flag=mode==='both'?a&&b:mode==='either'?a||b:b;
  const tests={caught:flag&&fail,fp:flag&&!fail,sharedMiss:!a&&!b&&fail,new:!a&&b&&fail,removed:a&&!b&&!fail,lost:a&&!b&&fail,added:!a&&b&&!fail,all:true};
  if(!tests[f])return false;
  return !query||x.id.includes(query)||x.dialogue.some(t=>[t.customer,t.business,...(t.displayed_products||[])].some(s=>s&&s.toLowerCase().includes(query)));
 });
 $('heading').textContent=results.length.toLocaleString()+' conversation'+(results.length===1?'':'s');
 $('hint').textContent='CCI with '+armNames[arm]+' · '+pretty(first)+' and '+pretty(v)+' · '+(['caught','fp'].includes(f)?$('mode').selectedOptions[0].text:'Paired flags')+'. Expand a row for details.';
 const fragment=document.createDocumentFragment();
 for(const x of results){
  const d=node('details'),s=node('summary');d.id=x.id;
  const opener=x.dialogue.find(t=>t.customer)?.customer||x.id;
  const a=x.reviews[first].flag,b=x.reviews[v].flag;
  const tag=v===first?(a?'flagged':'clear'):(a?(b?'both flagged':'first only'):(b?'second only':'both clear'));
  s.append(node('b',x.id),node('div',opener.length>105?opener.slice(0,104)+'…':opener),node('span',x.outcome+' · '+tag,x.failure?'bad':'ok'));
  d.append(s);d.addEventListener('toggle',()=>{if(d.open)details(x,d,v);});
  if(x.id===pick){details(x,d,v);d.open=true;}
  fragment.append(d);
 }
 $('cases').replaceChildren(fragment);
 if(pick)$(pick)?.scrollIntoView();
}
function choices(v){
 first=$('first').value;
 $('model').replaceChildren();
 const eligible=Object.keys(data.summary[$('arm').value][first].comparisons);
 for(const k of eligible)$('model').append(new Option(pretty(k),k));
 $('model').value=eligible.includes(v)?v:eligible.find(k=>k!==first);
}
function route(){
 if(location.hash==='#weights'&&$('scores').childElementCount){$('weights').scrollIntoView();return;}
 const args=location.hash.slice(1).split('/'),fallback=['jev','both','standard-pro','caught','liquid-ultra'];
 const specific=args[3]==='case';
 if(specific)args[3]='all';
 controls.forEach((k,i)=>{$(k).value=args[i]||fallback[i];if($(k).selectedIndex<0)$(k).value=fallback[i];});
 choices(args[2]||fallback[2]);$('search').value='';tables();list(specific?args[5]:'');
 if(location.hash==='#weights')$('weights').scrollIntoView();else if(!specific&&args.length>3)$('review').scrollIntoView();
}
fetch('deepseek-verifiers-20261227.json').then(r=>r.json()).then(x=>{
 data=x;meta=data.metadata;models=Object.keys(meta);
 const weights=new Set();
 for(const k of models){
  $('first').append(new Option(pretty(k)+(k==='liquid-ultra'?' (reference)':''),k));
  if(!meta[k].weights||weights.has(meta[k].weights))continue;
  weights.add(meta[k].weights);
  const li=node('li');li.append(link(meta[k].name,meta[k].weights),' · '+meta[k].license);$('sources').append(li);
 }
 $('prompt').textContent=data.outcome_instructions;
 route();
 for(const id of controls)$(id).addEventListener('change',()=>{
  if(id==='first')choices($('model').value);
  history.replaceState(null,'','#'+controls.map(k=>$(k).value).join('/'));tables();list();
 });
 $('search').addEventListener('input',()=>list());
 window.addEventListener('hashchange',route);
 for(const id of ['scores','compare'])$(id).addEventListener('click',e=>{if(e.target.tagName==='A'&&e.target.hash===location.hash)route();});
}).catch(e=>{$('lead').textContent='Unable to load results. '+e.message;});
