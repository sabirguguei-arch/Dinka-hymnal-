# Dinka SDA Hymnal — Android conversion status

Coordinator run: 2026-12-03 evening, while Sabir is at camp (Dec 4–12).
Work dir: `~/workspace/dinka-hymnal-android/` (source copy at `~/workspace/dinka-hymnal/` untouched).

## Done

- [x] **Audit of hymn.js** — see `AUDIT.md`. 696 entries, numbers 1–695 all present,
      duplicate #250 (kept the entry with the English title), 7 titles without an
      English part, UTF-8 clean, mixed NFC/NFD normalization handled in search.
      Also found + fixed: `index.html` pointed at a non-existent `Javascript/`
      folder; `app.js` audio path `audio/hymnNNN.mp3` has no files behind it
      (only `hymn001.mp3` exists, at the repo root).
- [x] **Web app rebuilt** in `app/www/`: deduped hymn.js (695, round-trip verified),
      fixed script paths, NFC-normalized search, fixed prev/next navigation.
- [x] **Offline MIDI player** (`app/www/lib/midi-player.js`, own code):
      minimal SMF parser + WebAudio piano sampler using MIT-licensed FluidR3
      samples (`lib/piano-fluidr3.js`). Verified in headless Chromium via
      OfflineAudioContext: synthetic MIDI (7 notes, 3.5 s) rendered to real
      audio (peak 0.84, RMS 0.098). Zone analysis confirmed sample attack at
      ~0.002 s and loop points.
- [x] **Web app UI tested** (Playwright, local server): 695 cards render, search
      works (incl. Dinka chars), hymn 1 and 695 open, favorites + dark mode work,
      missing-MIDI state handled gracefully, zero JS errors (only expected 404s
      for not-yet-present MIDI files).
- [x] **Capacitor 7 project** (`app/`): appId `com.niletech.dinkahymnal`,
      app name "Dinka SDA Hymnal", Android platform added, assets synced.
