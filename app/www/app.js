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
  homeScreen.style.display = "block";
  refreshCurrentView();
  // v1.5: return to where the user was in the list (the bottom bar sets
  // savedHomeScroll to 0 first when it wants a fresh list at the top).
  var y = savedHomeScroll || 0;
  requestAnimationFrame(function () { window.scrollTo(0, y); });
}

function goHome() {
  // v1.5: if this hymn was reached through the history entry we pushed,
  // step back to the list entry — popstate does the actual switch.
  if (history.state && history.state.view === "hymn") {
    history.back();
    return;
  }
  showHomeScreen();
}

// v1.5: phone back button / browser back — hymn → list; on the list the
// back button behaves as normal (exits the app), because there is no hymn
// entry left in the history.
window.addEventListener("popstate", function (e) {
  if (e.state && e.state.view === "hymn") {
    openHymn(e.state.number, true);
  } else {
    showHomeScreen();
  }
});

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
}

/* CONTACT */
function showContact() {
  alert("📞 Dinka SDA Hymnal\n\nContact: Church Media Team\n📱 Version: 1.5 (Android)\n\nMay God bless you!");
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
  closeMenu();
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
var APP_VERSION = '1.5';
let midiPlayer = null;
let midiAvailable = false;
let midiPathCurrent = "";
let midiLoadToken = 0;
let lastAudioError = '';

// One-line sound diagnostics shown under the player (version, audio state,
// piano sounds decoded x/20, notes, last error). Lets the user report exactly
// what their phone is doing instead of guessing.
function updateAudioDiag(note) {
  var diag = document.getElementById('audioDiag');
  if (!diag) return;
  var parts = ['v' + APP_VERSION];
  try {
    if (midiPlayer) {
      parts.push('Audio: ' + midiPlayer.getAudioState());
      parts.push('Piano: ' + midiPlayer.getDecodedZones() + '/' + midiPlayer.getTotalZones());
      var failed = midiPlayer.getFailedZones();
      if (failed > 0) parts.push('Failed: ' + failed);
      if (midiPlayer.song) parts.push('Notes: ' + midiPlayer.song.notes.length);
      // How many piano notes are sounding right now.
      parts.push('Voices: ' + midiPlayer.getActiveVoices());
    } else {
      parts.push('Audio: not started');
    }
  } catch (e) { parts.push('Audio: error'); }
  if (lastAudioError) parts.push('⚠️ ' + lastAudioError);
  if (note) parts.push(note);
  diag.textContent = parts.join(' • ');
}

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
        updateAudioDiag();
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
  const volumeSlider = document.getElementById('volumeSlider');
  const volumePercent = document.getElementById('volumePercent');
  const statusText = document.getElementById('audioStatusText');
  const statusMsg = document.getElementById('audioStatusMsg');
  const downloadBtn = document.getElementById('downloadAudioBtn');

  if (!container) return;
  midiPathCurrent = midiSrc;
  midiAvailable = false;
  const token = ++midiLoadToken;

  // Reset UI
  if (playPauseBtn) { playPauseBtn.innerHTML = '▶'; playPauseBtn.disabled = true; }
  if (progressFill) progressFill.style.width = '0%';
  if (currentTimeSpan) currentTimeSpan.textContent = '0:00';
  if (durationSpan) durationSpan.textContent = '0:00';
  if (statusText) statusText.textContent = 'Loading music…';
  if (statusMsg) statusMsg.classList.remove('success');
  if (downloadBtn) downloadBtn.disabled = true;
  container.style.display = 'block';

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
          lastAudioError = 'Could not start music: ' + (e && e.message);
          if (statusText) statusText.textContent = '⚠️ Could not start music on this device';
        }
      }
      updateAudioDiag();
    };
  }

  // Test sound button (plain beep, no piano samples)
  var testSoundBtn = document.getElementById('testSoundBtn');
  if (testSoundBtn) {
    testSoundBtn.onclick = function () {
      try {
        var p = getMidiPlayer();
        p.testSound();
        updateAudioDiag('Test beep played — did you hear it?');
      } catch (e) {
        lastAudioError = 'Test sound failed: ' + (e && e.message);
        updateAudioDiag();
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

  // Volume control
  if (volumeSlider && volumePercent) {
    volumeSlider.oninput = function () {
      getMidiPlayer().setVolume(this.value / 100);
      volumePercent.textContent = this.value + '%';
    };
    getMidiPlayer().setVolume(volumeSlider.value / 100);
  }

  // Download the MIDI file
  if (downloadBtn) {
    downloadBtn.onclick = function () {
      if (midiSrc && midiSrc !== '') {
        const a = document.createElement('a');
        a.href = midiSrc;
        a.download = midiSrc.split('/').pop();
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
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
      if (statusText) statusText.textContent = '🎹 Loading piano sound…';
      if (durationSpan) durationSpan.textContent = formatTime(song.duration);
      var playerForPreload = player;
      // Show real load progress (x/20) so a slow or stuck load is visible.
      var preloadTimer = setInterval(function () {
        if (token !== midiLoadToken) { clearInterval(preloadTimer); return; }
        var done = 0, total = 0;
        try { done = playerForPreload.getDecodedZones(); total = playerForPreload.getTotalZones(); } catch (e) {}
        if (statusText && total > 0) statusText.textContent = '🎹 Loading piano sound… ' + done + '/' + total;
        updateAudioDiag();
      }, 250);
      var showReady = function () {
        clearInterval(preloadTimer);
        if (token !== midiLoadToken) return; // user moved to another hymn
        midiAvailable = true;
        if (statusText) statusText.textContent = '🎵 Piano music ready — plays offline';
        if (statusMsg) statusMsg.classList.add('success');
        if (playPauseBtn) playPauseBtn.disabled = false;
        if (downloadBtn) downloadBtn.disabled = false;
        updateAudioDiag();
      };
      try {
        playerForPreload.preload().then(showReady, showReady);
      } catch (e) {
        lastAudioError = 'Piano load failed: ' + (e && e.message);
        showReady(); // preload is a warm-up only; play still works
      }
    })
    .catch(function (e) {
      if (token !== midiLoadToken) return;
      midiAvailable = false;
      lastAudioError = 'Music file problem: ' + (e && e.message);
      if (statusText) statusText.textContent = '🎵 Music not yet available for this hymn';
      if (statusMsg) statusMsg.classList.remove('success');
      if (playPauseBtn) playPauseBtn.disabled = true;
      if (downloadBtn) downloadBtn.disabled = true;
      updateAudioDiag();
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

  console.log("✅ Dinka SDA Hymnal loaded | Hymns: " + allHymns.length);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}
