const { chromium } = require('playwright-core');
(async ()=>{
  const browser = await chromium.launch({ args: ['--no-sandbox','--autoplay-policy=no-user-gesture-required'] });
  const page = await browser.newPage();
  page.on('console', m=>{ if(m.type()==='error') console.log('PAGE ERROR:', m.text()); });
  page.on('pageerror', e=>console.log('PAGEEXCEPTION:', String(e)));
  await page.goto('http://127.0.0.1:8901/work/tests/midi-render.html');
  const res = await page.evaluate(()=>window.runTest());
  console.log(JSON.stringify(res,null,2));
  await browser.close();
})();
