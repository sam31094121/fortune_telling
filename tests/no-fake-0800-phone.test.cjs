const assert = require('node:assert/strict');
const { execSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const fakePhone = ['0800', '000', '000'].join('-');
const hits = execSync(
  `rg -n --glob "!**/node_modules/**" --glob "!**/.git/**" --glob "!**/playwright/**" "${fakePhone}" . || true`,
  { cwd: root, encoding: 'utf8' },
).trim();
assert.equal(hits, '', '全 repo 不得再出現假電話：\n' + hits);

const chart = fs.readFileSync(path.join(root, 'app/dual-chart/BaziChart.tsx'), 'utf8');
assert.equal(chart.includes(fakePhone), false, '八字結果頁不得再印假電話');
assert.equal(chart.includes('printPhone'), false, '假電話欄位應一併拿掉');

const home = fs.readFileSync(path.join(root, 'app/page.tsx'), 'utf8');
assert.ok(home.includes('HomeShensha0800Entry'), '首頁要放 0800 盾牌入口');
const entry = fs.readFileSync(path.join(root, 'components/HomeShensha0800Entry.tsx'), 'utf8');
assert.ok(entry.includes('href="/ziwei-bazi-shensha"'), '入口要用一般連結進入專屬頁');
assert.ok(entry.includes('0800 盾牌｜紫微八字神煞'), '入口文字要完整');
assert.ok(entry.includes('/pwa/shensha-0800-192.png'), '入口要帶盾牌小圖');

const privacy = fs.readFileSync(path.join(root, 'app/privacy-0800/page.tsx'), 'utf8');
for (const word of ['PWA', 'WebAPK', 'Manifest', 'Standalone', 'Origin']) {
  assert.equal(privacy.includes(word), false, '隱私頁不可出現技術名詞 ' + word);
}
assert.equal(/\bURL\b/.test(privacy), false, '隱私頁不可出現 URL');
assert.equal(privacy.includes('不上傳'), false, '隱私頁不可再寫不上傳');
assert.equal(privacy.includes('只留在手機不送出'), false, '隱私頁不可再寫只留在手機不送出');
assert.ok(privacy.includes('加密連線送到我們的伺服器即時計算'), '隱私頁要誠實寫明即時計算');
assert.ok(privacy.includes('不存進資料庫'), '隱私頁要寫明不存進資料庫');
assert.ok(privacy.includes('不保留你的生辰與連線位址紀錄'), '隱私頁要寫明不保留生辰與連線位址');
assert.equal(privacy.includes(fakePhone), false, '隱私頁不可寫假電話');

console.log('PASS: 假電話已清除，首頁入口與隱私頁檢查通過');
