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
    const target = url + '?openExternalBrowser=1&installShield=open';
    for (const [device, guide, app, standalone] of [
      ['iPhone 13', 'line', 'Line/14.0', 'navigator'], ['Pixel 7', 'line', 'Line/14.0', 'display'],
      ['iPhone 13', 'ios', null, 'navigator'], ['Pixel 7', 'android', null, 'display'],
      ['iPad Mini', null, null, 'navigator'], ['Desktop Chrome', null, null, 'display'],
      ['iPhone 13', 'ios'], ['Pixel 7', 'android'],
      ['iPhone 13', 'line', 'Line/14.0'], ['Pixel 7', 'line', 'Line/14.0'],
      ['iPhone 13', 'ios', 'Instagram'], ['Pixel 7', 'android', 'FB_IAB'],
      ['iPhone 13', 'ios', 'external'], ['Pixel 7', 'android', 'external'],
      ['iPad Mini', null], ['Desktop Chrome', null],
    ]) {
      const options = { ...devices[device] };
      if (app && app !== 'external') {
        options.viewport = { width: 320, height: 568 };
        options.userAgent += ' ' + app;
      }
      const page = await browser.newPage(options);
      if (standalone) await page.addInitScript(kind => {
        if (kind === 'navigator') Object.defineProperty(navigator, 'standalone', { value: true });
        else {
          const media = window.matchMedia.bind(window);
          window.matchMedia = q => media(q === '(display-mode: standalone)' ? 'all' : q);
        }
      }, standalone);
      const state = standalone && guide !== 'line' ? 'standalone' : 'ready';
      await page.route('**/*', route => {
        const req = route.request();
        if ([url, target].includes(req.url())) return route.fulfill({ contentType: 'text/html', body: html });
        return ['stylesheet', 'font', 'image'].includes(req.resourceType()) ? route.continue() : route.abort();
      });
      const mount = async () => {
        await page.waitForLoadState('load');
        for (const file of bundle) {
          if (file.path.endsWith('.css')) await page.addStyleTag({ content: file.text });
          else await page.addScriptTag({ content: file.text });
        }
        await page.waitForSelector('[data-install-state=' + state + ']', { timeout: 4000 });
      };
      await page.goto(app === 'external' ? target : url, { waitUntil: 'domcontentloaded' });
      await mount();
      assert.equal(page.url(), url);
      if (app === 'external' && guide === 'ios') assert.equal(await page.locator('[data-install-guide=ios]').count(), 1);
      const button = page.locator('[data-install-button]');
      if (standalone && !guide) {
        assert.equal(await button.count(), 0);
        assert.match(await page.locator('[data-install-shortcut]').innerText(), /已從桌面捷徑開啟/);
        await page.close();
        continue;
      }
      await page.evaluate(() => document.fonts.ready);
      const box = await button.boundingBox();
      const share = await page.locator('[data-share=forward]').boundingBox();
      assert.equal(box.y < share.y, Boolean(guide));
      if (guide) {
        assert(box.y >= 0 && box.y + box.height <= page.viewportSize().height);
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        assert.equal(await button.innerText(), state === 'standalone' ? '找不到桌面圖示？' : '安裝到桌面');
        if (guide === 'line') {
          if (standalone) await page.evaluate(() => window.dispatchEvent(new Event('appinstalled')));
          await Promise.all([page.waitForURL(target, { timeout: 4000 }), button.tap()]);
          await mount();
          assert.match(await page.locator('[data-install-guide=line]').innerText(), /預設瀏覽器/);
        } else {
          await button.tap();
        }
        await button.tap();
        await page.waitForSelector('[data-install-guide=' + guide + ']', { timeout: 2000 });
        assert.equal(await page.locator('[data-install-close]').count(), 0);
        if (app === 'Instagram' || app === 'FB_IAB') assert.match(await page.locator('[data-install-guide]').innerText(), /外部瀏覽器/);
        assert(await page.locator('[data-install-guide]').evaluate(e => e.clientHeight < 66));
      }
      console.log(device, guide, app, standalone, Math.round(box.y), Math.round(box.height));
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
