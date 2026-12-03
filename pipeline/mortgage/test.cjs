const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const url=require('node:url').pathToFileURL(require('node:path').resolve(__dirname,'../../mortgage.html')).href;
(async()=>{
 const b=await chromium.launch({channel:'chrome'});
 try{
 for(const width of [360,1280]){
 const p=await b.newPage({viewport:{width,height:900}}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(3500);
 await p.goto(url);
 const total=await p.locator('#choose option').count();
 assert.equal(total,30);
 let cases=0,checks=0;
 for(let i=0;i<total;i++){
  await p.locator('#choose').evaluate((s,i)=>{s.value=i;s.dispatchEvent(new Event('change'))},i);
  const title=await p.locator('h1:visible').first().innerText();
  if(await p.isVisible('#answer')){
   assert(!await p.isVisible('#solution'));
   await p.fill('#answer','시험 '+i);
   await p.click('#reveal');
   assert(await p.isVisible('#solution'));
   cases++;
   await p.locator('#content details').evaluateAll(ds=>ds.forEach(d=>{d.open=true}));
   for(const cb of await p.locator('input[type=checkbox]').all()){await cb.check();checks++}
   if(checks===9)assert((await p.innerText('#score')).includes('9 / 9'));
   if(await p.isVisible('#sen')){
    assert((await p.innerText('#result')).includes('합계 3억'));
    await p.evaluate(()=>{
     for(let a=1;a<=6;a++)for(let b=1;b<=6;b++){
      const s=document.getElementById('sen');s.value=a;document.getElementById('jun').value=b;s.dispatchEvent(new Event('input'));
      const match=document.getElementById('result').innerText.match(/합계 ([\d.]+)억/);
      if(!match||Math.abs(+match[1]-Math.min(b,6-a*0.6))>0.001)throw Error([a,b]);
     }
    });
   }
  }
  if(await p.isVisible('#land')){
   const land=p.frameLocator('iframe');
   await land.locator('#read').click();
   assert(await land.locator('#solution').isVisible());
   await land.locator('nav button').last().click();
   assert((await land.locator('h1').innerText()).includes('창고'));
  }
  if(i===total-1){assert(await p.locator('.law').count()>=35);await p.locator('.law').evaluateAll(ds=>ds.forEach(d=>d.open=true))}
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),title);
 }
 assert.equal(cases,27);assert.equal(checks,9);
 await p.locator('#choose').evaluate(s=>{s.value=1;s.dispatchEvent(new Event('change'))});
 assert.equal(await p.inputValue('#answer'),'시험 1');await p.click('#done');
 assert.equal(await p.locator('progress').getAttribute('value'),'1');
 assert.deepEqual(errors,[]);console.log(width,total,'pages',cases,'exercises, 36 allocations OK');await p.close();
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
