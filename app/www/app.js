// Dinka SDA Hymnal — Android app (Capacitor)
// Based on the original webapp, with these fixes and upgrades:
//  - Hymn data de-duplicated (696 entries -> 695 hymns, 1-695).
//  - Search normalizes Unicode (NFC) so Dinka letters with combining marks
//    (e.g. a + combining diaeresis) match typed precomposed letters.
//  - Music is offline MIDI (audio/midi/hymnNNN.mid) played with the bundled
//    piano sampler (lib/midi-player.js) — no network, no MP3 files needed.
//  - Next/Previous hymn navigation guards against missing numbers.

let currentHymn = 1;
let recentHymns = JSON.parse(localStorage.getItem("recentHymns")) || [];
let favorites = JSON.parse(localStorage.getItem("favorites")) || [];
let currentListMode = "all";

// v1.5 navigation: remember where the user was in the hymn list so coming
// back from a hymn returns them to the same spot instead of the top.
let savedHomeScroll = 0;

// DOM Elements
const homeScreen = document.getElementById("homeScreen");
const hymnScreen = document.getElementById("hymnScreen");
const prefaceScreen = document.getElementById("prefaceScreen");
const acknowledgementsScreen = document.getElementById("acknowledgementsScreen");
const disclaimerScreen = document.getElementById("disclaimerScreen");
const hymnList = document.getElementById("hymnList");
const sideMenu = document.getElementById("sideMenu");

// Menu overlay
const overlay = document.createElement("div");
overlay.className = "menu-overlay";
overlay.onclick = closeMenu;
document.body.appendChild(overlay);

// Get hymns safely
function getHymns() {
  if (typeof window.hymns !== "undefined" && Array.isArray(window.hymns)) {
    return window.hymns;
  }
  if (typeof hymns !== "undefined" && Array.isArray(hymns)) {
    return hymns;
  }
  return [];
}

// Normalize text for reliable matching of Dinka characters.
// hymn.js mixes precomposed letters (ä) with base+combining marks (a + ◌̈);
// NFC makes both forms compare equal.
function normText(s) {
  return String(s || "").normalize("NFC").toLowerCase();
}

/* DISPLAY HYMN LIST */
function displayHymns(list) {
  const allHymns = getHymns();
  const displayList = list || allHymns;

  if (!hymnList) return;
  hymnList.innerHTML = "";

  if (!displayList || displayList.length === 0) {
    hymnList.innerHTML = `
      <div style="text-align:center; padding:35px; background:#fff3f3; border-radius:20px; color:#b00020;">
        ❌ Hymns not loaded.<br><br>
        Check hymns.js top and bottom.
      </div>
    `;
    return;
  }

  displayList.forEach(function (hymn) {
    const isFav = favorites.includes(hymn.number);

    const card = document.createElement("div");
    card.className = "hymn-card";

    card.innerHTML = `
      <div class="hymn-info">
        <h2>${hymn.number}</h2>
        <p>${escapeHtml(hymn.title)}</p>
      </div>
      <button class="heartBtn" onclick="event.stopPropagation(); toggleFavorite(${hymn.number})">
        ${isFav ? "❤️" : "♡"}
      </button>
    `;

    card.querySelector(".hymn-info").onclick = function () {
      openHymn(hymn.number);
    };

    hymnList.appendChild(card);
  });
}

/* REFRESH CURRENT VIEW */
function refreshCurrentView() {
  const allHymns = getHymns();

  if (currentListMode === "favorites") {
    const favoriteHymns = allHymns.filter(function (hymn) {
      return favorites.includes(hymn.number);
    });
    displayHymns(favoriteHymns);
    return;
  }

  if (currentListMode === "recent") {
    showRecent(false);
    return;
  }

  // v1.5: a search was active when the hymn was opened — re-apply it
  // (the search box keeps its text, so the same filter comes back).
  if (currentListMode === "search") {
    searchHymns();
    return;
  }

  displayHymns(allHymns);
}

