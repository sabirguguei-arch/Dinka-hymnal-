// Dinka SDA Hymnal - Android Optimized with Audio Player

let currentHymn = 1;
let recentHymns = JSON.parse(localStorage.getItem("recentHymns")) || [];
let favorites = JSON.parse(localStorage.getItem("favorites")) || [];
let currentListMode = "all";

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
function openHymn(number) {
  const allHymns = getHymns();
  const hymn = allHymns.find(function (item) {
    return item.number === number;
  });

  if (!hymn) {
    alert("❌ Hymn not found");
    return;
  }

  // Stop any currently playing audio
  stopAudio();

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

  // Initialize polished audio player
  const audioPath = 'audio/hymn' + String(hymn.number).padStart(3, '0') + '.mp3';
  initAudioPlayer(audioPath);

  closeMenu();
  window.scrollTo(0, 0);
}

/* BACK HOME */
function goHome() {
  stopAudio();
  hymnScreen.style.display = "none";
  homeScreen.style.display = "block";
  refreshCurrentView();
  window.scrollTo(0, 0);
}

/* SEARCH */
function searchHymns() {
  const allHymns = getHymns();
  const searchInput = document.getElementById("searchInput");
  if (!searchInput) return;

  const searchText = searchInput.value.toLowerCase().trim();

  if (searchText === "") {
    currentListMode = "all";
    displayHymns(allHymns);
    return;
  }

  currentListMode = "search";
  const filtered = allHymns.filter(function (hymn) {
    return (
      hymn.title.toLowerCase().includes(searchText) ||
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
  if (currentHymn > 1) {
    openHymn(currentHymn - 1);
  } else {
    alert("📖 This is the first hymn");
  }
}

/* NEXT HYMN */
function nextHymn() {
  const allHymns = getHymns();
  if (currentHymn < allHymns.length) {
    openHymn(currentHymn + 1);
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
  alert("📞 Dinka SDA Hymnal\n\nContact: Church Media Team\n📱 Version: 2.0\n\nMay God bless you!");
  closeMenu();
}

/* HELP CENTER */
function showHelp() {
  alert("❓ Help Center\n\n📖 Tap a hymn to view lyrics\n🔍 Search by title or number\n❤️ Tap heart to save favorites\n🌙 Dark mode saves your preference\n🕘 Recently viewed saves last 10 hymns\n🎵 Audio player with play/pause, progress bar, and download");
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

/* ========== POLISHED AUDIO PLAYER FUNCTIONS ========== */
let currentAudioElem = null;
let isAudioPlaying = false;

function formatTime(seconds) {
  if (isNaN(seconds)) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return mins + ':' + (secs < 10 ? '0' + secs : secs);
}

function initAudioPlayer(audioSrc) {
  const container = document.getElementById('audioPlayerContainer');
  const audio = document.getElementById('hymnAudio');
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

  if (!audio) return;

  // Update audio source
  const source = audio.querySelector('source');
  if (source) {
    source.src = audioSrc;
    audio.load();
  }

  // Remove existing event listeners
  const newAudio = audio.cloneNode(true);
  audio.parentNode.replaceChild(newAudio, audio);
  const newAudioElem = document.getElementById('hymnAudio');
  currentAudioElem = newAudioElem;

  // Update source on new audio
  const newSource = newAudioElem.querySelector('source');
  if (newSource) {
    newSource.src = audioSrc;
    newAudioElem.load();
  }

  // Reset UI
  if (playPauseBtn) playPauseBtn.innerHTML = '▶';
  if (progressFill) progressFill.style.width = '0%';
  if (currentTimeSpan) currentTimeSpan.textContent = '0:00';
  if (durationSpan) durationSpan.textContent = '0:00';
  isAudioPlaying = false;

  // Success handler
  newAudioElem.addEventListener('loadedmetadata', function() {
    if (durationSpan) durationSpan.textContent = formatTime(newAudioElem.duration);
    if (statusText) statusText.textContent = 'Audio ready to play';
    if (statusMsg) statusMsg.classList.add('success');
    if (playPauseBtn) playPauseBtn.disabled = false;
    if (downloadBtn) downloadBtn.disabled = false;
  });

  // Error handler
  newAudioElem.addEventListener('error', function() {
    if (statusText) statusText.textContent = '⚠️ Audio file not found';
    if (statusMsg) statusMsg.classList.remove('success');
    if (playPauseBtn) playPauseBtn.disabled = true;
    if (downloadBtn) downloadBtn.disabled = true;
  });

  // Update progress bar AND sync play button state
  newAudioElem.addEventListener('timeupdate', function() {
    if (!isNaN(newAudioElem.duration) && progressFill && currentTimeSpan) {
      const percent = (newAudioElem.currentTime / newAudioElem.duration) * 100;
      progressFill.style.width = percent + '%';
      currentTimeSpan.textContent = formatTime(newAudioElem.currentTime);
    }
    // FIX: Sync play/pause button state during playback
    if (playPauseBtn) {
      playPauseBtn.innerHTML = newAudioElem.paused ? '▶' : '⏸';
    }
  });

  // Play/Pause functionality
  if (playPauseBtn) {
    playPauseBtn.onclick = function() {
      if (newAudioElem.paused) {
        newAudioElem.play();
        playPauseBtn.innerHTML = '⏸';
        isAudioPlaying = true;
      } else {
        newAudioElem.pause();
        playPauseBtn.innerHTML = '▶';
        isAudioPlaying = false;
      }
    };
  }

  // Seek on progress bar click
  if (progressBar) {
    progressBar.onclick = function(e) {
      const rect = progressBar.getBoundingClientRect();
      const percent = (e.clientX - rect.left) / rect.width;
      if (!isNaN(newAudioElem.duration)) {
        newAudioElem.currentTime = percent * newAudioElem.duration;
      }
    };
  }

  // Volume control
  if (volumeSlider && volumePercent) {
    volumeSlider.oninput = function() {
      const volume = this.value / 100;
      newAudioElem.volume = volume;
      volumePercent.textContent = this.value + '%';
    };
    // Set default volume
    newAudioElem.volume = volumeSlider.value / 100;
  }

  // Download functionality
  if (downloadBtn) {
    downloadBtn.onclick = function() {
      if (audioSrc && audioSrc !== '') {
        const a = document.createElement('a');
        a.href = audioSrc;
        a.download = audioSrc.split('/').pop();
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      }
    };
  }

  // Reset when audio ends
  newAudioElem.addEventListener('ended', function() {
    if (playPauseBtn) playPauseBtn.innerHTML = '▶';
    isAudioPlaying = false;
    if (progressFill) progressFill.style.width = '0%';
    if (currentTimeSpan) currentTimeSpan.textContent = '0:00';
  });

  // Show container
  if (container) container.style.display = 'block';
}

// Stop and reset audio when changing hymns
function stopAudio() {
  if (currentAudioElem) {
    currentAudioElem.pause();
    currentAudioElem.currentTime = 0;
    const playPauseBtn = document.getElementById('playPauseBtn');
    if (playPauseBtn) playPauseBtn.innerHTML = '▶';
    isAudioPlaying = false;
  }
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

  console.log("✅ Dinka SDA Hymnal loaded | Hymns: " + allHymns.length);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}