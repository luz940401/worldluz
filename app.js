/* 織界：無外部依賴的離線世界觀白板 */
'use strict';
const $ = s => document.querySelector(s);
const TYPES = {world:['世界','✺','#b58b20'],character:['人物','♙','#a16d3d'],organization:['組織','◈','#9b6753'],town:['城鎮','⌂','#a18164'],continent:['大陸','◎','#ad8145'],event:['事件','◇','#937c9f'],task:['任務','⚑','#98736a'],foreshadow:['伏筆','✦','#b29555'],note:['靈感便條','▤','#b49b55']};
const STATUS={task:['構想中','進行中','已完成','已捨棄'],foreshadow:['構想中','已埋下','已回收','已捨棄']};
const KEY='weave-world-v1';
const uid=()=>crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+Math.random().toString(36).slice(2);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const mk=(id,type,name,x,y,body='',more={})=>({id,type,name,x,y,body,extraImages:[],parentId:'',source:'GM裁定',lifeStatus:'未知',birth:null,death:null,yearStart:null,yearEnd:null,pinned:false,continent:'',town:'',organization:'',location:'',status:STATUS[type]?.[0]||'',...more});
function sample(){return {version:1,name:'霧海紀事 · 我的世界',nodes:[
mk('c1','continent','晨曦大陸',65,275,'一片被霧海環繞的大陸。東岸的燈塔已經熄滅了三十年。'),
mk('t1','town','霧港',345,275,'港口的鐘聲每天會多響一次，卻沒有人承認聽見。',{continent:'c1'}),
mk('o1','organization','灰燈公會',625,275,'替旅人保管秘密，也收購那些無法解釋的物件。',{continent:'c1',town:'t1'}),
mk('p1','character','艾倫',345,510,'出生於 <a class="mention" data-ref="t1" contenteditable="false">霧港</a> 的年輕繪圖師。\n加入 <a class="mention" data-ref="o1" contenteditable="false">灰燈公會</a> 後，發現父親留下的海圖會在夜晚改變。',{continent:'c1',town:'t1',organization:'o1'}),
mk('p2','character','瑟雅',625,510,'<a class="mention" data-ref="p1" contenteditable="false">艾倫</a> 的導師，知道霧海彼端的航路。',{continent:'c1',town:'t1',organization:'o1'}),
mk('f1','foreshadow','不會指向北方的羅盤',905,275,'羅盤只在 <a class="mention" data-ref="p1" contenteditable="false">艾倫</a> 手中轉動。它指向的究竟是地方，還是一個人？',{continent:'c1',status:'已埋下'}),
mk('q1','task','前往熄滅的燈塔',905,510,'<a class="mention" data-ref="o1" contenteditable="false">灰燈公會</a> 委託 <a class="mention" data-ref="p1" contenteditable="false">艾倫</a> 尋找上一任守塔人。',{continent:'c1'}),
mk('n1','note','如果霧是活的？',65,520,'也許霧不是天氣，而是某種生物的記憶。\n先留著，之後某段航海劇情可以用。')],relations:[{id:'r1',from:'p2',to:'p1',label:'導師 → 學徒'}],regions:[]};}
function sanitize(html){const t=document.createElement('template');t.innerHTML=String(html||'');const walk=el=>{for(const c of [...el.childNodes]){if(c.nodeType===3)continue;if(c.nodeType!==1){c.remove();continue;}if(['SCRIPT','STYLE','IFRAME','OBJECT','SVG','IMG'].includes(c.tagName)){c.remove();continue;}walk(c);if(c.tagName==='A'&&c.dataset.ref){const id=c.dataset.ref;const label=c.textContent;for(const a of [...c.attributes])c.removeAttribute(a.name);c.className='mention';c.dataset.ref=id;c.contentEditable='false';c.textContent=label;}else if(['DIV','P','BR','B','STRONG','I','EM','UL','OL','LI'].includes(c.tagName)){for(const a of [...c.attributes])c.removeAttribute(a.name);}else c.replaceWith(...c.childNodes);}};walk(t.content);return t.innerHTML;}
function validate(data){if(data.version!==1||!Array.isArray(data.nodes)||!Array.isArray(data.relations)||data.nodes.length>10000)throw Error('備份格式不正確');const ids=new Set();for(const n of data.nodes){if(typeof n.id!=='string'||!TYPES[n.type]||ids.has(n.id)||typeof n.name!=='string')throw Error('設定資料不完整');ids.add(n.id);n.parentId??='';n.source??='GM裁定';n.lifeStatus??='未知';for(const key of ['birth','death','yearStart','yearEnd'])n[key]??=null;n.body=sanitize(n.body);n.x=Number.isFinite(n.x)?Math.max(-100000,Math.min(100000,n.x)):0;n.y=Number.isFinite(n.y)?Math.max(-100000,Math.min(100000,n.y)):0;n.pinned=!!n.pinned;n.extraImages=Array.isArray(n.extraImages)?n.extraImages.filter(validImage):[];if(n.image&&!validImage(n.image))delete n.image;}data.relations=data.relations.filter(r=>typeof r.id==='string'&&typeof r.from==='string'&&typeof r.to==='string'&&typeof r.label==='string');data.regions=Array.isArray(data.regions)?data.regions.filter(r=>['x','y','w','h'].every(k=>Number.isFinite(r[k])&&Math.abs(r[k])<100000)).map(r=>({...r,name:String(r.name||''),subtitle:String(r.subtitle||'')})):[];data.name=String(data.name||'未命名世界');data.schemaVersion??=2;return data;}
// Keep the original board at the root so single-world backups remain readable.
const firstStory='original';
let activeStory=firstStory, stories=new Map(), deletedStory=null;
function librarySnapshot(){
 stories.set(activeStory,state);
 const root=stories.keys().next().value;
 const primary={...stories.get(root),schemaVersion:2};if(root!==firstStory)primary.primaryStoryId=root;
 const extras=[...stories].filter(([id])=>id!==root);
 if(extras.length)primary.otherStories=extras.map(([id,world])=>({id,world}));
 return primary;
}
function unpackLibrary(payload){
 const {otherStories=[],primaryStoryId=firstStory,...first}=payload;
 if(typeof primaryStoryId!=='string'||!primaryStoryId)throw Error('劇本編號遺失');
 if(!Array.isArray(otherStories))throw Error('劇本書架格式不正確');
 const result=new Map([[primaryStoryId,validate(first)]]);
 for(const {id,world} of otherStories){
  if(typeof id!=='string'||!id||result.has(id))throw Error('劇本編號重複或遺失');
  result.set(id,validate(world));
 }
 return result;
}
function loadLibrary(payload){
 stories=unpackLibrary(payload);
 let preferred=activeStory;try{preferred=localStorage.getItem(KEY+'-active')||preferred;}catch{}
 activeStory=stories.has(preferred)?preferred:stories.keys().next().value;return stories.get(activeStory);
}
let state,loadFailed=false;try{const saved=localStorage.getItem(KEY);state=loadLibrary(saved?JSON.parse(saved):sample());}catch(e){state=loadLibrary(sample());loadFailed=true;}
let selected=null,history=[],future=[],nav=[],view={x:20,y:0,z:1},newType='note',addPoint=null,connection=null,pendingRelation=null,saveTimer,mentionRange=null,editorStart=null;
function undoSnapshot(){return JSON.stringify({world:state,view});}
function checkpoint(){editorStart=null;history.push(undoSnapshot());if(history.length>50)history.shift();future=[];updateUndo();}
function updateUndo(){$('#undoBtn').disabled=!history.length;$('#redoBtn').disabled=!future.length;$('#restoreLayoutBtn').disabled=!state.layoutBackup;$('#clearRegionsBtn').hidden=!state.regions?.length;}
let database=null,storageReady=false,cloudMeta={owner:null,revision:0,dirty:false,edited:false};
const changeListeners=new Set();let readyResolve;const appReady=new Promise(resolve=>readyResolve=resolve);
async function openDatabase(){return new Promise((resolve,reject)=>{const req=indexedDB.open('weave-world',1);req.onupgradeneeded=()=>req.result.createObjectStore('projects');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);req.onblocked=()=>reject(Error('database blocked'));});}
async function persist(){if(!storageReady)return;clearTimeout(saveTimer);try{if(database){await new Promise((resolve,reject)=>{const tx=database.transaction('projects','readwrite');tx.objectStore('projects').put(JSON.parse(JSON.stringify(librarySnapshot())),'current');tx.objectStore('projects').put({...cloudMeta},'cloud-meta');tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);});}else {localStorage.setItem(KEY,JSON.stringify(librarySnapshot()));localStorage.setItem(KEY+'-meta',JSON.stringify(cloudMeta));}$('#saveState').textContent='✓ 已儲存於本機'+(database?'資料庫':'瀏覽器');}catch(e){$('#saveState').textContent='儲存失敗，請立即匯出備份';toast('儲存失敗：請匯出備份保留目前內容。');}}
// Version history is local to this browser and separate from the live bookcase.
let autoPending=false,autoTimer,autoDeadline,baseline=null;
const autoPrefix='auto-version:',versionRange=()=>IDBKeyRange.bound(autoPrefix,autoPrefix+'\uffff');
function queueVersion(){autoPending=true;clearTimeout(autoTimer);autoTimer=setTimeout(flushVersion,1200);autoDeadline??=setTimeout(flushVersion,10000);}
function flushVersion(){
 clearTimeout(autoTimer);clearTimeout(autoDeadline);autoDeadline=null;
 if(!autoPending||!storageReady)return;
 autoPending=false;
 const now=Date.now(),items=[];
 if(baseline)items.push({at:now-1,payload:baseline});
 items.push({at:now,payload:structuredClone(librarySnapshot())});baseline=null;
 try{
  if(database){
   const tx=database.transaction('projects','readwrite'),store=tx.objectStore('projects');
   for(const item of items)store.put(item,autoPrefix+item.at);
   const keys=store.getAllKeys(versionRange());keys.onsuccess=()=>keys.result.slice(0,-8).forEach(k=>store.delete(k));
   tx.onabort=()=>toast('本機版本備份未完成，請匯出備份。');
  }else{
   const list=JSON.parse(localStorage.getItem(KEY+'-versions')||'[]');
   localStorage.setItem(KEY+'-versions',JSON.stringify([...list,...items].slice(-3)));
  }
 }catch{toast('本機版本備份未完成，請匯出備份。');}
}
async function listVersions(){
 if(!database)return JSON.parse(localStorage.getItem(KEY+'-versions')||'[]').map(x=>x.at).reverse();
 return new Promise((ok,fail)=>{const r=database.transaction('projects').objectStore('projects').getAllKeys(versionRange());r.onsuccess=()=>ok(r.result.reverse().map(k=>Number(k.slice(autoPrefix.length))));r.onerror=()=>fail(r.error);});
}
async function showVersions(){
 flushVersion();const area=$('#backupVersions');area.replaceChildren();
 try{const times=await listVersions();if(!times.length){area.textContent='尚無版本；編輯後會自動備份。';return;}
 for(const at of times){const b=document.createElement('button');b.type='button';b.textContent='還原副本 · '+new Date(at).toLocaleString('zh-TW',{hour12:false});area.append(b);
 b.onclick=async()=>{try{const item=database?await readLocal(autoPrefix+at):JSON.parse(localStorage.getItem(KEY+'-versions')||'[]').find(x=>x.at===at);
 if(!item){toast('這個版本已輪替，請重新開啟備份清單。');return;}
 const worlds=unpackLibrary(item.payload);
 if(!confirm('將這個版本的 '+worlds.size+' 個劇本還原成新副本？目前內容會保留。'))return;
 let first;for(const world of worlds.values()){world.name+='（還原副本）';const id=uid();first??=id;stories.set(id,world);}switchStory(first);save();toast('已還原到書架，原劇本仍保留。');
 }catch{toast('讀取版本失敗。');}};}
 }catch{area.textContent='暫時無法讀取本機備份。';}
}
function save(mark=true){window.worldTimeline?.refresh();if(mark){queueVersion();cloudMeta.edited=true;cloudMeta.dirty=true;for(const notify of changeListeners)notify();}clearTimeout(saveTimer);$('#saveState').textContent='儲存中…';saveTimer=setTimeout(persist,180);}
function toast(msg){$('#toast').textContent=msg;$('#toast').style.display='block';clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('#toast').style.display='none',3500);}
function node(id){return state.nodes.find(n=>n.id===id);}
function plain(html){const d=document.createElement('div');d.innerHTML=html;return d.textContent||'';}
function refs(n){const t=document.createElement('template');t.innerHTML=resolvedBody(n);return [...new Set([...t.content.querySelectorAll('[data-ref]')].map(a=>a.dataset.ref).concat(Array.isArray(n.importedMentions)?n.importedMentions:[]))];}
function resolvedBody(n,automatic=true){const t=document.createElement('template');t.innerHTML=n.body||'';t.content.querySelectorAll('[data-ref]').forEach(a=>{const target=node(a.dataset.ref);if(target){a.textContent=target.name;a.title='開啟 '+target.name;}else{a.replaceWith(document.createTextNode(a.textContent));}});if(automatic)decorateTerms(t.content,n.id);return t.innerHTML;}
function allLinks(){let out=state.relations.map(r=>({...r,formal:true}));for(const n of state.nodes){if(n.treeParent&&node(n.treeParent))out.push({id:'tree:'+n.id,from:n.treeParent,to:n.id,label:'樹狀分支',tree:true});for(const [field,label] of [['continent','位於'],['town','出生／所在城鎮'],['organization','隸屬'],['location','目前所在地']])if(n[field]&&node(n[field])&&n[field]!==n.id)out.push({id:n.id+field,from:n.id,to:n[field],label,field});for(const r of refs(n))if(node(r)&&r!==n.id)out.push({id:n.id+r,from:n.id,to:r,label:'提及',mention:true});}return out;}
function connected(id){const result=new Set([id]);allLinks().forEach(r=>{if(r.from===id)result.add(r.to);if(r.to===id)result.add(r.from);});return result;}
let focusRelations=false;
function render(){window.worldTimeline?.refresh();refreshInbox();renderCards();renderEdges();renderRegions();$('#count').textContent=`${state.nodes.length} 筆設定 · ${state.relations.length} 條關係`;$('#projectName').value=state.name;updateUndo();}
function cardWidth(n){return Number.isFinite(n.cardWidth)?Math.max(200,Math.min(1000,n.cardWidth)):225;}
function cardHeight(n){return Number.isFinite(n.cardHeight)?Math.max(200,Math.min(1400,n.cardHeight)):null;}
function renderCards(){const links=allLinks();const visible=focusRelations&&selected?connected(selected):null;$('#cards').innerHTML=state.nodes.map(n=>{const t=TYPES[n.type];return `<article tabindex="0" role="button" aria-label="開啟 ${esc(n.name)}" class="card ${n.collapsed?'collapsed':''} ${cardHeight(n)?'sized':''} ${n.type==='note'?'note':''} ${n.id===selected?'selected':''} ${visible&&!visible.has(n.id)?'dim':''}" data-id="${esc(n.id)}" style="left:${n.x}px;top:${n.y}px;width:${cardWidth(n)}px;${!n.collapsed&&cardHeight(n)?'height:'+cardHeight(n)+'px;':''}--tone:${t[2]}"><div class="card-top">${cardImages(n)[0]?`<div class="card-image-frame">${imageHTML(cardImages(n)[0],n.name,'',view.z<.35)}</div>`:''}${n.pinned?'<span class="pin">固定</span>':''}<span class="type">${t[1]} ${t[0]}</span><h3>${esc(n.name||'未命名')}</h3></div><div class="card-actions"><button data-fold aria-expanded="${!n.collapsed}">${n.collapsed?'展開內容':'收合內容'}</button>${cardHeight(n)?'<button data-auto-size title="保留寬度，高度依全文展開">全文高度</button>':''}</div><div class="desc">${resolvedBody(n)||'點開，開始寫下這段設定…'}</div><div class="card-footer"><span>${esc(n.status||node(n.organization)?.name||node(n.continent)?.name||'自由設定')}</span><span>${links.filter(r=>r.from===n.id||r.to===n.id).length} 個連結 ↗</span></div>${!n.collapsed?'<span class="card-resize" title="拖曳調整寬高" aria-hidden="true">◢</span>':''}</article>`;}).join('');}
function renderEdges(){const seen=new Set();$('#edges').innerHTML=allLinks().filter(r=>{if(r.mention&&!focusRelations)return false;const key=[r.from,r.to].sort().join(':');if(seen.has(key))return false;seen.add(key);return true;}).map(r=>{const a=node(r.from),b=node(r.to);if(!a||!b)return '';const ax=a.x+cardWidth(a)/2,ay=a.y+85,bx=b.x+cardWidth(b)/2,by=b.y+85,mid=(ax+bx)/2;const dim=focusRelations&&selected&&r.from!==selected&&r.to!==selected;return `<g class="${dim?'edge-group-dim':''}"><path class="edge ${dim?'dim':''}" d="M ${ax} ${ay} C ${mid} ${ay},${mid} ${by},${bx} ${by}" ${r.mention?'stroke-dasharray="4 5"':''}/>${r.formal||focusRelations?`<text class="relation-text" x="${mid}" y="${(ay+by)/2-8}" text-anchor="middle" opacity="${dim?.15:1}">${esc(r.label)}</text>`:''}</g>`;}).join('');}
function renderRegions(){$('#regions').innerHTML=(state.regions||[]).map(r=>`<div class="region" style="left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px"><strong>${esc(r.name)}</strong><small>${esc(r.subtitle)}</small></div>`).join('');}
function transform(){document.querySelectorAll('#cards img[data-src]').forEach(img=>{if(view.z>=.35){img.src=img.dataset.src;delete img.dataset.src;}});$('#world').style.transform=`translate(${view.x}px,${view.y}px) scale(${view.z})`;$('#zoomLabel').textContent=Math.round(view.z*100)+'%';$('#board').style.backgroundSize=24*view.z+'px '+24*view.z+'px';$('#board').style.backgroundPosition=`${view.x}px ${view.y}px`;}
function boardPoint(x,y){const r=$('#board').getBoundingClientRect();return {x:(x-r.left-view.x)/view.z,y:(y-r.top-view.y)/view.z};}
function cardHeights(){return new Map([...$('#cards').children].map(el=>[el.dataset.id,el.offsetHeight]));}
function fit(){if(!state.nodes.length)return;const heights=cardHeights(),xs=state.nodes.map(n=>n.x),ys=state.nodes.map(n=>n.y),left=Math.min(...xs)-35,top=Math.min(...ys)-35,w=Math.max(...state.nodes.map(n=>n.x+cardWidth(n)))+35-left,h=Math.max(...state.nodes.map(n=>n.y+(heights.get(n.id)||170)))+40-top;const r=$('#board').getBoundingClientRect();view.z=Math.max(.15,Math.min(1.2,(r.width-60)/w,(r.height-240)/h));view.x=(r.width-w*view.z)/2-left*view.z;view.y=210-top*view.z;transform();}
function zoom(f,cx,cy){const r=$('#board').getBoundingClientRect();cx=cx??r.left+r.width/2;cy=cy??r.top+r.height/2;const p=boardPoint(cx,cy);view.z=Math.max(.15,Math.min(2.5,view.z*f));view.x=cx-r.left-p.x*view.z;view.y=cy-r.top-p.y*view.z;transform();}
function openNode(id,push=true,locate=false){if(!node(id))return;if(push&&selected&&selected!==id)nav.push(selected);selected=id;$('#inspector').hidden=false;renderInspector();renderCards();renderEdges();if(locate){const n=node(id),r=$('#board').getBoundingClientRect();view.x=r.width/2-(n.x+112)*view.z;view.y=r.height/2-(n.y+80)*view.z;transform();}}
function closeInspector(){hideTermPreview();selected=null;focusRelations=false;$('#inspector').hidden=true;$('#inspector').classList.remove('expanded');$('#mentionMenu').hidden=true;renderCards();renderEdges();}
function options(type,value,self){return '<option value="">尚未指定</option>'+state.nodes.filter(n=>(Array.isArray(type)?type.includes(n.type):n.type===type)&&n.id!==self).map(n=>`<option value="${esc(n.id)}" ${n.id===value?'selected':''}>${esc(n.name)}</option>`).join('');}
function field(n,key,label,type){return `<div class="field"><label>${label} ${n[key]?`<button data-open="${esc(n[key])}" title="開啟資料">↗</button>`:''}</label><select data-field="${key}" aria-label="${label}">${options(type,n[key],n.id)}</select></div>`;}
function renderInspector(){const n=node(selected);if(!n){closeInspector();return;}const p=$('#inspector');const scroll=p.scrollTop;p.innerHTML=`<div class="inspect-actions"><button id="backBtn" ${nav.length?'':'disabled'}>← 返回</button><span class="spacer"></span><button id="deleteNode" class="danger">刪除這張卡</button><button id="expandBtn">${p.classList.contains('expanded')?'縮回側欄':'放大閱讀'}</button><button id="closeInspector" aria-label="關閉資料">✕</button></div><div class="type-badge">${TYPES[n.type][1]} ${TYPES[n.type][0]} · 資料會自動儲存</div><input class="title-input" id="nodeName" aria-label="設定名稱" value="${esc(n.name)}"><div id="imageDrop" class="${n.image?'':'image-drop'}" role="button" tabindex="0" aria-label="上傳設定圖片">${n.image?imageHTML(n.image,n.name,'cover'):'＋ 拖入圖片，或點此選擇圖片'}</div><input type="file" id="imageFile" accept="image/png,image/jpeg,image/webp" hidden>${n.image?'<button id="removeImage" style="font-size:12px;margin-top:8px">移除圖片</button>':''}<div class="section-title">基本設定</div><div class="field-grid"><div class="field"><label>資料類型</label><select id="nodeType" aria-label="資料類型">${Object.entries(TYPES).map(([k,v])=>`<option value="${k}" ${k===n.type?'selected':''}>${v[0]}</option>`).join('')}</select></div>${STATUS[n.type]?`<div class="field"><label>狀態</label><select id="nodeStatus" aria-label="狀態">${STATUS[n.type].map(s=>`<option ${s===n.status?'selected':''}>${s}</option>`).join('')}</select></div>`:''}${n.type!=='continent'?field(n,'continent','大陸','continent'):''}${!['continent','town'].includes(n.type)?field(n,'town',n.type==='character'?'出生城鎮':'所在城鎮','town'):''}${n.type!=='continent'?field(n,'organization',n.type==='organization'?'上級組織':'隸屬組織','organization'):''}${n.type==='character'?field(n,'location','目前所在地',['town','continent']):''}</div><div class="section-title">設定與筆記 <small>名稱自動連結，移上文字查看詞條</small></div><div class="editor-tools"><button id="boldText" type="button" title="粗體（Ctrl+B / ⌘B）" aria-pressed="false"><b>粗體</b></button><button id="deleteParagraph" title="先點要刪的段落，或選取文字">刪除段落</button><button id="linkSelection">連結選取文字</button><button id="fontDown" aria-label="縮小文字">A−</button><button id="fontUp" aria-label="放大文字">A＋</button></div><div id="bodyEditor" class="editor" contenteditable="true" role="textbox" aria-multiline="true" aria-label="設定與筆記" data-placeholder="直接寫人物、組織或地點名稱，即可自動辨識…">${resolvedBody(n,false)}</div><div class="section-title">關係與連結 <button id="focusBtn" style="font-size:12px;padding:5px 8px">${focusRelations?'顯示全部':'白板查看關係'}</button></div><div id="relatedList"></div><button id="addRelationHere" style="font-size:13px;margin-top:12px">＋ 連結另一筆設定</button><div class="section-title">相關任務與伏筆</div><div id="storyList"></div><div class="section-title">哪些內容提到了這裡 <small>自動回連</small></div><div id="backlinkList" class="backlinks"></div><div class="inspect-footer"><label class="check-label"><input type="checkbox" id="pinned" ${n.pinned?'checked':''}> 固定白板位置</label><span style="flex:1"></span><button id="mergeNode">合併資料</button></div>`;
mountTermFields(n);const writing=$('#bodyEditor'), tools=$('#inspector .editor-tools'), heading=tools.previousElementSibling;$('#nodeName').after(heading,tools,writing);
 const fold=document.createElement('button');fold.id='foldNotes';fold.type='button';heading.append(fold);
 const foldWriting=()=>{writing.hidden=tools.hidden=!!n.notesCollapsed;fold.textContent=n.notesCollapsed?'展開筆記':'收合筆記';fold.setAttribute('aria-expanded',String(!n.notesCollapsed));};foldWriting();
 fold.onclick=()=>{checkpoint();n.notesCollapsed=!n.notesCollapsed;foldWriting();save();};
 if(Number.isFinite(n.editorWidth))writing.style.width=Math.max(220,Math.min(1000,n.editorWidth))+'px';
 if(Number.isFinite(n.editorHeight))writing.style.height=Math.max(240,Math.min(1000,n.editorHeight))+'px';
 writing.addEventListener('pointerup',()=>{const w=parseFloat(writing.style.width),h=parseFloat(writing.style.height);if((Number.isFinite(w)&&w!==n.editorWidth)||(Number.isFinite(h)&&h!==n.editorHeight)){checkpoint();if(Number.isFinite(w))n.editorWidth=w;if(Number.isFinite(h))n.editorHeight=h;save();}});
 updateRelated();p.scrollTop=scroll;
$('#closeInspector').onclick=closeInspector;$('#expandBtn').onclick=()=>{p.classList.toggle('expanded');$('#expandBtn').textContent=p.classList.contains('expanded')?'縮回側欄':'放大閱讀';};$('#backBtn').onclick=()=>openNode(nav.pop(),false);
$('#nodeName').onfocus=checkpoint;$('#nodeName').oninput=e=>{n.name=e.target.value;renderCards();renderEdges();save();};$('#nodeName').onblur=()=>{if(!n.name.trim()){n.name='未命名設定';$('#nodeName').value=n.name;}save();};
$('#nodeType').onchange=e=>{checkpoint();n.type=e.target.value;delete n.inbox;n.status=STATUS[n.type]?.[0]||'';if(n.type==='continent'){n.continent='';n.town='';n.organization='';}if(n.type==='town')n.town='';save();render();renderInspector();};
if($('#nodeStatus'))$('#nodeStatus').onchange=e=>{checkpoint();n.status=e.target.value;save();renderCards();};
p.querySelectorAll('[data-field]').forEach(s=>s.onchange=()=>{if(s.dataset.field==='organization'&&organizationCycle(n.id,s.value)){toast('上級組織不能形成循環隸屬。');s.value=n.organization||'';return;}checkpoint();n[s.dataset.field]=s.value;if(s.dataset.field==='town'&&node(s.value)?.continent)n.continent=node(s.value).continent;save();render();renderInspector();});
$('#pinned').onchange=e=>{checkpoint();n.pinned=e.target.checked;save();renderCards();};
$('#imageDrop').onclick=()=>$('#imageFile').click();$('#imageDrop').onkeydown=e=>{if(e.key==='Enter')$('#imageFile').click();};$('#imageFile').onchange=e=>uploadImage(e.target.files[0],n.id);$('#imageDrop').ondragover=e=>{e.preventDefault();e.currentTarget.style.outline='2px solid #b66f45';};$('#imageDrop').ondragleave=e=>e.currentTarget.style.outline='';$('#imageDrop').ondrop=e=>{e.preventDefault();uploadImage(e.dataTransfer.files[0],n.id);};setupImageInspector(n);if($('#removeImage'))$('#removeImage').onclick=()=>{checkpoint();delete n.image;save();renderCards();renderInspector();};
const editor=$('#bodyEditor');const removeText=$('#deleteParagraph');
 removeText.onmousedown=e=>e.preventDefault();
 removeText.onclick=()=>removeEditorText(editor);
 editor.onfocus=()=>{editorStart=undoSnapshot();};editor.oninput=()=>{if(editorStart){history.push(editorStart);if(history.length>50)history.shift();future=[];editorStart=null;updateUndo();}n.body=sanitize(editor.innerHTML);save();renderCards();renderEdges();updateRelated();showMention();};editor.onblur=()=>{mentionRange=null;};editor.onkeydown=e=>{if(e.key==='Escape')$('#mentionMenu').hidden=true;};editor.onpaste=e=>{e.preventDefault();insertText(e.clipboardData.getData('text/plain'));editor.dispatchEvent(new Event('input'));};editor.addEventListener('drop',e=>e.preventDefault());editor.onclick=e=>{const a=e.target.closest('[data-ref]');if(a){e.preventDefault();openNode(a.dataset.ref,true,true);}};
const bold=$('#boldText');
 const boldState=()=>{if(editor.contains(getSelection()?.anchorNode))bold.setAttribute('aria-pressed',String(document.queryCommandState('bold')));};
 bold.onmousedown=e=>e.preventDefault();
 bold.onclick=()=>{editor.focus();document.execCommand('styleWithCSS',false,false);document.execCommand('bold');boldState();};
 editor.addEventListener('keyup',boldState);editor.addEventListener('mouseup',boldState);editor.addEventListener('input',boldState);
$('#linkSelection').onmousedown=e=>{e.preventDefault();const sel=window.getSelection();if(sel.rangeCount&&editor.contains(sel.anchorNode)){mentionRange=sel.getRangeAt(0).cloneRange();showMentionMenu(sel.toString(),mentionRange);}else toast('先選取筆記中的文字，或在筆記輸入 @。');};
let font=Number(localStorage.getItem('weave-font'))||18;p.style.setProperty('--editor-size',font+'px');for(const [id,delta] of [['fontDown',-1],['fontUp',1]])$('#'+id).onclick=()=>{font=Math.max(16,Math.min(28,font+delta));p.style.setProperty('--editor-size',font+'px');try{localStorage.setItem('weave-font',font);}catch{}};
$('#focusBtn').onclick=()=>{focusRelations=!focusRelations;renderCards();renderEdges();$('#focusBtn').textContent=focusRelations?'顯示全部':'白板查看關係';};$('#addRelationHere').onclick=()=>startConnection(n.id);$('#deleteNode').onclick=()=>deleteNode(n.id);$('#mergeNode').onclick=()=>{const targets=state.nodes.filter(t=>t.type===n.type&&t.id!==n.id);if(!targets.length){toast('目前沒有其他同類型資料可以合併。');return;}$('#mergeDescription').textContent='將「'+n.name+'」合併到：';$('#mergeTarget').innerHTML=targets.map(t=>`<option value="${esc(t.id)}">${esc(t.name)}</option>`).join('');$('#mergeDialog').showModal();};
}
function relatedRow(id,label,remove){const target=node(id);if(!target)return '';return `<div class="related-item"><span style="color:${TYPES[target.type][2]}">${TYPES[target.type][1]}</span><div style="flex:1"><button class="link" data-open="${esc(id)}">${esc(target.name)}</button><br><small>${esc(label)}</small></div>${remove?`<button data-remove-relation="${esc(remove)}" title="移除此關係">×</button>`:''}</div>`;}
function updateRelated(){const n=node(selected);if(!n||!$('#relatedList'))return;const links=allLinks().filter(r=>r.from===n.id||r.to===n.id);$('#relatedList').innerHTML=links.filter(r=>!r.mention).map(r=>relatedRow(r.from===n.id?r.to:r.from,(r.from===n.id?'→ ':'← ')+r.label,r.formal?r.id:null)).join('')||'<div class="empty">還沒有關係。可以拉起第一條連結。</div>';const story=[...new Set(links.map(r=>r.from===n.id?r.to:r.from))].filter(id=>['task','foreshadow','event'].includes(node(id)?.type));$('#storyList').innerHTML=story.map(id=>relatedRow(id,node(id).status||TYPES[node(id).type][0])).join('')||'<div class="empty">在任務或伏筆寫到這個名稱，就會自動出現在這裡。</div>';$('#backlinkList').innerHTML=state.nodes.filter(s=>s.id!==n.id&&refs(s).includes(n.id)).map(s=>relatedRow(s.id,TYPES[s.type][0]+' · '+plain(resolvedBody(s)).slice(0,65))).join('')||'<div class="empty">目前還沒有其他筆記提及這筆設定。</div>';}
$('#inspector').addEventListener('click',e=>{const open=e.target.closest('[data-open]');if(open)openNode(open.dataset.open,true,true);const rm=e.target.closest('[data-remove-relation]');if(rm){checkpoint();state.relations=state.relations.filter(r=>r.id!==rm.dataset.removeRelation);save();render();updateRelated();}});
function insertText(text){const sel=window.getSelection();if(!sel.rangeCount)return;const r=sel.getRangeAt(0);r.deleteContents();const t=document.createTextNode(text);r.insertNode(t);r.setStartAfter(t);r.collapse(true);sel.removeAllRanges();sel.addRange(r);}
function showMention(){const sel=window.getSelection();if(!sel.rangeCount||sel.anchorNode?.nodeType!==3){$('#mentionMenu').hidden=true;return;}const prefix=sel.anchorNode.textContent.slice(0,sel.anchorOffset);const match=prefix.match(/@([^@\n]{0,40})$/);if(!match){$('#mentionMenu').hidden=true;return;}const r=sel.getRangeAt(0).cloneRange();r.setStart(sel.anchorNode,sel.anchorOffset-match[0].length);mentionRange=r;showMentionMenu(match[1],r);}
function showMentionMenu(query,range){const menu=$('#mentionMenu');const matches=state.nodes.filter(n=>n.id!==selected&&n.name.toLowerCase().includes(query.trim().toLowerCase())).slice(0,12);menu.innerHTML=matches.map(n=>`<button data-mention="${esc(n.id)}">${esc(n.name)} <small>${TYPES[n.type][0]}</small></button>`).join('');if(query.trim())menu.innerHTML+=`<div style="padding:8px;font-size:11px;color:#82917d">找不到？直接建立「${esc(query.trim())}」</div>`+['character','organization','town','note'].map(type=>`<button data-create-mention="${type}">＋ 新增${TYPES[type][0]}</button>`).join('');if(!menu.innerHTML)menu.innerHTML='<div class="empty">輸入名稱，搜尋或建立資料</div>';const r=range.getBoundingClientRect();menu.hidden=false;menu.style.left=Math.min(window.innerWidth-325,Math.max(10,r.left||$('#bodyEditor').getBoundingClientRect().left))+'px';menu.style.top=Math.min(window.innerHeight-340,(r.bottom||$('#bodyEditor').getBoundingClientRect().top)+7)+'px';menu.onmousedown=e=>{e.preventDefault();const b=e.target.closest('button');if(!b)return;let id=b.dataset.mention;if(b.dataset.createMention){if(!confirmDuplicateName(query.trim()))return;checkpoint();const source=node(selected),n=mk(uid(),b.dataset.createMention,query.trim(),source.x+280,source.y+220);state.nodes.push(n);id=n.id;}else checkpoint();const editor=$('#bodyEditor');try{range.deleteContents();const a=document.createElement('a');a.className='mention';a.dataset.ref=id;a.contentEditable='false';a.textContent=node(id).name;range.insertNode(a);const space=document.createTextNode(' ');a.after(space);const caret=document.createRange();caret.setStartAfter(space);caret.collapse(true);const sel=window.getSelection();sel.removeAllRanges();sel.addRange(caret);node(selected).body=sanitize(editor.innerHTML);editorStart=null;editor.focus();save();render();updateRelated();}catch{toast('請重新選取要連結的文字。');}menu.hidden=true;};}
async function uploadImage(file,id){const original=node(id);if(!file)return;if(!['image/png','image/jpeg','image/webp'].includes(file.type)){toast('請選擇 PNG、JPG 或 WebP 圖片。');return;}if(file.size>25*1024*1024){toast('請使用 25 MB 以下的圖片。');return;}try{const bitmap=await createImageBitmap(file);const ratio=Math.min(1,1200/Math.max(bitmap.width,bitmap.height));const c=document.createElement('canvas');c.width=bitmap.width*ratio;c.height=bitmap.height*ratio;c.getContext('2d').drawImage(bitmap,0,0,c.width,c.height);const result=c.toDataURL('image/webp',.82);bitmap.close();const n=node(id);if(!n||n!==original)return;checkpoint();n.image=result;save();renderCards();if(selected===id)renderInspector();toast('圖片已加入，並包含在匯出備份中。');}catch{toast('圖片無法讀取，請換一張圖片。');}}
function removeEditorText(editor){
 const sel=getSelection();
 if(!sel.rangeCount||!editor.contains(sel.anchorNode)||!editor.contains(sel.focusNode)){
   toast('先點一下要刪除的段落，或反白選取文字。');editor.focus();return;
 }
 const r=sel.getRangeAt(0).cloneRange();
 if(r.collapsed){
   // Delimit paragraphs by real line breaks, not by soft wrapping on screen.
   const el=r.startContainer.nodeType===1?r.startContainer:r.startContainer.parentElement;
   const block=el.closest('p,div,li'),scope=editor.contains(block)?block:editor;
   const separators=[];
   function walk(parent){for(const child of parent.childNodes){
     if(child.nodeType===3){for(let i=0;i<child.length;i++)if(child.data[i]==='\n'){const b=new Range();b.setStart(child,i);b.setEnd(child,i+1);separators.push(b);}}
     else if(child.matches('br,div,p,li,ul,ol')){const b=new Range();b.selectNode(child);separators.push(b);}
     else walk(child);
   }}
   walk(scope);let before=null,after=null;
   for(const b of separators){if(b.compareBoundaryPoints(Range.END_TO_END,r)<=0)before=b;else{after=b;break;}}
   r.selectNodeContents(scope);
   if(before)r.setStart(before.endContainer,before.endOffset);
   if(after)r.setEnd(after.startContainer,after.startOffset);
   const isBreak=b=>b&&(b.startContainer.nodeType===3||b.startContainer.childNodes[b.startOffset]?.nodeName==='BR');
   if(isBreak(after))r.setEnd(after.endContainer,after.endOffset);
   else if(isBreak(before))r.setStart(before.startContainer,before.startOffset);
   else if(!before&&!after&&scope!==editor)r.selectNode(scope);
 }
 if(r.collapsed)return;
 checkpoint();editorStart=null;r.deleteContents();sel.removeAllRanges();sel.addRange(r);
 editor.dispatchEvent(new Event('input'));toast('內容已刪除，可按白板的「復原」還原。');
}
function deleteNode(id){const n=node(id);if(!confirm(`刪除「${n.name}」？相關連線會移除，筆記中的提及會保留成文字。可使用復原還原。`))return;checkpoint();for(const s of state.nodes){for(const k of ['continent','town','organization','location'])if(s[k]===id)s[k]='';const t=document.createElement('template');t.innerHTML=resolvedBody(s,false);t.content.querySelectorAll('[data-ref]').forEach(a=>{if(a.dataset.ref===id)a.replaceWith(document.createTextNode(n.name));});s.body=t.innerHTML;}state.nodes=state.nodes.filter(s=>s.id!==id);state.relations=state.relations.filter(r=>r.from!==id&&r.to!==id);nav=nav.filter(s=>s!==id);closeInspector();save();render();}
$('#mergeSave').onclick=e=>{e.preventDefault();const source=node(selected),target=node($('#mergeTarget').value);if(!source||!target||source.id===target.id)return;checkpoint();let additional='';for(const [k,label] of [['continent','大陸'],['town','出生／所在城鎮'],['organization','組織'],['location','目前所在地']]){if(!target[k])target[k]=source[k];else if(source[k]&&source[k]!==target[k]&&node(source[k]))additional+=`<div>${label}（合併資料）：<a class="mention" data-ref="${esc(source[k])}" contenteditable="false">${esc(node(source[k]).name)}</a></div>`;}if(source.status&&source.status!==target.status)additional+=`<div>原有狀態：${esc(source.status)}</div>`;target.body+='\n<div><b>合併自：'+esc(source.name)+'</b></div>'+source.body+additional;const images=[target.image,...(target.extraImages||[]),source.image,...(source.extraImages||[])].filter(Boolean);target.image=images[0]||'';target.extraImages=[...new Set(images)].slice(1);target.aliases=[...new Set([target.aliases,source.name,source.aliases].filter(Boolean).join('、').split(/[,，、\n]/).map(s=>s.trim()).filter(Boolean))].join('、');for(const key of ['category','memo'])target[key]=[...new Set([target[key],source[key]].filter(Boolean))].join('\n');target.pinned=target.pinned||source.pinned;for(const n of state.nodes){for(const k of ['continent','town','organization','location']){if(n[k]===source.id)n[k]=target.id;if(n[k]===n.id)n[k]='';}const t=document.createElement('template');t.innerHTML=n.body;t.content.querySelectorAll('[data-ref]').forEach(a=>{if(a.dataset.ref===source.id){a.dataset.ref=target.id;a.textContent=target.name;}});n.body=t.innerHTML;}for(const r of state.relations){if(r.from===source.id)r.from=target.id;if(r.to===source.id)r.to=target.id;}state.relations=state.relations.filter(r=>r.from!==r.to);state.nodes=state.nodes.filter(n=>n.id!==source.id);nav=nav.filter(id=>id!==source.id);$('#mergeDialog').close();selected=target.id;save();render();renderInspector();toast('已合併筆記、圖片與連結。');};
function startConnection(from=null){connection={from};$('#connectBtn').classList.add('active');$('#modeHint').textContent=from?'請點選另一張卡片 · Esc 取消':'依序點選兩張卡片 · Esc 取消';toast(from?'請點選要連結的另一張卡片。':'依序點選兩張卡片建立關係。');}
function endConnection(){connection=null;$('#connectBtn').classList.remove('active');$('#modeHint').textContent='拖曳空白處移動白板 · 滾輪縮放';}
function pickCard(id){if(!connection){openNode(id);return;}if(!connection.from){connection.from=id;toast('再點選另一張卡片。');return;}if(connection.from===id){toast('請選擇不同的設定。');return;}pendingRelation={from:connection.from,to:id};$('#relationPair').textContent=node(connection.from).name+' → '+node(id).name;$('#relationName').value='';$('#relationDialog').showModal();$('#relationName').focus();endConnection();}
$('#relationSave').onclick=e=>{e.preventDefault();if(!pendingRelation)return;const label=$('#relationName').value.trim();if(!label){$('#relationName').focus();return;}checkpoint();state.relations.push({id:uid(),...pendingRelation,label});pendingRelation=null;$('#relationDialog').close();save();render();updateRelated();};
let quick=null;
function finishQuick(){quick=null;$('#quickPad').hidden=true;$('#quickMatches').replaceChildren();}
function startQuick(x,y){
 const r=$('#board').getBoundingClientRect();x??=r.left+r.width/2;y??=r.top+r.height/2;
 finishQuick();quick={id:null,point:boardPoint(x,y),chosen:new Map()};const pad=$('#quickPad');
 pad.hidden=false;pad.style.left=Math.max(6,Math.min(x,innerWidth-pad.offsetWidth-8))+'px';
 pad.style.top=Math.max(6,Math.min(y,innerHeight-290))+'px';$('#quickText').value='';$('#quickText').focus();
}
function quickParts(text){
 const entries=[...new Set(state.nodes.filter(n=>n.id!==quick.id&&n.name).map(n=>n.name))].sort((a,b)=>b.length-a.length);
 let html='',ids=[];for(let i=0;i<text.length;){if(text[i]==='@'){
  const name=entries.find(v=>text.startsWith(v,i+1));if(name){const matches=state.nodes.filter(n=>n.id!==quick.id&&n.name===name);const id=quick.chosen.get(name)||(matches.length===1?matches[0].id:null);
  if(id){html+='<a class="mention" contenteditable="false" data-ref="'+esc(id)+'">'+esc(name)+'</a>';ids.push(id);i+=name.length+1;continue;}}}
  html+=esc(text[i++]);}return {html,ids};
}
function writeQuick(){
 if(!quick)return;const input=$('#quickText'),text=input.value;
 let n=node(quick.id);
 if(!text.trim()){if(n){state.nodes=state.nodes.filter(v=>v!==n);quick.id=null;save();render();}$('#quickMatches').replaceChildren();return;}
 if(!n){checkpoint();quick.id=uid();n=mk(quick.id,'note','',quick.point.x,quick.point.y,'',{inbox:true});state.nodes.push(n);}
 const [title,...lines]=text.split('\n');n.name=title.trim()||'未命名靈感';n.importedMentions=quickParts(title).ids;n.body=quickParts(lines.join('\n')).html;
 save();render();quickSuggestions();
}
function quickSuggestions(){
 const input=$('#quickText'),box=$('#quickMatches');box.replaceChildren();if(!quick)return;
 const end=input.selectionStart,m=input.value.slice(0,end).match(/@([^@\s]{0,50})$/);if(!m)return;
 for(const n of state.nodes.filter(n=>n.id!==quick.id&&n.name.includes(m[1])).slice(0,6)){
 const b=document.createElement('button');b.textContent=n.name+' · '+TYPES[n.type][0];b.onmousedown=e=>e.preventDefault();
 b.onclick=()=>{quick.chosen.set(n.name,n.id);input.setRangeText('@'+n.name+' ',end-m[0].length,end,'end');input.focus();writeQuick();};box.append(b);}
}
$('#quickText').oninput=writeQuick;$('#quickText').onkeydown=e=>{if(e.isComposing)return;if(e.key==='Escape'||(e.key==='Enter'&&(e.ctrlKey||e.metaKey))){e.preventDefault();finishQuick();$('#board').focus();}};
$('#quickDone').onclick=finishQuick;
document.addEventListener('pointerdown',e=>{if(quick&&!$('#quickPad').contains(e.target))finishQuick();},true);
function refreshInbox(){
 const list=state.nodes.filter(n=>n.inbox);$('#inboxBtn').textContent='待整理 '+list.length;
 if(!$('#inboxDialog').open)return;const rows=$('#inboxRows');rows.replaceChildren();
 if(!list.length)rows.textContent='目前沒有待整理的靈感。';
 for(const n of list){const div=document.createElement('div'),b=document.createElement('button'),sel=document.createElement('select');
 b.textContent=n.name;b.onclick=()=>{$('#inboxDialog').close();openNode(n.id,true,true);};
 sel.setAttribute('aria-label','整理「'+n.name+'」');sel.add(new Option('選擇分類…',''));for(const [k,v] of Object.entries(TYPES))sel.add(new Option(v[0],k));
 sel.onchange=()=>{if(!sel.value)return;checkpoint();n.type=sel.value;n.status=STATUS[n.type]?.[0]||'';delete n.inbox;save();render();if(selected===n.id)renderInspector();toast('已整理為'+TYPES[n.type][0]);};
 div.append(b,sel);rows.append(div);}
}
$('#inboxBtn').onclick=()=>{$('#inboxDialog').showModal();refreshInbox();};$('#closeInbox').onclick=()=>$('#inboxDialog').close();$('#quickNew').onclick=()=>{$('#inboxDialog').close();startQuick();};
function showAdd(type='note',point=null){newType=type;addPoint=point;$('#newName').value='';renderTypeChoices();$('#addDialog').showModal();$('#newName').focus();}
function renderTypeChoices(){$('#typeChoices').innerHTML=Object.entries(TYPES).map(([k,v])=>`<button type="button" data-type="${k}" class="${k===newType?'active':''}">${v[1]} ${v[0]}</button>`).join('');$('#typeChoices').querySelectorAll('button').forEach(b=>b.onclick=()=>{newType=b.dataset.type;renderTypeChoices();});}
$('#createBtn').onclick=e=>{e.preventDefault();const name=$('#newName').value.trim();if(!name){$('#newName').focus();return;}if(!confirmDuplicateName(name))return;checkpoint();const r=$('#board').getBoundingClientRect();const p=addPoint||boardPoint(r.left+r.width/2-100,r.top+r.height/2);const n=mk(uid(),newType,name,p.x,p.y);state.nodes.push(n);$('#addDialog').close();save();render();openNode(n.id);$('#bodyEditor').focus();};
let drag=null;
$('#board').addEventListener('pointerdown',e=>{if(e.button!==0||e.target.closest('.card-actions'))return;const card=e.target.closest('.card');if(e.target.closest('.card-resize')){const n=node(card.dataset.id);checkpoint();drag={resize:true,id:n.id,sx:e.clientX,sy:e.clientY,w:card.offsetWidth,h:card.offsetHeight,moved:false};$('#board').setPointerCapture(e.pointerId);return;}drag={id:card?.dataset.id,ref:e.target.closest('.mention')?.dataset.ref,sx:e.clientX,sy:e.clientY,x:card?node(card.dataset.id).x:view.x,y:card?node(card.dataset.id).y:view.y,moved:false};$('#board').setPointerCapture(e.pointerId);});
$('#board').addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-drag.sx,dy=e.clientY-drag.sy;if(drag.resize){const n=node(drag.id);n.cardWidth=Math.max(200,Math.min(1000,drag.w+dx/view.z));n.cardHeight=Math.max(200,Math.min(1400,drag.h+dy/view.z));drag.moved=true;const el=$('#cards').querySelector(`[data-id="${CSS.escape(n.id)}"]`);el.classList.add('sized');el.style.width=n.cardWidth+'px';el.style.height=n.cardHeight+'px';scheduleConnectedEdges(n.id);return;}if(!drag.moved&&Math.hypot(dx,dy)>5){drag.moved=true;if(drag.id&&!node(drag.id).pinned)checkpoint();}if(!drag.moved)return;if(drag.id){const n=node(drag.id);if(n.pinned)return;n.x=drag.x+dx/view.z;n.y=drag.y+dy/view.z;const el=$('#cards').querySelector(`[data-id="${CSS.escape(n.id)}"]`);el.style.left=n.x+'px';el.style.top=n.y+'px';scheduleConnectedEdges(n.id);}else{view.x=drag.x+dx;view.y=drag.y+dy;transform();}});
$('#board').addEventListener('pointerup',()=>{if(!drag)return;if(drag.resize){save();renderCards();drag=null;return;}if(drag.id){if(!drag.moved){if(!connection&&drag.ref)openNode(drag.ref,true,true);else pickCard(drag.id);}else if(node(drag.id).pinned)toast('這張卡片已固定位置。');else save();}drag=null;});$('#board').addEventListener('pointercancel',()=>{if(drag?.moved&&drag.id)save();drag=null;});
$('#cards').addEventListener('click',e=>{const control=e.target.closest('[data-fold],[data-auto-size]');if(!control)return;e.stopPropagation();const n=node(control.closest('.card').dataset.id);checkpoint();if(control.hasAttribute('data-fold'))n.collapsed=!n.collapsed;else {delete n.cardHeight;n.collapsed=false;}save();renderCards();renderEdges();});
$('#cards').addEventListener('keydown',e=>{if(e.target.closest('.card-actions'))e.stopPropagation();});
$('#board').addEventListener('dblclick',e=>{if(!e.target.closest('.card'))startQuick(e.clientX,e.clientY);});$('#board').addEventListener('keydown',e=>{if(e.key==='Delete'&&e.target.closest('.card')){e.preventDefault();deleteNode(e.target.closest('.card').dataset.id);return;}if(e.key==='Enter'&&e.target.closest('.card'))pickCard(e.target.closest('.card').dataset.id);});
$('#board').addEventListener('wheel',e=>{const desc=e.target.closest('.card.sized .desc');if(desc&&desc.scrollHeight>desc.clientHeight&&!e.ctrlKey&&!e.metaKey){e.stopPropagation();return;}e.preventDefault();zoom(Math.exp(-e.deltaY*.001),e.clientX,e.clientY);},{passive:false});$('#board').ondragover=e=>e.preventDefault();$('#board').ondrop=e=>{e.preventDefault();const card=e.target.closest('.card');if(card)uploadImage(e.dataTransfer.files[0],card.dataset.id);else toast('將圖片拖到人物或其他設定卡片上即可加入。');};
function arrange(tree=false){
 checkpoint();state.layoutBackup={positions:state.nodes.map(({id,x,y})=>({id,x,y})),regions:structuredClone(state.regions||[]),view:{...view}};const custom=tree&&state.nodes.some(n=>Object.hasOwn(n,'treeParent'));const movable=custom?state.nodes:state.nodes.filter(n=>n.type!=='note'&&!n.pinned),free=custom?[]:state.nodes.filter(n=>n.type==='note'||n.pinned);
 const parent=n=>[n.organization,n.town,n.continent].find(id=>id&&id!==n.id&&node(id))||'';
 const continentOf=n=>{const seen=new Set();let current=n;while(current&&!seen.has(current.id)){if(current.type==='continent')return current.id;seen.add(current.id);if(current.continent&&node(current.continent))return current.continent;current=node(parent(current));}return '';};
 const groups=new Map();for(const n of movable){const key=custom?'':continentOf(n);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(n);}
 const heights=cardHeights(),size=n=>heights.get(n.id)||170,stride=Math.max(225,...state.nodes.map(cardWidth))+65;let y=270;
 for(const [key,list] of groups){
  const positions=new Map();let height,width;
  if(tree){
   const members=new Set(list.map(n=>n.id)),children=new Map(),parents=new Map();
   for(const n of list){let p=parent(n);if(['task','foreshadow','event'].includes(n.type)){const person=refs(n).find(id=>node(id)?.type==='character'&&members.has(id));if(person)p=person;}if(custom)p=n.treeParent||'';if(!members.has(p))p='';parents.set(n.id,p);}
   for(const n of list){let p=parents.get(n.id),seen=new Set([n.id]);while(p){if(seen.has(p)){parents.set(n.id,'');break;}seen.add(p);p=parents.get(p);}}
   for(const n of list){const p=parents.get(n.id);if(!children.has(p))children.set(p,[]);children.get(p).push(n);}
   const spans=new Map(),gap=48;
   const measure=n=>{const kids=children.get(n.id)||[];const h=Math.max(size(n),kids.reduce((sum,k)=>sum+measure(k),0)+Math.max(0,kids.length-1)*gap);spans.set(n.id,h);return h;};
   let maxDepth=0,top=0;
   const place=(n,depth,t)=>{maxDepth=Math.max(maxDepth,depth);const h=spans.get(n.id),kids=children.get(n.id)||[];
    positions.set(n.id,{x:70+depth*stride,y:y+t+(h-size(n))/2});
    let kTop=t+(h-kids.reduce((v,k)=>v+spans.get(k.id),0)-Math.max(0,kids.length-1)*gap)/2;
    for(const k of kids){place(k,depth+1,kTop);kTop+=spans.get(k.id)+gap;}
   };
   for(const n of children.get('')||[]){measure(n);place(n,0,top);top+=spans.get(n.id)+gap;}height=top+90;width=(maxDepth+1)*stride+40;
  }else{
   const rank={continent:0,town:1,organization:2,character:3,event:4,task:5,foreshadow:6};
   list.sort((a,b)=>{const path=n=>(node(n.town)?.name||(n.type==='town'?n.name:''))+'|'+(node(n.organization)?.name||(n.type==='organization'?n.name:''));return path(a).localeCompare(path(b),'zh-Hant')||(rank[a.type]-rank[b.type])||a.name.localeCompare(b.name,'zh-Hant');});
   let top=0;for(let i=0;i<list.length;i+=4){const row=list.slice(i,i+4);row.forEach((n,j)=>positions.set(n.id,{x:70+j*stride,y:y+top}));top+=Math.max(...row.map(size))+48;}height=top+90;width=1140;
  }
  // Move the entire group past stationary notes or pinned cards, without changing those cards.
  let shift=0,overlap=true;while(overlap){overlap=false;for(const [id,p] of positions)for(const n of free){if(p.x<n.x+cardWidth(n)+20&&p.x+cardWidth(node(id))+20>n.x&&p.y+shift<n.y+size(n)+20&&p.y+shift+(heights.get(id)||170)+20>n.y){shift=Math.max(shift,n.y+size(n)+40-p.y);overlap=true;}}}
  for(const n of list){const p=positions.get(n.id);n.x=p.x;n.y=p.y+shift;}
  y+=height+shift+80;
 }
 state.regions=[];save();render();fit();toast(tree?'已排成樹狀；自由連線仍保留。':'已依區域與分類整理；便條與固定卡片保留原位。');
}
function restoreLayout(){
 const backup=state.layoutBackup;if(!backup)return;
 checkpoint();for(const saved of Array.isArray(backup.positions)?backup.positions:[]){const n=node(saved.id);if(n&&Number.isFinite(saved.x)&&Number.isFinite(saved.y)&&Math.abs(saved.x)<=100000&&Math.abs(saved.y)<=100000){n.x=saved.x;n.y=saved.y;}}
 state.regions=validate({version:1,nodes:[],relations:[],regions:backup.regions}).regions;if(backup.view&&['x','y','z'].every(k=>Number.isFinite(backup.view[k]))&&backup.view.z>=.15&&backup.view.z<=2.5)view={...backup.view};delete state.layoutBackup;
 save();render();transform();toast('已復原上一次排列，保留後續編輯的內容。');
}
$('#restoreLayoutBtn').onclick=restoreLayout;
$('#clearRegionsBtn').onclick=()=>{checkpoint();state.regions=[];save();render();toast('已清除分區框，卡片與內容保持原位。');};
function search(filter=null){const q=$('#search').value.trim().toLowerCase();const result=$('#searchResults');const found=state.nodes.filter(n=>(!filter||n.type===filter)&&(!q||n.name.toLowerCase().includes(q)||String(n.aliases||'').toLowerCase().includes(q)||plain(resolvedBody(n)).toLowerCase().includes(q)));result.hidden=false;result.innerHTML=found.slice(0,30).map(n=>`<button data-result="${esc(n.id)}">${cardImages(n)[0]?imageHTML(cardImages(n)[0],n.name,'search-avatar'):TYPES[n.type][1]} ${esc(n.name)}<small>${TYPES[n.type][0]}</small></button>`).join('')||'<div class="empty">還沒有符合的設定</div>';result.querySelectorAll('button').forEach(b=>b.onclick=()=>{openNode(b.dataset.result,true,true);result.hidden=true;$('#search').blur();});}
$('#search').oninput=()=>search();$('#search').onfocus=()=>search();document.addEventListener('pointerdown',e=>{if(!e.target.closest('.search-wrap'))$('#searchResults').hidden=true;if(!e.target.closest('#mentionMenu')&&!e.target.closest('#bodyEditor')&&!e.target.closest('#linkSelection'))$('#mentionMenu').hidden=true;});
function undo(redo=false){const src=redo?future:history,dst=redo?history:future;if(!src.length)return;dst.push(undoSnapshot());const snapshot=JSON.parse(src.pop());state=snapshot.world;view=snapshot.view;editorStart=null;transform();if(selected&&!node(selected))selected=null;save();render();if(selected)renderInspector();else closeInspector();toast(redo?'已重做':'已復原');}
function resetStoryUI(){window.worldTimeline?.reset();hideTermPreview();finishQuick();if($('#inboxDialog').open)$('#inboxDialog').close();
 history=[];future=[];nav=[];editorStart=null;mentionRange=null;pendingRelation=null;endConnection();closeInspector();
 $('#search').value='';$('#searchResults').hidden=true;
 view={x:20,y:0,z:1};transform();render();fit();
}
function switchStory(id){
 stories.set(activeStory,state);activeStory=id;state=stories.get(id);
 try{localStorage.setItem(KEY+'-active',id);}catch{}
 $('#storiesDialog').close();resetStoryUI();
}
function showShelf(){
 stories.set(activeStory,state);
 $('#storyShelf').replaceChildren(...[...stories].map(([id,world])=>{
  const b=document.createElement('button');b.type='button';b.textContent=(id===activeStory?'目前 · ':'')+(world.name||'未命名劇本')+'　·　'+world.nodes.length+' 筆設定';
  b.onclick=()=>switchStory(id);
  const row=document.createElement('div');row.className='shelf-row';
  const del=document.createElement('button');del.className='danger';del.textContent='刪除';del.setAttribute('aria-label','刪除劇本：'+world.name);
  del.onclick=()=>{
   if(!confirm('刪除整個劇本「'+world.name+'」（'+world.nodes.length+' 筆設定）？登入後也會同步刪除。'))return;
   deletedStory={id,world};stories.delete(id);
   if(activeStory===id){
    if(!stories.size)stories.set(uid(),{version:1,name:'未命名劇本',nodes:[],relations:[],regions:[]});
    activeStory=stories.keys().next().value;state=stories.get(activeStory);
    try{localStorage.setItem(KEY+'-active',activeStory);}catch{}resetStoryUI();
   }
   save();showShelf();
  };
  row.append(b,del);return row;
 }));
 if(deletedStory){
  const restore=document.createElement('button');restore.textContent='復原剛刪除的劇本：'+deletedStory.world.name;
  restore.onclick=()=>{stories.set(deletedStory.id,deletedStory.world);deletedStory=null;save();showShelf();};
  $('#storyShelf').append(restore);
 }
}
const versionsPanel=document.createElement('details');versionsPanel.innerHTML='<summary>本機自動備份</summary><p>編輯後自動保留最近版本。還原會新增劇本副本。</p><div id="backupVersions" style="display:grid;gap:6px"></div>';$('#storiesDialog').append(versionsPanel);versionsPanel.ontoggle=()=>{if(versionsPanel.open)showVersions();};
$('#storiesBtn').onclick=()=>{versionsPanel.open=false;showShelf();$('#newStoryName').value='';$('#storiesDialog').showModal();};
$('#closeStories').onclick=()=>$('#storiesDialog').close();
$('#newStoryForm').onsubmit=e=>{e.preventDefault();const name=$('#newStoryName').value.trim();if(!name){$('#newStoryName').focus();return;}
 const id=uid();stories.set(id,{version:1,name,nodes:[],relations:[],regions:[]});switchStory(id);save();toast('已建立「'+name+'」，雙擊白板就能記下第一個想法。');
};
$('#undoBtn').onclick=()=>undo();$('#redoBtn').onclick=()=>undo(true);$('#addBtn').onclick=()=>showAdd();$('#arrangeBtn').onclick=()=>arrange(false);$('#treeBtn').onclick=()=>arrange(true);$('#connectBtn').onclick=()=>connection?endConnection():startConnection();$('#fitBtn').onclick=fit;$('#zoomIn').onclick=()=>zoom(1.2);$('#zoomOut').onclick=()=>zoom(1/1.2);$('#helpBtn').onclick=()=>$('#helpDialog').showModal();$('#closeHelp').onclick=()=>$('#helpDialog').close();$('#allBtn').onclick=()=>{closeInspector();fit();};$('#peopleBtn').onclick=()=>{$('#search').value='';search('character');};$('#ideasBtn').onclick=()=>{$('#search').value='';search('note');};$('#projectName').onfocus=checkpoint;$('#projectName').oninput=e=>{state.name=e.target.value;save();};
$('#exportBtn').onclick=()=>{const blob=new Blob([JSON.stringify({...state,schemaVersion:2},null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=(state.name.replace(/[\\/:*?"<>|]/g,'_')||'織界')+'-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);toast('備份已匯出，包含設定、關係與圖片。');};
$('#importBtn').onclick=()=>$('#importFile').click();$('#importFile').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{if(f.size>50*1024*1024)throw Error('備份超過 50 MB');const parsed=JSON.parse(await f.text());if(parsed.otherStories){const imported=unpackLibrary(parsed);if(!confirm('將保護副本中的 '+imported.size+' 個劇本加入書架？現有劇本會保留。'))return;stories.set(activeStory,state);let first;for(const world of imported.values()){const id=uid();first??=id;stories.set(id,world);}switchStory(first);save();return;}const incoming=validate(parsed);delete incoming.primaryStoryId;if(!confirm(`匯入「${incoming.name}」的 ${incoming.nodes.length} 筆設定？這會取代目前白板，建議先匯出目前內容。`))return;checkpoint();state=incoming;nav=[];closeInspector();save();render();fit();toast('備份已載入。');}catch(err){toast('無法匯入：'+err.message);}finally{e.target.value='';}};
document.addEventListener('keydown',e=>{const editing=e.target.matches('input,textarea,select,[contenteditable]');if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();$('#search').focus();}if(e.key==='Escape'){endConnection();$('#mentionMenu').hidden=true;$('#searchResults').hidden=true;}if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'&&!editing){e.preventDefault();undo(e.shiftKey);}if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='y'&&!editing){e.preventDefault();undo(true);}if(e.key==='n'&&!editing&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!document.querySelector('dialog[open]'))startQuick();});
window.addEventListener('beforeunload',()=>persist());
window.addEventListener('pagehide',()=>{flushVersion();persist();});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'){flushVersion();persist();}});
function readLocal(key){return new Promise((resolve,reject)=>{const req=database.transaction('projects').objectStore('projects').get(key);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}
function downloadData(payload,name){const url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);}
window.worldluz={
 ready:appReady,snapshot:()=>JSON.parse(JSON.stringify(librarySnapshot())),getMeta:()=>({...cloudMeta}),toast,download:downloadData,
 onChange:listener=>changeListeners.add(listener),
 setMeta:async meta=>{const checkpoint=meta.owner!==cloudMeta.owner||meta.revision!==cloudMeta.revision||!meta.dirty;cloudMeta={...meta};if(checkpoint)await persist();else {clearTimeout(saveTimer);saveTimer=setTimeout(persist,180);}},
 applyRemote:(payload,meta)=>{flushVersion();deletedStory=null;state=loadLibrary(JSON.parse(JSON.stringify(payload)));resetStoryUI();baseline=structuredClone(librarySnapshot());if($('#storiesDialog').open)showShelf();cloudMeta={...meta};},
 backup:async(payload,label)=>{const item={payload:JSON.parse(JSON.stringify(payload)),label,at:new Date().toISOString()};if(!database){localStorage.setItem(KEY+'-backup',JSON.stringify(item));return;}await new Promise((resolve,reject)=>{const tx=database.transaction('projects','readwrite'),store=tx.objectStore('projects'),read=store.get('safety-backups');read.onsuccess=()=>store.put([item,...(read.result||[])].slice(0,3),'safety-backups');tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);});},
 latestBackup:async()=>database?(await readLocal('safety-backups'))?.[0]:JSON.parse(localStorage.getItem(KEY+'-backup')||'null')
};
(async()=>{try{database=await openDatabase();const [saved,meta]=await Promise.all([readLocal('current'),readLocal('cloud-meta')]);if(saved){state=loadLibrary(saved);cloudMeta=meta||{...cloudMeta,edited:true,dirty:true};}}catch(e){database=null;try{cloudMeta=JSON.parse(localStorage.getItem(KEY+'-meta')||'null')||{...cloudMeta,edited:!!localStorage.getItem(KEY)};}catch{}}storageReady=true;baseline=structuredClone(librarySnapshot());render();fit();if(loadFailed)toast('舊版資料無法讀取，請匯入備份。');save(false);readyResolve();})();
// Automatic references are derived for display, leaving the author's text editable.
function termIndex() {
 const entries=new Map();
 for(const n of state.nodes) {
  const names=[n.name,...String(n.aliases||'').split(/[,，、\n]/)].map(s=>s.trim()).filter(Boolean);
  for(const name of names) {
   if(!entries.has(name))entries.set(name,[]);
   if(!entries.get(name).includes(n.id))entries.get(name).push(n.id);
  }
 }
 return entries;
}
function termMatches(text,self,index=termIndex()) {
 const names=[...index.keys()].sort((a,b)=>b.length-a.length);
 if(!names.length)return [];
 const pattern=new RegExp(names.map(s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|'),'gu');
 const matches=[];
 for(const m of text.matchAll(pattern)) {
  // Latin names match whole words; Chinese names work inside ordinary sentences.
  const before=text[m.index-1]||'',after=text[m.index+m[0].length]||'';
  if((/^[\w]/.test(m[0])&&/[\w]/.test(before))||(/[\w]$/.test(m[0])&&/[\w]/.test(after)))continue;
  const ids=index.get(m[0]);
  if(ids.length===1&&ids[0]!==self)matches.push({start:m.index,end:m.index+m[0].length,id:ids[0],label:m[0]});
 }
 return matches;
}
function decorateTerms(root,self) {
 const index=termIndex();
 const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
 const texts=[];while(walker.nextNode())texts.push(walker.currentNode);
 for(const text of texts) {
  if(text.parentElement?.closest('a'))continue;
  const matches=termMatches(text.textContent,self,index);if(!matches.length)continue;
  const fragment=document.createDocumentFragment();let cursor=0;
  for(const match of matches) {
   fragment.append(text.textContent.slice(cursor,match.start));
   const a=document.createElement('a');a.className='mention automatic-term';a.dataset.ref=match.id;a.tabIndex=0;a.textContent=match.label;
   fragment.append(a);cursor=match.end;
  }
  fragment.append(text.textContent.slice(cursor));text.replaceWith(fragment);
 }
}
function organizationCycle(id,parent) {
 const seen=new Set([id]);
 while(parent){if(seen.has(parent))return true;seen.add(parent);parent=node(parent)?.organization;}
 return false;
}
function termContext(n) {
 return [['continent','大陸'],['town','城鎮'],['organization','隸屬'],['location','所在地']]
  .filter(([key])=>node(n[key])).map(([key,label])=>label+' · '+node(n[key]).name).join('　');
}
function mountTermFields(n) {
 const fields=document.createElement('div');fields.className='term-fields';
 fields.innerHTML='<label>別名<input data-term-field="aliases" aria-label="別名" placeholder="以逗號分隔，例如小艾、繪圖師" value="'+esc(n.aliases||'')+'"></label><label>分類<input data-term-field="category" aria-label="分類" placeholder="例如主角、敵對勢力、王室" value="'+esc(n.category||'')+'"></label><label>備註<textarea data-term-field="memo" aria-label="備註" placeholder="身分、職位、所屬派系，或需要留意的設定">'+esc(n.memo||'')+'</textarea></label>';
 $('#inspector .field-grid').after(fields);
 for(const input of fields.querySelectorAll('[data-term-field]')) {
  input.onfocus=checkpoint;
  input.oninput=()=>{n[input.dataset.termField]=input.value;save();renderCards();renderEdges();updateRelated();};
 }
}
function renderGlossary() {
 const query=$('#glossarySearch').value.trim().toLocaleLowerCase();const type=$('#glossaryType').value;
 const list=state.nodes.filter(n=>(!type||n.type===type)&&[n.name,n.aliases,n.category,n.memo,termContext(n)].join(' ').toLocaleLowerCase().includes(query));
 $('#glossaryRows').innerHTML=list.map(n=>'<button class="glossary-row" data-term-open="'+esc(n.id)+'">'+(cardImages(n)[0]?imageHTML(cardImages(n)[0],n.name):'<span class="term-icon">'+TYPES[n.type][1]+'</span>')+'<span><strong>'+esc(n.name)+'</strong><small>'+esc([TYPES[n.type][0],n.category,termContext(n)].filter(Boolean).join(' · '))+'</small><span>'+esc(n.memo||'')+'</span></span></button>').join('')||'<p class="empty">沒有符合的詞條，可以新增一筆。</p>';
}
$('#glossaryType').insertAdjacentHTML('beforeend',Object.entries(TYPES).map(([key,value])=>'<option value="'+key+'">'+value[0]+'</option>').join(''));
$('#glossaryBtn').onclick=()=>{renderGlossary();$('#glossaryDialog').showModal();$('#glossarySearch').focus();};
$('#closeGlossary').onclick=()=>$('#glossaryDialog').close();
$('#glossarySearch').oninput=renderGlossary;$('#glossaryType').onchange=renderGlossary;
$('#newTerm').onclick=()=>{$('#glossaryDialog').close();showAdd('character');};
$('#glossaryRows').onclick=e=>{const row=e.target.closest('[data-term-open]');if(row){$('#glossaryDialog').close();openNode(row.dataset.termOpen,true,true);}};
var previewId='',previewTimer;
function hideTermPreview(){clearTimeout(previewTimer);$('#termPreview').hidden=true;previewId='';}
function showTermPreview(id,rect) {
 const n=node(id);if(!n)return;
 const preview=$('#termPreview');clearTimeout(previewTimer);
 if(previewId!==id||preview.hidden) {
  preview.innerHTML=(cardImages(n)[0]?imageHTML(cardImages(n)[0],n.name,'term-cover'):'')+'<div class="term-preview-content"><strong>'+esc(n.name)+'</strong><small>'+esc([TYPES[n.type][0],n.category,n.status].filter(Boolean).join(' · '))+'</small><p>'+esc(termContext(n))+'</p><div class="term-full-body">'+sanitize(resolvedBody(n,false))+'</div>'+(n.memo?'<p><b>備註</b><br>'+esc(n.memo)+'</p>':'')+'<button data-preview-open="'+esc(n.id)+'">開啟與編輯</button></div>';
  previewId=id;preview.hidden=false;
 }
 const below=innerHeight-rect.bottom-16,above=rect.top-16;
 preview.style.maxHeight=Math.max(100,Math.min(innerHeight*.7,Math.max(below,above)))+'px';
 const width=preview.offsetWidth,height=preview.offsetHeight;
 preview.style.left=Math.max(8,Math.min(innerWidth-width-8,rect.left))+'px';
 preview.style.top=Math.max(8,below>=height?rect.bottom+8:rect.top-height-8)+'px';
}
function editorTermAt(e) {
 const editor=e.target.closest('#bodyEditor');if(!editor)return null;
 const range=document.caretRangeFromPoint?.(e.clientX,e.clientY);const text=range?.startContainer;
 if(text?.nodeType!==3||!editor.contains(text))return null;
 for(const match of termMatches(text.textContent,selected)) {
  if(range.startOffset<match.start||range.startOffset>match.end)continue;
  const word=document.createRange();word.setStart(text,match.start);word.setEnd(text,match.end);
  const rect=[...word.getClientRects()].find(r=>e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom);
  if(rect)return {id:match.id,rect};
 }
 return null;
}
document.addEventListener('pointermove',e=>{
 if(e.target.closest('#termPreview')){clearTimeout(previewTimer);return;}
 const link=e.target.closest('[data-ref]');
 const hit=link?{id:link.dataset.ref,rect:link.getBoundingClientRect()}:editorTermAt(e);
 if(hit){showTermPreview(hit.id,hit.rect);return;}
 clearTimeout(previewTimer);previewTimer=setTimeout(hideTermPreview,180);
});
document.addEventListener('focusin',e=>{const link=e.target.closest('[data-ref]');if(link)showTermPreview(link.dataset.ref,link.getBoundingClientRect());});
document.addEventListener('keydown',e=>{if(e.key==='Escape')hideTermPreview();});
document.addEventListener('scroll',e=>{if(!$('#termPreview').contains(e.target))hideTermPreview();},true);
document.addEventListener('click',e=>{const button=e.target.closest('[data-preview-open]');if(button){hideTermPreview();openNode(button.dataset.previewOpen,true,true);}});
$('#termPreview').addEventListener('pointerleave',hideTermPreview);

/* World chronology. Dates are derived from prose; corrections stay with their source. */
'use strict';
(()=>{
 const panel=$('#timelinePanel');
 let refreshTimer,filter='',editing=null;
 const calendars=()=>Array.isArray(state.calendars)?state.calendars:(typeof DEFAULT_CALENDARS!=='undefined'?DEFAULT_CALENDARS:[]);
 const escapePattern=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
 const year=s=>s==='元'?1:Number(s.replace(/[０-９]/g,c=>String(c.charCodeAt(0)-65248)));
 function textOf(html){const el=document.createElement('div');el.innerHTML=html||'';el.querySelectorAll('br').forEach(n=>n.replaceWith('\n'));el.querySelectorAll('p,div,li').forEach(n=>n.append('\n'));return el.textContent;}
 function offsets(){
  const result=new Map();let offset=0;
  for(const [i,c] of calendars().entries()){
   if(i){const previous=calendars()[i-1];if(!Number.isInteger(previous.end))break;offset+=previous.end-previous.start+(c.join==='same'?0:1);}
   result.set(c.name,offset-c.start);
  }
  return result;
 }
 function calendarName(value){if(!value)return '';return calendars().map(c=>c.name).sort((a,b)=>b.length-a.length).find(name=>value.endsWith(name))||value.replace(/^(?:發生於|發生在|時間為|時間是|直到|到了|於|在|約)+/u,'');}
 function extract(){
  const entries=[],known=calendars().map(c=>escapePattern(c.name)).sort((a,b)=>b.length-a.length);
  const calendar=known.length?'(?:'+known.join('|')+'|[\\p{L}]{1,12}歷)':'[\\p{L}]{1,12}歷';
  const number='(?:元|[0-9０-９]+)';
  const pattern=new RegExp('(?<approx>約\\s*)?(?<calendar>'+calendar+')\\s*(?<year>'+number+')\\s*年(?:\\s*(?:至|到|[-—～~])\\s*(?:(?<endCalendar>'+calendar+')\\s*)?(?<end>'+number+')\\s*年)?','gu');
  const relative=/(?:[一二三四五六七八九十百\d]+年[後前]|同年(?:春天|夏天|秋天|冬天|春|夏|秋|冬)?|翌年|隔年)/gu;
  for(const n of state.nodes){
   for(const field of ['birth','death','yearStart','yearEnd'])if(n[field]&&Number.isInteger(n[field].year)){
    const date=n[field],key='structured:'+field;entries.push({key,nodeId:n.id,field,quote:n.name+' · '+({birth:'出生',death:'死亡',yearStart:'開始',yearEnd:'結束'}[field]),label:date.era+' '+date.year+' 年',calendar:date.era,year:date.year,end:null,endCalendar:date.era,approx:false,kind:'事件',relative:false,...(n.timelineOverrides?.[key]||{})});
   }
   const counts=new Map();
   for(const [field,content] of [['name',n.name],['body',textOf(n.body)],['memo',n.memo||'']]){
    const sentences=String(content).split(/(?<=[。！？\n])/u);
    for(const sentence of sentences){
     const matches=[...sentence.matchAll(pattern),...sentence.matchAll(relative)].sort((a,b)=>a.index-b.index);
     for(const match of matches){
      const signature=JSON.stringify([field,sentence,match[0]]),occurrence=counts.get(signature)||0;counts.set(signature,occurrence+1);
      const key=signature+':'+occurrence;
      const g=match.groups;
      const entry={key,nodeId:n.id,field,quote:sentence.trim(),label:match[0],calendar:calendarName(g?.calendar),year:g?year(g.year):null,end:g?.end?year(g.end):null,endCalendar:calendarName(g?.endCalendar||g?.calendar),approx:!!g?.approx,kind:'事件',relative:!g};
      const override=n.timelineOverrides?.[key];
      if(override&&typeof override==='object')Object.assign(entry,override,{key,nodeId:n.id,field,quote:sentence.trim(),label:match[0]});
      entries.push(entry);
     }
    }
   }
  }
  return entries;
 }
 function assess(entry,map){
  const issues=[],c=calendars().find(c=>c.name===entry.calendar);
  if(entry.year===null||entry.year==='')issues.push('相對時間尚未定位，請指定曆法與年份');
  else if(!c)issues.push('尚未設定此曆法的銜接');
  else if(!map.has(c.name))issues.push('前一曆法缺少結束年份，暫時無法跨曆法排序');
  if(c&&Number.isFinite(entry.year)&&(entry.year<c.start||(Number.isInteger(c.end)&&entry.year>c.end)))issues.push('年份超出曆法範圍');
  let sort=map.has(entry.calendar)&&Number.isFinite(entry.year)?map.get(entry.calendar)+entry.year:null;
  if(entry.end!==null&&entry.end!==''){
   const endCalendar=entry.endCalendar||entry.calendar,endC=calendars().find(c=>c.name===endCalendar);
   if(!endC||!map.has(endCalendar))issues.push('結束時間的曆法尚未銜接');
   else {if(entry.end<endC.start||(Number.isInteger(endC.end)&&entry.end>endC.end))issues.push('結束年份超出曆法範圍');if(sort!==null&&map.get(endCalendar)+entry.end<sort)issues.push('結束時間早於開始時間');}
  }
  return {...entry,sort,issues};
 }
 function dateLabel(e){return (e.approx?'約 ':'')+(e.calendar||'時間待定')+' '+(e.year??'')+(e.year!==null?' 年':'')+(e.end!==null&&e.end!==''?' 至 '+(e.endCalendar||e.calendar)+' '+e.end+' 年':'');}
 function render(){
  if(panel.hidden)return;
  const map=offsets(),entries=extract().map(e=>assess(e,map));
  const relevant=e=>!filter||e.nodeId===filter||refs(node(e.nodeId)).includes(filter);
  const active=entries.filter(e=>!e.excluded&&relevant(e)).sort((a,b)=>(a.sort??Infinity)-(b.sort??Infinity)||a.calendar.localeCompare(b.calendar)||a.nodeId.localeCompare(b.nodeId));
  const pending=active.filter(e=>e.issues.length).length;
  panel.innerHTML='<div class="dialog-head"><h2>世界年表</h2><button id="closeTimeline" aria-label="關閉年表">✕</button></div><div class="timeline-actions"><button id="calendarSettings">曆法設定</button><button id="addTimePoint">＋ 時間點</button></div><select id="timelineFilter" aria-label="年表篩選"><option value="">整個劇本</option>'+state.nodes.map(n=>'<option value="'+esc(n.id)+'" '+(filter===n.id?'selected':'')+'>'+esc(n.name)+'</option>').join('')+'</select><p class="timeline-status">'+active.length+' 個時間點 · '+pending+' 項待確認</p><p class="timeline-help">依年份排列。同年事件先後未定；可由原文補充。回憶、預言、傳聞會保留標示。</p>';
  if(!calendars().length)panel.insertAdjacentHTML('beforeend','<p class="timeline-warning">先設定曆法順序與銜接，才能排列跨曆法的時間。</p>');
  let previous='';
  for(const e of active){
   const group=e.sort===null?'待定位':String(e.sort);
   if(group!==previous){const h=document.createElement('h3');h.className='timeline-year';h.textContent=e.sort===null?'時間待定位':dateLabel({...e,end:null});panel.append(h);previous=group;}
   const item=document.createElement('article');item.className='timeline-item';
   item.innerHTML='<strong>'+esc(dateLabel(e))+'</strong><small>'+esc(e.kind)+(e.corrected?' · 已手動修正':'')+'</small><button class="timeline-source">'+esc(node(e.nodeId).name)+'</button><p>'+esc(e.quote)+'</p>'+e.issues.map(issue=>'<p class="timeline-warning">'+esc(issue)+'</p>').join('')+'<button class="timeline-edit">修正／標記</button>';
   item.querySelector('.timeline-source').onclick=()=>openSource(e);
   item.querySelector('.timeline-edit').onclick=()=>editEntry(e);
   panel.append(item);
  }
  if(!active.length)panel.insertAdjacentHTML('beforeend','<p>寫下「格蘭歷 110 年」等時間，年表便會列出對應原句。也可以先新增時間點。</p>');
  const excluded=entries.filter(e=>e.excluded&&relevant(e));
  if(excluded.length){const details=document.createElement('details');details.innerHTML='<summary>已排除 '+excluded.length+' 筆</summary>';for(const e of excluded){const b=document.createElement('button');b.textContent=node(e.nodeId).name+' · '+e.label+'（恢復）';b.onclick=()=>{checkpoint();delete node(e.nodeId).timelineOverrides[e.key];save();render();};details.append(b);}panel.append(details);}
  $('#closeTimeline').onclick=()=>panel.hidden=true;$('#calendarSettings').onclick=openCalendars;$('#addTimePoint').onclick=addPoint;
  $('#timelineFilter').onchange=e=>{filter=e.target.value;render();};
 }
 function openSource(e){
  openNode(e.nodeId,true,true);
  if(['birth','death','yearStart','yearEnd'].includes(e.field)){const label={birth:'出生年份',death:'死亡年份',yearStart:'事件開始',yearEnd:'事件結束'}[e.field];const field=$('#inspector').querySelector('[aria-label="'+label+'年"]');field?.scrollIntoView({block:'center'});field?.focus();return;}
  if(node(selected)?.notesCollapsed){node(selected).notesCollapsed=false;renderInspector();}
  const editor=e.field==='name'?$('#nodeName'):e.field==='memo'?$('#inspector [data-term-field="memo"]'):$('#bodyEditor');
  editor.scrollIntoView({block:'center'});editor.focus();
  if(editor.setSelectionRange){const at=editor.value.indexOf(e.label);if(at>=0)editor.setSelectionRange(at,at+e.label.length);return;}
  const walker=document.createTreeWalker(editor,NodeFilter.SHOW_TEXT);while(walker.nextNode()){const t=walker.currentNode,at=t.textContent.indexOf(e.label);if(at<0)continue;const range=document.createRange();range.setStart(t,at);range.setEnd(t,at+e.label.length);getSelection().removeAllRanges();getSelection().addRange(range);t.parentElement.scrollIntoView({block:'center'});break;}
 }
 function dialog(id,html){let d=$('#'+id);if(!d){d=document.createElement('dialog');d.id=id;document.body.append(d);}d.innerHTML=html;d.showModal();return d;}
 function openCalendars(){
  const d=dialog('calendarDialog','<form id="calendarForm"><div class="dialog-head"><h2>曆法設定</h2><button type="button" id="closeCalendars">✕</button></div><p>按由早到晚排列。下一套曆法可在前一套的最後一年改元，或於下一年開始。元年以 1 表示。</p><div id="calendarRows"></div><button type="button" id="addCalendar">＋ 新增曆法</button><p id="calendarError" role="alert"></p><button class="primary">儲存曆法</button></form>');
  function row(c={name:'',start:1,end:null,join:'next'}){
   const el=document.createElement('fieldset');el.className='calendar-row';el.innerHTML='<label>曆法名稱<input name="name" required value="'+esc(c.name)+'" placeholder="例如格蘭歷"></label><label>起始年<input name="start" type="number" min="0" step="1" required value="'+esc(c.start)+'"></label><label>最後一年<input name="end" type="number" min="0" step="1" value="'+esc(c.end??'')+'" placeholder="仍在使用可留空"></label><label>接續前一曆法<select name="join"><option value="next">下一年開始</option><option value="same">同一年改曆</option></select></label><div><button type="button" data-up>↑ 提前</button><button type="button" data-remove>移除</button></div>';el.querySelector('[name=join]').value=c.join;el.querySelector('[data-up]').onclick=()=>{if(el.previousElementSibling)el.before(el.previousElementSibling);};el.querySelector('[data-remove]').onclick=()=>el.remove();$('#calendarRows').append(el);
  }
  calendars().forEach(row);if(!calendars().length)row();$('#addCalendar').onclick=()=>row();$('#closeCalendars').onclick=()=>d.close();
  $('#calendarForm').onsubmit=e=>{e.preventDefault();const list=[...d.querySelectorAll('.calendar-row')].map(r=>({name:r.querySelector('[name=name]').value.trim(),start:Number(r.querySelector('[name=start]').value),end:r.querySelector('[name=end]').value===''?null:Number(r.querySelector('[name=end]').value),join:r.querySelector('[name=join]').value}));
   const invalid=list.some((c,i)=>!c.name||!Number.isSafeInteger(c.start)||c.start<0||(c.end!==null&&(!Number.isSafeInteger(c.end)||c.end<c.start))||(i<list.length-1&&c.end===null));
   if(invalid||new Set(list.map(c=>c.name)).size!==list.length){$('#calendarError').textContent='名稱須唯一，年份須為非負整數；有後續曆法時，請填最後一年，且不得早於起始年。';return;}
   checkpoint();state.calendars=list;save();d.close();render();};
 }
 function editEntry(entry){
  editing={entry,story:activeStory};
  const d=dialog('timeEditDialog','<form id="timeEditForm"><div class="dialog-head"><h2>修正時間點</h2><button type="button" id="closeTimeEdit">✕</button></div><p>'+esc(entry.quote)+'</p><label>曆法<input name="calendar" required value="'+esc(entry.calendar)+'" list="calendarNames"></label><datalist id="calendarNames">'+calendars().map(c=>'<option value="'+esc(c.name)+'">').join('')+'</datalist><label>開始年<input name="year" type="number" min="0" step="1" required value="'+esc(entry.year??'')+'"></label><label>結束曆法<input name="endCalendar" value="'+esc(entry.endCalendar)+'" list="calendarNames"></label><label>結束年（可留空）<input name="end" type="number" min="0" step="1" value="'+esc(entry.end??'')+'"></label><label><input name="approx" type="checkbox" '+(entry.approx?'checked':'')+'> 約略時間</label><label>內容性質<select name="kind">'+['事件','回憶','預言','傳聞','刻意設定'].map(k=>'<option>'+k+'</option>').join('')+'</select></label><p>修正會套用到年表，原文可由來源連結編輯。原句修改後會重新辨識時間。相對時間請先確認參照事件，再填年份。</p><div class="timeline-actions"><button class="primary">儲存修正</button><button type="button" id="excludeTime">排除這筆</button><button type="button" id="restoreTime">恢復自動辨識</button></div></form>');
  d.querySelector('[name=kind]').value=entry.kind;$('#closeTimeEdit').onclick=()=>d.close();
  function commit(value){if(editing.story!==activeStory||!node(entry.nodeId)){d.close();return;}checkpoint();const n=node(entry.nodeId);n.timelineOverrides??={};if(value)n.timelineOverrides[entry.key]=value;else delete n.timelineOverrides[entry.key];save();d.close();render();}
  $('#excludeTime').onclick=()=>commit({excluded:true});$('#restoreTime').onclick=()=>commit(null);
  $('#timeEditForm').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);commit({calendar:f.get('calendar').trim(),year:Number(f.get('year')),endCalendar:f.get('endCalendar').trim()||f.get('calendar').trim(),end:f.get('end')===''?null:Number(f.get('end')),approx:f.has('approx'),kind:f.get('kind'),relative:false,corrected:true});};
 }
 function addPoint(){
  const d=dialog('newTimeDialog','<form id="newTimeForm"><div class="dialog-head"><h2>新增時間點</h2><button type="button" id="closeNewTime">✕</button></div><label>事件名稱<input name="title" required placeholder="主角離開故鄉"></label><label>曆法<input name="calendar" required placeholder="格蘭歷"></label><label>年份<input name="year" required type="number" min="0" step="1" value="1"></label><button class="primary">新增事件</button></form>');
  d.querySelector('[name=calendar]').value=calendars().at(-1)?.name||'';$('#closeNewTime').onclick=()=>d.close();
  $('#newTimeForm').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);if(!confirmDuplicateName(f.get('title').trim()))return;checkpoint();const n=mk(uid(),'event',f.get('title').trim(),120,120,esc(f.get('calendar').trim()+' '+f.get('year')+' 年，'+f.get('title').trim()+'。'));state.nodes.push(n);save();d.close();window.worldTimeline.refresh();renderCards();openNode(n.id,true,true);};
 }
 window.worldTimeline={extract,offsets,assess,dirty:true,refresh(){this.dirty=true;clearTimeout(refreshTimer);if(!panel.hidden)refreshTimer=setTimeout(()=>{this.dirty=false;render();},200);},reset(){filter='';for(const id of ['calendarDialog','timeEditDialog','newTimeDialog'])$('#'+id)?.close();this.refresh();}};
 $('#timelineBtn').onclick=()=>{panel.hidden=!panel.hidden;if(!panel.hidden)render();};
})();
