/* Additive campaign features. Sync transport and revision handling stay unchanged. */
'use strict';
const SOURCES=['GM裁定','官網','玩家遭遇','玩家推測'];
const LIFE_STATUSES=['存活','死亡','封印','失蹤','未知'];
function confirmDuplicateName(name,self=''){
 const names=String(name).split(/[,，、\n]/).map(x=>x.trim().toLocaleLowerCase()).filter(Boolean);
 const matches=state.nodes.filter(n=>n.id!==self&&[n.name,...String(n.aliases||'').split(/[,，、\n]/)].some(x=>names.includes(x.trim().toLocaleLowerCase())));
 return !matches.length||confirm('名稱或別名重複：'+matches.map(n=>n.name).join('、')+'。仍要保留這筆設定嗎？');
}
function parentOptions(n,q=''){
 const rank={world:0,continent:1,town:2,organization:3,character:4};
 return state.nodes.filter(p=>p.id!==n.id&&(p.id===n.parentId||((rank[p.type]??99)<(rank[n.type]??99)))&&[p.name,p.aliases||''].join(' ').toLowerCase().includes(q.toLowerCase()));
}
const baseInspector=renderInspector;
renderInspector=function(){baseInspector();const n=node(selected);if(!n)return;
 const section=document.createElement('section');section.className='campaign-fields';section.innerHTML='<div class="section-title">分類與來源</div><label>搜尋上層卡片<input id="parentSearch" placeholder="名稱或別名"></label><label>上層卡片<select id="parentId"></select></label><label>資料來源<select id="source">'+SOURCES.map(x=>'<option>'+x+'</option>').join('')+'</select></label>'+(n.type==='character'?'<label>生命狀態<select id="lifeStatus">'+LIFE_STATUSES.map(x=>'<option>'+x+'</option>').join('')+'</select></label>':'');
 $('#inspector .field-grid').after(section);
 const options=()=>{$('#parentId').innerHTML='<option value="">未分類</option>'+parentOptions(n,$('#parentSearch').value).map(p=>'<option value="'+esc(p.id)+'">'+esc(p.name)+' · '+TYPES[p.type][0]+'</option>').join('');$('#parentId').value=n.parentId||'';};options();$('#parentSearch').oninput=options;
 for(const key of ['parentId','source','lifeStatus']){const el=$('#'+key);if(!el)continue;el.value=n[key]||({source:'GM裁定',lifeStatus:'未知'}[key]||'');el.onchange=()=>{checkpoint();n[key]=el.value;save();render();};}
 for(const key of n.type==='character'?['birth','death']:n.type==='event'?['yearStart','yearEnd']:[]){
 const label={birth:'出生年份',death:'死亡年份',yearStart:'事件開始',yearEnd:'事件結束'}[key];const row=document.createElement('label');row.textContent=label;const era=document.createElement('input');era.placeholder='紀元，例如古神歷';era.setAttribute('aria-label',label+'紀元');era.value=n[key]?.era||'';const year=document.createElement('input');year.type='number';year.step='1';year.placeholder='年份，元年填 1';year.setAttribute('aria-label',label+'年');year.value=n[key]?.year??'';row.append(era,year);section.append(row);
 const change=()=>{if(year.value!==''&&!Number.isInteger(Number(year.value)))return;checkpoint();n[key]=era.value.trim()&&year.value!==''?{era:era.value.trim(),year:Number(year.value)}:null;save();render();};era.onchange=year.onchange=change;
 }
 const alias=$('[data-term-field="aliases"]');alias.addEventListener('change',()=>{if(!confirmDuplicateName(alias.value,n.id))toast('請修改重複別名；重名不會自動連結到任一人物。');});
};
const TYPE_THEME={world:{color:'#ad801c',icon:'✺'},continent:{color:'#286047',icon:'◎'},town:{color:'#418654',icon:'⌂'},organization:{color:'#8052a1',icon:'◈'},character:{color:'#3476aa',icon:'♙'},event:{color:'#c77425',icon:'◇'},foreshadow:{color:'#b74545',icon:'✦'},task:{color:'#22858a',icon:'⚑'},note:{color:'#777777',icon:'▤'}};
for(const [type,t] of Object.entries(TYPE_THEME)){TYPES[type][1]=t.icon;TYPES[type][2]=t.color;}
function resolveNamedCard(name){const q=name.trim().toLocaleLowerCase();const matches=state.nodes.filter(n=>[n.name,...String(n.aliases||'').split(/[,，、\n]/)].some(s=>s.trim().toLocaleLowerCase()===q));return matches.length===1?matches[0]:null;}
function inlineMarkdown(text){
 const fragment=document.createDocumentFragment(),pattern=/\[\[([^\]\n]+)\]\]|\*\*([^*\n]+)\*\*|\*([^*\n]+)\*/g;let at=0;
 for(const match of text.matchAll(pattern)){fragment.append(document.createTextNode(text.slice(at,match.index)));let el;
 if(match[1]){const target=resolveNamedCard(match[1]);el=document.createElement(target?'a':'span');el.textContent=match[1];el.className=target?'mention':'missing-link';el.title=target?'開啟 '+target.name:'找不到唯一的卡片：'+match[1];if(target){el.dataset.ref=target.id;el.contentEditable='false';}}
 else {el=document.createElement(match[2]?'strong':'em');el.textContent=match[2]||match[3];}fragment.append(el);at=match.index+match[0].length;}
 fragment.append(document.createTextNode(text.slice(at)));return fragment;
}
function markdownBody(html){
 const root=document.createElement('template');root.innerHTML=html;const walker=document.createTreeWalker(root.content,NodeFilter.SHOW_TEXT);const texts=[];while(walker.nextNode())if(!walker.currentNode.parentElement?.closest('a,strong,b,em,i'))texts.push(walker.currentNode);
 for(const text of texts){const fragment=document.createDocumentFragment();const lines=text.data.split('\n');lines.forEach((line,i)=>{const heading=/^(#{1,6})\s+(.+)$/.exec(line),list=/^\s*(?:([-*])|\d+\.)\s+(.+)$/.exec(line);if(heading){const h=document.createElement('h'+heading[1].length);h.append(inlineMarkdown(heading[2]));fragment.append(h);}else if(list){const ul=document.createElement(list[1]?'ul':'ol'),li=document.createElement('li');li.append(inlineMarkdown(list[2]));ul.append(li);fragment.append(ul);}else{if(i)fragment.append(document.createElement('br'));fragment.append(inlineMarkdown(line));}});text.replaceWith(fragment);}return root;
}
const rawResolvedBody=resolvedBody;
resolvedBody=function(n,automatic=true){const raw=rawResolvedBody(n,false);if(!automatic)return raw;const root=markdownBody(raw);decorateTerms(root.content,n.id);return root.innerHTML;};
function hiddenByBranch(n){let p=n.parentId,seen=new Set([n.id]);while(p&&!seen.has(p)){seen.add(p);const parent=node(p);if(!parent)return false;if(parent.branchCollapsed)return true;p=parent.parentId;}return false;}
const baseCards=renderCards;
renderCards=function(){baseCards();for(const el of $('#cards').children){const n=node(el.dataset.id);el.hidden=hiddenByBranch(n);el.classList.toggle('speculation',n.source==='玩家推測');el.classList.toggle('deceased',n.type==='character'&&n.lifeStatus==='死亡');const badges=document.createElement('div');badges.className='campaign-badges';const source=document.createElement('span');source.className='source-badge source-'+SOURCES.indexOf(n.source||'GM裁定');source.textContent=n.source||'GM裁定';badges.append(source);if(n.type==='character'){const life=document.createElement('span');life.textContent=({封印:'🔒 ',失蹤:'？ '}[n.lifeStatus]||'')+(n.lifeStatus||'未知');badges.append(life);}el.querySelector('.card-top').append(badges);
 if(state.nodes.some(child=>child.parentId===n.id)){const b=document.createElement('button');b.dataset.branch=n.id;b.textContent=n.branchCollapsed?'展開分支':'收合分支';b.setAttribute('aria-expanded',String(!n.branchCollapsed));el.querySelector('.card-actions').append(b);}
 }};
$('#cards').addEventListener('click',e=>{const b=e.target.closest('[data-branch]');if(!b)return;checkpoint();node(b.dataset.branch).branchCollapsed=!node(b.dataset.branch).branchCollapsed;save();renderCards();renderEdges();});
// Jumping to a hidden card expands its ancestor chain without discarding content.
const originalOpenNode=openNode;
openNode=function(id,push=true,locate=false){let p=node(id)?.parentId;const seen=new Set([id]);let changed=false;while(p&&!seen.has(p)){seen.add(p);const parent=node(p);if(!parent)break;if(parent.branchCollapsed){parent.branchCollapsed=false;changed=true;}p=parent.parentId;}if(changed)save();originalOpenNode(id,push,locate);};
const RELATION_THEME={血緣:'#b26969',師徒:'#aa812b',隸屬:'#8052a1',同盟:'#31805c',敵對:'#c13c3c',其他:'#9c876f'};
function relationCategory(label){if(/敵|仇|對立|追殺|戰爭/.test(label))return '敵對';if(/父|母|子|女|兄|弟|姊|姐|妹|血緣|親屬/.test(label))return '血緣';if(/師|徒|導師/.test(label))return '師徒';if(/隸屬|所屬|組織|上級|位於|城鎮|所在地|分支/.test(label))return '隸屬';if(/同盟|盟友|合作|友好/.test(label))return '同盟';return '其他';}
let relationshipFilter='',onlySelectedEdges=false;
renderEdges=function(){const seen=new Set();$('#edges').innerHTML=allLinks().filter(r=>{const a=node(r.from),b=node(r.to);if(!a||!b||hiddenByBranch(a)||hiddenByBranch(b))return false;if(r.mention&&!focusRelations)return false;if(onlySelectedEdges&&(!selected||(r.from!==selected&&r.to!==selected)))return false;if(relationshipFilter&&relationCategory(r.label)!==relationshipFilter)return false;const key=r.id;if(seen.has(key))return false;seen.add(key);return true;}).map(r=>{const a=node(r.from),b=node(r.to),ax=a.x+cardWidth(a)/2,ay=a.y+85,bx=b.x+cardWidth(b)/2,by=b.y+85,mid=(ax+bx)/2,category=relationCategory(r.label);return '<g><path class="edge" style="stroke:'+RELATION_THEME[category]+'" '+(category==='敵對'?'stroke-dasharray="8 5"':'')+' d="M '+ax+' '+ay+' C '+mid+' '+ay+','+mid+' '+by+','+bx+' '+by+'"/><text class="relation-text" x="'+mid+'" y="'+((ay+by)/2-8)+'" text-anchor="middle">'+esc(r.label)+'</text></g>';}).join('');};
const baseLinks=allLinks;allLinks=function(){return [...baseLinks(),...state.nodes.filter(n=>n.parentId&&node(n.parentId)).map(n=>({id:'parent:'+n.id,from:n.parentId,to:n.id,label:'隸屬分支'}))];};
const legend=document.createElement('details');legend.id='campaignLegend';legend.innerHTML='<summary>圖例與關係線</summary><div class="type-legend">'+Object.entries(TYPE_THEME).map(([k,t])=>'<span style="color:'+t.color+'">'+t.icon+' '+TYPES[k][0]+'</span>').join('')+'</div><label><input id="selectedEdges" type="checkbox">只顯示選中卡片的關係線</label><label>關係類別<select id="edgeFilter"><option value="">全部</option>'+Object.keys(RELATION_THEME).map(k=>'<option>'+k+'</option>').join('')+'</select></label>';$('#workspace').append(legend);$('#selectedEdges').onchange=e=>{onlySelectedEdges=e.target.checked;renderEdges();};$('#edgeFilter').onchange=e=>{relationshipFilter=e.target.value;renderEdges();};
