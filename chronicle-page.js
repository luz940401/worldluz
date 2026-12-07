/* Timeline and present-day dashboard, projected from the existing chronology API. */
'use strict';
(()=>{
 const reading=window.worldReading,button=document.createElement('button');button.id='chronicleBtn';button.title='時間線／現況';button.innerHTML='⏳<small>時間／現況</small>';$('#timelineBtn').after(button);button.onclick=()=>reading.show('chronicle');
 let eventsOnly=false,placeId='';const closed=new Set();
 function model(){
  if(placeId&&!reading.ensureIndex().byId.has(placeId))placeId='';
  const idx=reading.ensureIndex(),places=state.nodes.filter(n=>['town','continent'].includes(n.type)),memberships=new Map(places.map(n=>[n.id,new Set(reading.collection('place:'+n.id).nodes.map(n=>n.id))]));
  const allowed=id=>!placeId||memberships.get(placeId)?.has(id),entries=reading.dates().filter(e=>idx.byId.has(e.nodeId)&&allowed(e.nodeId)&&(!eventsOnly||idx.byId.get(e.nodeId).type==='event')).sort((a,b)=>(a.sort??Infinity)-(b.sort??Infinity)||a.nodeId.localeCompare(b.nodeId)||a.key.localeCompare(b.key));
  const now=currentCampaignYear(),absoluteNow=toAbsoluteYear(now),recentIds=new Set(),offsets=window.worldTimeline.offsets();
  for(const e of reading.dates()){const n=idx.byId.get(e.nodeId);if(n?.type!=='event'||e.sort===null||absoluteNow===null)continue;const end=e.end!==null&&Number.isFinite(e.end)&&offsets.has(e.endCalendar||e.calendar)?offsets.get(e.endCalendar||e.calendar)+e.end:e.sort;
   if(e.sort<=absoluteNow&&end>=absoluteNow-4)recentIds.add(n.id);
  }
  const nodes=state.nodes.filter(n=>allowed(n.id));
  return {idx,places,memberships,entries,now,absoluteNow,sections:[['recent','近 5 年發生的事件',nodes.filter(n=>recentIds.has(n.id))],['tasks','進行中的任務',nodes.filter(n=>n.type==='task'&&n.status==='進行中')],['hints','尚未揭露的伏筆',nodes.filter(n=>n.type==='foreshadow'&&!['已回收','已揭露','已捨棄','已完成'].includes(n.status))],['pending','待確認的項目',nodes.filter(n=>reading.ensureIndex().text.get(n.id).includes('（待確認）')||String(n.category||'').includes('GM 待補'))]]};
 }
 function dateLabel(e){return (e.approx?'約 ':'')+e.calendar+' '+e.year+' 年'+(e.end!==null&&e.end!==''?' ～ '+(e.endCalendar||e.calendar)+' '+e.end+' 年':'');}
 function render(){const m=model(),page=reading.page;page.innerHTML='<h1>時間線／現況</h1><p>沿用世界年表與手動修正。這個頁面不會修改年份或白板。</p><div class="chronicle-filters"><label><input id="chronicleEventsOnly" type="checkbox" '+(eventsOnly?'checked':'')+'> 只看事件</label><label>地點<select id="chroniclePlace"><option value="">全部地點</option>'+m.places.map(n=>'<option value="'+esc(n.id)+'">'+esc(n.name)+'</option>').join('')+'</select></label></div><div id="chronicleAxis" class="chronicle-axis"></div><section id="presentDay"><h2>現在（'+esc(m.now.era)+' '+esc(m.now.year)+' 年）</h2><p>近 5 年：含目前年度及之前四年，跨紀元依既有換算規則。</p></section>';
  $('#chroniclePlace').value=placeId;$('#chroniclePlace').onchange=e=>{placeId=e.target.value;render();};$('#chronicleEventsOnly').onchange=e=>{eventsOnly=e.target.checked;render();};
  const points=[...m.entries,{current:true,sort:m.absoluteNow,calendar:m.now.era,year:m.now.year}].sort((a,b)=>(a.sort??Infinity)-(b.sort??Infinity));
  let lastGroup=null,section;for(const e of points){const group=e.sort===null?'待定位':e.calendar;if(group!==lastGroup){section=document.createElement('section');section.className='chronicle-era';section.dataset.era=group;const h=document.createElement('h2');h.textContent=group;section.append(h);$('#chronicleAxis').append(section);lastGroup=group;}
   const item=document.createElement('article');item.className='chronicle-point';if(e.current){item.classList.add('chronicle-current');item.innerHTML='<strong>現在 · '+esc(m.now.era)+' '+m.now.year+' 年</strong>';section.append(item);continue;}
   const n=m.idx.byId.get(e.nodeId),summary=['birth','death','yearStart','yearEnd'].includes(e.field)?(m.idx.text.get(n.id).trim().split(/\n/).find(Boolean)||e.quote):e.quote;item.dataset.chronicleId=n.id;item.dataset.sort=e.sort??'';const places=m.places.filter(p=>m.memberships.get(p.id).has(n.id));
   item.innerHTML='<time>'+esc(e.sort===null?(e.label||'時間待定'):dateLabel(e))+'</time><button data-inspect="'+esc(n.id)+'">'+esc(n.name)+' · '+esc(({birth:'出生',death:'死亡',yearStart:'開始',yearEnd:'結束'})[e.field]||e.kind||'事件')+'</button><p class="chronicle-summary">'+esc((summary||m.idx.text.get(n.id)||'').replace(/\s+/g,' '))+'</p><div class="chronicle-place-tags">'+places.map(p=>'<button data-vocab="'+esc(p.id)+'">'+esc(p.name)+'</button>').join('')+'</div>'+(e.corrected?'<small>已套用年表修正</small>':'')+(e.issues?.length?'<small class="chronicle-warning">'+esc(e.issues.join('；'))+'</small>':'');section.append(item);
  }
  for(const [key,title,nodes] of m.sections){const details=document.createElement('details');details.className='present-section';details.dataset.section=key;details.open=!closed.has(key);details.innerHTML='<summary>'+title+' · '+nodes.length+'</summary>'+(nodes.length?'<div class="reading-grid">'+nodes.map(n=>reading.tile(n)).join('')+'</div>':'<p>目前沒有符合的設定。</p>');details.addEventListener('toggle',()=>{if(!details.isConnected)return;if(details.open)closed.delete(key);else closed.add(key);});$('#presentDay').append(details);}
  reading.hydrateGrid();
 }
 reading.registerChronicle(render);window.worldChronicle={model};
})();
