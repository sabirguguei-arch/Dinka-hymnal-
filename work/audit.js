const fs = require('fs');
const src = fs.readFileSync('/home/hatch/workspace/dinka-hymnal/hymn.js','utf8');
const m = src.match(/var hymns\s*=\s*(\[[\s\S]*?\n\]);/);
if (!m) { console.error('PARSE FAIL'); process.exit(1); }
const hymns = eval(m[1]);

const out = { total: hymns.length };
const counts = {};
hymns.forEach(h=>{ counts[h.number]=(counts[h.number]||0)+1; });
out.duplicates = Object.entries(counts).filter(([k,v])=>v>1).map(([k,v])=>({number:+k, count:v}));
const present = new Set(hymns.map(h=>h.number));
out.missing = [];
for (let n=1;n<=695;n++) if(!present.has(n)) out.missing.push(n);
out.maxNumber = Math.max(...hymns.map(h=>h.number));
out.minNumber = Math.min(...hymns.map(h=>h.number));
out.nonNumericNumbers = hymns.filter(h=>typeof h.number!=='number').map(h=>h.number);
out.noEnglish = hymns.filter(h=>!h.title || !h.title.includes(' - ')).map(h=>({number:h.number, title:h.title}));
out.emptyLyrics = hymns.filter(h=>!h.lyrics || !h.lyrics.trim()).map(h=>h.number);
out.badAudio = hymns.filter(h=>!h.audio || !/^audio\/hymn\d{3}\.mp3$/.test(h.audio)).map(h=>({number:h.number, audio:h.audio}));
out.audioMismatch = hymns.filter(h=>{
  const exp = 'audio/hymn'+String(h.number).padStart(3,'0')+'.mp3';
  return h.audio !== exp;
}).map(h=>({number:h.number, audio:h.audio}));
const special = new Set();
for (const h of hymns) {
  for (const ch of (h.lyrics||'') + (h.title||'')) {
    if (ch.codePointAt(0) > 127) special.add(ch);
  }
}
out.specialChars = [...special].sort();
out.hasReplacementCharInFile = src.includes('\uFFFD');
const titleCounts = {};
hymns.forEach(h=>{ titleCounts[h.title]=(titleCounts[h.title]||0)+1; });
out.duplicateTitles = Object.entries(titleCounts).filter(([k,v])=>v>1).map(([k,v])=>({title:k,count:v}));
out.lyricsWithNoStanza1 = hymns.filter(h=>!/^\s*1\./m.test(h.lyrics||'')).map(h=>h.number);
// identical lyrics pairs
const lyrCounts = {};
hymns.forEach(h=>{ lyrCounts[h.lyrics]=(lyrCounts[h.lyrics]||[]).concat(h.number); });
out.identicalLyricsGroups = Object.values(lyrCounts).filter(v=>v.length>1);
fs.writeFileSync('/home/hatch/workspace/dinka-hymnal-android/work/audit.json', JSON.stringify(out,null,2));
const mapping = hymns.map(h=>{
  const parts = (h.title||'').split(' - ');
  return {number:h.number, dinka: parts[0]||'', english: parts.slice(1).join(' - ')||''};
});
fs.writeFileSync('/home/hatch/workspace/dinka-hymnal-android/work/hymn-english-titles.json', JSON.stringify(mapping,null,2));
for (const k of ['total','minNumber','maxNumber','duplicates','missing','noEnglish','emptyLyrics','badAudio','audioMismatch','duplicateTitles','identicalLyricsGroups','lyricsWithNoStanza1','specialChars','hasReplacementCharInFile']) {
  console.log(k, JSON.stringify(out[k]));
}
