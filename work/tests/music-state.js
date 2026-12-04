const { chromium } = require('playwright-core');
(async ()=>{
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const page = await browser.newPage();
  const errors = [];
  page.on('console', m=>{ if(m.type()==='error') errors.push(m.text()); });
  page.on('pageerror', e=>errors.push('EXC: '+String(e)));
  await page.goto('http://127.0.0.1:8901/app/www/index.html');
  await page.waitForTimeout(1500);
  // Hymn 1 (has MIDI)
  await page.evaluate(()=>{ openHymn(1); });
  await page.waitForTimeout(1500);
  const h1 = await page.evaluate(()=>({
    number: document.getElementById('hymnNumber').textContent,
    status: document.getElementById('audioStatusText').textContent,
    playDisabled: document.getElementById('playPauseBtn').disabled
  }));
  console.log('HYMN1-MUSIC:', JSON.stringify(h1));
  // Hymn 551 (missing MIDI)
  await page.evaluate(()=>{ openHymn(551); });
  await page.waitForTimeout(1500);
  const h551 = await page.evaluate(()=>({
    number: document.getElementById('hymnNumber').textContent,
    status: document.getElementById('audioStatusText').textContent,
    playDisabled: document.getElementById('playPauseBtn').disabled
  }));
  console.log('HYMN551-MUSIC:', JSON.stringify(h551));
  // Hymn 250 (deduped, has MIDI)
  await page.evaluate(()=>{ openHymn(250); });
  await page.waitForTimeout(1200);
  const h250 = await page.evaluate(()=>({
    number: document.getElementById('hymnNumber').textContent,
    title: document.getElementById('hymnTitle').textContent,
    status: document.getElementById('audioStatusText').textContent,
    playDisabled: document.getElementById('playPauseBtn').disabled
  }));
  console.log('HYMN250-MUSIC:', JSON.stringify(h250));
  console.log('CONSOLE ERRORS:', JSON.stringify(errors));
  await browser.close();
})();
