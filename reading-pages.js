/* Read-only projections. Navigation preferences are local; story JSON is untouched. */
'use strict';
(()=>{
 const workspace=$('#workspace'),bar=document.createElement('nav'),page=document.createElement('section');
 bar.id='categoryBar';bar.setAttribute('aria-label','分類瀏覽');page.id='readingPage';page.className='reading-page';page.hidden=true;page.setAttribute('aria-label','分類瀏覽內容');workspace.append(bar,page);
 const fixed=[['all','全部'],['primordial','原初'],['deities','神祇與遠古存在'],['organizations','勢力組織'],['characters','人物'],['foreshadows','伏筆'],['tasks','任務'],['speculation','玩家推測'],['pending','GM 待補']];
 const groups=[['地點',['world','continent','town']],['組織',['organization']],['人物',['character']],['事件',['event']],['伏筆',['foreshadow']],['任務',['task']],['筆記',['note']]];
 let choice='all',dirty=true,index=null,refreshTimer,filter={life:'',from:'',to:'',era:'',query:''},externalRenderer=null;
 const htmlCache=new Map();
 const preferenceKey=()=>KEY+'-reading-category-'+activeStory;
 const normalize=s=>String(s||'').trim().toLocaleLowerCase();
 const namesOf=n=>[n.name,...String(n.aliases||'').split(/[,，、\n]/)].map(s=>s.trim()).filter(s=>[...s].length>=2);
 function ensureIndex(){
  if(!dirty&&index?.state===state)return index;
  const byId=new Map(state.nodes.map(n=>[n.id,n])),names=new Map(),text=new Map(),mentions=new Map(),documents=new Map();
  for(const n of state.nodes)for(const name of namesOf(n)){const key=normalize(name);if(!names.has(key))names.set(key,new Set());names.get(key).add(n.id);}
  const words=[...names.keys()].sort((a,b)=>b.length-a.length),pattern=words.length?new RegExp(words.map(s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|'),'giu'):null;
  for(const n of state.nodes){const doc=document.createElement('template');doc.innerHTML=n.body||'';documents.set(n.id,doc);const value=(doc.content.textContent||'')+'\n'+(n.memo||'');text.set(n.id,value);
   const targets=new Set([...doc.content.querySelectorAll('[data-ref]')].map(a=>a.dataset.ref));
   if(pattern)for(const m of value.matchAll(pattern)){const ids=names.get(normalize(m[0]));if(ids?.size===1)targets.add([...ids][0]);}
   for(const id of targets)if(id!==n.id&&byId.has(id)){if(!mentions.has(id))mentions.set(id,new Set());mentions.get(id).add(n.id);}
  }
  index={state,byId,names,pattern,text,mentions,documents,dates:null,collections:new Map()};dirty=false;htmlCache.clear();return index;
 }
 function dates(){const idx=ensureIndex();if(!idx.dates){const offsets=window.worldTimeline.offsets();idx.dates=window.worldTimeline.extract().map(e=>window.worldTimeline.assess(e,offsets)).filter(e=>!e.excluded);}return idx.dates;}
 function vocabularyHTML(n,full=true){
  const idx=ensureIndex(),key=n.id+':'+full;if(htmlCache.has(key))return htmlCache.get(key);
  const body=full?n.body:esc((idx.documents.get(n.id)?.content.textContent||'').slice(0,1000));
  const safe=sanitize(body||''),paragraphs=/<(?:p|div|li|h[1-6])\b/i.test(safe)?safe:safe.split(/\n\s*\n/).map(s=>'<p>'+s+'</p>').join('');const root=markdownBody(paragraphs);if(n.memo)for(const part of (full?n.memo:n.memo.slice(0,600)).split(/\n\s*\n/)){const p=document.createElement('p');p.textContent=part;root.content.append(p);}
  // Existing explicit links and [[links]] use the same read-only navigation.
  root.content.querySelectorAll('[data-ref]').forEach(a=>{const id=a.dataset.ref;if(id===n.id||!idx.byId.has(id)){a.replaceWith(document.createTextNode(a.textContent));return;}a.dataset.vocab=id;delete a.dataset.ref;a.removeAttribute('contenteditable');a.setAttribute('href','#');});
  const walker=document.createTreeWalker(root.content,NodeFilter.SHOW_TEXT),texts=[];while(walker.nextNode())texts.push(walker.currentNode);
  const seenByParagraph=new Map();
  const paragraphOf=t=>{let el=t.parentElement;while(el&&el!==root.content){if(/^(P|DIV|LI|H[1-6])$/.test(el.tagName))return el;el=el.parentElement;}return root.content;};
  for(const a of root.content.querySelectorAll('[data-vocab]')){const paragraph=paragraphOf(a);if(!seenByParagraph.has(paragraph))seenByParagraph.set(paragraph,new Set());const seen=seenByParagraph.get(paragraph);if(seen.has(a.dataset.vocab))a.replaceWith(document.createTextNode(a.textContent));else seen.add(a.dataset.vocab);}
  for(const t of texts){if(t.parentElement?.closest('a'))continue;const paragraph=paragraphOf(t);if(!seenByParagraph.has(paragraph))seenByParagraph.set(paragraph,new Set());const seen=seenByParagraph.get(paragraph),fragment=document.createDocumentFragment();let at=0;
   if(idx.pattern)for(const m of t.data.matchAll(idx.pattern)){const ids=idx.names.get(normalize(m[0]));if(ids?.size!==1)continue;const id=[...ids][0];if(id===n.id||seen.has(id))continue;const before=t.data[m.index-1]||'',after=t.data[m.index+m[0].length]||'';if((/^\w/.test(m[0])&&/\w/.test(before))||(/\w$/.test(m[0])&&/\w/.test(after)))continue;
    fragment.append(t.data.slice(at,m.index));const a=document.createElement('a');a.dataset.vocab=id;a.href='#';a.textContent=m[0];fragment.append(a);seen.add(id);at=m.index+m[0].length;
   }if(at){fragment.append(t.data.slice(at));t.replaceWith(fragment);}
  }
  const result=root.innerHTML;htmlCache.set(key,result);return result;
 }
 function collection(key){
  const idx=ensureIndex();if(idx.collections.has(key))return idx.collections.get(key);
  const reasons=new Map(),add=(id,reason)=>{if(!idx.byId.has(id))return;if(!reasons.has(id))reasons.set(id,new Set());reasons.get(id).add(reason);};let main=null,title=fixed.find(([id])=>id===key)?.[1]||'分類瀏覽';
  if(key.startsWith('place:')||key.startsWith('term:')){
   main=idx.byId.get(key.slice(key.indexOf(':')+1));if(main){title=main.name;add(main.id,'主卡');const aliases=[main.name,...namesOf(main)].map(normalize),regions=(state.regions||[]).filter(r=>aliases.includes(normalize(r.name)));
    for(const id of idx.mentions.get(main.id)||[])add(id,'提及');
    if(key.startsWith('place:')){for(const n of state.nodes){if(regions.some(r=>n.x>=r.x&&n.x<r.x+r.w&&n.y>=r.y&&n.y<r.y+r.h))add(n.id,'在此區域');if(['town','location','continent','organization'].some(k=>n[k]===main.id))add(n.id,'分類欄位');}
     for(const r of state.relations){if(r.from===main.id)add(r.to,'關聯');if(r.to===main.id)add(r.from,'關聯');}
    }
   }
  }else{const regions=(state.regions||[]).filter(r=>r.name==='創世（太初創世紀）');for(const n of state.nodes){const cat=String(n.category||'');let match=false;
    if(key==='primordial'){if(cat.includes('創世'))add(n.id,'分類：創世');if(regions.some(r=>n.x>=r.x&&n.x<r.x+r.w&&n.y>=r.y&&n.y<r.y+r.h))add(n.id,'在此區域');}
    else if(key==='deities')match=/神祇|神明|神靈|遠古存在|上古存在/.test(cat+' '+n.name);
    else if(key==='organizations')match=n.type==='organization';else if(key==='characters')match=n.type==='character';else if(key==='foreshadows')match=n.type==='foreshadow';else if(key==='tasks')match=n.type==='task';else if(key==='speculation')match=n.source==='玩家推測'||cat.includes('玩家推測');else if(key==='pending')match=cat.includes('GM 待補')||/（待確認）/.test(idx.text.get(n.id));
    if(match)add(n.id,'分類');
   }main=state.nodes.find(n=>n.name===title)||(key==='primordial'?state.nodes.find(n=>n.name==='創世（太初創世紀）'||n.name==='創世'):null);
  }
  const result={title,main,reasons,nodes:[...reasons.keys()].map(id=>idx.byId.get(id))};idx.collections.set(key,result);return result;
 }
 function openInspector(id){if(!ensureIndex().byId.has(id))return;if(selected&&selected!==id)nav.push(selected);selected=id;$('#inspector').hidden=false;renderInspector();}
 function routeVocabulary(id){const n=ensureIndex().byId.get(id);if(!n)return;const fixedKey=fixed.find(([,label])=>label===n.name)?.[0];if(fixedKey)show(fixedKey);else if(['world','continent','town','organization'].includes(n.type))show('place:'+id);else openInspector(id);}
 function tile(n,reasons=[]){return '<article class="reading-card" data-reading-id="'+esc(n.id)+'">'+(cardImages(n)[0]?imageHTML(cardImages(n)[0],n.name,'reading-thumb'):'')+'<button class="reading-card-title" data-inspect="'+esc(n.id)+'">'+esc(n.name)+'</button><small>'+esc(TYPES[n.type][0]+' · '+[n.type==='character'?n.lifeStatus:'',n.status,n.source].filter(Boolean).join(' · '))+'</small><small class="inclusion-reasons">'+esc([...reasons].join(' · '))+'</small><div class="reading-body" data-reading-body="'+esc(n.id)+'">'+esc((ensureIndex().text.get(n.id)||'').slice(0,1000))+'</div><button class="reading-expand" data-expand="'+esc(n.id)+'" aria-expanded="false">展開</button></article>';}
 const lazy=new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting){hydrate(e.target);lazy.unobserve(e.target);}},{root:page,rootMargin:'300px'});
 function hydrate(el){const n=ensureIndex().byId.get(el.dataset.readingBody);if(n)el.innerHTML=vocabularyHTML(n,false);}
 function hydrateGrid(){lazy.disconnect();const bodies=page.querySelectorAll('[data-reading-body]');bodies.forEach((el,i)=>{if(i<12)hydrate(el);else lazy.observe(el);});}
 function renderGroups(nodes,reasons=new Map()){return groups.map(([label,types])=>{const members=nodes.filter(n=>types.includes(n.type));return members.length?'<section class="reading-group"><h2>'+label+' <small>'+members.length+'</small></h2><div class="reading-grid">'+members.map(n=>tile(n,reasons.get(n.id))).join('')+'</div></section>':'';}).join('');}
 function filterNodes(nodes){const idx=ensureIndex(),q=normalize(filter.query);let relevantYears=null;if(filter.from!==''||filter.to!==''){relevantYears=new Set(dates().filter(e=>Number.isFinite(e.year)&&(!filter.era||e.calendar===filter.era)&& (filter.from===''||e.year>=Number(filter.from))&&(filter.to===''||e.year<=Number(filter.to))).map(e=>e.nodeId));}
  return nodes.filter(n=>(!filter.life||n.lifeStatus===filter.life)&&(!q||normalize(n.name+' '+(n.aliases||'')+' '+(n.category||'')+' '+idx.text.get(n.id)).includes(q))&&(!relevantYears||relevantYears.has(n.id)));
 }
 function renderCollection(){const data=collection(choice),n=data.main;page.innerHTML='<header class="reading-hero">'+(n&&cardImages(n)[0]?imageHTML(cardImages(n)[0],n.name,'reading-hero-image'):'')+'<div><h1>'+esc(data.title)+'</h1><p>'+data.nodes.length+' 筆設定 · 點標題開啟原本的編輯側欄</p>'+(n?'<div class="reading-summary">'+vocabularyHTML(n,false)+'</div><button data-inspect="'+esc(n.id)+'">開啟主卡</button>':'<p>依既有類型、分類、區域與關聯彙整。</p>')+'</div></header><div class="reading-filters"><label>生死狀態<select id="readingLife"><option value="">全部</option>'+LIFE_STATUSES.map(s=>'<option>'+s+'</option>').join('')+'</select></label><label>紀元<select id="readingEra"><option value="">全部紀元</option>'+campaignCalendars().map(c=>'<option>'+esc(c.name)+'</option>').join('')+'</select></label><label>開始年<input type="number" id="readingFrom"></label><label>結束年<input type="number" id="readingTo"></label><label>關鍵字<input id="readingQuery" type="search"></label></div><div id="readingResults"></div>';
  for(const [id,key] of [['readingLife','life'],['readingEra','era'],['readingFrom','from'],['readingTo','to'],['readingQuery','query']]){const el=$('#'+id);el.value=filter[key];el.oninput=()=>{filter[key]=el.value;renderResults();};}renderResults();
 }
 function renderResults(){const data=collection(choice),nodes=filterNodes(data.nodes);$('#readingResults').innerHTML=renderGroups(nodes,data.reasons)||'<p class="empty">沒有符合條件的設定。</p>';hydrateGrid();}
 function renderDictionary(){page.innerHTML='<h1>詞彙庫</h1><p>依類型瀏覽所有詞條；點名稱查看主卡與所有提及它的卡。</p><label>搜尋詞彙<input id="dictionarySearch" type="search" placeholder="名稱、別名或分類"></label><div id="dictionaryResults"></div>';const update=()=>{const q=normalize($('#dictionarySearch').value);$('#dictionaryResults').innerHTML=groups.map(([label,types])=>{const nodes=state.nodes.filter(n=>types.includes(n.type)&&normalize(n.name+' '+(n.aliases||'')+' '+(n.category||'')).includes(q));return nodes.length?'<section><h2>'+label+'</h2><div class="dictionary-grid">'+nodes.map(n=>'<button data-term-page="'+esc(n.id)+'">'+esc(n.name)+'<small>'+esc(n.aliases||'')+'</small></button>').join('')+'</div></section>':'';}).join('');};$('#dictionarySearch').oninput=update;update();}
 function renderBar(){const places=state.nodes.filter(n=>['town','continent'].includes(n.type));bar.innerHTML='<div class="category-tabs">'+fixed.map(([id,label])=>'<button data-category="'+id+'" aria-pressed="'+(choice===id)+'">'+label+'</button>').join('')+(places.length<=5?places.map(n=>'<button data-category="place:'+esc(n.id)+'" aria-pressed="'+(choice==='place:'+n.id)+'">'+esc(n.name)+'</button>').join(''):'')+'<button data-category="dictionary" aria-pressed="'+(choice==='dictionary')+'">詞彙庫</button></div><details class="place-menu"><summary>地點 ▾</summary><div><input id="placeSearch" aria-label="搜尋地點" type="search" placeholder="名稱或別名"><div id="placeOptions"></div></div></details>';
  const update=()=>{const q=normalize($('#placeSearch').value);$('#placeOptions').innerHTML=state.nodes.filter(n=>['town','continent'].includes(n.type)&&normalize(n.name+' '+(n.aliases||'')).includes(q)).map(n=>'<button data-category="place:'+esc(n.id)+'" aria-pressed="'+(choice==='place:'+n.id)+'">'+esc(n.name)+'</button>').join('')||'<p>沒有符合的地點</p>';};$('#placeSearch').oninput=update;update();
 }
 function show(key,{remember=true}={}){ensureIndex();choice=key;filter={life:'',from:'',to:'',era:'',query:''};const reading=key!=='all';workspace.classList.toggle('reading-mode',reading);$('#allBtn').classList.toggle('active',!['dictionary','chronicle'].includes(key));$('#dictionaryPageBtn')?.classList.toggle('active',key==='dictionary');$('#chronicleBtn')?.classList.toggle('active',key==='chronicle');page.hidden=!reading;page.scrollTop=0;if(remember)try{localStorage.setItem(preferenceKey(),key);}catch{}renderBar();if(key==='dictionary')renderDictionary();else if(key==='chronicle'){externalRenderer?.();}else if(reading)renderCollection();else lazy.disconnect();}
 bar.addEventListener('click',e=>{const b=e.target.closest('[data-category]');if(b)show(b.dataset.category);});
 function handleClick(e){const a=e.target.closest('[data-vocab]');if(a){e.preventDefault();e.stopPropagation();routeVocabulary(a.dataset.vocab);return;}const b=e.target.closest('[data-inspect],[data-term-page],[data-expand]');if(!b)return;if(b.dataset.inspect)openInspector(b.dataset.inspect);else if(b.dataset.termPage)show('term:'+b.dataset.termPage);else{const card=b.closest('.reading-card'),expanded=!card.classList.contains('expanded');card.classList.toggle('expanded',expanded);card.querySelector('.reading-body').innerHTML=vocabularyHTML(ensureIndex().byId.get(b.dataset.expand),expanded);b.textContent=expanded?'收合':'展開';b.setAttribute('aria-expanded',expanded);}}
 page.addEventListener('click',handleClick);
 const inspector=renderInspector;renderInspector=function(){inspector();const n=node(selected);if(!n)return;const preview=document.createElement('details');preview.className='inspector-vocabulary';preview.open=true;preview.innerHTML='<summary>閱讀與詞彙連結</summary><div>'+vocabularyHTML(n,true)+'</div>';$('#bodyEditor').after(preview);preview.addEventListener('click',handleClick);};
 const all=$('#allBtn').onclick;$('#allBtn').onclick=()=>{show('all');all();};
 const dictionaryButton=document.createElement('button');dictionaryButton.id='dictionaryPageBtn';dictionaryButton.innerHTML='▧<small>詞彙庫</small>';$('#glossaryBtn').after(dictionaryButton);dictionaryButton.onclick=()=>show('dictionary');
 // Keep navigation out of story data, including after import, undo and cloud replacement.
 function invalidate(){dirty=true;clearTimeout(refreshTimer);refreshTimer=setTimeout(()=>{ensureIndex();const preview=document.querySelector('.inspector-vocabulary>div'),n=node(selected);if(preview&&n)preview.innerHTML=vocabularyHTML(n,true);renderBar();if(choice==='dictionary')renderDictionary();else if(choice==='chronicle')externalRenderer?.();else if(choice!=='all')renderCollection();},180);}
 const renderWorld=render;render=function(){renderWorld();invalidate();};changeListeners.add(invalidate);
 const reset=resetStoryUI;resetStoryUI=function(){reset();dirty=true;let key='all';try{key=localStorage.getItem(preferenceKey())||'all';}catch{}show(key,{remember:false});};
 const toolbarObserver=new ResizeObserver(()=>workspace.style.setProperty('--reading-top',($('.toolbar').offsetTop+$('.toolbar').offsetHeight+12)+'px'));toolbarObserver.observe($('.toolbar'));
 window.worldReading={ensureIndex,collection,dates,vocabularyHTML,show,openInspector,routeVocabulary,tile,renderGroups,hydrateGrid,filterNodes,invalidate,get page(){return page;},get choice(){return choice;},registerChronicle(renderer){externalRenderer=renderer;if(choice==='chronicle')renderer();}};
 appReady.then(()=>{dirty=true;let key='all';try{key=localStorage.getItem(preferenceKey())||'all';}catch{}show(key,{remember:false});});
})();
