const $=id=>document.getElementById(id)
const names={raw:'Liquid · unmodified',calibrated:'Liquid · calibrated',jev:'Jev 1.14'}
const categories={sal:'Salon',shop:'Shopping',res:'Restaurant',yog:'Yoga'}
const order=['jev','raw','calibrated']
const pct=n=>(100*n).toFixed(1)+'%'
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const badge=m=>'<span class="'+(m.ok?'ok':'bad')+'">'+esc(m.grade)+'</span>'
const table=(heads,rows,pick)=>'<div class="scroll"><table><thead><tr>'+heads.map(h=>'<th>'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr'+(r[0]===pick?' class="winner"':'')+'>'+r.map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'
// The calibration bill includes every chat, including those without a grade.
const calibrationChats=1000;
function summary(s){
 const groups=s.holdout,a=s.comparison.raw_to_calibrated,j=s.comparison.jev_to_calibrated
 $('download').hidden=false
 $('state').textContent='Revised holdout · 1,000 conversations per model · 27 December 2026'
 const delta=(n,x)=>n===0?'matched '+x:'finished '+Math.abs(n)+' '+(n>0?'ahead of ':'behind ')+x
 $('lead').textContent='With power '+s.setting+', Liquid passed '+groups.calibrated.scored.passed+' of 1,000. It gained '+a.gained+' cases and lost '+a.lost+' against unmodified Liquid. It '+delta(j.net,'Jev')+'.'
 $('scores').innerHTML=table(['Model','Correct','Missed','Accuracy','Wrong offer','Stuck','Cost per chat','Mean / turn'],order.map(key=>{
   let r=groups[key].scored
   return [names[key],r.passed,r.missed,pct(r.accuracy),r.outcomes['wrong offer']||0,r.outcomes.stuck||0,benchmarkCost.display(r.usd/r.n),r.mean_turn.toFixed(2)+' s']
 }),names.calibrated)
 $('progress').innerHTML='<p class="hint">All three runs used the same interpreter, including the new question types. Their scripts have zero overlap with the calibration set. The model comparison uses unchanged automatic grading. Timing includes rate-limit waits.</p>'
 $('domain').innerHTML=table(['Activity','Scripts','Jev','Raw Liquid','Calibrated Liquid','Gained vs Jev','Lost vs Jev'],Object.keys(categories).map(k=>[categories[k],groups.jev.by_domain[k].n,...order.map(n=>groups[n].by_domain[k].passed),j.by_activity[k].gained,j.by_activity[k].lost]))+
 '<p class="hint">On the same scripts, calibrated Liquid passed '+j.gained+' that Jev missed and missed '+j.lost+' that Jev passed. Both missed '+j.both_miss+'.</p>'
 $('settings').innerHTML=table(['Power','Graded','Passed','Accuracy','Wrong offers','Passed on 920¹','Cost per chat'],s.calibration.map(d=>[d.power,d.scored,d.matched,pct(d.matched/d.scored),d.outcomes['wrong offer']||0,d.text_only_matched,benchmarkCost.display(d.usd/calibrationChats)]),s.setting)+'<div class="hint">¹ Sensitivity check on the 920 scripts without legacy checks. The highlighted setting was frozen before the first holdout request.</div>'
 $('cases').hidden=false
}
function trace(t){
 let calls=t.calls.map(c=>'<div><b>'+esc(c.kind)+'</b> · '+benchmarkCost.display(c.cost)+'<br>'+c.votes.map(v=>esc(v[0])+' → '+esc(v[1])+' · '+pct(v[2])+(v[3]===v[2]?'':' → '+pct(v[3]))+'<br><small>'+esc(v[5])+'</small>').join('<br>')+'</div>').join('')
 return '<details class="trace"><summary>'+t.calls.length+' model calls and scores</summary>'+calls+'</details>'
}
function transcript(m,key,diff){
 let costs=' · '+benchmarkCost.display(m.usd)
 return '<article><h3>'+names[key]+'</h3>'+badge(m)+'<small>'+costs+'</small>'+
   (m.reasons.length?'<p class="hint">'+esc(m.reasons.join(' / '))+'</p>':'')+
   m.turns.map((t,i)=>'<div class="turn '+((i+1===diff&&key!=='jev')?'different':'')+'"><small>Turn '+(i+1)+(t.continued?' · new conversation':'')+(t.clarification?' · clarification':'')+(t.link?' · link issued':t.preview?' · draft':'')+' · '+t.seconds+' s</small><p><b>'+esc(t.customer)+'</b></p><p>'+esc(replyText(t.reply))+'</p>'+trace(t)+'</div>').join('')+'</article>'
}
let all=[]
function render(target){
 let kind=$('subset').value,domain=$('category').value,q=$('search').value.trim().toLowerCase()
 let visible=all.filter(r=>{
  const {jev:j,raw:a,calibrated:b}=r.models
  return r.id.startsWith(domain)&&(!q||[r.id,...order.flatMap(k=>r.models[k].turns.map(t=>t.customer))].join(' ').toLowerCase().includes(q))&&
   ({changed:a.ok!==b.ok,gained:!a.ok&&b.ok,lost:a.ok&&!b.ok,jevlost:j.ok&&!b.ok,jevgain:!j.ok&&b.ok,bothmiss:!j.ok&&!b.ok,calmiss:!b.ok,all:true})[kind]
 })
 $('count').textContent=visible.length+' conversations · The first differing Liquid reply is marked in gold. Model scores show the raw vote followed by the adjusted score when it changed.'
 const frag=document.createDocumentFragment()
 $('rows').replaceChildren()
 for(const r of visible){
  const d=document.createElement('details');d.id=r.id
  const a=r.models.raw,b=r.models.calibrated
  const txt=(a.turns[r.different-1]||a.turns[0]).customer
  d.innerHTML='<summary><b>'+esc(r.id)+'</b><span>'+esc(txt)+'</span><small>'+badge(a)+' → '+badge(b)+'</small></summary>'
  const fill=()=>{if(d.children.length===1)d.insertAdjacentHTML('beforeend','<div class="report"><a href="#'+r.id+'">Link to this conversation</a><div class="grid">'+order.map(k=>transcript(r.models[k],k,r.different)).join('')+'</div></div>')}
  d.ontoggle=()=>{if(d.open)fill()}
  if(r.id===target){fill();d.open=true}
  frag.append(d)
 }
 $('rows').append(frag)
}
function jump(){
 const k=location.hash.slice(1)
 if(all.some(r=>r.id===k)){
  $('subset').value='all';$('search').value='';$('category').value='';render(k);$(k).scrollIntoView()
 }else if(['gained','lost','jevlost','jevgain','bothmiss','calmiss','all'].includes(k)){
  $('subset').value=k;$('search').value='';$('category').value='';render();$('cases').scrollIntoView()
 }else if(k&&$(k))$(k).scrollIntoView()
}
fetch('ultra-calibration-20261227.json',{cache:'no-store'}).then(r=>r.json()).then(data=>{
 all=data.cases;summary(data.summary);render();jump()
 for(const e of ['subset','category','search'])$(e).oninput=()=>render()
 window.onhashchange=jump
}).catch(()=>{$('state').textContent='Could not load the results. Reload to retry.'})
