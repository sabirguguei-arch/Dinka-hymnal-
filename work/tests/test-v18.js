// v1.8 test — Acknowledgements + Disclaimer screens, version 1.8.
// Headless Chromium (Playwright-core), local static server on 127.0.0.1:8901
// serving ~/workspace/dinka-hymnal-android (so /app/www/index.html works).
// Run: NODE_PATH=~/workspace/screenshot-tools/node_modules node work/tests/test-v18.js
const { chromium } = require('playwright-core');
(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const page = await browser.newPage();
  const errors = [];
  // The 8 hymns with no MIDI file (551, 553-556, 558-560) fetch a .mid that
  // does not exist by design — the app shows "Music not yet available".
  // Those 404s are expected, not errors; everything else counts. Chromium
  // reports a failed load as a console error WITHOUT the URL in the text,
  // so track 404s via the response event (which has the URL) and ignore
  // the bare "Failed to load resource" console lines.
  const MISSING_MIDI = /hymn(551|553|554|555|556|558|559|560)\.mid/;
  page.on('response', resp => {
    if (resp.status() >= 400 && !MISSING_MIDI.test(resp.url())) errors.push('HTTP ' + resp.status() + ' ' + resp.url());
  });
  page.on('console', m => {
    if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) errors.push(m.text());
  });
  page.on('pageerror', e => errors.push('EXC: ' + String(e)));
  let pass = 0, fail = 0;
  const check = (name, cond) => {
    if (cond) { pass++; console.log('  PASS ' + name); }
    else { fail++; console.log('  FAIL ' + name); }
  };

  await page.goto('http://127.0.0.1:8901/app/www/index.html');
  await page.waitForTimeout(3600); // intro auto-dismisses ~2.6s; hymns render ~0.5s

  // ---- 1. app loads, version 1.8 ----
  let r = await page.evaluate(() => ({
    cards: document.querySelectorAll('.hymn-card').length,
    versionText: document.body.innerText.includes('App version 1.8'),
    appVersion: typeof APP_VERSION !== 'undefined' ? APP_VERSION : null,
    introGone: document.getElementById('introOverlay').classList.contains('intro-gone'),
    introWords: document.querySelector('.intro-words').textContent,
    headerIcons: document.querySelectorAll('h1 .title-icon').length,
  }));
  check('695 hymn cards render', r.cards === 695);
  check('"App version 1.8" shown', r.versionText === true);
  check('APP_VERSION is 1.8', r.appVersion === '1.8');
  check('intro auto-dismissed', r.introGone === true);
  check('intro Dinka words intact', r.introWords === 'Yukku piɔɔny, berku nhiɛ̈ɛ̈rde ya piɔɔny');
  check('header music/book icons present', r.headerIcons === 2);

  // ---- 2. side menu order: Preface, Acknowledgements, Disclaimer ----
  r = await page.evaluate(() => {
    const items = [...document.querySelectorAll('#sideMenu .menuItem')].map(b => b.textContent.trim());
    return { items };
  });
  console.log('  MENU:', JSON.stringify(r.items));
  check('menu has Preface', r.items.some(t => t.includes('Preface')));
  check('menu has Acknowledgements after Preface',
    r.items.indexOf(r.items.find(t => t.includes('Acknowledgements'))) ===
    r.items.indexOf(r.items.find(t => t.includes('Preface'))) + 1);
  check('menu has Disclaimer after Acknowledgements',
    r.items.indexOf(r.items.find(t => t.includes('Disclaimer'))) ===
    r.items.indexOf(r.items.find(t => t.includes('Acknowledgements'))) + 1);

  // ---- 3. Acknowledgements screen ----
  await page.evaluate(() => { showAcknowledgements(); });
  await page.waitForTimeout(300);
  r = await page.evaluate(() => {
    const scr = document.getElementById('acknowledgementsScreen');
    const txt = scr.innerText;
    const names = [...scr.querySelectorAll('.ack-names li')].map(li => li.textContent);
    return {
      visible: scr.style.display === 'block',
      homeHidden: document.getElementById('homeScreen').style.display === 'none',
      heading: scr.querySelector('.preface-title').textContent,
      names, count: names.length,
      dinka: scr.querySelector('.ack-dinka').textContent,
      hasTransPhone: txt.includes('0921010719'),
      hasTransEmail: txt.includes('sdathuongjang@gmail.com'),
      hasMaurice: txt.includes('Maurice John'),
      hasAudioSrc: txt.includes('SDA Hymnal music collection (MIDI)'),
      hasBlessing: txt.includes('May God bless everyone who gave their time and gifts to this work.'),
      hasThankGod: txt.includes('We thank God for the team who devoted their time'),
      telLink: !!scr.querySelector('a[href="tel:0921010719"]'),
      mailLink: !!scr.querySelector('a[href="mailto:sdathuongjang@gmail.com"]'),
      historyState: history.state && history.state.view,
      hash: location.hash,
    };
  });
  check('Acknowledgements screen visible, home hidden', r.visible && r.homeHidden);
  check('Acknowledgements heading', r.heading === 'Acknowledgements');
  check('all 16 names listed', r.count === 16);
  check('name 1 correct', r.names[0] === 'Achol Deng Ayual');
  check('name 8 correct', r.names[7] === 'Francis Dhieu Mangar');
  check('name 16 correct', r.names[15] === 'John Thon Mading Awur');
  check('Dinka subtitle line', r.dinka === 'Rin e kɔc ëke /kua ci röt gaam ë lon ë wër ëyicic');
  check('translation team phone 0921010719', r.hasTransPhone === true);
  check('translation team email sdathuongjang@gmail.com', r.hasTransEmail === true);
  check('tap-to-call link for translation team', r.telLink === true);
  check('tap-to-email link for translation team', r.mailLink === true);
  check('audio source: Maurice John', r.hasMaurice === true);
  check('audio source: SDA Hymnal music collection (MIDI)', r.hasAudioSrc === true);
  check('closing blessing present', r.hasBlessing === true);
  check('history state is acknowledgements', r.historyState === 'acknowledgements');
  check('hash is #acknowledgements', r.hash === '#acknowledgements');

  // ---- 4. back from Acknowledgements via in-app arrow (goHome) ----
  await page.evaluate(() => { goHome(); });
  await page.waitForTimeout(300);
  r = await page.evaluate(() => ({
    ackHidden: document.getElementById('acknowledgementsScreen').style.display === 'none',
    homeVisible: document.getElementById('homeScreen').style.display !== 'none',
    cards: document.querySelectorAll('.hymn-card').length,
  }));
  check('in-app arrow: back to list from Acknowledgements', r.ackHidden && r.homeVisible && r.cards === 695);

  // ---- 5. back from Acknowledgements via browser back (popstate) ----
  await page.evaluate(() => { showAcknowledgements(); });
  await page.waitForTimeout(200);
  await page.evaluate(() => { history.back(); });
  await page.waitForTimeout(300);
  r = await page.evaluate(() => ({
    ackHidden: document.getElementById('acknowledgementsScreen').style.display === 'none',
    homeVisible: document.getElementById('homeScreen').style.display !== 'none',
  }));
  check('browser back: back to list from Acknowledgements', r.ackHidden && r.homeVisible);

  // ---- 6. Disclaimer screen ----
  await page.evaluate(() => { showDisclaimer(); });
  await page.waitForTimeout(300);
  r = await page.evaluate(() => {
    const scr = document.getElementById('disclaimerScreen');
    const txt = scr.innerText;
    return {
      visible: scr.style.display === 'block',
      homeHidden: document.getElementById('homeScreen').style.display === 'none',
      heading: scr.querySelector('.preface-title').textContent,
      independent: txt.includes('made independently by Divine Love Team'),
      notOfficial: txt.includes('not an official app of the Seventh-day Adventist Church'),
      notEndorsed: txt.includes('not endorsed by the Church'),
      freeNotSold: txt.includes('offered free for personal use and worship, and it is not sold for profit'),
      owners: txt.includes('remain the property of their respective owners'),
      contactUs: txt.includes('please contact us and we will address it'),
      team: txt.includes('Divine Love Team'),
      phone: txt.includes('0922574566'),
      email: txt.includes('sabirguguei@gmail.com'),
      oldPhone: /092257456(?!6)/.test(txt),
      telLink: !!scr.querySelector('a[href="tel:0922574566"]'),
      mailLink: !!scr.querySelector('a[href="mailto:sabirguguei@gmail.com"]'),
      historyState: history.state && history.state.view,
      hash: location.hash,
    };
  });
  check('Disclaimer screen visible, home hidden', r.visible && r.homeHidden);
  check('Disclaimer heading', r.heading === 'Disclaimer');
  check('disclaimer: independently made', r.independent === true);
  check('disclaimer: not official SDA app', r.notOfficial === true);
  check('disclaimer: not endorsed', r.notEndorsed === true);
  check('disclaimer: free, not sold for profit', r.freeNotSold === true);
  check('disclaimer: rights stay with owners', r.owners === true);
  check('disclaimer: contact us to address concerns', r.contactUs === true);
  check('disclaimer: Divine Love Team signature', r.team === true);
  check('disclaimer: phone 0922574566', r.phone === true);
  check('disclaimer: email sabirguguei@gmail.com', r.email === true);
  check('disclaimer: old 9-digit phone absent', r.oldPhone === false);
  check('disclaimer: tap-to-call link', r.telLink === true);
  check('disclaimer: tap-to-email link', r.mailLink === true);
  check('history state is disclaimer', r.historyState === 'disclaimer');
  check('hash is #disclaimer', r.hash === '#disclaimer');

  // ---- 7. back from Disclaimer via browser back ----
  await page.evaluate(() => { history.back(); });
  await page.waitForTimeout(300);
  r = await page.evaluate(() => ({
    discHidden: document.getElementById('disclaimerScreen').style.display === 'none',
    homeVisible: document.getElementById('homeScreen').style.display !== 'none',
  }));
  check('browser back: back to list from Disclaimer', r.discHidden && r.homeVisible);

  // ---- 8. screen switching: only one info screen at a time ----
  // Note: opening a second info screen while one is open stacks a history
  // entry (the real UI cannot do this — the menu button lives on the home
  // screen — but the screens must still hide each other). Walk the stack
  // back down with browser back to prove popstate handles each entry.
  await page.evaluate(() => { showAcknowledgements(); });
  await page.waitForTimeout(200);
  await page.evaluate(() => { showDisclaimer(); });
  await page.waitForTimeout(200);
  r = await page.evaluate(() => ({
    ackHidden: document.getElementById('acknowledgementsScreen').style.display === 'none',
    discVisible: document.getElementById('disclaimerScreen').style.display === 'block',
    prefHidden: document.getElementById('prefaceScreen').style.display === 'none',
  }));
  check('Acknowledgements hidden when Disclaimer opens', r.ackHidden && r.discVisible && r.prefHidden);
  await page.evaluate(() => { history.back(); }); // back to Acknowledgements entry
  await page.waitForTimeout(300);
  r = await page.evaluate(() => ({
    ackVisible: document.getElementById('acknowledgementsScreen').style.display === 'block',
    discHidden: document.getElementById('disclaimerScreen').style.display === 'none',
  }));
  check('browser back from stacked Disclaimer returns to Acknowledgements', r.ackVisible && r.discHidden);
  await page.evaluate(() => { history.back(); }); // back to the list entry
  await page.waitForTimeout(300);
  r = await page.evaluate(() => ({
    ackHidden: document.getElementById('acknowledgementsScreen').style.display === 'none',
    homeVisible: document.getElementById('homeScreen').style.display !== 'none',
  }));
  check('browser back from Acknowledgements returns to list', r.ackHidden && r.homeVisible);
  await page.evaluate(() => { showPreface(); });
  await page.waitForTimeout(200);
  r = await page.evaluate(() => ({
    discHidden: document.getElementById('disclaimerScreen').style.display === 'none',
    prefVisible: document.getElementById('prefaceScreen').style.display === 'block',
  }));
  check('Disclaimer hidden when Preface opens', r.discHidden && r.prefVisible);
  await page.evaluate(() => { goHome(); });
  await page.waitForTimeout(300);

  // ---- 9. bottom nav from an info screen (v1.8 guard) ----
  await page.evaluate(() => { showAcknowledgements(); });
  await page.waitForTimeout(200);
  await page.evaluate(() => { navTo('all'); });
  await page.waitForTimeout(400);
  r = await page.evaluate(() => ({
    ackHidden: document.getElementById('acknowledgementsScreen').style.display === 'none',
    homeVisible: document.getElementById('homeScreen').style.display !== 'none',
    cards: document.querySelectorAll('.hymn-card').length,
  }));
  check('bottom nav Hymns from Acknowledgements returns to list', r.ackHidden && r.homeVisible && r.cards === 695);

  // ---- 10. dark mode on Acknowledgements ----
  await page.evaluate(() => { if (!document.body.classList.contains('dark')) toggleDarkMode(); showAcknowledgements(); });
  await page.waitForTimeout(300);
  r = await page.evaluate(() => {
    const card = document.querySelector('#acknowledgementsScreen .preface-card');
    const bg = getComputedStyle(card).backgroundColor;
    const dinka = getComputedStyle(document.querySelector('.ack-dinka')).color;
    return { dark: document.body.classList.contains('dark'), cardBg: bg, dinkaColor: dinka };
  });
  check('dark mode active on Acknowledgements', r.dark === true);
  check('Acknowledgements card dark background', r.cardBg === 'rgb(30, 30, 30)');
  console.log('  DARK ack-dinka color:', r.dinkaColor);
  await page.evaluate(() => { toggleDarkMode(); goHome(); });
  await page.waitForTimeout(300);

  // ---- 11. Preface regression ----
  await page.evaluate(() => { showPreface(); });
  await page.waitForTimeout(200);
  r = await page.evaluate(() => ({
    visible: document.getElementById('prefaceScreen').style.display === 'block',
    sign: document.getElementById('prefaceScreen').innerText.includes('Sabir Guguei Ayuen'),
    verse: !!document.querySelector('.preface-verse'),
  }));
  check('Preface still opens with correct signature', r.visible && r.sign && r.verse);
  await page.evaluate(() => { goHome(); });
  await page.waitForTimeout(300);

  // ---- 12. search + hymn + slim player regression ----
  r = await page.evaluate(() => {
    const si = document.getElementById('searchInput');
    si.value = 'Madhɔl'; si.dispatchEvent(new Event('input', { bubbles: true }));
    const n = document.querySelectorAll('.hymn-card').length;
    si.value = ''; si.dispatchEvent(new Event('input', { bubbles: true }));
    return { searchMadholl: n };
  });
  check('search Madhɔl (NFC Dinka) still matches', r.searchMadholl > 0);
  await page.evaluate(() => { openHymn(1); });
  await page.waitForTimeout(1500);
  r = await page.evaluate(() => ({
    number: document.getElementById('hymnNumber').textContent,
    playerVisible: document.getElementById('audioPlayerContainer').style.display,
    duration: document.getElementById('durationTime').textContent,
  }));
  console.log('  HYMN1:', JSON.stringify(r));
  check('hymn 1 opens', r.number === '#1');
  check('slim player bar visible', r.playerVisible === 'flex');
  // wait for piano preload (first load can take a few seconds)
  await page.waitForFunction(() => !document.getElementById('playPauseBtn').disabled, null, { timeout: 20000 }).catch(() => {});
  r = await page.evaluate(() => ({
    enabled: !document.getElementById('playPauseBtn').disabled,
    duration: document.getElementById('durationTime').textContent,
  }));
  console.log('  PLAYER READY:', JSON.stringify(r));
  check('hymn 1 music ready (play enabled)', r.enabled === true);
  check('hymn 1 duration shown', r.duration !== '0:00');
  await page.evaluate(() => { goHome(); });
  await page.waitForTimeout(300);
  await page.evaluate(() => { openHymn(551); });
  await page.waitForTimeout(1200);
  r = await page.evaluate(() => ({
    noMusic: document.getElementById('noMusicNote').style.display,
    disabled: document.getElementById('playPauseBtn').disabled,
  }));
  check('hymn 551 (no MIDI) shows note + disabled play', r.noMusic === 'block' && r.disabled === true);
  await page.evaluate(() => { goHome(); });
  await page.waitForTimeout(300);

  // ---- 13. audio engine markers (static, in the loaded page) ----
  r = await page.evaluate(async () => {
    const src = await fetch('lib/midi-player.js').then(x => x.text());
    return {
      preloadAll: src.includes('preloadAll'),
      waveShaper: src.includes('createWaveShaper'),
      activeVoices: src.includes('getActiveVoices'),
      noAnalyser: !src.includes('createAnalyser'),
      noCompressor: !src.includes('createDynamicsCompressor'),
    };
  });
  check('audio engine: preloadAll present', r.preloadAll === true);
  check('audio engine: WaveShaper soft-clip present', r.waveShaper === true);
  check('audio engine: getActiveVoices present', r.activeVoices === true);
  check('audio engine: no AnalyserNode', r.noAnalyser === true);
  check('audio engine: no DynamicsCompressor', r.noCompressor === true);

  // ---- 14. contact card regression (correct phone) ----
  r = await page.evaluate(() => {
    showContact();
    const txt = document.getElementById('contactModal').innerText;
    return { phone: txt.includes('0922574566'), oldPhone: /092257456(?!6)/.test(txt), version: txt.includes('Version 1.8') };
  });
  check('contact card: phone 0922574566', r.phone === true);
  check('contact card: old 9-digit phone absent', r.oldPhone === false);
  check('contact card: Version 1.8', r.version === true);
  await page.evaluate(() => { closeContact(); });

  // ---- 15. console errors ----
  check('zero console errors', errors.length === 0);
  if (errors.length) console.log('  ERRORS:', JSON.stringify(errors));

  console.log(`\nTOTAL: ${pass} passed, ${fail} failed`);
  await browser.close();
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error('TEST CRASH:', e); process.exit(2); });
