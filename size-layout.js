'use strict';
const sizedInspector=renderInspector;
renderInspector=function(){sizedInspector();const n=node(selected);if(!n)return;const label=document.createElement('label');label.textContent='卡片大小';const select=document.createElement('select');select.id='cardSize';for(const [value,text] of Object.entries({auto:'自動（依類型）',xl:'XL 世界級',l:'L 大陸級',m:'M 城鎮級',s:'S 組織級',xs:'XS 小卡'})){const o=document.createElement('option');o.value=value;o.textContent=text;select.append(o);}select.value=n.size||'auto';select.onchange=()=>{checkpoint();n.size=select.value;delete n.cardWidth;delete n.cardHeight;measuredHeights.delete(n.id);save();renderCards();renderEdges();};label.append(select);$('#inspector .campaign-fields').append(label);};
// Only explicit layout operations measure full content; gestures use cached sizes.
cardHeights=function(){
 const zoom=view.z,world=$('#world'),overview=world.classList.contains('lod-overview'),hidden=new Map();
 try{measuringCardLayout=true;view.z=1;renderCards();world.classList.remove('lod-overview');
 for(const [id,el] of cardDOM){hidden.set(id,el.hidden);el.hidden=false;el.style.contentVisibility='visible';}
 const heights=new Map();for(const n of state.nodes){const el=cardDOM.get(n.id),h=el?.offsetHeight||actualCardHeight(n);heights.set(n.id,h);measuredHeights.set(n.id,h);}return heights;
 }finally{measuringCardLayout=false;view.z=zoom;for(const [id,value] of hidden)cardDOM.get(id).hidden=value;world.classList.toggle('lod-overview',overview);if(zoom<.35)renderCards();else for(const img of world.querySelectorAll('img[data-src]')){img.src=img.dataset.src;delete img.dataset.src;}scheduleViewport();}
};
const sizeLegend=document.createElement('p');sizeLegend.textContent='大卡＝世界／大陸／城鎮；中卡＝組織／事件；小卡＝人物／伏筆／任務／筆記。可在檢視器調整。';$('#campaignLegend').append(sizeLegend);
const spreadButton=document.createElement('button');spreadButton.id='spreadBySize';spreadButton.textContent='依大小重新排開';$('#arrangeBtn').after(spreadButton);
function spreadCardPositions(nodes,heights){
 const gap=24,original=new Map(nodes.map(n=>[n.id,{x:n.x,y:n.y}])),positions=nodes.map(n=>({...n}));
 const intersects=(a,b,gap=24)=>a.x<b.x+cardWidth(b)+gap&&a.x+cardWidth(a)+gap>b.x&&a.y<b.y+heights.get(b.id)+gap&&a.y+heights.get(a.id)+gap>b.y;
 const placed=positions.filter(n=>n.pinned);
 // Two locked cards cannot be separated without breaking the pin contract.
 for(let i=0;i<placed.length;i++)for(const b of placed.slice(i+1))if(intersects(placed[i],b,0))throw Error('固定卡片彼此重疊，請先取消其中一張的固定位置。');
 const movable=positions.filter(n=>!n.pinned).sort((a,b)=>a.y-b.y||a.x-b.x||a.id.localeCompare(b.id));
 for(const n of movable){let collisions;while((collisions=placed.filter(p=>intersects(n,p))).length){
  const sameRow=collisions.filter(p=>Math.abs(original.get(n.id).y-original.get(p.id).y)<=24);
  if(sameRow.length)n.x=Math.max(...sameRow.map(p=>p.x+cardWidth(p)+gap));
  else n.y=Math.max(...collisions.map(p=>p.y+heights.get(p.id)+gap));
  if(n.x>100000||n.y>100000)throw Error('排開後會超過可保存的座標範圍，請分散部分卡片後重試。');
 }
 placed.push(n);}
 return new Map(positions.map(n=>[n.id,{x:n.x,y:n.y}]));
}
async function spreadBySize(){
 const before=window.worldluz.snapshot(),current=state;spreadButton.disabled=true;
 try{await window.worldluz.backup(before,'依大小排開前保護副本');if(current!==state||JSON.stringify(before)!==JSON.stringify(window.worldluz.snapshot()))throw Error('備份期間資料有變更，請再試一次。');
 const heights=cardHeights(),regions=structuredClone(state.regions||[]),membership=new Map();
 // Membership affects frame growth only; collision detection always crosses frames.
 for(const n of state.nodes){let best=null,area=0;for(const r of regions){if(r.labelOnly)continue;const overlap=Math.max(0,Math.min(n.x+cardWidth(n),r.x+r.w)-Math.max(n.x,r.x))*Math.max(0,Math.min(n.y+heights.get(n.id),r.y+r.h)-Math.max(n.y,r.y));if(overlap>area){area=overlap;best=r;}}membership.set(n.id,best);}
 const positions=spreadCardPositions(state.nodes,heights);
 for(const r of regions){if(r.labelOnly)continue;const members=state.nodes.filter(n=>{const p=positions.get(n.id);return membership.get(n.id)===r||(['town','continent'].includes(n.type)&&n.name.trim()===r.name.trim())||(p.x>=r.x&&p.x<r.x+r.w&&p.y>=r.y&&p.y<r.y+r.h);});if(!members.length)continue;
 const left=Math.min(...members.map(n=>positions.get(n.id).x))-30,top=Math.min(...members.map(n=>positions.get(n.id).y))-60,right=Math.max(...members.map(n=>positions.get(n.id).x+cardWidth(n)))+30,bottom=Math.max(...members.map(n=>positions.get(n.id).y+heights.get(n.id)))+30;
 Object.assign(r,{x:left,y:top,w:right-left,h:bottom-top});if([r.x,r.y,r.w,r.h].some(v=>Math.abs(v)>=100000))throw Error('區域框會超過可保存的範圍，請分散部分卡片後重試。');}

 checkpoint();state.layoutBackup={positions:state.nodes.map(({id,x,y})=>({id,x,y})),regions:structuredClone(state.regions||[]),view:{...view}};
 for(const n of state.nodes)Object.assign(n,positions.get(n.id));state.regions=regions;
 save();render();toast('已排開全部卡片，包含跨區域重疊；可復原排列或使用復原。');
 }catch(error){toast(error.message);}finally{spreadButton.disabled=false;}
}
spreadButton.onclick=spreadBySize;
const recalculateHeightButton=document.createElement('button');
recalculateHeightButton.id='recalculateCardHeights';
recalculateHeightButton.textContent='依新寬度重算高度';
recalculateHeightButton.title='自動尺寸卡片改為全文高度；保留寬度、位置及手動大小等級，可復原';
spreadButton.before(recalculateHeightButton);
async function recalculateCardHeights(){
 const targets=state.nodes.filter(n=>(!n.size||n.size==='auto')&&Number.isFinite(n.cardHeight));
 if(!targets.length){toast('自動尺寸卡片已依內容計算高度。');return;}
 const before=window.worldluz.snapshot(),current=state;recalculateHeightButton.disabled=true;
 try{await window.worldluz.backup(before,'重算卡片高度前保護副本');
  if(current!==state||JSON.stringify(before)!==JSON.stringify(window.worldluz.snapshot()))throw Error('備份期間資料有變更，請再試一次。');
  checkpoint();for(const n of targets){delete n.cardHeight;measuredHeights.delete(n.id);}
  save();renderCards();cardHeights();renderEdges();
  toast('已重算 '+targets.length+' 張卡片的全文高度，可復原。需要排開時再按「依大小重新排開」。');
 }catch(error){toast(error.message);}finally{recalculateHeightButton.disabled=false;}
}
recalculateHeightButton.onclick=recalculateCardHeights;
