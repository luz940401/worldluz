/* Public image policy shared by imports, cards and inspectors. No inferred data is persisted. */
'use strict';
const IMAGE_HOST_ALLOWLIST=['luz940401.github.io'];
function validImage(value){
 if(typeof value!=='string')return false;
 if(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(value))return true;
 try{const u=new URL(value);if(u.protocol!=='https:'||u.username||u.password||u.port||!IMAGE_HOST_ALLOWLIST.includes(u.hostname))return false;
 const pathname=decodeURIComponent(u.pathname),file=pathname.split('/').pop();return !file.includes('.')||/\.(png|jpe?g|webp|gif)$/i.test(pathname);
 }catch{return false;}
}
const imageDiscoveryCache=new Map();
function cardImages(n){
 const key=JSON.stringify([n.image,n.extraImages,n.memo,n.body]);const old=imageDiscoveryCache.get(n.id);if(old?.key===key)return old.images;
 const text=document.createElement('div');text.innerHTML=n.body||'';
 const urls=((n.memo||'')+'\n'+text.textContent+'\n'+(n.body||'')).match(/https:\/\/[^\s<>"'\]\[（）)。．、，；：・]+/g)||[];
 const images=[...new Set([n.image,...(n.extraImages||[]),...urls.map(s=>s.replace(/[，。；、,;]+$/,''))].filter(validImage))];
 // Explicit cover wins; otherwise the first textual URL precedes extra images.
 if(!validImage(n.image)){const cover=urls.map(s=>s.replace(/[，。；、,;]+$/,'')).find(validImage);if(cover){images.splice(images.indexOf(cover),1);images.unshift(cover);}}
 imageDiscoveryCache.set(n.id,{key,images});if(imageDiscoveryCache.size>12000)imageDiscoveryCache.delete(imageDiscoveryCache.keys().next().value);return images;
}
function imageHTML(src,alt='',cls='',deferred=false){if(!validImage(src))return '';return '<img class="'+esc(cls)+'" '+(deferred?'data-src':'src')+'="'+esc(src)+'" alt="'+esc(alt)+'" loading="lazy" decoding="async" referrerpolicy="no-referrer">';}
document.addEventListener('error',e=>{if(e.target.tagName==='IMG'){e.target.hidden=true;e.target.classList.add('image-failed');}},true);
function showImage(src){if(!validImage(src))return;let d=document.getElementById('imageViewer');if(!d){d=document.createElement('dialog');d.id='imageViewer';document.body.append(d);}d.innerHTML='<button autofocus aria-label="關閉圖片">✕</button>'+imageHTML(src,'放大圖片');d.querySelector('button').onclick=()=>d.close();d.showModal();}
function setupImageInspector(n){
 const images=cardImages(n),drop=$('#imageDrop');drop.innerHTML=images[0]?imageHTML(images[0],n.name,'cover'):'＋ 拖入圖片，或點此選擇圖片';
 if(images[0])drop.onclick=()=>showImage(images[0]);
 const gallery=document.createElement('div');gallery.className='image-gallery';
 images.forEach(src=>{const item=document.createElement('div');item.innerHTML=imageHTML(src,n.name)+'<button type="button">設為封面</button>';item.querySelector('img').onclick=()=>showImage(src);item.querySelector('button').onclick=()=>setCover(src);gallery.append(item);});drop.after(gallery);
 const controls=document.createElement('div');controls.className='image-controls';controls.innerHTML='<label>圖片網址<input id="coverUrl" type="url" placeholder="https://luz940401.github.io/…"></label><button id="setCoverUrl">設為封面</button><button id="uploadCover">上傳圖片</button>';
 gallery.after(controls);controls.querySelector('#uploadCover').onclick=()=>$('#imageFile').click();controls.querySelector('#setCoverUrl').onclick=()=>{const value=$('#coverUrl').value.trim();if(!validImage(value)){toast('請使用允許網域的 HTTPS 圖片網址。');return;}setCover(value);};
 function setCover(src){checkpoint();const prev=n.image;if(prev&&prev!==src)n.extraImages=[...new Set([...(n.extraImages||[]),prev])];n.extraImages=(n.extraImages||[]).filter(x=>x!==src);n.image=src;save();renderCards();renderInspector();}
}
