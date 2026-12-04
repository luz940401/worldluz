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
