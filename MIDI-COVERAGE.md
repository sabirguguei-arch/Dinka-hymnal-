# Dinka SDA Hymnal — MIDI Coverage Report

**Date:** 2026-12-03
**Result: 687 of 695 hymns verified (98.8%). 8 hymns missing.**

All 687 files are in this directory as `hymnNNN.mid` (Dinka hymn number, zero-padded).
Total size: 15.19 MB in 687 files. Machine-readable list: `coverage.json`.

## Missing hymns (8)

| Dinka # | English title (Dinka book) | Reason |
|---|---|---|
| 551 | O Lord of Heaven and Earth | Tune (ALMSGIVING) not found in the SDA 1985 MIDI set |
| 553 | Love Is the Theme | Tune not positively identified |
| 554 | O Love That Casts Out Fear | Tune not positively identified |
| 555 | God Is Love, by Heav'n Proclaimed | Tune not positively identified (possibly ABBOT'S LEIGH — unverified) |
| 556 | We Rest on Thee | Tune FINLANDIA claimed by Hymnary, but the Dinka lyrics do not clearly match that hymn and SDA 461's tune could not be confirmed from the fetched page — not remapped on weak evidence |
| 558 | O Praise the Lord | Tune not positively identified |
| 559 | Thou Art the Way | Tune ambiguous — Hymnary lists DUNDEE, ARLINGTON, ST. JAMES, CHERITH and TWENTY-FOURTH for this text in different hymnals; the Dinka book's choice is unknown |
| 560 | Lord Jesus, You Have Given | Tune not positively identified |

These 8 hymns are **not** in the Seventh-day Adventist Hymnal (1985) under these
numbers — the Dinka book places different hymns at 551–560 than SDA 1985 does
(see "Mapping" below). No file was fabricated, copied from another hymn, or
renamed to pretend coverage for them.

