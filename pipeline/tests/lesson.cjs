const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const path = require('node:path');
(async () => {
  const browser = await chromium.launch({channel:'chrome', headless:true});
  try {
    for (const width of [360, 1280]) {
      const page = await browser.newPage({viewport:{width,height:800}});
      const errors = [];
      page.on('pageerror', e=>errors.push(e.message));
      await page.goto(pathToFileURL(path.resolve(__dirname,'../../study.html')).href);
      assert(!await page.isVisible('#reveal'));
      await page.click('#solve');
      await page.fill('#memo','내 답안');
      await page.click('#compare');
      assert(await page.isVisible('#result'));
      for (const summary of await page.locator('summary').all()) await summary.click();
      assert.equal(await page.locator('details[open]').count(),8);
      assert.equal(await page.locator('blockquote a').count(),2);
      for (const b of await page.locator('#tips button').all()) {
        await b.click();
        assert((await page.innerText('#tip')).length>10);
      }
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      await page.click('#again');
      assert(!await page.isVisible('#reveal'));
      await page.click('#solve');
      assert.equal(await page.inputValue('#memo'),'내 답안');
      await page.reload();
      await page.click('#read');
      assert(await page.isVisible('#result'));
      assert(!await page.isVisible('#memo'));
      assert.deepEqual(errors,[]);
      console.log(width,'OK');
      await page.close();
    }
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
