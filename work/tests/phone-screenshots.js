const { chromium } = require('playwright-core');
const fs = require('fs');
const path = require('path');
(async ()=>{
  const outDir = '/home/hatch/workspace/dinka-hymnal-android/screenshots';
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on('pageerror', e=>errors.push('EXC: '+String(e)));
  await page.goto('http://127.0.0.1:8901/app/www/index.html');
  await page.waitForTimeout(1500);
  // 1. Hymn list (home)
  await page.screenshot({ path: path.join(outDir, 'phone-01-hymn-list.png') });
  console.log('shot 1: hymn list');
  // 2. Search for "250"
  await page.evaluate(()=>{ const si=document.getElementById('searchInput'); si.value='250'; si.dispatchEvent(new Event('input',{bubbles:true})); });
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(outDir, 'phone-02-search-250.png') });
  console.log('shot 2: search 250');
  await page.evaluate(()=>{ const si=document.getElementById('searchInput'); si.value=''; si.dispatchEvent(new Event('input',{bubbles:true})); });
  // 3. Hymn 1 open (music ready)
  await page.evaluate(()=>{ openHymn(1); });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: path.join(outDir, 'phone-03-hymn-1-music-ready.png') });
  console.log('shot 3: hymn 1');
  // 4. Hymn 551 open (no music yet)
  await page.evaluate(()=>{ openHymn(551); });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: path.join(outDir, 'phone-04-hymn-551-no-music.png') });
  console.log('shot 4: hymn 551');
  // 5. Dark mode on hymn 1
  await page.evaluate(()=>{ openHymn(1); toggleDarkMode(); });
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(outDir, 'phone-05-hymn-1-dark-mode.png') });
  console.log('shot 5: dark mode');
  console.log('PAGE ERRORS:', JSON.stringify(errors));
  await browser.close();
  // list outputs
  for (const f of fs.readdirSync(outDir)) {
    const s = fs.statSync(path.join(outDir, f));
    console.log(f, (s.size/1024).toFixed(0)+' KB');
  }
})();