/* TOGGLE FAVORITE */
function toggleFavorite(number) {
  if (favorites.includes(number)) {
    favorites = favorites.filter(function (id) {
      return id !== number;
    });
  } else {
    favorites.push(number);
  }
  localStorage.setItem("favorites", JSON.stringify(favorites));
  refreshCurrentView();
}

/* SHOW FAVORITES */
function showFavorites() {
  const allHymns = getHymns();
  const favoriteHymns = allHymns.filter(function (hymn) {
    return favorites.includes(hymn.number);
  });

  if (favoriteHymns.length === 0) {
    alert("⚠️ No favorite hymns yet.\nTap the ♡ on any hymn to add.");
    closeMenu();
    return;
  }

  currentListMode = "favorites";
  displayHymns(favoriteHymns);
  closeMenu();
}

/* SHOW ALL HYMNS */
function showAllHymns() {
  currentListMode = "all";
  displayHymns(getHymns());
  closeMenu();
}

/* OPEN HYMN */
function openHymn(number, fromHistory) {
  const allHymns = getHymns();
  const hymn = allHymns.find(function (item) {
    return item.number === number;
  });

  if (!hymn) {
    alert("❌ Hymn not found");
    return;
  }

  // v1.5: remember the list position (only when coming from the home screen)
  // and record this hymn in the browser history, so the phone's back button
  // returns to the list instead of closing the app. Moving between hymns
  // replaces the entry, so back still goes straight to the list.
  var fromHome = homeScreen.style.display !== "none";
  if (fromHome) {
    savedHomeScroll = window.scrollY || document.documentElement.scrollTop || 0;
  }
  if (!fromHistory) {
    try {
      if (fromHome) {
        history.pushState({ view: "hymn", number: number }, "", "#hymn-" + number);
      } else {
        history.replaceState({ view: "hymn", number: number }, "", "#hymn-" + number);
      }
    } catch (e) { /* history unavailable — navigation still works */ }
  }

  // Stop any currently playing music
  stopMusic();

  currentHymn = number;

  recentHymns = recentHymns.filter(function (id) {
    return id !== number;
  });
  recentHymns.unshift(number);
  if (recentHymns.length > 10) {
    recentHymns.pop();
  }
  localStorage.setItem("recentHymns", JSON.stringify(recentHymns));

  homeScreen.style.display = "none";
  hymnScreen.style.display = "block";

  document.getElementById("hymnNumber").textContent = "#" + hymn.number;
  document.getElementById("hymnTitle").textContent = hymn.title;
  document.getElementById("hymnLyrics").textContent = hymn.lyrics || 'Lyrics not available.';

  // Load the offline MIDI accompaniment for this hymn
  const midiPath = 'audio/midi/hymn' + String(hymn.number).padStart(3, '0') + '.mid';
  initMidiPlayer(midiPath);

  closeMenu();
  window.scrollTo(0, 0);
}

/* BACK HOME — the visible part of going back to the list */
function showHomeScreen() {
  stopMusic();
  hymnScreen.style.display = "none";
  prefaceScreen.style.display = "none"; // v1.7: also hide the Preface screen
  acknowledgementsScreen.style.display = "none"; // v1.8
  disclaimerScreen.style.display = "none"; // v1.8
  homeScreen.style.display = "block";
  refreshCurrentView();
  // v1.5: return to where the user was in the list (the bottom bar sets
  // savedHomeScroll to 0 first when it wants a fresh list at the top).
  var y = savedHomeScroll || 0;
  requestAnimationFrame(function () { window.scrollTo(0, y); });
}

function goHome() {
  // v1.7: if this view was reached through a history entry we pushed
  // (a hymn, the Preface, Acknowledgements or the Disclaimer), step back
  // to the list entry — popstate does the actual switch.
  if (history.state && (history.state.view === "hymn" || history.state.view === "preface" || history.state.view === "acknowledgements" || history.state.view === "disclaimer")) {
    history.back();
    return;
  }
  showHomeScreen();
}