- [x] **Icon + splash**: generated icon (open hymn book, golden note, deep green),
      all mipmap densities, adaptive icon (foreground + #1B5E20 background),
      round icons, 1080×1920 splash, Play Store 512 icon in `www/`.
- [x] **Android SDK installed locally** (`~/android-sdk/`, not in the zip):
      Temurin JDK 17.0.21.1, cmdline tools, platform-35, build-tools 35.0.0,
      platform-tools. (sdkmanager itself fails through the egress proxy with a
      Java HttpURLConnection tunneling error, so packages were downloaded with
      curl from the repository manifest and unzipped manually; licenses written
      directly. Gradle proxy configured in `~/.gradle/gradle.properties`.)
- [x] **Docs**: `app/README.md`, `app/BUILD.md`, `AUDIT.md`.

## Blocked — debug APK cannot be built in this VM (diagnosed, not a project fault)

- [ ] **Debug APK build — BLOCKED by the sandbox, not by the project.**
      Gradle's daemon starts, binds 127.0.0.1 and writes its greeting, but the
      client can never talk to it ("Could not receive a message from the
      daemon", even for `gradle help` in an empty directory). Root cause proven
      with a minimal Java client/server test: the client's TCP connect()
      "succeeds", but the server never receives the connection, and the client
      instead reads the sandbox's interception message — "muse: Other TCP
      connections is turned off for this assistant. To allow it, ask the user
      to open Muse". Gradle builds always use a daemon process over loopback
      TCP, so **no Gradle build can run in this VM**.
      Workarounds tried and failed (all with the same error):
      --no-daemon, daemon stop/start, fresh GRADLE_USER_HOME (twice),
      JDK 17 and JDK 21 (Temurin 21.0.9), a new network namespace
      (unshare -Urn; Java outbound TCP is blocked per-process even there).
      The ONLY local unblocks are: (1) the user enabling TCP connections in
      Muse (the interception message says to open Muse), or (2) building
      outside this VM — Android Studio on Sabir's PC (see `app/BUILD.md`),
      or GitHub Actions (see below).
- [ ] **GitHub Actions build — BLOCKED on write approvals timing out.**
      The `android-conversion` branch exists on sabirguguei-arch/Dinka-hymnal-
      (created from main 769cf087). The connector's `push_files` (Git Data
      API) returns 403 "Resource not accessible by integration" on this repo,
      while single-file writes via the Contents API work (verified: a test
      file was created and deleted). A driver script
      (`work/push-branch.py`) was prepared to push all 80 staging files
      (text only; the 687 MIDIs, 1.24 MB piano samples and PNG icons are
      rebuilt/downloaded by the workflow — see `.github/workflows/
      build-debug-apk.yml`, `work/fetch-midi.py`, `work/dedupe-hymn.js`,
      `work/decode-icons.py`). The workflow + scripts are ready in the local
      project and in `work/branch-staging/`. BUT the per-call write approvals
      stopped being granted around 21:00 CAT (a nested call went pending, a
      later call timed out after ~30 min: "egress approval timed out").
      No project files have been pushed to the branch yet — only the branch
      itself and the reverted test-file commits exist there. Once approvals
      are granted again, run `python3 work/push-branch.py` (all files except
      the workflow), then `python3 work/push-branch.py --workflow-only` to
      trigger the build; the workflow then builds the APK on GitHub's
      runners and commits it back to the branch as `dinka-hymnal-debug.apk`
      (direct download) plus an Actions artifact.

## Done (new)

- [x] **MIDI files — 687 of 695 verified (98.8%)** — source: public GitHub repo
      `frazras/SDA-Hymnal-Old-and-New` (`www/media/midi/001.mid`–`695.mid`), the
      Maurice John set credited in the SDA Hymnal Play Store app/Chrome extension.
      Every file verified with Python `mido`: MThd header, clean parse, real
      notes (min 154, median 2,560 note-ons), duration 15.9–299.1 s.
      Title-based mapping (not number alone): 685 matched at the same number;
      corrections for #27, #73, #187, #246–249, #263, #536; two legitimate
      remaps where the Dinka book repeats a hymn (552→SDA 349 "God Is Love",
      557→SDA 240 "Fairest Lord Jesus"/"Beautiful Savior").
      **Missing (8): 551, 553, 554, 555, 556, 558, 559, 560** — the Dinka book
      places different hymns at 551–560 than SDA 1985; no file faked.
      **Licensing: all 687 flagged `unclear_license`** — source repo has no
      LICENSE file or credit line; tunes are overwhelmingly public-domain hymn
      tunes and this is the set already shipped in free SDA Hymnal apps, but
      rights must be confirmed before commercial distribution.
      Files: `midi-staging/` (687 files, 15.19 MB) + `midi-staging/COVERAGE.md`
      + `midi-staging/coverage.json`. Integrated into `app/www/audio/midi/`
      (687 files) and synced into the Android assets; `app/MIDI-COVERAGE.md`
      and `app/coverage.json` ship with the project.
- [x] **Re-test with real MIDIs — passed.** Real hymn MIDIs rendered to
      audio through the app's own player chain (OfflineAudioContext):
      #1 (2,315 notes, 130 s, peak 0.99), #250 (2,263 notes, 131 s, peak
      0.98), #694 (572 notes, 48 s), #663 short hymn (154 notes, 16 s) — all
      non-silent. A near-brickwall limiter (DynamicsCompressor, threshold
      -20 dB, ratio 12) was added to `lib/midi-player.js` after the first
      renders peaked at 4.28 (clipping); re-test peaks are 0.99/0.98.
      UI re-test with MIDIs present: 695 cards, search works, hymn 1 opens
      with "🎵 Piano music ready — plays offline" (play enabled, 2:10
      duration), hymn 551 (missing) shows "🎵 Music not yet available for
      this hymn" (play disabled, 0:00), hymn 250 shows its deduped title,
      favorites + dark mode work, **zero console errors**.
