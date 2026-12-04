const { chromium } = require('playwright-core');
(async ()=>{
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const page = await browser.newPage();
  await page.goto('file:///home/hatch/workspace/dinka-hymnal-android/work/tests/zone-analysis.html');
  const res = await page.evaluate(()=>window.runAnalysis());
  console.log(JSON.stringify(res,null,2));
  await browser.close();
})();