// v1.5: phone back button / browser back — hymn → list; on the list the
// back button behaves as normal (exits the app), because there is no hymn
// entry left in the history. v1.7: the Preface works the same way.
// v1.8: Acknowledgements and Disclaimer work the same way.
window.addEventListener("popstate", function (e) {
  if (e.state && e.state.view === "hymn") {
    openHymn(e.state.number, true);
  } else if (e.state && e.state.view === "preface") {
    showPreface(true);
  } else if (e.state && e.state.view === "acknowledgements") {
    showAcknowledgements(true);
  } else if (e.state && e.state.view === "disclaimer") {
    showDisclaimer(true);
  } else {
    showHomeScreen();
  }
});

/* PREFACE — v1.7: the approved preface text on its own screen, reached
   from the side menu. The back arrow and the phone back button return to
   the hymn list (via history, exactly like a hymn). */
function showPreface(fromHistory) {
  homeScreen.style.display = "none";
  hymnScreen.style.display = "none";
  acknowledgementsScreen.style.display = "none"; // v1.8
  disclaimerScreen.style.display = "none"; // v1.8
  prefaceScreen.style.display = "block";
  if (!fromHistory) {
    try {
      history.pushState({ view: "preface" }, "", "#preface");
    } catch (e) { /* history unavailable — navigation still works */ }
  }
  closeMenu();
  window.scrollTo(0, 0);
}

/* ACKNOWLEDGEMENTS — v1.8: the translation team (16 names, approved)
   and the audio source, on its own screen, reached from the side menu.
   Same back navigation as the Preface. */
function showAcknowledgements(fromHistory) {
  homeScreen.style.display = "none";
  hymnScreen.style.display = "none";
  prefaceScreen.style.display = "none";
  disclaimerScreen.style.display = "none";
  acknowledgementsScreen.style.display = "block";
  if (!fromHistory) {
    try {
      history.pushState({ view: "acknowledgements" }, "", "#acknowledgements");
    } catch (e) { /* history unavailable — navigation still works */ }
  }
  closeMenu();
  window.scrollTo(0, 0);
}

/* DISCLAIMER — v1.8: the approved disclaimer text on its own screen,
   reached from the side menu. Same back navigation as the Preface. */
function showDisclaimer(fromHistory) {
  homeScreen.style.display = "none";
  hymnScreen.style.display = "none";
  prefaceScreen.style.display = "none";
  acknowledgementsScreen.style.display = "none";
  disclaimerScreen.style.display = "block";
  if (!fromHistory) {
    try {
      history.pushState({ view: "disclaimer" }, "", "#disclaimer");
    } catch (e) { /* history unavailable — navigation still works */ }
  }
  closeMenu();
  window.scrollTo(0, 0);
}

/* ========== v1.6 NATIVE BACK BUTTON (Capacitor App plugin) ========== */
// Why v1.5's history/popstate approach failed on a real phone: in a browser
// the back key navigates WebView history (popstate fires), but in the
// Capacitor app the native Activity intercepts the hardware back press
// BEFORE the WebView history is consulted, and with no backButton listener
// registered the native side simply finishes the activity — the app closes.
// The App plugin's backButton listener is the only hook that sees the press
// on a device. Guarded: plain browsers / headless Chromium have no
// window.Capacitor, so this is a no-op there and popstate stays the fallback.
// When a listener IS registered, the native side does not perform its own
// back navigation, so popstate cannot double-fire from one press.
function setupNativeBackButton() {
  try {
    var cap = window.Capacitor;
    if (!cap || !cap.Plugins || !cap.Plugins.App || typeof cap.Plugins.App.addListener !== "function") return;
    cap.Plugins.App.addListener("backButton", function () {
      if (sideMenu.classList.contains("active")) { closeMenu(); return; }
      if (hymnScreen.style.display !== "none") { goHome(); return; }
      // v1.7: from the Preface, the back button returns to the hymn list.
      if (prefaceScreen.style.display !== "none") { goHome(); return; }
      // v1.8: from Acknowledgements or the Disclaimer, same — back to the list.
      if (acknowledgementsScreen.style.display !== "none") { goHome(); return; }
      if (disclaimerScreen.style.display !== "none") { goHome(); return; }
      // On the list: exit the app (one press, no stale history entry).
      if (typeof cap.Plugins.App.exitApp === "function") cap.Plugins.App.exitApp();
    });
  } catch (e) { /* no native bridge — browser fallback (popstate) applies */ }
}

