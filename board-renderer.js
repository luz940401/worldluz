/* Incremental view caches: never serialized into story data. */
'use strict';
let measuringCardLayout=false;
const cardDOM=new Map(),cardRenderKeys=new Map(),edgePaths=new Map(),edgeRecords=new Map(),edgeAdjacency=new Map(),measuredHeights=new Map();
let namesKey='',nameVersion=0,nameMap=new Map(),namesPattern=null,nodeMap=new Map(),bodyCache=new Map(),linksKey='',linksCache=[],nodeList=null;
function prepareBoardIndex(){
 nodeMap=new Map(state.nodes.map(n=>[n.id,n]));nodeList=state.nodes;
 const key=JSON.stringify(state.nodes.map(n=>[n.id,n.name,n.aliases]));if(key===namesKey)return;
 namesKey=key;nameVersion++;nameMap=new Map();bodyCache.clear();
 for(const n of state.nodes)for(const name of [n.name,...String(n.aliases||'').split(/[,，、\n]/)].map(x=>x.trim()).filter(Boolean)){if(!nameMap.has(name))nameMap.set(name,[]);if(!nameMap.get(name).includes(n.id))nameMap.get(name).push(n.id);}
 const names=[...nameMap.keys()].sort((a,b)=>b.length-a.length);namesPattern=names.length?new RegExp(names.map(s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|'),'gu'):null;
}
node=function(id){if(nodeList!==state.nodes)prepareBoardIndex();const n=nodeMap.get(id);return n||state.nodes.find(n=>n.id===id);};
termIndex=function(){return nameMap;};
termMatches=function(text,self,index){if(!index){prepareBoardIndex();index=nameMap;}if(!namesPattern)return [];const matches=[];for(const m of text.matchAll(namesPattern)){const before=text[m.index-1]||'',after=text[m.index+m[0].length]||'';if((/^\w/.test(m[0])&&/\w/.test(before))||(/\w$/.test(m[0])&&/\w/.test(after)))continue;const ids=index.get(m[0]);if(ids?.length===1&&ids[0]!==self)matches.push({start:m.index,end:m.index+m[0].length,id:ids[0],label:m[0]});}return matches;};
const uncachedResolvedBody=resolvedBody;
resolvedBody=function(n,automatic=true){const key=JSON.stringify([n.body,nameVersion,automatic]);let entries=bodyCache.get(n.id);if(!entries){entries=new Map();bodyCache.set(n.id,entries);}if(entries.has(key))return entries.get(key);const html=uncachedResolvedBody(n,automatic);if(entries.size>4)entries.clear();entries.set(key,html);return html;};
const refsCache=new Map();const uncachedRefs=refs;
refs=function(n){const key=JSON.stringify([n.body,n.importedMentions,nameVersion]);const old=refsCache.get(n.id);if(old?.key===key)return old.refs;const result=uncachedRefs(n);refsCache.set(n.id,{key,refs:result});return result;};
const uncachedLinks=allLinks;
allLinks=function(){prepareBoardIndex();const key=JSON.stringify([nameVersion,state.relations,state.nodes.map(n=>[n.id,n.body,n.parentId,n.treeParent,n.continent,n.town,n.organization,n.location,n.importedMentions])]);if(key!==linksKey){linksKey=key;linksCache=uncachedLinks();}return linksCache;};
function actualCardHeight(n){if(view.z<.35)return cardHeight(n)||cardSize(n).minHeight;if(n.collapsed)return measuredHeights.get(n.id)||cardSize(n).minHeight;return cardHeight(n)||Math.min(cardMaxHeight(n),Math.max(measuredHeights.get(n.id)||0,cardSize(n).minHeight));}
const sizeObserver=new ResizeObserver(entries=>{for(const {target,borderBoxSize} of entries){const h=borderBoxSize?.[0]?.blockSize;if(h&&target.dataset.lod!=='low'&&!target.hidden){measuredHeights.set(target.dataset.id,h);scheduleConnectedEdges(target.dataset.id);}}});
function cardMetadata(n){let html='<div class="campaign-badges">';if(n.source)html+='<span class="source-badge source-'+SOURCES.indexOf(n.source)+'">'+esc(n.source)+'</span>';if(n.type==='character')html+='<span>'+esc(({封印:'🔒 ',失蹤:'？ '}[n.lifeStatus]||'')+(n.lifeStatus||'未知'))+'</span>';html+='</div>';let age='';if(n.type==='character'){const dead=n.lifeStatus==='死亡',value=characterAge(n,dead?n.death:currentCampaignYear());age=(dead?'享年：':'年齡：')+(value===null?'未知':value+' 歲');}if(n.type==='event')age=participants(n).map(p=>p.name+'：'+(characterAge(p,n.yearStart)??'未知')+' 歲').join(' · ');return html+(age?'<div class="age-info">'+esc(age)+'</div>':'');}
function setCardAttribute(el,key,value){if(el.getAttribute(key)!==String(value))el.setAttribute(key,value);}
function cardStyle(el,key,value){if(el.style.getPropertyValue(key)!==value)el.style.setProperty(key,value);}
function cardMarkup(n,low,count,hasChildren){const t=TYPES[n.type];return '<div class="card-top">'+(!low&&cardImages(n)[0]?'<div class="card-image-frame">'+imageHTML(cardImages(n)[0],n.name,'',measuringCardLayout)+'</div>':'')+(n.pinned?'<span class="pin">固定</span>':'')+'<span class="type">'+t[1]+' '+t[0]+'</span><h3>'+esc(n.name||'未命名')+'</h3>'+(!low?cardMetadata(n):'')+'</div>'+(!low?'<div class="card-actions"><button data-fold aria-expanded="'+!n.collapsed+'">'+(n.collapsed?'展開內容':'收合內容')+'</button>'+(cardHeight(n)?'<button data-auto-size>全文高度</button>':'')+(hasChildren?'<button data-branch="'+esc(n.id)+'" aria-expanded="'+!n.branchCollapsed+'">'+(n.branchCollapsed?'展開分支':'收合分支')+'</button>':'')+'</div><div class="desc">'+(resolvedBody(n)||'點開，開始寫下這段設定…')+'</div><div class="card-footer"><span>'+esc(n.status||node(n.organization)?.name||node(n.continent)?.name||'自由設定')+'</span><span>'+count+' 個連結 ↗</span></div>'+(!n.collapsed?'<span class="card-resize" title="拖曳調整寬高" aria-hidden="true">◢</span>':''):'');}
let lastPinnedKey='';
renderCards=function(){
 previousLow=view.z<.35;prepareBoardIndex();const links=allLinks(),counts=new Map(),children=new Set(state.nodes.map(n=>n.parentId)),ids=new Set(state.nodes.map(n=>n.id));for(const r of links){counts.set(r.from,(counts.get(r.from)||0)+1);counts.set(r.to,(counts.get(r.to)||0)+1);}
 const visible=focusRelations&&selected?connected(selected):null,low=view.z<.35;
 for(const [id,el] of cardDOM)if(!ids.has(id)){sizeObserver.unobserve(el);el.remove();cardDOM.delete(id);cardRenderKeys.delete(id);measuredHeights.delete(id);bodyCache.delete(id);}
 for(const n of state.nodes){let el=cardDOM.get(n.id);if(!el){el=document.createElement('article');el.tabIndex=0;el.setAttribute('role','button');el.dataset.id=n.id;$('#cards').append(el);cardDOM.set(n.id,el);sizeObserver.observe(el);}
 setCardAttribute(el,'aria-label','開啟 '+n.name);setCardAttribute(el,'class',['card',n.collapsed?'collapsed':'',cardHeight(n)?'sized':'',n.type==='note'?'note':'',n.id===selected?'selected':'',visible&&!visible.has(n.id)?'dim':'',n.source==='玩家推測'?'speculation':'',n.type==='character'&&n.lifeStatus==='死亡'?'deceased':''].filter(Boolean).join(' '));const hidden=hiddenByBranch(n);if(el.hidden!==hidden)el.hidden=hidden;setCardAttribute(el,'data-type',n.type);setCardAttribute(el,'data-lod',low?'low':'full');cardStyle(el,'left',n.x+'px');cardStyle(el,'top',n.y+'px');const size=cardSize(n);setCardAttribute(el,'data-size',n.size&&n.size!=='auto'?n.size:size.level);cardStyle(el,'--card-width',cardWidth(n)+'px');cardStyle(el,'--card-min-height',(cardHeight(n)||size.minHeight)+'px');cardStyle(el,'--card-max-height',cardMaxHeight(n)+'px');cardStyle(el,'--card-title',size.title+'px');cardStyle(el,'--thumb-height',size.thumbnail+'px');cardStyle(el,'width','var(--card-width)');cardStyle(el,'height',!n.collapsed&&cardHeight(n)?cardHeight(n)+'px':'');cardStyle(el,'--tone',TYPES[n.type][2]);
 const {x,y,...content}=n;const key=JSON.stringify([content,nameVersion,counts.get(n.id),children.has(n.id),state.currentYear,state.calendars,low,n.type==='event'?participants(n).map(p=>[p.name,p.birth]):null]);
 if(cardRenderKeys.get(n.id)!==key){el.innerHTML=cardMarkup(n,low,counts.get(n.id)||0,children.has(n.id));cardRenderKeys.set(n.id,key);scheduleConnectedEdges(n.id);}
 }
 const pinKey=JSON.stringify([state.nodes.filter(n=>n.pinned),nameVersion]);if(pinKey!==lastPinnedKey){lastPinnedKey=pinKey;renderPinned();}scheduleViewport();
};
function edgeGeometry(r){const a=node(r.from),b=node(r.to);if(!a||!b)return null;const ax=a.x+cardWidth(a)/2,ay=a.y+actualCardHeight(a)/2,bx=b.x+cardWidth(b)/2,by=b.y+actualCardHeight(b)/2,mid=(ax+bx)/2;return {ax,ay,bx,by,mid,d:`M ${ax} ${ay} C ${mid} ${ay},${mid} ${by},${bx} ${by}`};}
function updateEdge(id){const r=edgeRecords.get(id),path=edgePaths.get(id);if(!r||!path)return;const p=edgeGeometry(r);if(!p)return;if(path.getAttribute('d')===p.d)return;path.setAttribute('d',p.d);const text=path.nextElementSibling;text.setAttribute('x',p.mid);text.setAttribute('y',(p.ay+p.by)/2-8);}
let edgeFrame=0;const dirtyEdgeNodes=new Set();
function scheduleConnectedEdges(id){dirtyEdgeNodes.add(id);if(edgeFrame)return;edgeFrame=requestAnimationFrame(()=>{edgeFrame=0;const ids=new Set();for(const n of dirtyEdgeNodes)for(const id of edgeAdjacency.get(n)||[])ids.add(id);dirtyEdgeNodes.clear();for(const id of ids)updateEdge(id);scheduleViewport();});}
renderEdges=function(){const links=allLinks(),keep=new Set();edgeAdjacency.clear();for(const r of links){const a=node(r.from),b=node(r.to);if(!a||!b||hiddenByBranch(a)||hiddenByBranch(b)||r.mention&&!focusRelations||onlySelectedEdges&&(!selected||r.from!==selected&&r.to!==selected)||relationshipFilter&&relationCategory(r.label)!==relationshipFilter)continue;if(keep.has(r.id))continue;keep.add(r.id);edgeRecords.set(r.id,r);for(const id of [r.from,r.to]){if(!edgeAdjacency.has(id))edgeAdjacency.set(id,new Set());edgeAdjacency.get(id).add(r.id);}let path=edgePaths.get(r.id);if(!path){const g=document.createElementNS('http://www.w3.org/2000/svg','g');path=document.createElementNS(g.namespaceURI,'path');path.classList.add('edge');const text=document.createElementNS(g.namespaceURI,'text');text.classList.add('relation-text');text.setAttribute('text-anchor','middle');g.append(path,text);$('#edges').append(g);edgePaths.set(r.id,path);}const cat=relationCategory(r.label);path.style.stroke=RELATION_THEME[cat];if(cat==='敵對')path.setAttribute('stroke-dasharray','8 5');else path.removeAttribute('stroke-dasharray');if(path.nextElementSibling.textContent!==r.label)path.nextElementSibling.textContent=r.label;updateEdge(r.id);}
 for(const [id,path] of edgePaths)if(!keep.has(id)){path.parentElement.remove();edgePaths.delete(id);edgeRecords.delete(id);}scheduleViewport();};
let viewportFrame=0,interactionTimer,previousLow=null;
function scheduleViewport(){if(viewportFrame)return;viewportFrame=requestAnimationFrame(updateViewport);}
function updateViewport(){viewportFrame=0;const rect=$('#board').getBoundingClientRect(),margin=250/view.z,bounds={left:-view.x/view.z-margin,top:-view.y/view.z-margin,right:(rect.width-view.x)/view.z+margin,bottom:(rect.height-view.y)/view.z+margin},low=view.z<.35;
 $('#world').classList.toggle('lod-labels-hidden',view.z<.2);
 for(const n of state.nodes){const el=cardDOM.get(n.id);if(!el)continue;const outside=n.x+cardWidth(n)<bounds.left||n.y+actualCardHeight(n)<bounds.top||n.x>bounds.right||n.y>bounds.bottom;el.style.contentVisibility=outside?'hidden':'visible';el.style.containIntrinsicSize='auto '+actualCardHeight(n)+'px';}
 // A cubic Bezier stays inside its control point hull; keep potential crossings.
 for(const [id,path] of edgePaths){const p=edgeGeometry(edgeRecords.get(id));if(p)path.parentElement.style.display=Math.max(p.ax,p.bx)<bounds.left||Math.min(p.ax,p.bx)>bounds.right||Math.max(p.ay,p.by)<bounds.top||Math.min(p.ay,p.by)>bounds.bottom?'none':'';}
 $('#world').classList.toggle('lod-overview',low);
}

transform=function(){const world=$('#world');world.style.transform=`translate(${view.x}px,${view.y}px) scale(${view.z})`;world.style.willChange='transform';$('#zoomLabel').textContent=Math.round(view.z*100)+'%';clearTimeout(interactionTimer);interactionTimer=setTimeout(()=>{world.style.willChange='';if(previousLow!==(view.z<.35)){previousLow=view.z<.35;renderCards();}},150);scheduleViewport();};
const indexedOpenNode=openNode;openNode=function(...args){prepareBoardIndex();return indexedOpenNode(...args);};
cardHeights=function(){return new Map(state.nodes.map(n=>[n.id,actualCardHeight(n)]));};
prepareBoardIndex();render();transform();
