const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const route = fs.readFileSync(path.join(root, 'app/api/dual-chart/route.ts'), 'utf8');
const logger = fs.readFileSync(path.join(root, 'lib/dual-chart-admin-logger.ts'), 'utf8');
const auth = fs.readFileSync(path.join(root, 'lib/dual-chart-auth.ts'), 'utf8');

assert.equal(route.includes('recordDualChartAudit'), false, '排盤 API 不得再寫入命盤製作紀錄');
assert.equal(route.includes('dual-chart-admin-logger'), false, '排盤 API 不得再引用個資日誌');
assert.equal(route.includes('x-forwarded-for'), false, '排盤 API 不得讀取連線位址來寫紀錄');
assert.equal(route.includes('x-real-ip'), false, '排盤 API 不得讀取連線位址來寫紀錄');
assert.equal(route.includes('cf-connecting-ip'), false, '排盤 API 不得讀取連線位址來寫紀錄');
assert.equal(route.includes('ipAddress'), false, '排盤 API 不得保存連線位址');
assert.match(route, /return reply\(\{ data: result \}, 200, rateLimitHeaders\);/, '回傳格式必須維持 data 包住命盤結果');
assert.match(route, /calculateDualChart\(input\)/, '仍呼叫既有排盤函式');
assert.equal(/console\.(log|info|warn|error)\([^)]*(birthDate|birthTime|gender|x-forwarded-for)/.test(route), false, '錯誤紀錄不得寫出生辰、性別或連線位址');

assert.equal(logger.includes('auditLogs.set'), false, '日誌模組不得再把個資寫進記憶體');
assert.equal(logger.includes('birthDate'), false, '日誌模組不得再保存出生日期');
assert.equal(logger.includes('ipAddress'), false, '日誌模組不得再保存連線位址');
assert.match(logger, /export function recordDualChartAudit\(\): void \{\s*\/\/ 即時排盤只回傳結果，不寫入任何個人資料。\s*\}/);
assert.match(logger, /export function getAllAuditLogs\(\): AdminAuditEntry\[] \{\s*return \[];\s*\}/);

assert.match(auth, /createHash\('sha256'\)\.update\(getClientIP\(request\)\)\.digest\('hex'\)/, '次數限制只留匿名代號，不留原始連線位址');

console.log('PASS: /api/dual-chart 不把生辰、性別與連線位址寫入紀錄');
