const assert = require('node:assert/strict');
const puppeteer = require('puppeteer-core');

(async () => {
  const { createServer } = await import('vite');
  const server = await createServer({ server: { host: '127.0.0.1', port: 0 } });
  await server.listen();
  const base = `http://127.0.0.1:${server.httpServer.address().port}`;
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/chromium', headless: true, args: ['--no-sandbox'] });
  try {
    for (const width of [390, 1440]) {
      const page = await browser.newPage();
      await page.setViewport({ width, height: 900 });
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      const open = async path => {
        await page.goto(base + path);
        await page.waitForSelector('h1, [role=alert], button[aria-label="Zurück"]');
      };
      const expectPath = async path => {
        await page.waitForFunction(expected => location.pathname === expected, {}, path);
      };
      const follow = async path => {
        const selector = `a[href="${path}"]`;
        await page.waitForSelector(selector);
        await page.$eval(selector, link => link.click());
        await expectPath(path);
      };
      const back = async () => {
        await page.waitForSelector('button');
        await page.waitForFunction(() => [...document.querySelectorAll('button')].some(button => button.getAttribute('aria-label') === 'Zurück' || button.textContent.trim() === 'Zurück'));
        await page.evaluate(() => [...document.querySelectorAll('button')].find(button => button.getAttribute('aria-label') === 'Zurück' || button.textContent.trim() === 'Zurück').click());
      };
      // History returns to the actual source, including its query and fragment.
      await open('/demo/dashboard?source=back-test#origin');
      await follow('/demo/settings');
      await follow('/demo/settings/appearance');
      await back();
      await expectPath('/demo/settings');
      await page.goBack();
      await expectPath('/demo/dashboard');
      assert.equal(new URL(page.url()).search, '?source=back-test');
      assert.equal(new URL(page.url()).hash, '#origin');
      // A submission opened from a course returns to that course.
      await open('/demo/courses/b1');
      await page.waitForSelector('[aria-label="Abgaben"] button');
      await page.$eval('[aria-label="Abgaben"] button', button => button.click());
      await expectPath('/demo/courses/submissions/demo-s2');
      await back();
      await expectPath('/demo/courses/b1');
      // Inbox links, browser history and the draft editor share route state.
      const mobile = width < 1024;
      const paneBack = 'main button[aria-label="Zurück"]';
      const discard = 'main button[aria-label="Entwurf verwerfen"]';
      const messageBack = async () => {
        await page.waitForSelector(paneBack, mobile ? { visible: true } : { hidden: true });
        if (mobile) await page.click(paneBack);
        else await page.goBack();
      };
      const expectConversationAtBottom = async () => {
        await page.waitForFunction(() => {
          const history = document.querySelector('main article')?.closest('.overflow-y-auto');
          if (!history) return false;
          const bottom = history.scrollHeight - history.clientHeight;
          return bottom > 0 && Math.abs(bottom - history.scrollTop) <= 1;
        });
      };
      await open('/demo/messages');
      await page.addStyleTag({ content: 'main article { min-height: 550px; }' });
      await follow('/demo/messages/uq-1');
      await expectConversationAtBottom();
      await page.$eval('main article', article => { article.closest('.overflow-y-auto').scrollTop = 0; });
      await page.goBack();
      await expectPath('/demo/messages');
      await page.goForward();
      await expectPath('/demo/messages/uq-1');
      await expectConversationAtBottom();
      await messageBack();
      await expectPath('/demo/messages');
      await follow('/demo/messages/draft');
      await page.waitForSelector('#message-subject', { visible: true });
      assert.equal(await page.$(paneBack), null);
      await page.type('#message-subject', 'Testentwurf');
      await page.goBack();
      await expectPath('/demo/messages');
      await page.goForward();
      await expectPath('/demo/messages/draft');
      await page.waitForSelector('#message-subject', { visible: true });
      assert.equal(await page.$eval('#message-subject', field => field.value), 'Testentwurf');
      await page.waitForSelector(discard, { visible: true });
      await page.click(discard);
      await expectPath('/demo/messages');
      await page.goForward();
      await page.waitForSelector('#message-subject', { visible: true });
      assert.equal(await page.$eval('#message-subject', field => field.value), '');
      await open('/demo/messages?conversation=uq-2');
      await expectPath('/demo/messages/uq-2');
      await page.waitForSelector('article');
      if (mobile) await page.click(paneBack);
      else await follow('/demo/messages');
      await expectPath('/demo/messages');
      await open('/demo/messages?compose=1&recipient=r1&recipientName=Clara+Neumann');
      await expectPath('/demo/messages/draft');
      await page.waitForSelector('button[aria-label="Clara Neumann entfernen"]');
      await page.click(discard);
      await expectPath('/demo/messages');
      // Direct entry uses the demo-aware fallback, with replace to avoid loops.
      for (const [path, fallback] of [
        ['/demo/settings/appearance', '/demo/settings'],
        ['/demo/courses/attendance', '/demo/courses'],
        ['/demo/courses/submissions', '/demo/courses'],
        ['/demo/courses/submissions/missing', '/demo/courses/submissions'],
        ['/demo/courses/missing', '/demo/courses'],
      ]) {
        await open(path);
        await back();
        await expectPath(fallback);
        assert.equal(await page.evaluate(() => history.state.idx), 0);
      }
      // Legal pages return to the referring legal page rather than always home.
      await open('/terms-of-service');
      await follow('/privacy-policy');
      await page.reload();
      await back();
      await expectPath('/terms-of-service');
      await open('/impressum');
      await back();
      await expectPath('/');
      assert.deepEqual(errors, []);
      await page.close();
      console.log(`Back navigation passed at ${width}px`);
    }
  } finally {
    await browser.close();
    await server.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
