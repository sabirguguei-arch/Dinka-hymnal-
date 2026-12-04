const fs = require('fs');
const path = require('path');
const SRC = '/home/hatch/workspace/dinka-hymnal';
const WWW = '/home/hatch/workspace/dinka-hymnal-android/app/www';
fs.mkdirSync(WWW, {recursive:true});

const src = fs.readFileSync(path.join(SRC,'hymn.js'),'utf8');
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
console.log('removed duplicates:', JSON.stringify(removed.map(r=>({number:r.number,title:r.title}))));
console.log('deduped count:', deduped.length);
console.log('kept 250:', JSON.stringify(deduped.find(h=>h.number===250).title));

function serTpl(h){
  const esc = s => s.replace(/\\/g,'\\\\').replace(/`/g,'\\`').replace(/\$\{/g,'\\${');
  return '  {\n    number: ' + h.number + ',\n    title: ' + JSON.stringify(h.title) + ',\n    audio: ' + JSON.stringify(h.audio) + ',\n    lyrics: `' + esc(h.lyrics) + '`\n  }';
}
const out = 'var hymns = [\n' + deduped.map(serTpl).join(',\n') + '\n];\n\n// Make hymns available globally\nwindow.hymns = hymns;\n';
fs.writeFileSync(path.join(WWW,'hymn.js'), out, 'utf8');
const check = eval(fs.readFileSync(path.join(WWW,'hymn.js'),'utf8').match(/var hymns\s*=\s*(\[[\s\S]*?\n\]);/)[1]);
let ok = check.length === deduped.length;
for (let i=0;i<deduped.length && ok;i++){
  ok = check[i].number===deduped[i].number && check[i].title===deduped[i].title && check[i].lyrics===deduped[i].lyrics && check[i].audio===deduped[i].audio;
}
console.log('round-trip identical:', ok);
