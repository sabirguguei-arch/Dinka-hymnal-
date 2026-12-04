// Generate the app's hymn.js (695 hymns) from the original hymn.js
// (696 entries) that ships at the repo root (from the Dinka-hymnal- main
// branch). Removes the duplicate #250 entry (keeps the one WITH the English
// title). All other text is copied exactly. Used by the GitHub Actions
// build so the 599 KB hymn.js does not need to be pushed through the
// connector; locally, app/www/hymn.js is already built and this is a no-op
// check (it re-derives the same file).
// Usage: node work/dedupe-hymn.js [input-hymn.js] [output-hymn.js]
const fs = require('fs');
const path = require('path');
const SRC = process.argv[2] || 'hymn.js';
const OUT = process.argv[3] || path.join('app', 'www', 'hymn.js');
const src = fs.readFileSync(SRC, 'utf8');
const hymns = eval(src.match(/var hymns\s*=\s*(\[[\s\S]*?\n\]);/)[1]);
// DEDUPE: number 250 appears twice with identical lyrics/audio.
// Keep the entry WITH the English title, drop the one without it.
const byNum = {};
const removed = [];
for (const h of hymns) {
  if (byNum[h.number]) {
    const prev = byNum[h.number];
    const prevHasEn = prev.title.includes(' - ');
    const curHasEn = h.title.includes(' - ');
    if (curHasEn && !prevHasEn) { removed.push(prev); byNum[h.number] = h; }
    else { removed.push(h); }
  } else byNum[h.number] = h;
}
const deduped = hymns.filter(h => !removed.includes(h));
function serTpl(h) {
  const esc = s => s.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${');
  return '  {\n    number: ' + h.number + ',\n    title: ' + JSON.stringify(h.title) +
    ',\n    audio: ' + JSON.stringify(h.audio) + ',\n    lyrics: `' + esc(h.lyrics) + '`\n  }';
}
const out = 'var hymns = [\n' + deduped.map(serTpl).join(',\n') + '\n];\n';
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, out, 'utf8');
console.log('removed duplicates:', JSON.stringify(removed.map(r => ({ number: r.number, title: r.title }))));
console.log('deduped count:', deduped.length, '-> wrote', OUT);
if (deduped.length !== 695) { console.error('ERROR: expected 695 hymns'); process.exit(1); }