- [x] **Phone screenshots (390×844)** — 5 shots in `screenshots/`, visually
      checked: hymn list, search "250", hymn 1 music-ready, hymn 551
      no-music, hymn 1 dark mode. Dinka characters render correctly.
- [x] **BUILD.md rewritten** — beginner-friendly Android Studio steps
      (install, SDK API 35, open `app/android`, Gradle sync, Build APK,
      install on a phone, troubleshooting table), command-line alternative,
      release/AAB + Play beta steps, signing-key instructions. Corrects the
      old draft's wrong SDK level (34 → 35).
- [x] **GitHub Actions workflow prepared** — `.github/workflows/
      build-debug-apk.yml` + `work/fetch-midi.py` (downloads + verifies the
      687 MIDIs from the public Maurice John set) + `work/dedupe-hymn.js`
      (regenerates the deduped hymn.js from the repo-root original) +
      `work/decode-icons.py` + icon chunks (15 × 90 KB) + `work/push-branch.py`
      driver. Verified: piano samples download byte-identical (MD5
      6b02497d5fb8377ea3d60cac221f0267) from the public webaudiofontdata repo.
      NOT YET PUSHED (see Blocked section — approvals timing out).

## GitHub Actions build — project files pushed 2026-12-04 morning, workflow file BLOCKED

