'use strict';
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const path=require('node:path');
const url=pathToFileURL(path.resolve(process.argv[2]||path.join(__dirname,'../../index.html'))).href;
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
  for(const width of [320,390,1280]){
   const p=await browser.newPage({viewport:{width,height:860}});
   p.setDefaultTimeout(4500);
   const errors=[];p.on('pageerror',err=>errors.push(String(err)));
   await p.goto(url);
   const click=s=>p.click(s);
   const mode=m=>click('[data-mode="'+m+'"]');
   await mode('recall');
   await p.fill('#draft','과거 답안');await click('#compare');
   await click('#fresh');assert.equal(await p.inputValue('#draft'),'');
   assert.ok(!(await p.innerText('#main')).includes('과거 답안'));
   await p.fill('#draft','새로 쓴 글');await click('#compare');
   assert.match(await p.innerText('#answer'),/과거 답안/);
   await p.locator('.checklist input').first().check();await p.reload();await mode('recall');
   assert.equal(await p.inputValue('#draft'),'새로 쓴 글');
   await click('#compare');assert.ok(await p.locator('.checklist input').first().isChecked());
   await click('#answer .minor');assert.equal(await p.inputValue('#draft'),'');
   await click('#fresh');assert.equal(await p.inputValue('#draft'),'새로 쓴 글');
   await p.evaluate(()=>{put('last-'+id+'-'+task,String(Date.now()-90000000))});
   await p.reload();await mode('recall');assert.equal(await p.inputValue('#draft'),'');
   await mode('exam');await p.selectOption('#groups','법무사-2012-민법-1-2');await click('#examCheck');
   assert.match(await p.innerText('#page'),/효력이 계속되는 동안/);
   assert.equal(await p.locator('#paper textarea').count(),4);
   await click('[data-exam-view="years"]');assert.equal(await p.locator('#routeList option').count(),60);
   await p.fill('#positionMemo','다음 해에 다시 볼 판단');await click('#checked');
   await click('#next button:last-child');assert.equal(await p.inputValue('#positionMemo'),'');
   await click('#next button:first-child');assert.equal(await p.inputValue('#positionMemo'),'다음 해에 다시 볼 판단');
   await p.selectOption('#track','all');
   assert.equal(await p.locator('#routeList option').count(),104);
   await click('[data-exam-view="deposit"]');await p.reload();
   assert.match(await p.innerText('#main'),/상고기각/);
   await p.check('#every');assert.equal(await p.locator('.prose p.active').count(),11);
   assert.equal(await p.locator('.diagram .fork > div').count(),2);
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await p.fill('#depositNote','회수와 출급');await p.reload();assert.equal(await p.inputValue('#depositNote'),'회수와 출급');
   assert.equal(await p.locator('#page .routeStep').count(),4);
   await click('#next [data-group]');assert.equal(await p.locator('#paper textarea').count(),6);
   await click('#examCheck');assert.equal(await p.locator('#paper [data-route="deposit"]').count(),6);
   await click('[data-exam-view="pairs"]');
   assert.equal(await p.locator('#routeList option').count(),6);
   for(let i=0;i<6;i++){
    await p.selectOption('#routeList',{index:i});await p.fill('#pairNote','비교 '+i);
    await click('#pairCompare');assert.equal(await p.locator('#pairAnswer [data-card]:has-text("판결 읽기 ·")').count(),2);
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   }
   await p.reload();assert.equal(await p.inputValue('#pairNote'),'비교 5');
   await click('[data-exam-view="compare"]');
   const report=await p.evaluate(()=>{
    const overflow=[],invalid=[];
    const check=key=>{
     if(document.documentElement.scrollWidth>innerWidth)overflow.push(key);
     if(/undefined|\[object Object\]|\bnull\b/.test($('main').innerText))invalid.push(key);
    };
    for(let i=0;i<chronological.length;i++){
     $('routeList').selectedIndex=i;$('routeList').dispatchEvent(new Event('change'));
     if($('routeText').querySelectorAll('mark').length!==2)invalid.push('문장 '+i);
     check('계보 '+i)
    }
    yearPage();let comparisons=0;
    for(let i=0;i<paperList.length;i++){
     $('routeList').selectedIndex=i;$('routeList').dispatchEvent(new Event('change'));
     comparisons+=$('routeText').querySelectorAll('.routeStep').length;
     check('설문 '+i)
    }
    examView='group';let nodes=0,refs=0,checks=0,changes=0;
    for(const g of groups){
     chosen=g;render();$('examCheck').click();
     nodes+=$('paper').querySelectorAll('textarea').length;
     refs+=$('paper').querySelectorAll('.routeStep').length;
     checks+=$('paper').querySelectorAll('.standard').length;
     if($('appendix').innerText.includes('문언 차이'))changes++;
     check(g)
    }
    return {overflow,invalid,nodes,refs,comparisons,checks,changes,cited:chronological.length};
   });
   console.log(width,report);assert.deepEqual(errors,[]);assert.deepEqual(report.invalid,[]);assert.deepEqual(report.overflow,[]);
   assert.equal(report.nodes,445);assert.equal(report.comparisons,250);assert.equal(report.checks,84);
   assert.equal(report.cited,32);assert.ok(report.changes>0);await p.close();
  }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