/* SEARCH */
function searchHymns() {
  const allHymns = getHymns();
  const searchInput = document.getElementById("searchInput");
  if (!searchInput) return;

  const searchText = normText(searchInput.value.trim());

  if (searchText === "") {
    currentListMode = "all";
    displayHymns(allHymns);
    return;
  }

  currentListMode = "search";
  const filtered = allHymns.filter(function (hymn) {
    return (
      normText(hymn.title).includes(searchText) ||
      hymn.number.toString().includes(searchText)
    );
  });
  displayHymns(filtered);
}

/* JUMP TO HYMN */
function jumpToHymn() {
  const allHymns = getHymns();
  const input = document.getElementById("jumpInput");
  const number = parseInt(input.value);

  const hymnExists = allHymns.some(function (hymn) {
    return hymn.number === number;
  });

  if (!number || !hymnExists) {
    alert("⚠️ Enter a valid hymn number.");
    input.value = "";
    return;
  }

  openHymn(number);
  input.value = "";
}

/* PREVIOUS HYMN */
function previousHymn() {
  const allHymns = getHymns();
  const prev = allHymns.find(function (h) { return h.number === currentHymn - 1; });
  if (prev) {
    openHymn(prev.number);
  } else {
    alert("📖 This is the first hymn");
  }
}

/* NEXT HYMN */
function nextHymn() {
  const allHymns = getHymns();
  const next = allHymns.find(function (h) { return h.number === currentHymn + 1; });
  if (next) {
    openHymn(next.number);
  } else {
    alert("📖 This is the last hymn");
  }
}

/* SIDE MENU */
function openMenu() {
  sideMenu.classList.add("active");
  overlay.classList.add("active");
}

function closeMenu() {
  sideMenu.classList.remove("active");
  overlay.classList.remove("active");
  // v1.7: the contact card rides on the menu — hide it too, so the phone
  // back button (which calls closeMenu when the menu is open) closes the
  // card instead of exiting the app.
  var modal = document.getElementById("contactModal");
  if (modal) {
    modal.classList.remove("open");
    modal.setAttribute("aria-hidden", "true");
  }
}

/* CONTACT — v1.7: a polished card, not a plain alert. The side menu is
   left open behind the card on purpose (see closeMenu above): the phone
   back button closes the menu — and the card with it. */
function showContact() {
  var modal = document.getElementById("contactModal");
  if (modal) {
    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");
  }
}

function closeContact() {
  var modal = document.getElementById("contactModal");
  if (modal) {
    modal.classList.remove("open");
    modal.setAttribute("aria-hidden", "true");
  }
  closeMenu();
}

/* HELP CENTER */
function showHelp() {
  alert("❓ Help Center\n\n📖 Tap a hymn to view lyrics\n🔍 Search by title or number\n❤️ Tap heart to save favorites\n🌙 Dark mode saves your preference\n🕘 Recently viewed saves last 10 hymns\n🎵 Piano music plays offline — tap ▶ to listen");
  closeMenu();
}

