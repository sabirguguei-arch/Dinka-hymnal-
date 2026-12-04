#!/usr/bin/env python3
"""Download the 687 verified SDA Hymnal MIDI files for the Dinka Hymnal app.

Source: public GitHub repo frazras/SDA-Hymnal-Old-and-New (the Maurice John
SDA Hymnal MIDI set, as credited in the free "SDA Hymnal" app on Google Play
and the SDA Hymnal Chrome extension). Files are fetched from its
www/media/midi/ directory, which is numbered by SDA Hymnal (1985) number.

Mapping: Dinka hymn N uses SDA hymn N, except:
  - Dinka 552 -> SDA 349 ("God Is Love" — the Dinka book repeats the hymn)
  - Dinka 557 -> SDA 240 ("Fairest Lord Jesus" / "Beautiful Savior")
The 8 hymns with no verified MIDI (551, 553, 554, 555, 556, 558, 559, 560)
are skipped; nothing is faked for them. See app/MIDI-COVERAGE.md.

Each downloaded file is verified (MThd header, parses with mido, has real
note events). The script fails if the final count is not exactly 687.
"""
import json
import os
import sys
import urllib.request

BASE_URL = ("https://raw.githubusercontent.com/frazras/SDA-Hymnal-Old-and-New"
            "/master/www/media/midi")
# NOTE: the source repo default branch is "master", not "main".
REMAPPED = {552: 349, 557: 240}
EXPECTED_VERIFIED = 687

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
COVERAGE = os.path.join(ROOT, "app", "coverage.json")
OUT_DIR = os.path.join(ROOT, "app", "www", "audio", "midi")


def main():
    try:
        import mido
    except ImportError:
        print("ERROR: the 'mido' package is required (pip install mido)")
        return 1
    with open(COVERAGE, encoding="utf-8") as f:
        coverage = json.load(f)
    verified = sorted(coverage["verified"])
    missing = set(coverage["missing"])
    os.makedirs(OUT_DIR, exist_ok=True)
    ok = 0
    for n in verified:
        sda = REMAPPED.get(n, n)
        url = f"{BASE_URL}/{sda:03d}.mid"
        dest = os.path.join(OUT_DIR, f"hymn{n:03d}.mid")
        try:
            urllib.request.urlretrieve(url, dest)
        except Exception as e:
            print(f"#{n}: DOWNLOAD FAILED ({url}): {e}")
            return 1
        # Verify: real MIDI, parses, has notes.
        with open(dest, "rb") as f:
            if f.read(4) != b"MThd":
                print(f"#{n}: not a MIDI file (bad header)")
                return 1
        try:
            mid = mido.MidiFile(dest)
        except Exception as e:
            print(f"#{n}: parse failed: {e}")
            return 1
        notes = sum(1 for t in mid.tracks for m in t
                    if m.type == "note_on" and m.velocity > 0)
        if notes < 20:
            print(f"#{n}: too few notes ({notes}) — rejected")
            return 1
        ok += 1
    # The 8 missing hymns must have NO file.
    for n in sorted(missing):
        if os.path.exists(os.path.join(OUT_DIR, f"hymn{n:03d}.mid")):
            print(f"#{n}: unexpected file present for a missing hymn")
            return 1
    print(f"Downloaded and verified {ok} MIDI files into {OUT_DIR}")
    if ok != EXPECTED_VERIFIED:
        print(f"ERROR: expected {EXPECTED_VERIFIED} files, got {ok}")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
