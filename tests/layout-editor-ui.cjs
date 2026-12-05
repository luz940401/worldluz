const {chromium,expect}=require('@playwright/test');
const {pathToFileURL}=require('url');const path=require('path');const assert=require('assert/strict');
(async()=>{const browser=await chromium.launch({headless:true,channel:'msedge'});try{
const page=await browser.newPage({viewport:{width:1440,height:900}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.goto(pathToFileURL(path.resolve('index.html')).href);await page.waitForSelector('.card');await page.evaluate(()=>appReady);
const before=await page.evaluate(()=>({positions:state.nodes.map(({id,x,y})=>({id,x,y})),view:{...view}}));
await page.locator('#treeBtn').click();await expect(page.locator('.region:not(.region-label-only)')).toHaveCount(0);await expect(page.locator('#restoreLayoutBtn')).toBeEnabled();
await page.locator('#undoBtn').click();assert.deepEqual(await page.evaluate(()=>({positions:state.nodes.map(({id,x,y})=>({id,x,y})),view:{...view}})),before);
await page.locator('#redoBtn').click();await page.locator('#arrangeBtn').click();const arranged=await page.evaluate(()=>state.nodes.map(({id,x,y})=>({id,x,y})));
await page.locator('#treeBtn').click();await page.evaluate(()=>{node('p1').body='排列後保留的內容';save();});await page.waitForTimeout(500);await page.reload();await page.evaluate(()=>appReady);await page.locator('#restoreLayoutBtn').click();assert.deepEqual(await page.evaluate(()=>state.nodes.map(({id,x,y})=>({id,x,y}))),arranged);assert.equal(await page.evaluate(()=>node('p1').body),'排列後保留的內容');
await page.evaluate(()=>{state.regions=[{name:'舊框',subtitle:'',x:0,y:0,w:600,h:600}];render();});await page.locator('#clearRegionsBtn').click();await expect(page.locator('.region')).toHaveCount(0);await page.locator('#undoBtn').click();await expect(page.locator('.region')).toHaveCount(1);
await page.evaluate(()=>openNode('p1'));const text='人物的詳細背景設定。'.repeat(1000);await page.locator('#bodyEditor').fill(text);
const dimensions=await page.evaluate(()=>{const r=id=>document.querySelector(id).getBoundingClientRect();return {board:r('#board').width,editor:r('#bodyEditor').width,top:r('#bodyEditor').top,height:r('#bodyEditor').height,scroll:document.querySelector('#bodyEditor').scrollHeight}});
assert.ok(dimensions.board>650);assert.ok(dimensions.editor>500);assert.ok(dimensions.top<400);assert.ok(dimensions.height<600&&dimensions.scroll>dimensions.height);
await page.locator('#expandBtn').click();assert.ok(await page.locator('#board').evaluate(e=>e.getBoundingClientRect().width)>400);await page.locator('#closeInspector').click();await page.evaluate(()=>openNode('p1'));assert.equal(await page.locator('#inspector').evaluate(e=>e.classList.contains('expanded')),false);assert.equal(await page.locator('#bodyEditor').innerText(),text);
await page.screenshot({path:'test-results/layout-editor.png'});await page.setViewportSize({width:390,height:844});assert.ok(await page.locator('#inspector').evaluate(e=>e.getBoundingClientRect().width)<=390);assert.deepEqual(errors,[]);
console.log('PASS editor width/long text/mobile, no auto frames, undo+redo view, reload layout restore preserving edits, clear old frames');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exit(1)});
