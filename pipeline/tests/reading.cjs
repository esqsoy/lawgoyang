'use strict';
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const path=require('node:path');
const url=pathToFileURL(path.resolve(process.argv[2]||path.join(__dirname,'../../index.html'))).href;
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
  for(const width of [360, 1280]){
   const page=await browser.newPage({viewport:{width,height:820}});
   page.setDefaultTimeout(4000);
   const errors=[];page.on('pageerror',err=>errors.push(String(err)));
   await page.goto(url);
   const mode=async name=>page.click('[data-mode="'+name+'"]');
   const read=async()=>page.innerText('#page');
   const fits=async()=>assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   await fits();assert.match(await read(),/상속인/);
   await page.check('#every');assert.equal(await page.locator('.active').count(),10);
   await page.uncheck('#every');assert.equal(await page.locator('.active').count(),0);
   await page.check('#layers input[value="법리"]');await page.reload();
   assert.ok(await page.isChecked('#layers input[value="법리"]'));
   await page.click('#save');await page.click('#font');await fits();
   await mode('write');assert.match(await read(),/변제기/);assert.match(await read(),/2,500만/);
   await page.fill('#draft','주채무자가 누구인지 따져야 한다.');
   await page.click('#compare');assert.match(await read(),/환송/);
   await page.click('#retry');await mode('recall');assert.equal(await page.inputValue('#draft'),'');
   await page.fill('#draft','다른 문장');await page.click('#compare');assert.ok(await page.isVisible('#answer mark'));
   await page.click('#done');await mode('write');assert.match(await page.inputValue('#draft'),/주채무자/);
   assert.match(await page.innerText('#taskname'),/다시 쓰기/);
   await mode('recall');await page.fill('#draft',await page.evaluate(()=>cards[id].rule));
   await page.click('#compare');assert.match(await read(),/일치해/);
   await page.getByText('민법 제440조',{exact:true}).click();
   assert.equal(await page.inputValue('#draft'),'');
   await page.fill('#draft','민법 문장');await page.reload();await mode('recall');
   await page.getByText('민법 제440조',{exact:true}).click();assert.equal(await page.inputValue('#draft'),'민법 문장');
   assert.equal(await page.getAttribute('#save','aria-pressed'),'true');
   await mode('exam');await page.selectOption('#groups','법행-2006-민법-1-1');
   await page.fill('#q0','소송 상대방');await page.click('#examCheck');assert.match(await read(),/보증채무/);await fits();
   await page.click('#contents');await page.fill('#query','91다37553');assert.equal(await page.locator('#hits button').count(),1);
   await page.click('#hits button');await mode('write');assert.match(await read(),/명백히/);
   await page.click('#chapters button:nth-child(3)');assert.equal(await page.locator('.standard').count(),2);
   assert.equal(await page.locator('.unit mark').count(),8);await mode('recall');assert.match(await read(),/제366조/);
   await page.click('#chapters button:nth-child(4)');await mode('recall');assert.match(await page.innerText('#intro'),/변경 전/);
   await page.fill('#draft','검토');await page.click('#compare');assert.match(await read(),/2023다240299/);
   await page.click('#rtOpen');assert.ok(await page.isVisible('#rtSheet'));await page.click('#rtClose');
   const report=await page.evaluate(()=>{
    const problems=[];let exercised=0;
    for(const c of all){
     id=c.id;mode='read';render();
     if(document.documentElement.scrollWidth>innerWidth||/undefined|\[object Object\]|\bnull\b/.test($('main').innerText))problems.push(id);
     if(!c.status.current&&!$('intro').querySelector('.notice'))problems.push(id+' 옛 판결');
     if(opinions[number(c)]&&$('page').querySelectorAll('sup').length!==opinions[number(c)].notes.length)problems.push(id+' 각주');
     for(const m of ['write','recall']){mode=m;render();if(!$('draft'))problems.push(id+m)}
    }
    for(const g of groups){chosen=g;mode='exam';render();$('examCheck').click();exercised+=$('paper').querySelectorAll('.standard').length}
    return {problems,count:all.length,exercised};
   });
   assert.deepEqual(report,{problems:[],count:284,exercised:84});assert.deepEqual(errors,[]);
   console.log(width,report);await page.close();
  }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
