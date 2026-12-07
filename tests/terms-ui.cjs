const {chromium,expect}=require('@playwright/test');
const {pathToFileURL}=require('url');const path=require('path');const assert=require('assert/strict');
(async()=>{const browser=await chromium.launch({headless:true,channel:'msedge'});try{
const page=await browser.newPage({viewport:{width:1600,height:1000}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.goto(pathToFileURL(path.resolve('index.html')).href);await page.waitForSelector('.card');
await page.evaluate(()=>appReady);await page.evaluate(()=>{view.z=1;openNode('p1',true,true);});await page.getByLabel('別名',{exact:true}).fill('小艾');await page.getByLabel('分類',{exact:true}).fill('主角');await page.getByLabel('備註',{exact:true}).fill('公會繪圖師');
await page.locator('#imageFile').setInputFiles('test-results/preview-board.png');await page.waitForSelector('#imageDrop img');await page.locator('#closeInspector').click();
await page.evaluate(()=>openNode('n1',true,true));await page.locator('#bodyEditor').fill('小艾在霧港遇見灰燈公會。艾倫帶著海圖。');
await expect(page.locator('.card[data-id="n1"] .automatic-term')).toHaveCount(4);
assert.equal(await page.locator('#bodyEditor [data-ref]').count(),0);
await page.locator('#closeInspector').click();await page.locator('.card[data-id="n1"] [data-ref="p1"]').first().hover();
await expect(page.locator('#termPreview')).toBeVisible();await expect(page.locator('#termPreview')).toContainText('公會繪圖師');await expect(page.locator('#termPreview img')).toBeVisible();
await page.screenshot({path:'test-results/term-preview.png'});await page.keyboard.press('Escape');
await page.locator('#glossaryBtn').click();await page.getByLabel('搜尋詞條').fill('公會繪圖師');await expect(page.locator('.glossary-row')).toHaveCount(1);await page.locator('.glossary-row').click();await expect(page.locator('#backlinkList')).toContainText('如果霧是活的');
await page.waitForTimeout(500);await page.reload();await page.waitForSelector('.card');await page.locator('#glossaryBtn').click();await page.getByLabel('搜尋詞條').fill('小艾');await page.locator('.glossary-row').click();await expect(page.getByLabel('分類',{exact:true})).toHaveValue('主角');
const downloadWait=page.waitForEvent('download');await page.locator('#excelBtn').click();const download=await downloadWait;const excelPath=await download.path();
const Excel=require('exceljs');const workbook=new Excel.Workbook();await workbook.xlsx.readFile(excelPath);const termSheet=workbook.getWorksheet('詞條資料');assert.ok(termSheet);const row=termSheet.getRows(2,termSheet.rowCount-1).find(r=>r.getCell(1).text==='p1');assert.equal(row.getCell(4).text,'公會繪圖師');
page.once('dialog',d=>d.accept());await page.locator('#treeFile').setInputFiles(excelPath);await expect(page.locator('#toast')).toContainText('新樹狀圖');await page.locator('#glossaryBtn').click();await page.getByLabel('搜尋詞條').fill('小艾');await page.locator('.glossary-row').click();await expect(page.getByLabel('備註',{exact:true})).toHaveValue('公會繪圖師');
// Names are derived dynamically and duplicate terms are never assigned arbitrarily.
assert.equal(await page.evaluate(()=>{state.nodes.push(mk('duplicate','character','艾倫',0,0));return termMatches('艾倫','n1').length}),0);
assert.equal(await page.evaluate(()=>{state.nodes.pop();node('p1').name='艾洛';return termMatches('艾倫 艾洛 小艾','n1').length}),2);
assert.deepEqual(errors,[]);console.log('PASS automatic names, aliases, image preview, metadata, search, backlinks, reload, rename, duplicate ambiguity');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exit(1)});