/* RECENTLY VIEWED */
function showRecent(close = true) {
  const allHymns = getHymns();
  const recentList = recentHymns
    .map(function (number) {
      return allHymns.find(function (hymn) {
        return hymn.number === number;
      });
    })
    .filter(function (hymn) {
      return hymn !== undefined;
    });

  if (recentList.length === 0) {
    alert("🕘 No recently viewed hymns yet.\nOpen a hymn to see it here.");
    closeMenu();
    return;
  }

  currentListMode = "recent";
  displayHymns(recentList);
  if (close) closeMenu();
}

/* DARK MODE */
function toggleDarkMode() {
  document.body.classList.toggle("dark");
  if (document.body.classList.contains("dark")) {
    localStorage.setItem("darkMode", "on");
  } else {
    localStorage.setItem("darkMode", "off");
  }
  updateDarkModeIcon();
  closeMenu();
}

// v1.6: the dark button shows the mode you are IN — moon in light mode,
// sun in dark mode. Applied to the bottom-nav button and the side-menu
// item, on toggle and on load from the saved preference.
function updateDarkModeIcon() {
  var dark = document.body.classList.contains("dark");
  var navBtn = document.getElementById("darkNavBtn");
  if (navBtn) navBtn.innerHTML = dark ? "☀️<span>Light</span>" : "🌙<span>Dark</span>";
  var menuItem = document.getElementById("darkMenuItem");
  if (menuItem) menuItem.textContent = dark ? "☀️ Light Mode" : "🌙 Dark Mode";
}

/* ESCAPE HTML */
function escapeHtml(str) {
  return String(str).replace(/[&<>]/g, function (m) {
    if (m === "&") return "&amp;";
    if (m === "<") return "&lt;";
    if (m === ">") return "&gt;";
    return m;
  });
}

/* CLICK OUTSIDE MENU */
document.addEventListener("click", function (e) {
  if (
    sideMenu.classList.contains("active") &&
    !sideMenu.contains(e.target) &&
    !e.target.classList.contains("menuBtn")
  ) {
    closeMenu();
  }
});

/* ========== v1.5 BOTTOM NAVIGATION + BACK TO TOP ========== */
function navTo(mode) {
  // Dark mode toggles in place, even while reading a hymn.
  if (mode === "dark") { toggleDarkMode(); return; }
  // From a hymn, go home first; a fresh list view starts at the top.
  if (hymnScreen.style.display !== "none") {
    savedHomeScroll = 0;
    goHome();
  }
  // v1.8: the bottom nav is also visible on the Preface, Acknowledgements
  // and Disclaimer screens — go home first there too, so the list shows
  // instead of the info screen staying on top of it.
  if (prefaceScreen.style.display !== "none" || acknowledgementsScreen.style.display !== "none" || disclaimerScreen.style.display !== "none") {
    savedHomeScroll = 0;
    goHome();
  }
  if (mode === "all") showAllHymns();
  else if (mode === "favorites") showFavorites();
  else if (mode === "recent") showRecent();
}

function scrollToTop() {
  window.scrollTo({ top: 0, behavior: "smooth" });
}

var backToTopBtn = document.getElementById("backToTopBtn");
function onHomeScroll() {
  var y = window.scrollY || document.documentElement.scrollTop || 0;
  var searchBar = document.getElementById("searchBar");
  if (searchBar) {
    // When the bar sticks to the top, make room for the fixed menu button.
    searchBar.classList.toggle("stuck", searchBar.getBoundingClientRect().top <= 0 && y > 0);
  }
  if (backToTopBtn) {
    var onHome = homeScreen.style.display !== "none";
    backToTopBtn.classList.toggle("visible", onHome && y > 400);
  }
}
window.addEventListener("scroll", onHomeScroll, { passive: true });

/* ========== OFFLINE MIDI MUSIC PLAYER ========== */
var APP_VERSION = '1.8';
let midiPlayer = null;
let midiAvailable = false;
let midiPathCurrent = "";
let midiLoadToken = 0;

