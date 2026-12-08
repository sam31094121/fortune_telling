// Run with authorized local .env.local and Playwright available via NODE_PATH.
// Uses a separate headless browser; never sends jobs to a physical printer.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const fs = require('fs');
(async()=>{
 const base=process.env.DUAL_CHART_TEST_URL || 'http://localhost:8888';
 const output=process.env.PRINT_OUTPUT || '.tmp/season-star-print';
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try {
 const context=await browser.newContext({viewport:{width:390,height:900}});
 {
  const login=await context.request.post(base+'/api/dual-chart/session',{headers:{Origin:base},data:{password:process.env.DUAL_CHART_PASSWORD}});
  if(!login.ok()) throw Error('Test login failed: '+login.status());
  fs.mkdirSync('.tmp',{recursive:true});
 }
 const page=await context.newPage();
 await page.goto(base+'/dual-chart');
 await page.waitForTimeout(1500);
 const testName=process.env.PRINT_TEST_NAME ?? '單張列印長姓名驗證案例';
 await page.locator('input').first().fill(testName);
 await page.getByRole('button',{name:'國曆生日',exact:true}).click();
 await page.getByRole('textbox',{name:'民國年',exact:true}).fill('63');
 await page.getByRole('textbox',{name:'月份',exact:true}).fill('6');
 await page.getByRole('textbox',{name:'日期',exact:true}).fill('28');
 await page.getByRole('button',{name:/^男性/}).click();
 await page.getByRole('button',{name:/我知道出生時辰/}).click();
 await page.getByRole('button',{name:/^酉/}).click();
 await page.getByRole('button',{name:'排出神煞易經',exact:true}).click();
 const sheet=page.locator('[data-card="bazi-iching-shensha"]');
 await page.getByRole('button',{name:'列印八字',exact:true}).waitFor({timeout:90000});
 for (const width of [390,820,1200]) {
   await page.setViewportSize({width,height:900});
   await page.waitForFunction(() => {
     const page=document.querySelector('[class*=screenPaper] [data-card="bazi-iching-shensha"]');
     const box=page?.getBoundingClientRect();
     return box && box.width>0 && box.left>=-1 && box.right<=window.innerWidth+1;
   });
   assert(await sheet.getByText('農曆 民國六十三年五月初九 時辰：酉時',{exact:true}).isVisible());
 }

 const expectedBirth='農曆 民國六十三年五月初九 時辰：酉時';
 const chart=page.locator('[data-card="bazi-iching-shensha"]');
 const rows=chart.locator('[class*=pillarGrid] tr, [class*=luckGrid] tr');
 const screenRows=await rows.allInnerTexts();
 assert(screenRows.length>0);
 for (const width of [390,820,1200]) {
   await page.setViewportSize({width,height:900});
   const band=page.locator('[class*=birthBand]:visible').first();
   await band.getByText(expectedBirth,{exact:true}).waitFor({state:'visible'});
   const text=await band.innerText();
   assert(text.indexOf(expectedBirth)<text.indexOf('國曆'));
   assert(text.includes('陽男'));
   assert.equal((await band.locator('b').first().innerText()).trim(),testName.trim());
   const date=await band.getByText(expectedBirth,{exact:true}).elementHandle();
   await page.waitForFunction(el=>{
     const box=el.getBoundingClientRect();
     return box.width>0 && box.left>=0 && box.right<=window.innerWidth;
   },date);
   assert(await chart.getByRole('img',{name:'八字易經神煞命盤',exact:true}).isVisible());
   assert(await chart.getByText('備註：',{exact:true}).isVisible());
 }
 fs.mkdirSync(output,{recursive:true});
 await page.getByRole('button',{name:'列印八字',exact:true}).click();
 for (const mono of [false,true]) {
   const color=mono?'黑白':'彩色';
   await page.getByRole('button',{name:mono?'黑白日常版':'彩色客戶版',exact:true}).click();
   const star=page.locator('svg[aria-label="五行相生相剋、季節旺衰與加權比例"]');
   await page.emulateMedia({media:'print'});
   assert.deepEqual(await rows.allInnerTexts(),screenRows);
   const lunarBirth=page.getByText('農曆 民國六十三年五月初九 時辰：酉時',{exact:true});
   assert(await lunarBirth.isVisible(),'ROC lunar birth date and hour must appear on the printed page');
   assert(await lunarBirth.evaluate(el=>parseFloat(getComputedStyle(el).fontSize)>=16),'Lunar birth text must be legible');
   const solarBirth=page.getByText(/^國曆 1974-06-28\s+17:30$/);
   assert(await lunarBirth.evaluate(el=>parseFloat(getComputedStyle(el).fontSize)>=18.5));
   assert(await solarBirth.isVisible());
   const header=page.locator('[class*=birthBand]');
   const printedName=header.locator('b').first();
   assert.equal((await printedName.innerText()).trim(),testName.trim());
   assert(await printedName.evaluate(el=>{
     if(!el.firstElementChild) return el.offsetHeight>=12*96/25.4-1;
     const box=el.getBoundingClientRect(), name=el.firstElementChild.getBoundingClientRect();
     return Math.abs(box.left+box.right-name.left-name.right)<2 &&
       Math.abs(box.top+box.bottom-name.top-name.bottom)<2;
   }),'Name must be centered and an empty field must retain signing space');
   if(testName) assert(await printedName.locator('[class*=ownerNameText]').evaluate(el=>parseFloat(getComputedStyle(el).fontSize)>=21));
   assert(await printedName.evaluate(el=>el.getBoundingClientRect().width>=20*96/25.4-1));
   assert(await header.evaluate(el=>{
     const name=el.querySelector('b').getBoundingClientRect();
     const lunar=el.querySelector('[class*=printLunarBirth]').getBoundingClientRect();
     const solar=el.querySelector('[class*=solarBirth]').getBoundingClientRect();
     return name.top<lunar.bottom && lunar.top<name.bottom && name.right<=lunar.left && lunar.right<=solar.left && solar.right<=el.getBoundingClientRect().right;
   }),'Name and dates must share one row within the printed band');
   assert(await star.isVisible(),'Seasonal chart missing under print media');
   assert.equal(await star.locator(':scope > g').count(),5);
   assert.equal(await star.locator('line').count(),10);
   for(const node of await star.locator(':scope > g').all()) {
     const texts=await node.locator('text').allTextContents();
     assert.match(texts[1],/^[旺相休囚死]$/);
     assert.match(texts[2],/%$/);
   }
   const writingRoom=await page.locator('[class*=printNotes] span').evaluate(label=>{
     const footer=label.closest('[class*=baziReport]').querySelector('footer');
     return footer.getBoundingClientRect().top-label.getBoundingClientRect().bottom;
   });
   assert(writingRoom >= 12*96/25.4,'Allow at least 12mm below the notes label before the footer');
   await page.pdf({path:output+'/'+color+'-browser.pdf',preferCSSPageSize:true,printBackground:true});
   await page.emulateMedia({media:'screen'});
   await page.getByRole('button',{name:'製作'+color+' A4 PDF',exact:true}).click();
   const link=page.getByRole('link',{name:new RegExp('下載'+color+' PDF')});
   await link.waitFor({timeout:60000});
   const download=page.waitForEvent('download');
   await link.click();
   await (await download).saveAs(output+'/'+color+'-export.pdf');
 }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
