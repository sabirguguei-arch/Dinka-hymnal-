# Dinka SDA Hymnal — hymn.js audit

Source: `sabirguguei-arch/Dinka-hymnal-` (public repo, branch main, last commit 2026-06-07),
file `hymn.js` (596,118 bytes, 18,800 lines). Audited 2026-12-03 with a Node script
(`work/audit.js`, results in `work/audit.json`).

## Headline

| Check | Result |
|---|---|
| Total entries in `hymn.js` | **696** |
| Hymn numbers covered | **1–695, none missing** |
| Duplicate number | **#250 appears twice** (see below) |
| Hymns after de-duplication | **695** (matches the English SDA Hymnal, 1985) |
| Titles without an English part | **7** (see below) |
| Entries with empty lyrics | 0 |
| Audio fields malformed | 0 (all `audio/hymnNNN.mp3`, matching their number) |
| Lyrics not starting with stanza 1 | 0 |
| Encoding | UTF-8, **no replacement characters**; Dinka characters (ɔ ɛ ŋ ɣ ë ï etc.) intact |

## The duplicate: hymn #250

Two entries share number 250, with **identical lyrics and identical audio path**.
They differ only in the title:

1. `Ɣɛn Wïc Liep Biänabuur Bä Ket` (no English part)
2. `Ɣɛn Wïc Liep Biänabuur Bä Ket - O for a Thousand Tongues to Sing`

The English SDA Hymnal #250 is "O for a Thousand Tongues to Sing", so entry 2 is
the correct one. **Fix applied in the Android app:** entry 1 was removed;
`app/www/hymn.js` now has exactly 695 entries (verified by byte-for-byte
round-trip comparison against the source, minus the removed entry). The original
repo file was not modified.

## Titles without an English part (7)

Most titles are in the form `Dinka title - English title`. These 7 are not:

| # | Title as written | Note |
|---|---|---|
| 73 | `Lajik, Lajik, Lajik! – Holy, Holy, Holy` | Uses an en-dash `–` instead of ` - ` as the separator |
| 246 | `Apiɛth Yeen Nyɔk` | Dinka only |
| 247 | `Bäär Kuerdiɛ` | Dinka only |
| 248 | `Ɣɛɛn, Të Nhiɛɛr Bɛny Yecu` | Dinka only |
| 249 | `Pianykë! Pianykë!` | Dinka only |
| 250 | `Ɣɛn Wïc Liep Biänabuur Bä Ket` | Dinka only — the duplicate entry, removed (see above) |
| 263 | `Many de Nhialic, many lajik- Fire of God, Thou Sacred Flame` | Hyphen without spaces (`lajik- Fire`) |

Titles are preserved **exactly as written** in the Android app (no text was
re-invented). #246–249 are Dinka-only titles; no English titles were added for
them because the correct SDA Hymnal counterparts were not verified. The app's
search works on the Dinka title for these hymns.

## Duplicate titles that are NOT errors (4 pairs)

These share a title because the English SDA Hymnal prints the same hymn text
with two different tunes. Their lyrics differ (different verse selections),
so both are kept:

| Title | Numbers |
|---|---|
| Nhialic Ke Yïïn - God Be With You | 65, 66 |
| Të Caath Ɣɛn Tim Ë Gäi Cï Rïïu - When I Survey the Wondrous Cross | 154, 155 |
| Wɛɛr Ɣɛɛn - Redeemed! | 337, 338 |
| Pianykë Nhialic Mɛn Ya 'Thiɛɛi Kuëër - Praise God, From Whom All Blessings | 694, 695 |

#694 and #695 have **identical lyrics** (the Doxology) — correct: in the SDA
Hymnal both are settings of the Doxology with different tunes.

## Unicode / rendering notes

- Dinka special characters present: `Ë Ï Ö ä ë ï ö ü Ŋ ŋ Ɔ Ɛ Ɣ ɔ ɛ ɣ` plus
  curly quotes and the en-dash. All render correctly in the app (UTF-8
  throughout; `<meta charset="UTF-8">` in `index.html`).
- **Mixed normalization:** 610 entries use the combining diaeresis (U+0308,
  e.g. `a` + `̈`) and 694 entries use precomposed letters (e.g. `ä`). Both
  render identically, but a plain text search for `ä` would miss the combining
  form. The Android app normalizes both the search query and the titles to NFC
  before matching, so search works either way. The hymn text itself is kept
  byte-identical to the source.

## Audio path mismatch (source repo bug — fixed in the Android app)

- `app.js` builds the audio path as `audio/hymnNNN.mp3`.
- The repo contains only **one** audio file, `hymn001.mp3`, and it sits at the
  **repo root**, not in an `audio/` folder. So in the original webapp the audio
  player finds nothing for all 696 hymns (it shows "Audio file not found").
- The Android app does not use MP3 at all: music is offline MIDI
  (`www/audio/midi/hymnNNN.mid`) played by the bundled piano sampler.
  The single `hymn001.mp3` was not bundled (it is one recording of unknown
  provenance; the MIDI set replaces it).

## index.html script-path bug (source repo bug — fixed in the Android app)

`index.html` loads `<script src="Javascript/hymn.js">` and
`<script src="Javascript/app.js">`, but the repo has **no `Javascript/`
folder** — `hymn.js` and `app.js` sit at the root. On a case-sensitive server
(GitHub Pages, Android assets) those scripts 404 and the hymn list never
loads. The Android app's `index.html` references the files at their real
paths (`hymn.js`, `app.js`, `lib/midi-player.js`, `lib/piano-fluidr3.js`).
