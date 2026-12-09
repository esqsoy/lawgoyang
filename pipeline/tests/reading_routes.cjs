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
   const route=k=>width<=540?p.selectOption('#examRoute',k):click('[data-exam-view="'+k+'"]');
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
   await route('years');assert.equal(await p.locator('#routeList option').count(),60);
   await p.fill('#positionMemo','다음 해에 다시 볼 판단');await click('#checked');
   await click('#next button:last-child');assert.equal(await p.inputValue('#positionMemo'),'');
   await click('#next button:first-child');assert.equal(await p.inputValue('#positionMemo'),'다음 해에 다시 볼 판단');
   await p.selectOption('#track','all');
   assert.equal(await p.locator('#routeList option').count(),104);
   await route('deposit');await p.reload();
   assert.match(await p.innerText('#main'),/상고기각/);
   await p.check('#every');assert.equal(await p.locator('.prose p.active').count(),11);
   assert.equal(await p.locator('.diagram .fork > div').count(),2);
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await p.fill('#depositNote','회수와 출급');await p.reload();assert.equal(await p.inputValue('#depositNote'),'회수와 출급');
   assert.equal(await p.locator('#page .routeStep').count(),4);
   await click('#next [data-group]');assert.equal(await p.locator('#paper textarea').count(),6);
   await click('#examCheck');assert.equal(await p.locator('#paper [data-route="deposit"]').count(),6);
   for(const [key,events,term] of [['rent',1,'2004다56554'],['delay',1,'97다54604'],['shop',3,'1억 9,500만 원'],['benefit',0,'7,488만 9,848원'],['tenant',2,'2008다65617'],['permit',4,'98다40459'],['wages',3,'제37조']]){
    await route(key);await p.reload();
    assert.equal(await p.locator('.event').count(),events);
    assert.ok((await p.innerText('#page')).includes(term));assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    assert.equal(await p.locator('#page .event a').count(),{rent:2,delay:3,shop:4,benefit:0,tenant:3,permit:5,wages:6}[key]);
    await p.check('#every');
    assert.equal(await p.locator('.annotated span.active').count(),{rent:10,delay:8,shop:14,benefit:7,tenant:20,wages:21,permit:48}[key]);
    await p.locator('.annotated sup a').first().click();await p.reload();
    assert.ok(await p.locator('.notes li:target').count());
    await p.click('.notes li:target a[href^="#"]');
    assert.equal(await p.locator('sup:target').count(),1);
    if(key==='permit')assert.equal(await p.locator('#studyRule ~ .standard').count(),3);
   }
   await route('shop');
   for(const [k,no] of [['rent','2004다56554'],['delay','87다카98']]){
    await click('#next [data-route="'+k+'"]');assert.match(await p.innerText('#page'),new RegExp(no));
    assert.equal(await p.inputValue('#studyNote'),'');await p.fill('#studyNote',k);await p.reload();
    assert.equal(await p.inputValue('#studyNote'),k)
   }
   await route('notebook');assert.equal(await p.locator('.bookOpen').count(),102);
   await p.fill('#bookQuery','2004다56554');
   assert.equal(await p.locator('.bookOpen').count(),1);
   assert.equal(await p.innerText('.bookOpen'),'압류된 차임도 보증금에서 뺄 수 있을까?');
   await p.fill('#bookQuery','2008다 65617');await p.selectOption('#bookYear','2009');await p.selectOption('#bookExam','법무사');
   await click('#bookRows .bookOpen');await p.reload();assert.equal(await p.inputValue('#groups'),'법무사-2009-민법-1-1');
   await p.fill('#q0','열쇠를 건넨 경위');await click('#examCheck');await p.selectOption('#grade0','again');
   await route('notebook');await p.selectOption('#bookFilter','again');assert.equal(await p.locator('.bookOpen').count(),1);
   await click('.bookOpen');await click('#examCheck');assert.equal(await p.inputValue('#grade0'),'again');
   await p.fill('#q0','인도 경위');assert.equal(await p.inputValue('#grade0'),'');
   await route('notebook');assert.equal(await p.locator('.bookOpen').count(),0);
   await route('pilot');await p.reload();
   assert.equal(await p.locator('#pilotResults .unit').count(),4);
   assert.equal(await p.locator('.pilotPeriod').count(),8);
   assert.match(await p.innerText('#pilotResults'),/검색 6|6\/8/);
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await click('#next [data-route="followup"]');await p.reload();
   assert.equal(await p.locator('#followupResults .followCase').count(),8);
   assert.equal(await p.locator('#followupResults .followCase a[href^="#quarters/"]').count(),8);
   assert.ok(!/undefined|NaN|\[object Object\]/.test(await p.innerText('#followupResults')));
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await click('#next [data-route="census"]');await p.reload();
   await p.waitForSelector('#censusResults');
   const census=await p.evaluate(()=>{
    const rows=BOOK.census.rows,post=rows.filter(r=>r.date>='2018');
    const periods=[...document.querySelectorAll('#censusPeriods .censusPeriod')];
    $('repeatList').open=true;periods.forEach(el=>el.open=true);
    const links=[...document.querySelectorAll('.censusCase a')];
    const metrics=censusPairs(post);
    return [document.querySelectorAll("#repeatList a").length,periods.length,links.length,new Set(links.map(a=>a.href)).size,
      links.every(a=>a.href.startsWith('https://www.law.go.kr/LSW/precInfoP.do?precSeq=')),
      metrics.every(r=>r.n===214&&r.base-r.lesson===r.gain-r.loss),
      censusPairs(post,'order')[0].n,censusPairs(post,'full')[1].n,
      document.documentElement.scrollWidth<=innerWidth,
      !/undefined|NaN|\[object Object\]/.test($('censusResults').innerText)]
   });
   assert.deepEqual(census,[49,36,118,118,true,true,106,106,true,true]);
   await click('#next [data-route="cycle2"]');await p.reload();await p.waitForSelector('#cycleResults');
   assert.equal(await p.locator('#cyclePriority a').count(),18);
   assert.match(await p.innerText('#cycleResults'),/52개 중 31개/);
   assert.equal(await p.locator('.cycleOpinion [data-role]').count(),9);
   await p.check('.cycleOpinion #every');
   assert.equal(await p.locator('.cycleOpinion [data-role].active').count(),9);
   await p.uncheck('.cycleOpinion #every');
   assert.equal(await p.locator('.cycleOpinion [data-role].active').count(),0);
   assert.match(await p.innerText('.cycleOpinion'),/유추 적용/);
   assert.equal(await p.locator('#cycleResults a[href$="precSeq=605337"]').count()>=2,true);
   const cycle=await p.evaluate(()=>{
    const {post,cells,items,outside}=cycleData();
    const a=items(cells.filter(c=>c.a)),b=items(cells.filter(c=>!c.a)),total=censusPairs(post);
    document.querySelectorAll('#cycleResults details').forEach(el=>el.open=true);
    const links=[...document.querySelectorAll('#cycleCases a')];
    return [post.length,outside.length,document.querySelectorAll('#cycleAudit article').length,
      document.querySelectorAll('#cycleCases details').length,links.length,new Set(links.map(el=>el.href)).size,
      total.every((r,i)=>a[i].n===49&&b[i].n===165&&Object.keys(r).every(k=>r[k]===a[i][k]+b[i][k])),
      document.documentElement.scrollWidth<=innerWidth,
      !/undefined|NaN|\[object Object\]/.test($('cycleResults').innerText)]
   });
   assert.deepEqual(cycle,[107,64,49,11,118,118,true,true,true]);
   await click('#next [data-route="reasoning"]');await p.reload();
   await p.waitForSelector('#reasonResults');
   const reason=await p.evaluate(()=>{
    const {target,rest,cells,hits}=reasoningData(),a=hits(target),b=hits(rest);
    document.querySelectorAll('#reasonCases details').forEach(el=>el.open=true);
    const refs=[...document.querySelectorAll('#reasonCases a')].map(el=>el.href);
    return [target.length,rest.length,document.querySelectorAll('#reasonNotes .reasonCase').length,
      document.querySelectorAll('#reasonResults .reasonCase').length,refs.length,new Set(refs).size,
      hits(cells).every((r,i)=>r.n===214&&Object.keys(r).every(k=>r[k]===a[i][k]+b[i][k])),
      document.documentElement.scrollWidth<=innerWidth,!/undefined|NaN|\[object Object\]/.test($('reasonResults').innerText)]
   });
   assert.deepEqual(reason,[18,196,18,19,118,118,true,true,true]);
   await click('#next [data-route="cycle2"]');await p.waitForSelector('#cycleResults');
   await click('#next [data-route="census"]');await p.waitForSelector('#censusResults');
   await click('#next [data-route="followup"]');
   await click('#next [data-route="pilot"]');await p.waitForSelector('#pilotResults');
   await route('quarters');assert.equal(await p.locator('#routeList option').count(),44);
   await p.fill('#q-183411','전부명령');await p.reload();assert.equal(await p.inputValue('#q-183411'),'전부명령');
   assert.equal(await p.locator('#routeText textarea').count(),2);
   await p.selectOption('#review-183411','reason');await p.reload();assert.match(await p.innerText('#yearReview'),/이유까지 1/);
   await p.fill('#q-183411','수령권한');assert.equal(await p.inputValue('#review-183411'),'');
   await p.fill('#q-183411',' ');assert.ok(await p.isDisabled('#review-183411'));
   await click('#next button:last-child');assert.match(await p.innerText('#routeText'),/2002다52657/);
   const qreport=await p.evaluate(()=>{
    let n=0,added=0,bad=[];
    for(const [i,q] of BOOK.quarters.entries()){
     $('routeList').selectedIndex=i;$('routeList').dispatchEvent(new Event('change'));
     n+=$('routeText').querySelectorAll('[data-card]').length;
     added+=$('routeText').querySelectorAll('.supplement a').length;
     if($('routeText').querySelectorAll('textarea').length!==q.items.length||$('routeText').querySelectorAll('select').length!==q.items.length)bad.push(q.key);
     if(document.documentElement.scrollWidth>innerWidth||/원문 미확보|undefined/.test($('routeText').innerText))bad.push(q.key)
    }
    return [n,added,bad]
   });assert.deepEqual(qreport,[79,5,[]]);
   await p.goto(url+'#quarters/2016Q4');await p.waitForSelector('#q-183674');await p.reload();
   assert.match(await p.innerText('#routeText'),/차임/);
   assert.equal(await p.locator('#yearReview [data-paper]').count(),0);
   await p.goto(url+'#quarters/2017Q1');await p.waitForSelector('#yearReview [data-paper]');
   await p.locator('#yearReview [data-paper]').first().click();assert.match(await p.innerText('#routeText h2'),/2017년/);
   await route('standing');await p.reload();
   assert.equal(await p.locator('#page .timeline li').count(),8);
   await p.fill('#studyNote','압류 시점');await p.reload();
   assert.equal(await p.inputValue('#studyNote'),'압류 시점');
   assert.equal(await p.innerText('#studyCopy'),'압류 시점');
   await p.check('#studyChecks input[value="0"]');await p.reload();assert.ok(await p.isChecked('#studyChecks input[value="0"]'));
   await p.fill('#studyNote','송달 시점 수정');assert.equal(await p.locator('#studyChecks input:checked').count(),0);
   assert.match(await p.innerText('#studyRule'),/당사자적격/);
   for(const v of ['1,526,893원','3,215,934원','312,328원','2022다299829','경합'])assert.ok((await p.innerText('#page')).includes(v),v);
   assert.equal(await p.locator('#page blockquote').count(),2);
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await click('#next [data-group]');assert.equal(await p.locator('#paper textarea').count(),9);
   await click('#examCheck');
   assert.equal(await p.locator('#paper .notice').filter({hasText:'2015년 이후 대조'}).count(),5);
   assert.match(await p.innerText('footer'),/기출 출처: 법원행정처/);
   await click('#page [data-route="standing"]');await click('#next [data-route="tenant"]');
   await click('#next [data-route="registration"]');
   await p.reload();assert.equal(await p.inputValue('#studyNote'),'');
   assert.match(await p.innerText('#page'),/직권으로 말소/);
   assert.match(await p.innerText('#studyRule'),/집행 순서/);
   assert.ok(!(await p.innerText('#page [data-role="주장"]')).includes('원심은'));
   assert.equal(await p.locator('#page .diagram').count(),1);
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await route('changes');
   const results=await p.evaluate(()=>{
    const groupsSeen=new Set(),bad=[];
    for(const [i,r] of BOOK.changes.entries()){
     $('routeList').selectedIndex=i;$('routeList').dispatchEvent(new Event('change'));
     const panel=$('routeText');
     if(!panel.innerText.includes(r.kind)||!panel.innerText.includes(r.effect)||document.documentElement.scrollWidth>innerWidth)bad.push(i);
     panel.querySelectorAll('[data-group]').forEach(b=>groupsSeen.add(b.dataset.group))
    }
    return [BOOK.changes.length,groupsSeen.size,bad]
   });assert.deepEqual(results,[23,25,[]]);
   await click('#routeText [data-group]');await click('#examCheck');assert.ok(await p.locator('#appendix .changeNote').count());
   await route('pairs');
   assert.equal(await p.locator('#routeList option').count(),6);
   for(let i=0;i<6;i++){
    await p.selectOption('#routeList',{index:i});await p.fill('#pairNote','비교 '+i);
    await click('#pairCompare');assert.equal(await p.locator('#pairAnswer [data-card]:has-text("판결 읽기 ·")').count(),2);
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   }
   await p.reload();assert.equal(await p.inputValue('#pairNote'),'비교 5');
   await route('compare');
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
   assert.equal(report.nodes,446);assert.equal(report.refs,301);assert.equal(report.comparisons,250);assert.equal(report.checks,87);
   assert.equal(report.cited,32);assert.equal(report.changes,24);await p.close();
  }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
