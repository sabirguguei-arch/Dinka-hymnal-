#!/bin/bash
# Package the Dinka SDA Hymnal Android project into a review zip.
# Excludes node_modules, Gradle build outputs, and test scaffolding.
set -e
ROOT=/home/hatch/workspace/dinka-hymnal-android
OUT=/home/hatch/workspace/dinka-hymnal-android.zip
STAGE=/tmp/dinka-android-pkg
rm -rf "$STAGE" "$OUT"
mkdir -p "$STAGE/dinka-hymnal-android"
cp "$ROOT/AUDIT.md" "$STAGE/dinka-hymnal-android/"
cp -r "$ROOT/app" "$STAGE/dinka-hymnal-android/app"
# Prune build junk from the copy
rm -rf "$STAGE/dinka-hymnal-android/app/node_modules"
rm -rf "$STAGE/dinka-hymnal-android/app/android/.gradle"
rm -rf "$STAGE/dinka-hymnal-android/app/android/app/build"
rm -rf "$STAGE/dinka-hymnal-android/app/android/build"
find "$STAGE/dinka-hymnal-android/app/android" -name "local.properties" -delete
# Keep the audit + MIDI coverage alongside the app
cp "$ROOT/AUDIT.md" "$STAGE/dinka-hymnal-android/app/" 2>/dev/null || true
cd "$STAGE"
zip -qr "$OUT" dinka-hymnal-android
echo "ZIP: $OUT"
ls -lh "$OUT"
echo "--- contents (top levels) ---"
unzip -l "$OUT" | head -30
echo "--- sizes ---"
du -sh "$STAGE/dinka-hymnal-android/app/www"
du -sh "$STAGE/dinka-hymnal-android/app/www/audio/midi" 2>/dev/null || echo "(no midi dir yet)"
echo "MIDI files in zip: $(unzip -l "$OUT" | grep -c 'audio/midi/hymn.*\.mid')"
