'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

function loadPlaywright() {
  const tries = [
    'playwright',
    '/workspace/accept-boss-v4/node_modules/playwright',
    'C:\\Users\\DRAGON\\pw-runtime\\node_modules\\playwright',
  ];
  let last;
  for (const id of tries) {
    try { return require(id); } catch (e) { last = e; }
  }
  throw last;
}

function resolveChrome() {
  if (process.env.CHROME && fs.existsSync(process.env.CHROME)) return process.env.CHROME;
  const candidates = [
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return undefined;
}

function resolveOut(linuxDefault) {
  if (process.env.OUT) {
    fs.mkdirSync(process.env.OUT, { recursive: true });
    return process.env.OUT;
  }
  if (process.platform !== 'win32') {
    fs.mkdirSync(linuxDefault, { recursive: true });
    return linuxDefault;
  }
  const leaf = String(linuxDefault).replace(/^\/dev\/shm\/?/, '').replace(/[\\/]+/g, path.sep);
  const dir = path.join(os.tmpdir(), leaf || 'gem-shots');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function portOpenSync(port) {
  const script = `
    const net = require('net');
    const s = net.connect({ host: '127.0.0.1', port: ${Number(port)} });
    s.setTimeout(700);
    s.on('connect', () => { s.destroy(); process.exit(0); });
    s.on('timeout', () => { s.destroy(); process.exit(2); });
    s.on('error', () => process.exit(1));
  `;
  const r = spawnSync(process.execPath, ['-e', script], { timeout: 2500 });
  return r.status === 0;
}

function resolveBase() {
  if (process.env.BASE) return process.env.BASE;
  if (portOpenSync(3145)) return 'http://127.0.0.1:3145';
  if (portOpenSync(8888)) return 'http://127.0.0.1:8888';
  return 'http://127.0.0.1:3145';
}

module.exports = { loadPlaywright, resolveChrome, resolveOut, resolveBase };