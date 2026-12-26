const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const expected = [
  {
    relation: ['delegate_permission/common.handle_all_urls'],
    target: {
      namespace: 'android_app',
      package_name: 'com.taiji0800.ziweibazi',
      sha256_cert_fingerprints: [
        'A7:6E:7C:59:78:15:98:F4:8F:BD:68:7D:AA:C2:68:6D:B4:D2:D8:52:62:AF:FC:51:E0:85:3F:7D:57:02:31:FC',
      ],
    },
  },
];

const file = path.join(root, 'public/.well-known/assetlinks.json');
assert.equal(fs.existsSync(file), true, '必須提供 /.well-known/assetlinks.json');
assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')), expected);

const middleware = fs.readFileSync(path.join(root, 'middleware.ts'), 'utf8');
const nextConfig = fs.readFileSync(path.join(root, 'next.config.mjs'), 'utf8');
assert.equal(middleware.includes('well-known'), false, '中介層不得攔截資產連結檔');
assert.equal(nextConfig.includes('well-known'), false, '網站設定不得改寫資產連結檔');
assert.equal(middleware.includes("path === '/'"), true, '專屬網址只改寫首頁，不改寫其他路徑');

console.log('PASS: assetlinks.json 內容正確，且不會被中介層或網站設定擋住');
