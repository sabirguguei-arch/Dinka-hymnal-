# Dinka SDA Hymnal — Android app

Premium offline Android app of the Dinka Seventh-day Adventist Hymnal:
**695 hymns** with Dinka lyrics and **offline piano music (MIDI) for 687 of
them (98.8%)** — see "Music coverage" below. No internet needed after install.

- App ID: `com.niletech.dinkahymnal`
- Version: 1.0 (versionCode 1)
- Built with: Capacitor 7 + the original HTML/CSS/JS webapp
- Source webapp: https://github.com/sabirguguei-arch/Dinka-hymnal-
- License note: hymn lyrics are the Dinka translation of the SDA Hymnal;
  music files are listed with their sources in `MIDI-COVERAGE.md`
  (also `../midi-staging/COVERAGE.md`).

## Music coverage

**687 of 695 hymns have a verified MIDI file (98.8%).** Source: the public
GitHub repo `frazras/SDA-Hymnal-Old-and-New` — the complete Maurice John SDA
Hymnal MIDI set, as credited in the free "SDA Hymnal" app on Google Play and
the SDA Hymnal Chrome extension. Every file was verified (real MIDI, real
notes, title-matched to the SDA Hymnal by number and title).

**Missing (8): 551, 553, 554, 555, 556, 558, 559, 560.** The Dinka book places
different hymns at 551–560 than the SDA Hymnal (1985) does, and their tunes
could not be positively identified — no file was faked for them. Those 8 hymns
still show lyrics; the player says "Music not yet available for this hymn".

**Licensing: all 687 MIDI files are flagged `unclear_license`** in
`coverage.json` — the source repo has no LICENSE file and no credit line for
the MIDI files. The tunes are overwhelmingly public-domain hymn tunes and this
is the same set already shipped in free SDA Hymnal apps, but the rights
position should be confirmed before commercial distribution. See
`MIDI-COVERAGE.md` for the full report, sources tried, and follow-up leads
(Hymnary.org tune pages) for the 8 missing hymns.

## Features

- All 695 hymns (numbers 1–695), searchable by number or title (Dinka or English)
- Tap ▶ on any hymn to hear the piano accompaniment — plays fully offline
- Favorites (❤️), Recently Viewed (last 10), jump-to-hymn-number
- Dark mode (saved), previous/next hymn navigation
- Dinka characters (ɔ ɛ ŋ ɣ ë ï …) preserved exactly, rendered in UTF-8
- No account, no ads, no network use

## Project layout

```
app/
  www/                  Web app (what the Android app displays)
    index.html          App shell (fixed script paths)
    hymn.js             695 hymns, de-duplicated (see ../AUDIT.md)
    app.js              App logic + offline MIDI player wiring
    style.css           Green theme (from the original webapp)
    lib/
      midi-player.js    Own MIDI parser + piano sampler (no third-party synth)
      piano-fluidr3.js  Piano samples, MIT-licensed FluidR3 soundfont data
    audio/midi/         hymnNNN.mid files (see COVERAGE.md for the list)
    icon-512.png        App icon (Play Store listing asset)
  android/              Capacitor Android project (Gradle)
  capacitor.config.json App ID / name / web directory
  package.json          Capacitor dependencies
```

## How music works (offline)

MIDI files are tiny (a few KB each) and ship inside the app. When you tap ▶,
`lib/midi-player.js` parses the MIDI file and plays it with the bundled piano
samples (FluidR3, MIT license) through the Web Audio API. No streaming, no
server, no data use. If a hymn has no verified MIDI yet, the player says
"Music not yet available for this hymn" instead of failing.

## Build the APK

See [BUILD.md](BUILD.md) for the exact steps (Android Studio or command line).
A debug APK can be built free with Android Studio; a release APK/AAB for
Google Play needs a signing key and a Google Play developer account
(US $25 one-time, paid by Sabir — not included here).

## What changed vs the original webapp

- `hymn.js`: removed the duplicate #250 entry (kept the one with the English
  title). All other text is byte-identical to the source. See `../AUDIT.md`.
- `index.html`: fixed script paths (`Javascript/hymn.js` did not exist).
- `app.js`: search now normalizes Unicode (NFC) so Dinka letters match
  however they were typed; previous/next hymn navigation guards missing
  numbers; the MP3 `<audio>` player was replaced with the offline MIDI player.
- Added: app icon, splash screen, Capacitor Android wrapper.
