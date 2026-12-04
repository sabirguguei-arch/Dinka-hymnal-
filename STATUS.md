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
      TCP, so **no Gradle build can run in this VM**. The project itself is
      complete and ready to build anywhere normal: Android Studio on Sabir's
      PC (see `app/BUILD.md`), or a free GitHub Actions workflow on the public
      repo. The APK must be produced outside this VM.
- [ ] **Re-test with real MIDIs** — render test running (hymns 1, 250, 694, 663);
      UI re-test pending after it (hymn 1 player-ready state, hymn 551
      missing-music state).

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

## Not started / needs Sabir

- Debug APK (pending build above).
- Google Play beta publishing: needs Sabir's Play developer account ($25 one-time)
  + signing key + his decision. Nothing published by this run.
- GitHub `android-conversion` branch push (text files only; binaries — icons,
  MIDIs — cannot go through the connector). Zip is the primary deliverable.
