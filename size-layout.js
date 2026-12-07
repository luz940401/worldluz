'use strict';
const sizedInspector=renderInspector;
renderInspector=function(){sizedInspector();const n=node(selected);if(!n)return;const label=document.createElement('label');label.textContent='卡片大小';const select=document.createElement('select');select.id='cardSize';for(const [value,text] of Object.entries({auto:'自動（依類型）',xl:'XL 世界級',l:'L 大陸級',m:'M 城鎮級',s:'S 組織級',xs:'XS 小卡'})){const o=document.createElement('option');o.value=value;o.textContent=text;select.append(o);}select.value=n.size||'auto';select.onchange=()=>{checkpoint();n.size=select.value;delete n.cardWidth;delete n.cardHeight;measuredHeights.delete(n.id);save();renderCards();renderEdges();};label.append(select);$('#inspector .campaign-fields').append(label);};
// Only explicit layout operations measure full content; gestures use cached sizes.
cardHeights=function(){const low=view.z<.35,zoom=view.z;if(low){view.z=1;renderCards();}for(const el of cardDOM.values())if(!el.hidden)el.style.contentVisibility='visible';const heights=new Map();for(const n of state.nodes){const el=cardDOM.get(n.id),h=el&&!el.hidden?el.offsetHeight:actualCardHeight(n);heights.set(n.id,h);if(h)measuredHeights.set(n.id,h);}if(low){view.z=zoom;renderCards();}scheduleViewport();return heights;};
const sizeLegend=document.createElement('p');sizeLegend.textContent='大卡＝世界／大陸／城鎮；中卡＝組織／事件；小卡＝人物／伏筆／任務／筆記。可在檢視器調整。';$('#campaignLegend').append(sizeLegend);
const spreadButton=document.createElement('button');spreadButton.id='spreadBySize';spreadButton.textContent='依大小重新排開';$('#arrangeBtn').after(spreadButton);
async function spreadBySize(){
 const before=window.worldluz.snapshot(),current=state;spreadButton.disabled=true;
 try{await window.worldluz.backup(before,'依大小排開前保護副本');if(current!==state||JSON.stringify(before)!==JSON.stringify(window.worldluz.snapshot()))throw Error('備份期間資料有變更，請再試一次。');
 checkpoint();state.layoutBackup={positions:state.nodes.map(({id,x,y})=>({id,x,y})),regions:structuredClone(state.regions||[]),view:{...view}};
 const heights=cardHeights(),groups=new Map(),membership=new Map(),regions=(state.regions||[]).filter(r=>!r.labelOnly);
 for(const n of state.nodes){const region=regions.find(r=>n.x>=r.x&&n.x<r.x+r.w&&n.y>=r.y&&n.y<r.y+r.h);const key=region||'parent:'+(n.parentId||'');membership.set(n.id,region);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(n);}
 const intersects=(a,b)=>a.x<b.x+cardWidth(b)+24&&a.x+cardWidth(a)+24>b.x&&a.y<b.y+heights.get(b.id)+24&&a.y+heights.get(a.id)+24>b.y;
 for(const list of groups.values()){list.sort((a,b)=>a.y-b.y||a.x-b.x);const placed=list.filter(n=>n.pinned);for(const n of list.filter(n=>!n.pinned)){let collision;while((collision=placed.find(p=>intersects(n,p))))n.y=collision.y+heights.get(collision.id)+24;placed.push(n);}}
 for(const r of regions){const members=state.nodes.filter(n=>membership.get(n.id)===r);if(!members.length)continue;r.w=Math.max(r.w,...members.map(n=>n.x+cardWidth(n)+30-r.x));r.h=Math.max(r.h,...members.map(n=>n.y+heights.get(n.id)+30-r.y));}
 save();render();toast('已在各群組內推開重疊卡片；可復原排列或使用復原。');
 }catch(error){toast(error.message);}finally{spreadButton.disabled=false;}
}
spreadButton.onclick=spreadBySize;
