const { chromium } = require('playwright-core');
(async ()=>{
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const page = await browser.newPage();
  const errors = [];
  page.on('console', m=>{ if(m.type()==='error') errors.push(m.text()); });
  page.on('pageerror', e=>errors.push('EXC: '+String(e)));
  await page.goto('http://127.0.0.1:8901/app/www/index.html');
  await page.waitForTimeout(1500);
  const r = await page.evaluate(()=>{
    const out = {};
    out.hymnCards = document.querySelectorAll('.hymn-card').length;
    out.firstCardText = document.querySelector('.hymn-card .hymn-info p')?.textContent;
    out.lastCardNum = [...document.querySelectorAll('.hymn-card h2')].pop()?.textContent;
    // search with precomposed ä (should match combining-mark entries via NFC)
    const si = document.getElementById('searchInput');
    si.value = 'Madhɔl'; si.dispatchEvent(new Event('input',{bubbles:true}));
    out.searchMadholl = document.querySelectorAll('.hymn-card').length;
    si.value = '250'; si.dispatchEvent(new Event('input',{bubbles:true}));
    out.search250 = document.querySelectorAll('.hymn-card').length;
    si.value = ''; si.dispatchEvent(new Event('input',{bubbles:true}));
    return out;
  });
  console.log('LIST:', JSON.stringify(r));
  // open hymn 1
  await page.evaluate(()=>{ openHymn(1); });
  await page.waitForTimeout(1200);
  const h1 = await page.evaluate(()=>({
    number: document.getElementById('hymnNumber').textContent,
    title: document.getElementById('hymnTitle').textContent,
    lyricsStart: document.getElementById('hymnLyrics').textContent.slice(0,40),
    status: document.getElementById('audioStatusText').textContent,
    playDisabled: document.getElementById('playPauseBtn').disabled,
    playerVisible: document.getElementById('audioPlayerContainer').style.display
  }));
  console.log('HYMN1:', JSON.stringify(h1));
  // favorites: toggle on hymn 1, go home, check favorites view
  await page.evaluate(()=>{ toggleFavorite(1); goHome(); showFavorites(); });
  await page.waitForTimeout(500);
  const fav = await page.evaluate(()=>({cards: document.querySelectorAll('.hymn-card').length}));
  console.log('FAV:', JSON.stringify(fav));
  // dark mode
  await page.evaluate(()=>{ toggleDarkMode(); });
  const dark = await page.evaluate(()=>document.body.classList.contains('dark'));
  console.log('DARK:', dark);
  // jump to hymn 695
  await page.evaluate(()=>{ showAllHymns(); const j=document.getElementById('jumpInput'); j.value='695'; jumpToHymn(); });
  await page.waitForTimeout(800);
  const h695 = await page.evaluate(()=>({number: document.getElementById('hymnNumber').textContent, title: document.getElementById('hymnTitle').textContent.slice(0,50)}));
  console.log('HYMN695:', JSON.stringify(h695));
  // next from 695 should warn (no 696)
  await page.evaluate(()=>{ nextHymn(); });
  console.log('CONSOLE ERRORS:', JSON.stringify(errors));
  await browser.close();
})();
