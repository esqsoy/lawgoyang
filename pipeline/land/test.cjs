const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const url=require('node:url').pathToFileURL(require('node:path').resolve(__dirname,'../../land.html')).href;
(async()=>{
 const b=await chromium.launch({channel:'chrome'});
 try{
 for(const width of [360,1280]){
 const page=await b.newPage({viewport:{width,height:900}});
 page.setDefaultTimeout(3500);
 const errors=[];page.on('pageerror',err=>errors.push(err.message));
 await page.goto(url);
 for(let i=0;i<5;i++){
 const visible=sel=>page.isVisible(sel);
 assert(!await visible('#solution'));
 assert.equal(await page.locator('figure svg').count(),i===4?0:1);
 assert.equal(await page.locator('table').count(),0);
 if(i===4)assert(!(await page.innerText('main')).includes('제366조'));
 await page.click('#write');await page.fill('#memo','내 답 '+i);await page.click('#check');
 assert(await visible('#solution'));
 for(const t of await page.locator('summary').all())await t.evaluate(x=>x.click());
 assert.equal(await page.locator('article').count(),i===4?0:2);
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 if(i===4){
  for(const t of await page.locator('input').all())await t.check();
  assert((await page.innerText('#score')).includes('3 / 3'));
  await page.locator('input').first().uncheck();
  await page.click('#retry button');await page.locator('nav button').last().click();
  assert((await page.innerText('#score')).includes('2 / 3'));
  assert.equal(await page.inputValue('#memo'),'내 답 4');
 }
 await page.click('#hide');assert(!await visible('#solution'));
 await page.click('#read');await page.click('#next');
 }
 assert.equal(await page.inputValue('#memo'),'내 답 0');
 assert.deepEqual(errors,[]);console.log(width,'OK');
 await page.close();
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
