const assert = require('node:assert/strict');
const { buildSync } = require('esbuild');
const { chromium, devices } = require('playwright-core');

// Use a script-free copy of the deployed shell. Only the local install component runs.
(async () => {
  const bundle = buildSync({
    stdin: { resolveDir: process.cwd(), contents: `
      import {createRoot} from 'react-dom/client';
      import Install from './components/InstallDesktopShortcut';
      const old = document.querySelector('[data-install-shortcut]');
      document.body.replaceChildren(old.closest('main').parentElement);
      const host = document.createElement('div');
      host.style.display = 'contents';
      old.replaceWith(host);
      createRoot(host).render(<Install />);
    `, loader: 'tsx' },
    bundle: true, write: false, jsx: 'automatic', outfile: 'install.js',
    define: { 'process.env.NODE_ENV': '"production"' },
  }).outputFiles;
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const url = 'https://heaven-earth-humanity-pair.vercel.app/ziwei-bazi-shensha';
    const request = (await browser.newContext()).request;
    const html = (await (await request.get(url)).text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
    for (const [device, guide, width] of [
      ['iPhone 13', 'ios'], ['Pixel 7', 'android'], ['iPhone 13', 'line', 320],
      ['iPad Mini', null], ['Desktop Chrome', null],
    ]) {
      const options = { ...devices[device] };
      if (width) {
        options.viewport = { width, height: 568 };
        options.userAgent += ' Line/14.0';
      }
      const page = await browser.newPage(options);
      await page.route('**/*', route => {
        const req = route.request();
        if (req.url() === url) return route.fulfill({ contentType: 'text/html', body: html });
        return ['stylesheet', 'font', 'image'].includes(req.resourceType()) ? route.continue() : route.abort();
      });
      await page.goto(url, { waitUntil: 'domcontentloaded' });
      for (const file of bundle) {
        if (file.path.endsWith('.css')) await page.addStyleTag({ content: file.text });
        else await page.addScriptTag({ content: file.text });
      }
      await page.waitForSelector('[data-install-state=ready]', { timeout: 4000 });
      const button = page.locator('[data-install-button]');
      await page.evaluate(() => document.fonts.ready);
      const box = await button.boundingBox();
      const share = await page.locator('[data-share=forward]').boundingBox();
      assert.equal(box.y < share.y, Boolean(guide));
      if (guide) {
        assert(box.y >= 0 && box.y + box.height <= page.viewportSize().height);
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        assert.equal(await button.innerText(), '安裝到桌面');
        await button.tap();
        await button.tap();
        await page.waitForSelector('[data-install-guide=' + guide + ']', { timeout: 2000 });
        assert.equal(await page.locator('[data-install-close]').count(), 0);
        assert(await page.locator('[data-install-guide]').evaluate(e => e.clientHeight < 66));
      }
      console.log(device, guide, Math.round(box.y), Math.round(box.height));
      if (guide === 'android') {
        for (const outcome of ['dismissed', 'error', 'accepted']) {
          await page.evaluate(outcome => {
            window.calls = 0;
            const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
              prompt: async () => { window.calls++; if (outcome === 'error') throw Error(); },
              userChoice: Promise.resolve({ outcome }),
            });
            if (window.dispatchEvent(event)) throw Error('prompt not captured');
          }, outcome);
          await button.tap();
          assert.equal(await page.evaluate(() => window.calls), 1);
          assert.equal(await page.locator('[data-install-state=installed]').count(), 0);
          await page.waitForSelector('[data-install-guide=android]', { timeout: 2000 });
          assert.equal((await page.locator('[data-install-guide]').innerText()).includes('已送出'), outcome === 'accepted');
        }
        await page.evaluate(() => window.dispatchEvent(new Event('appinstalled')));
        await page.waitForSelector('[data-install-state=installed]', { timeout: 2000 });
      }
      await page.close();
    }
  } finally { await browser.close(); }
})();