**Follow-up lead for the 8:** Hymnary.org tune pages host MIDI files for these
tunes, but Hymnary's `/media/fetch` downloads are protected by a Bunny Shield
bot challenge that `curl` cannot pass. A live-browser session could download
them from Hymnary (tune pages for ALMSGIVING, FINLANDIA, DUNDEE, ARLINGTON,
ABBOT'S LEIGH, etc.) and each file would still need the same verification
below before being added.

## Sources used

### Primary source (all 687 files)
- **frazras/SDA-Hymnal-Old-and-New** (GitHub, public repo)
  - URL: https://github.com/frazras/SDA-Hymnal-Old-and-New
  - Files: `www/media/midi/001.mid` … `www/media/midi/695.mid` (695 files, SDA 1985 numbering)
  - The app's own code confirms the numbering: `www/js/controllers.js` plays
    `'www/media/midi/' + ('000' + hymnNum).substr(-3) + '.mid'` for hymn `hymnNum`.
  - This is the complete MIDI set used by SDA Hymnal apps. The set is credited to
    **Maurice John** in the "SDA Hymnal" Google Play listing
    (`com.tinashe.sdah`) and Chrome Web Store extension
    (`lagbjclemkmkoljhdbdejcedbpjfnjmj`, "All midi files provided by Maurice John"),
    but **the frazras repo itself contains no MIDI credit and no LICENSE file**,
    so the provenance/licence of these sequence files is **unclear** — see below.

### Verification references (no files taken from these)
- **Hymnary.org** — https://hymnary.org — SDA Hymnal 1985 hymn pages
  (`/hymn/SDAH1985/N`) and text/tune search. Used to confirm hymn titles and
  tunes. No files downloaded: Hymnary media downloads (`/media/fetch/...`)
  return a Bunny Shield "Establishing a secure connection" challenge (HTTP 403)
  to automated requests.
- **TraditionalMusic.co.uk — Adventist Hymnal** — https://www.traditionalmusic.co.uk/hymnal-sda/
  — Per-hymn MIDI links (`mid/NNN-slug.mid`). 22 files were downloaded as a
  cross-check only; **none are in the final staging**. Its numbering matches
  SDA 1985 exactly (verified against the frazras app's title list), which
  independently confirmed the mapping. Its own licence note says the songs are
  "public domain or traditional" but "this cannot be guaranteed" and the
  transcriptions are "shared for educational purposes only".

### Sources tried and NOT usable
- **hymnal.pro** (https://www.hymnal.pro/sda-hymnal.html) — all 695 hymns, but audio is MP3 only (`/sda-hymnal/mp3/NNN.mp3`), no MIDI.
- **sdahymnals.com** (https://sdahymnals.com/Hymnal/) — all 695 hymns, but audio is MP3 only, no MIDI.
- **sdahymnal.net** — hymn pages have YouTube embeds and paid downloads only; no free MIDI.
- **Chrome Web Store CRX** for the SDA Hymnal extension — `clients2.google.com`
  is unreachable from this machine (connection fails instantly); mirrors
  (chrome-stats.com `/d/...` → 403; extensiondownloader.com → 404; Uptodown →
  Turnstile challenge; APKPure → 403; APKCombo → 410; wemzs → unreachable;
  soft112 → no direct link) all blocked automated download.
- **hymntime.com (The Cyber Hymnal)** — unreachable from this machine (timeouts).
- **GitHub code search** — other SDA hymnal app repos checked for bundled MIDIs:
  `igorpontes/SDAHymnal`, `SDAHymnal/SDAHymnal.github.io`, `joshpetit/sda-hymnal`,
  `GospelSounders/adventhymnals` (1 MIDI only), `gesab001/hymns-javascript`,
  `thebiblelover7/hymnal`, `Micheduc25/SDA_Hymnal`, `KibuuleNoah/SDAHymnalMod`,
  `neilmaledev/sdahymnal`, `marvelvlade/sdahymnal`, `Kalradia/AdventistHymnal`,
  `GoGoShift/Hymnal-Xamarin`, `msdacsystems/hymnalbrowser-lite` — none contain a
  usable MIDI set. `sidadventist/sid_hymnal` has 130 `.midi` files (partial set,
  not needed). `kinarocarlos-hub/matumaini` lists only a handful of MIDI assets.

## Licensing — all 687 files flagged unclear

**Every verified file (all 687) is listed in `coverage.json` under
`unclear_license`.** Reason: the source repository has no LICENSE file, no
licence statement, and no credit line for the MIDI files. The tunes themselves
are overwhelmingly public-domain hymn tunes (most SDA 1985 tunes are 19th
century or earlier), and the set is the widely redistributed "Maurice John"
collection credited in the free SDA Hymnal app/extension listings — but no
explicit licence for these sequence files was found anywhere, so they are
flagged rather than asserted as public domain. The app's eventual distributor
should confirm the rights position before commercial distribution; for a free
beta this is the same set already shipped in free SDA Hymnal apps.

## How each file was verified

Parser: **Python `mido`** (installed via pip). Every file passed all of these:

1. **Header check** — file starts with the bytes `MThd` (Standard MIDI File).
   HTML/error pages, empty files and non-MIDI downloads were rejected.
2. **Parse check** — `mido.MidiFile` parses the file without error.
3. **Note check** — file contains real note events: minimum 154 note-ons across
   the set (median 2,560; maximum 6,247). Files with < 20 notes were rejected
   (none occurred in this source).
4. **Duration check** — `mido` length between 15 and 400 s. Observed range
   15.9–299.1 s (median 142.3 s). Two files are short but genuine:
   hymn663 (15.9 s, 154 notes) and hymn676 (26.7 s, 308 notes); both are short
   hymns, kept and noted here.
5. **Title/tune check** — see "Mapping" below. No file was accepted on
   numbering alone.
6. **Final gate** — after copying into staging, every `hymnNNN.mid` was
   re-parsed with `mido` (header + note count + duration) before this report
   was written.

Two extra integrity checks:
- hymn313 vs hymn314 ("Just as I Am" twice in SDA 1985): the files are
  **different** (different MD5s) — they are the two distinct SDA settings, not
  a duplicated file.
- The two remapped duplicates (below) are byte-identical copies of their
  source file, as intended (same hymn appearing twice in the Dinka book).

## Mapping — Dinka number to tune (by title, not by number alone)

The Dinka book's English titles were taken from its own `hymn.js`
(`"Dinka title - English title"` per entry, 695 unique numbers 1–695) and
matched against the title list in the source app's `www/js/index.xml`
(695 headings). 685 hymns matched at the same number; the exceptions are:

### Title corrections (Dinka book's own English title was wrong/incomplete)
- **#27** — Dinka book repeats #26's English ("Praise the Lord! You Heavens
  Adore Him"). The Dinka lyrics translate "Rejoice, ye pure in heart /
  Rejoice, give thanks, and sing", and Hymnary confirms SDA 1985 #27 is
  "Rejoice, Ye Pure in Heart". Filed as SDA 27.
- **#73, #246, #247, #248, #249** — no English title in the Dinka book at all.
  Dinka lyrics confirm the same-number SDA titles: 73 "Holy, Holy, Holy",
  246 "Worthy, Worthy Is the Lamb" (lyrics: "Worthy is the Lamb… Alleluia!"),
  247 "Come, My Way" ("Come, my Way, my Truth, my Life"), 248 "O, How I Love
  Jesus", 249 "Praise Him! Praise Him!".
- **#187** — Dinka book spells it "Jesus, What a Friend for Sinner" (missing
  final "s"); SDA title is "…for Sinners". Same hymn, filed as SDA 187.
- **#263** — English title present but joined with a bare hyphen
  ("…lajik- Fire of God…"); SDA title "Fire of God, Thou Sacred Flame".
  Filed as SDA 263.
- **#536** — Dinka book truncates to "God, Who Stretched"; full SDA title is
  "God, Who Stretched the Spangled Heavens". Filed as SDA 536.
- **#313 / #314** — both "Just as I Am". The source app's data has a heading
  bug (both entries headed "313"), but Hymnary and TraditionalMusic confirm
  SDA 313 and 314 are both "Just as I Am" (different tunes), and the two MIDI
  files differ. Filed by number.

### Remaps (same hymn, different number — file copied from the SDA number)
- **Dinka 552 → SDA 349** — the Dinka book contains "God Is Love" twice
  (#349 and #552, with slightly different Dinka spellings). Both use
  `hymn349.mid`'s tune (SDA 349 "God Is Love"). `hymn552.mid` is a copy of
  the SDA 349 file.
- **Dinka 557 → SDA 240** — Dinka #557 "Beautiful Savior" is the same hymn as
  SDA #240 "Fairest Lord Jesus" (alternate title; verse 4 begins "Beautiful
  Savior! Lord of the nations…"), tune CRUSADERS' HYMN, confirmed on
  Hymnary. `hymn557.mid` is a copy of the SDA 240 file.

### Note on `hymn-english-titles.json`
That file (used as the starting point) has the same gaps as the Dinka book
(empty English for 73, 246–249, 263; "Sinner" for 187; truncated 536; #27
duplicating #26). Its entries for 551–560 are **not** errors — the Dinka book
genuinely places different hymns at those numbers than SDA 1985 does, which is
why those 8 needed title-based mapping and why 8 of them are missing.

## What was NOT done
- No MIDI was generated, synthesised or converted from scores/MP3.
- No file was copied from one hymn number to a different hymn (the only
  copies are the two documented remaps above, where the Dinka book itself
  repeats the same hymn).
- No coverage was claimed without verification. The 8 missing numbers are
  listed exactly above and in `coverage.json`.