function formatTime(seconds) {
  if (isNaN(seconds)) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return mins + ':' + (secs < 10 ? '0' + secs : secs);
}

function getMidiPlayer() {
  if (!midiPlayer) {
    midiPlayer = new MidiPlayer({
      volume: 0.8,
      onprogress: function (pos, dur) {
        const progressFill = document.getElementById('progressFill');
        const currentTimeSpan = document.getElementById('currentTime');
        const durationSpan = document.getElementById('durationTime');
        if (progressFill && dur > 0) {
          progressFill.style.width = Math.min(100, (pos / dur) * 100) + '%';
        }
        if (currentTimeSpan) currentTimeSpan.textContent = formatTime(pos);
        if (durationSpan) durationSpan.textContent = formatTime(dur);
      },
      onended: function () {
        const playPauseBtn = document.getElementById('playPauseBtn');
        if (playPauseBtn) playPauseBtn.innerHTML = '▶';
        const progressFill = document.getElementById('progressFill');
        if (progressFill) progressFill.style.width = '0%';
        const currentTimeSpan = document.getElementById('currentTime');
        if (currentTimeSpan) currentTimeSpan.textContent = '0:00';
      },
      onstate: function (playing) {
        const playPauseBtn = document.getElementById('playPauseBtn');
        if (playPauseBtn) playPauseBtn.innerHTML = playing ? '⏸' : '▶';
      }
    });
  }
  return midiPlayer;
}

function initMidiPlayer(midiSrc) {
  const container = document.getElementById('audioPlayerContainer');
  const playPauseBtn = document.getElementById('playPauseBtn');
  const progressBar = document.getElementById('progressBar');
  const progressFill = document.getElementById('progressFill');
  const currentTimeSpan = document.getElementById('currentTime');
  const durationSpan = document.getElementById('durationTime');
  const noMusicNote = document.getElementById('noMusicNote');

  if (!container) return;
  midiPathCurrent = midiSrc;
  midiAvailable = false;
  const token = ++midiLoadToken;

  // Reset UI (v1.6: slim bar only — no status box, no volume, no download,
  // no test sound, no diagnostics line).
  if (playPauseBtn) { playPauseBtn.innerHTML = '▶'; playPauseBtn.disabled = true; }
  if (progressFill) progressFill.style.width = '0%';
  if (currentTimeSpan) currentTimeSpan.textContent = '0:00';
  if (durationSpan) durationSpan.textContent = '0:00';
  if (noMusicNote) noMusicNote.style.display = 'none';
  container.style.display = 'flex';

  // Play/Pause button
  if (playPauseBtn) {
    playPauseBtn.onclick = function () {
      if (!midiAvailable) return;
      const player = getMidiPlayer();
      if (player.playing) {
        player.pause();
      } else {
        try {
          player.play();
        } catch (e) {
          console.warn('Could not start music: ' + (e && e.message));
        }
      }
    };
  }

  // Seek on progress bar click
  if (progressBar) {
    progressBar.onclick = function (e) {
      if (!midiAvailable) return;
      const player = getMidiPlayer();
      const dur = player.getDuration();
      if (dur > 0) {
        const rect = progressBar.getBoundingClientRect();
        const percent = (e.clientX - rect.left) / rect.width;
        player.seek(percent * dur);
      }
    };
  }

  // Fetch the bundled MIDI file (works offline: files ship inside the app)
  fetch(midiSrc)
    .then(function (resp) {
      if (!resp.ok) throw new Error('HTTP ' + resp.status);
      return resp.arrayBuffer();
    })
    .then(function (buf) {
      if (token !== midiLoadToken) return; // user moved to another hymn
      var player = getMidiPlayer();
      var song;
      try {
        song = player.load(buf);
      } catch (e) {
        throw new Error('Invalid MIDI file');
      }
      if (!song || !song.notes || song.notes.length === 0) {
        throw new Error('Empty MIDI file');
      }
      // The music file is ready, but the piano sounds themselves still need
      // decoding (first time on this phone it can take a few seconds). Hold
      // the play button until they are ready, otherwise the first seconds
      // come out silent even though the player looks like it is playing.
      if (durationSpan) durationSpan.textContent = formatTime(song.duration);
      var showReady = function () {
        if (token !== midiLoadToken) return; // user moved to another hymn
        midiAvailable = true;
        if (playPauseBtn) playPauseBtn.disabled = false;
      };
      try {
        player.preload().then(showReady, showReady);
      } catch (e) {
        showReady(); // preload is a warm-up only; play still works
      }
    })
    .catch(function (e) {
      if (token !== midiLoadToken) return;
      midiAvailable = false;
      if (playPauseBtn) playPauseBtn.disabled = true;
      // The only status shown in v1.6: a small note for hymns with no music.
      if (noMusicNote) noMusicNote.style.display = 'block';
    });
}

