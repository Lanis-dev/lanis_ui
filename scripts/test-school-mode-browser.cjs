const assert = require('node:assert/strict');
const puppeteer = require('puppeteer-core');

(async () => {
  const { createServer } = await import('vite');
  const server = await createServer({ server: { host: '127.0.0.1', port: 0 } });
  await server.listen();
  let browser;
  try {
    browser = await puppeteer.launch({
      executablePath: process.env.CHROME_PATH || '/usr/bin/chromium',
      headless: true, args: ['--no-sandbox'],
    });
    for (const width of [320, 1440]) {
      const page = await browser.newPage();
      await page.setViewport({ width, height: 900, isMobile: width < 640 });
      await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/demo/settings/android?android-preview`, { waitUntil: "domcontentloaded", timeout: 120000 });
      const toggle = '[role="switch"][aria-label="Schulmodus"]';
      await page.waitForSelector(toggle, { timeout: 60000 });
      assert.equal(await page.$eval(toggle, el => el.ariaChecked), 'false');
      await page.click(toggle);
      await page.waitForSelector(toggle + '[aria-checked="true"]');
      const section = 'section:has(' + toggle + ')';
      await page.$$eval(section + ' summary', items => items.forEach(item => item.click()));
      await page.click(section + ' button[aria-pressed]');
      await page.waitForSelector(section + ' button[aria-pressed="false"]');
      assert.equal(await page.$eval(section, el => el.scrollWidth <= el.clientWidth), true);
      await page.close();
      console.log('School Mode preview passed at', width);
    }
  } finally {
    await browser?.close();
    await server.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