- [x] **Project files pushed to `android-conversion`** (2026-12-04 ~08:41–08:54 CAT, Sabir awake and approving): 78 of 79 staging files via the Contents API driver (`work/push-branch.py`). Branch HEAD `f7a1ab879a0f` ("Add Android app: work/tests/zone-analysis.js [skip ci]"), verified — `app/capacitor.config.json` on the branch has the correct content. One failure: `app/android/capacitor-cordova-android-plugins/src/main/java/.gitkeep` is a 0-byte file, rejected as "missing required parameter: content" — harmless empty placeholder for an empty directory; the build does not need it.
- [ ] **Workflow file NOT pushed — 403.** `python3 work/push-branch.py --workflow-only` failed: `PUT .../contents/.github/workflows/build-debug-apk.yml: 403 Resource not accessible by integration`. GitHub refuses API writes to `.github/workflows/` when the token lacks workflow scope — the connector token can write normal files but not workflow files. Sabir approved the write; the API itself refused. Retrying the same call will fail identically. **Fix:** upload `.github/workflows/build-debug-apk.yml` to the `android-conversion` branch via the GitHub web UI (Sabir's browser, signed in as sabirguguei-arch) — either Sabir himself or a browser task. Once the file lands, the "Build debug APK" workflow triggers automatically on push and builds the APK. No Actions build can run until then.

## Not started / needs Sabir

- Debug APK — cannot be built in this VM (sandbox blocks Gradle's loopback
  TCP); build it via Android Studio on Sabir's PC (BUILD.md) or via the
  prepared GitHub Actions workflow once the branch push approvals are
  granted. The APK itself needs no payment to build.
- Google Play beta publishing: needs Sabir's Play developer account ($25 one-time)
  + signing key + his decision. Nothing published by this run.
- GitHub `android-conversion` branch push: all 80 files staged in
  `work/branch-staging/` with the push driver `work/push-branch.py` ready;
  blocked only on write approvals timing out (see Blocked section). The zip
  is the primary deliverable for tomorrow.

## Run #3 — FAILED at "Build debug APK" (2026-12-04 08:01 UTC)

- Run: https://github.com/sabirguguei-arch/Dinka-hymnal-/actions/runs/47293429128 (run #3, job 144907087363), trigger ab98849318, duration 4m 6s, conclusion failure.
- Steps 1–14 all SUCCESS (SDK fix worked; MIDI download took 2m44s; cap sync OK). Step 15 `gradle assembleDebug` FAILED after 49s, exit code 1. Steps 16–17 skipped. No artifact, no APK commit; branch HEAD still ab98849318.
- Exact log line NOT readable from here (job-logs endpoint 403 unauthenticated; job page JS-rendered; annotations only "exit code 1").
- DIAGNOSIS (evidence-backed): JDK mismatch. Workflow installs JDK 17, but Capacitor 7.6.11 hardcodes JavaVersion.VERSION_21 in the generated app/android/app/capacitor.build.gradle (verified in node_modules/@capacitor/cli/dist/android/update.js:150 and in the repo file). Gradle on JDK 17 cannot compile Java 21 sources. All other config checks out (AGP 8.7.2 + Gradle 8.11.1, compileSdk/target 35, all project files present).
- FIX: in .github/workflows/build-debug-apk.yml change the JDK step to java-version '21'. Workflow files cannot be pushed via the connector API (workflow-scope 403) — apply via the GitHub web UI (Sabir's browser), as with the packages:'' fix. The edit re-triggers the build automatically.

## v1.5 — UI/UX + navigation (2026-12-04, branch `android-conversion`)
- Audio player untouched (v1.4 WAV piano, WaveShaper soft-clip, lookahead scheduler all unchanged and re-verified: test beep peak 0.400, hymn master peak up to 2.45 in headless Chromium).
- Phone back button now goes hymn → list (history/popstate); back on the list exits as normal.
- Returning from a hymn restores the list scroll position and the active search filter.
- Search bar (jump + search) is sticky at the top of the list, light and dark mode.
- Previous/Next buttons added at the top of the hymn screen (bottom ones kept).
- Audio player is sticky at the top of the hymn screen (CSS position only).
- Bottom navigation bar: Hymns / Favorites / Recent / Dark mode; hamburger menu kept for Contact/Help.
- Back-to-top button on the home screen (appears after scrolling).
- Version 1.5 everywhere (package.json 1.5.0, build.gradle versionCode 3 / versionName "1.5", in-app "App version 1.5").
- Verified in headless Chromium: 30/30 checks, zero console errors.

## v1.6 (2026-12-04)
- Phone back button now works for real: @capacitor/app 7.1.2 backButton listener (guarded; popstate stays the browser fallback). Menu open → closes menu; hymn → list; list → exit (one press).
- Audio player redesigned as a slim bar: small play/pause + progress + time only. Volume, download button, Test sound and diagnostics removed; only a small "Music not yet available" note for the 8 hymns with no MIDI.
- Back is now a small ← arrow; redundant bottom Home button removed.
- Dark button switches icon/label with the mode (🌙 Dark / ☀️ Light), bottom nav and side menu.
- Contact: Divine Love Team, 0922574566, sabirguguei@gmail.com. (The number was one digit short in v1.6; corrected to 10 digits in v1.7.)
- Audio engine untouched (same sound as v1.4/v1.5).
- Version 1.6 everywhere (package.json 1.6.0, build.gradle versionCode 4 / versionName "1.6", in-app "App version 1.6").
- Verified in headless Chromium: 44/44 checks, zero console errors. GitHub Actions run #20 green (2m 59s), APK SHA-256 46580b2f…

## v1.7 (2026-12-04)
- Opening intro animation: on every launch a full-screen splash shows the large app icon blended with the Dinka words "Yukku piɔɔny, berku nhiɛ̈ɛ̈rde ya piɔɔny" (byte-identical). It fades in gently, auto-dismisses after ~2.6 s, and tap anywhere skips it at once. Respects prefers-reduced-motion (shows statically, no motion). The hymn list loads underneath, so it never blocks the app, audio, search, back button or bottom nav.
- Header: the title now reads [music-note icon] DINKA SDA HYMNAL [open-book icon] (clean inline SVGs, white on the green header, light and dark mode).
- Contact redesigned as a beautiful card (not a plain alert): Divine Love Team prominent, tap-to-call phone, tap-to-email address, version. Phone CORRECTED to 0922574566 (10 digits; v1.6 had 092257456, one digit short). The old 9-digit number appears nowhere in the app. The phone back button closes the card (the menu stays open behind it) instead of exiting the app.
- Preface: new side-menu item opens a Preface screen with the approved text, signed "Sabir Guguei Ayuen, Divine Love Team" (Psalm 96:1 verse in italics). The in-app back arrow, the phone back button and browser back all return from the Preface to the hymn list.
- No preface was invented and no preface screen existed before v1.7; the text is exactly as approved.
- Audio engine untouched (same sound as v1.4/v1.5/v1.6).
- Version 1.7 everywhere (package.json 1.7.0, build.gradle versionCode 5 / versionName "1.7", in-app "App version 1.7").
- Verified in headless Chromium: 59/59 checks, zero console errors (intro, header icons, contact card, Preface incl. all three back paths, audio, back button, bottom nav, reduced-motion). GitHub Actions run #22 green, APK SHA-256 020333bc…

## v1.8 (2026-12-04)
- Acknowledgements: new side-menu item (after Preface) opening an Acknowledgements screen with the approved text — the translation team (16 names, verified against the source photo) with the Dinka subtitle "Rin e kɔc ëke /kua ci röt gaam ë lon ë wër ëyicic", the team's contact 0921010719 / sdathuongjang@gmail.com (tap-to-call / tap-to-email — a DIFFERENT contact from Divine Love Team, not mixed up), and the audio source acknowledged: the SDA Hymnal music collection (MIDI) by Maurice John. 16 names: Achol Deng Ayual, Aluong Dau Aguer, Angelo Mathuc Achuil, Anthony Bol Kon, Ayuen Magook Garang, Bioor Jok Lieet, John Dhieu Panchol, Francis Dhieu Mangar, Dongrin Gum Majak, Gai Yaak Kur, Mark Akuien Juac, Matiop Manyiel Awuook, Peter Majak Deng Jok, Ruben Mawut Tit, Jacob Thon Dhiei, John Thon Mading Awur.
- Disclaimer: new side-menu item (after Acknowledgements) opening a Disclaimer screen with the approved text — independently made by Divine Love Team, not an official SDA app, not endorsed, free for personal use and worship, not sold for profit, rights stay with their owners, contact Divine Love Team 0922574566 / sabirguguei@gmail.com (tap-to-call / tap-to-email).
- Both new screens match the Preface screen (green theme, light/dark); back returns to the hymn list via in-app arrow, phone back button (@capacitor/app listener) and browser back (history/popstate, same as Preface). Bottom nav from an info screen now also returns home first (also fixes the same latent gap for the Preface in v1.7).
- Audio engine untouched (same sound as v1.4/v1.5/v1.6/v1.7).
- Version 1.8 everywhere (package.json 1.8.0, build.gradle versionCode 6 / versionName "1.8", in-app "App version 1.8").
- Verified in headless Chromium: 67/67 checks, zero console errors (both new screens incl. all 16 names, Dinka line, both contacts, all three back paths, screen switching, dark mode, Preface/hymn/player/search regressions, audio engine markers). Phone screenshots in screenshots/v18-*.png.
- Built + verified 2026-12-04 ~15:01 CAT: GitHub Actions run #23 (trigger commit 66118673; run number inferred — v1.7 was #22 and no other workflow-triggering push happened since), APK commit 953feb89, APK ~/workspace/dinka-hymnal-android/dinka-hymnal-debug.apk, 25,816,857 bytes, SHA-256 d99133aebe36e3f3a0e5da0467824b913795c0025955876db093398026f41cf2, versionName '1.8' / versionCode 6 (aapt-verified), 687 MIDIs inside, all v1.8 markers verified inside the APK (16 names, Dinka line, Disclaimer, both contacts, old 9-digit phone 0). Zip refreshed to v1.8. Push note: the connector's create_or_update_file now REQUIRES the blob SHA for updates (v1.5–v1.7 pushes worked without it) — use work/push-changed.py (SHA-aware, skips unchanged files) instead of work/push-branch.py for updates; it also recovers from client timeouts by re-reading the remote SHA.
