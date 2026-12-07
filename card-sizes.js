'use strict';
// Width, minimum height, title and thumbnail are logical CSS pixels, before zoom.
const CARD_SIZE_BY_TYPE={
 world:{maxHeight:1000,width:560,minHeight:360,title:28,thumbnail:220,level:'xl'},
 continent:{maxHeight:900,width:460,minHeight:300,title:24,thumbnail:180,level:'l'},
 town:{maxHeight:700,width:360,minHeight:240,title:20,thumbnail:140,level:'m'},
 organization:{maxHeight:700,width:300,minHeight:200,title:18,thumbnail:120,level:'s'},
 event:{maxHeight:700,width:270,minHeight:180,title:16,thumbnail:110,level:'s'},
 character:{maxHeight:700,width:240,minHeight:170,title:16,thumbnail:100,level:'xs'},
 foreshadow:{maxHeight:600,width:210,minHeight:140,title:14,thumbnail:80,level:'xs'},
 task:{maxHeight:600,width:210,minHeight:140,title:14,thumbnail:80,level:'xs'},
 note:{maxHeight:600,width:210,minHeight:140,title:14,thumbnail:80,level:'xs'}
};
const CARD_SIZE_OVERRIDES={xl:CARD_SIZE_BY_TYPE.world,l:CARD_SIZE_BY_TYPE.continent,m:CARD_SIZE_BY_TYPE.town,s:CARD_SIZE_BY_TYPE.organization,xs:CARD_SIZE_BY_TYPE.note};
const DEFAULT_CARD_SIZE={width:225,minHeight:170,title:18,thumbnail:100,level:'xs'};
function cardSize(n){return CARD_SIZE_OVERRIDES[n.size]||CARD_SIZE_BY_TYPE[n.type]||DEFAULT_CARD_SIZE;}

function cardMaxHeight(n){return CARD_SIZE_BY_TYPE[n.type]?.maxHeight||700;}
