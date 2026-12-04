const { chromium } = require('playwright-core');
(async ()=>{
  const browser = await chromium.launch({ args: ['--no-sandbox','--autoplay-policy=no-user-gesture-required'] });
  const page = await browser.newPage();
  page.on('console', m=>{ if(m.type()==='error') console.log('PAGE ERROR:', m.text()); });
  page.on('pageerror', e=>console.log('PAGEEXCEPTION:', String(e)));
  const files = process.argv.slice(2);
  for (const f of files) {
    await page.goto('http://127.0.0.1:8901/work/tests/real-midi-render.html?f=' + encodeURIComponent(f));
    const res = await page.evaluate(()=>window.runTest());
    console.log(JSON.stringify(res));
  }
  await browser.close();
})();
