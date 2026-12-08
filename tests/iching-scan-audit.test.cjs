const assert = require('node:assert/strict');
const fs = require('node:fs');
const { build } = require('../scripts/iching-scan-audit.cjs');
const audit=build();
const manual=JSON.parse(fs.readFileSync('reports/iching/manual-scan-collations.json','utf8'));
const duplicate=structuredClone(manual);
duplicate.entries.push(duplicate.entries[0]);
assert.throws(()=>build(duplicate),/段落重複/);
const stale=structuredClone(manual);
stale.entries[0].displaySha256='0'.repeat(64);
assert.throws(()=>build(stale),/文字變動/);
assert.equal(audit.entries.length,450);
assert.equal(new Set(audit.entries.map(e=>e.id)).size,450);
assert.equal(new Set(audit.entries.map(e=>e.kingWen)).size,64);
assert.equal(audit.scan.sha256,'d65ede4a334a3e10e59ef0857c5207897078675644ee9572e4df02d5231cbbe3');
for(const entry of audit.entries){
  assert.match(entry.transcriptionUrl,/oldid=\d+/);
  assert.match(entry.transcriptionSha256,/^[a-f0-9]{64}$/);
  if(entry.anchor){
    for(const page of entry.anchor.pages){
      assert.ok(page>=1 && page<=audit.scan.pages);
      assert.ok(fs.existsSync(`reports/iching/source-scans/zhouyi-page${String(page).padStart(3,'0')}.png`));
    }
  }
  if(entry.fullTextCollation!=='VERIFIED') assert.equal(entry.verifiedForFullScanClaim,false);
}
assert.equal(audit.completion.fullyCollatedPassages,audit.entries.filter(e=>e.verifiedForFullScanClaim).length);
if(audit.completion.fullyCollatedPassages!==450) assert.equal(audit.completion.readyForFullScanReview,false);
const page=fs.readFileSync('app/numerology/page.tsx','utf8');
assert.match(page,/export\s*\{\s*default\s*\}\s*from\s*['"].*DaishiCard['"]/);
const card=fs.readFileSync('components/iching/DaishiCard.tsx','utf8');
assert.doesNotMatch(card,/\/api\/number-fortune|LegacyNumerologyPage|calculateNumberFortune/);
console.log('PASS: 450段對照無缺項、影像指紋與頁碼存在、未校段落不得升格；舊評分不掛載。非全面影像校勘通過。');