// Stop and reset music when changing hymns
function stopMusic() {
  if (midiPlayer) {
    midiPlayer.stop();
  }
  midiLoadToken++; // cancel any in-flight MIDI fetch
  const playPauseBtn = document.getElementById('playPauseBtn');
  if (playPauseBtn) playPauseBtn.innerHTML = '▶';
}

/* ========== v1.7 OPENING INTRO ========== */
// Full-screen splash: large app icon + the Dinka words. It fades
// away after ~2.6 s (or at once on tap). The hymn list loads underneath,
// so the intro is purely visual and can never block the app, the audio
// player, search, the back button or the bottom nav.
var introTimer = null;
function hideIntro(instant) {
  var el = document.getElementById("introOverlay");
  if (!el || el.classList.contains("intro-gone")) return;
  if (introTimer) { clearTimeout(introTimer); introTimer = null; }
  var reduced = false;
  try { reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) {}
  if (instant || reduced) {
    el.classList.add("intro-gone");
    return;
  }
  el.classList.add("intro-hide");
  setTimeout(function () { el.classList.add("intro-gone"); }, 550);
}
function setupIntro() {
  var el = document.getElementById("introOverlay");
  if (!el) return;
  el.addEventListener("click", function () { hideIntro(false); });
  // Auto-dismiss after ~2.6 s (the entrance animation takes ~1 s).
  introTimer = setTimeout(function () { hideIntro(false); }, 2600);
}

/* INIT */
function init() {
  if (localStorage.getItem("darkMode") === "on") {
    document.body.classList.add("dark");
  }

  const allHymns = getHymns();

  if (!allHymns || allHymns.length === 0) {
    hymnList.innerHTML = `
      <div style="text-align:center; padding:35px; background:#fff3f3; border-radius:20px; color:#b00020;">
        ❌ Hymns not loaded.<br><br>
        Make sure hymns.js starts with:<br>
        <b>var hymns = [</b><br><br>
        and ends with:<br>
        <b>]; window.hymns = hymns;</b>
      </div>
    `;
    return;
  }

  displayHymns(allHymns);

  const searchInput = document.getElementById("searchInput");
  if (searchInput) {
    searchInput.addEventListener("input", searchHymns);
  }

  const jumpInput = document.getElementById("jumpInput");
  if (jumpInput) {
    jumpInput.addEventListener("keypress", function (e) {
      if (e.key === "Enter") {
        jumpToHymn();
      }
    });
  }

  onHomeScroll(); // v1.5: set the initial back-to-top / sticky-bar state
  updateDarkModeIcon(); // v1.6: show the right sun/moon for the saved mode
  setupNativeBackButton(); // v1.6: hardware back button on real phones
  setupIntro(); // v1.7: opening splash (icon + Dinka words), auto-dismisses

  console.log("✅ Dinka SDA Hymnal loaded | Hymns: " + allHymns.length);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}
