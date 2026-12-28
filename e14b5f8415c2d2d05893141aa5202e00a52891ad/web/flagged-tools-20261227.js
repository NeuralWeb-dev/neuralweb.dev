'use strict';
const byId=id=>document.getElementById(id);
const arms={jev:'Jev',calibrated:'Calibrated Liquid'};
const methods={repair:'Repair',fresh:'DeepSeek replay'};
const labels={fixed:'Fixed',unresolved:'Still wrong',retained:'Stayed correct',regression:'New error',all:'All flagged'};
const shops={birds:'Allbirds',earth:'Good Happy Earth',yoga:'Yoga',spa:'Salon',mtr:'MTR'};
let data;
function node(parent,tag,text,cls){
  const el=document.createElement(tag);
  if(text!==undefined) el.textContent=text;
  if(cls) el.className=cls;
  parent.append(el);
  return el;
}
function format(x){return typeof x==='string'?x:JSON.stringify(x)}
function summary(){
  const net=Object.values(data.summary).map(a=>a.repair.after-a.repair.before);
  byId('lead').textContent='When Gemma 4 31B and DeepSeek V4 Pro both flagged a conversation, a final repair with DeepSeek and tools added '+net[0]+' correct results for Jev and '+net[1]+' for calibrated Liquid.';
  const u=data.usage.fresh, correct=u.outcomes.pass+u.outcomes.recovered;
  byId('standalone').textContent='DeepSeek + tools alone passed '+correct+' of '+u.n+' distinct replays ('+(100*correct/u.n).toFixed(1)+'%). The table combines these results with the CCI results retained for each starting model.';
  for(const [a,title] of Object.entries(arms)){
    for(const [m,label] of Object.entries(methods)){
      const s=data.summary[a][m], row=node(byId('summary'),'tr',undefined,m==='repair'?'winner':'');
      const count=(value,f)=>{node(node(row,'td'),'a',value).href='#'+[a,m,f].join('/')};
      node(row,'td',title);node(row,'td',label);node(row,'td',s.before);
      count(s.flagged,'all');count(s.fixed+' / '+s.true_failures,'fixed');
      if(s.regressions) count(s.regressions,'regression');else node(row,'td',0);
      node(row,'td',1000-s.after);node(row,'td',s.after+' ('+(s.after/10).toFixed(1)+'%)');
    }
  }
  for(const [m,name] of Object.entries(methods)){
    const u=data.usage[m];
    node(byId('usage'),'p',name+' · '+u.n+' runs · '+u.calls+' model calls · '+benchmarkCost.display(u.usd/u.n)+' per fallback · '+u.mean_seconds.toFixed(2)+' s per run on average');
  }
  node(byId('usage'),'p','These costs cover only the DeepSeek fallback. A replay measures the whole conversation. A repair measures one final response.');
}
function showTurn(parent,who,text){
  const turn=node(parent,'div',undefined,'turn');
  node(turn,'b',who);node(turn,'p',(who==='Customer'?text:replyText(text)) || '—');
  return turn;
}
function column(grid,title,r){
  const panel=node(grid,'article');
  node(panel,'h3',title);
  node(panel,'span',r.outcome,['pass','recovered'].includes(r.outcome)?'ok':'bad');
  if(r.action)node(panel,'small',' · '+r.action);
  for(const error of r.why)node(panel,'p',error,'problem');
  for(const offer of r.offers)node(panel,'p',offer.map(format).join(' · '),'proposal');
  if(r.tools){
    node(panel,'p',r.calls+' model calls · '+benchmarkCost.display(r.cost)+' · '+r.seconds.toFixed(2)+' s','hint');
    const trace=node(panel,'details',undefined,'trace');
    node(trace,'summary','Tool calls and results ('+r.tools.length+')');
    for(const t of r.tools){
      const step=node(trace,'div');
      node(step,'b',t.tool);
      node(step,'pre',JSON.stringify(t.arguments,null,2));
      node(step,'pre',JSON.stringify(t.result,null,2));
    }
  }
  if(r.dialogue){
    for(const msg of r.dialogue){
      if('conversation' in msg){node(panel,'p','New conversation','caption');continue}
      showTurn(panel,'Customer',msg.customer);
      const turn=showTurn(panel,'Business',msg.business);
      if(msg.displayed_products)node(turn,'small',msg.displayed_products.map(format).join(' · '));
      if(msg.review_link_issued)node(turn,'small','Review link issued');
    }
  }else if(r.reply)showTurn(panel,'Final response',r.reply);
  else node(panel,'p','No additional message.','hint');
}
function render(target){
  const a=byId('arm').value,m=byId('method').value,f=byId('filter').value;
  const q=byId('query').value.trim().toLowerCase();
  const s=data.summary[a][m],key=m==='repair'?'change':'replay_change';
  const items=data.cases.filter(r=>r.arm===a&&(f==='all'||r[key]===f)&&(!q||JSON.stringify(r).toLowerCase().includes(q)));
  const parent=byId('list');parent.replaceChildren();
  byId('count').textContent=items.length+' shown of '+s.flagged+' flagged · '+s.true_failures+' original errors · '+s.false_alarms+' false alarms · '+(1000-s.before-s.true_failures)+' errors missed by both-model screening';
  for(const r of items){
    const detail=node(parent,'details');detail.id=r.id;
    const line=node(detail,'summary');node(line,'b',r.id);
    const title=node(line,'div');
    node(title,'small',shops[r.shop]||r.shop);
    title.append(r.before.dialogue.find(msg=>msg.customer)?.customer||'');
    node(line,'span',labels[r[key]],['fixed','retained'].includes(r[key])?'ok':'bad');
    const report=node(detail,'div',undefined,'report');
    node(report,'a','Link to '+r.id).href='#'+[a,m,f,r.id].join('/');
    const grid=node(report,'div',undefined,'grid');
    column(grid,'Original · '+arms[a],r.before);column(grid,'Final repair',r.repair);column(grid,'DeepSeek + tools · replay',r.fresh);
    if(target===r.id)detail.open=true;
  }
  if(!items.length)node(parent,'p','No conversations match these filters.');
}
function loadView(){
  const [a,m,f,id]=location.hash.slice(1).split('/');
  byId('arm').value=Object.hasOwn(arms,a)?a:'jev';
  byId('method').value=Object.hasOwn(methods,m)?m:'repair';
  byId('filter').value=Object.hasOwn(labels,f)?f:'fixed';
  byId('query').value='';render(id);
  if(location.hash)(Array.from(byId('list').children).find(el=>el.id===id)||byId('cases')).scrollIntoView();
}
async function main(){
  const res=await fetch('flagged-tools-20261227.json');
  if(!res.ok)throw new Error('HTTP '+res.status);
  data=await res.json();summary();loadView();
  window.addEventListener('hashchange',loadView);
  const ids=['arm','method','filter'];
  for(const id of ids)byId(id).addEventListener('change',()=>{
    history.replaceState(null,'','#'+ids.map(name=>byId(name).value).join('/'));
    render();
  });
  byId('query').addEventListener('input',()=>render());
}
main().catch(e=>{byId('lead').textContent='Could not load results. '+e.message});
