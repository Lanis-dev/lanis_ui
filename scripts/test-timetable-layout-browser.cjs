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
      headless: true,
      args: ['--no-sandbox'],
    });
    for (const width of [320, 393, 1440]) {
      const mobile = width < 640;
      const page = await browser.newPage();
      await page.setViewport({ width, height: 900, isMobile: mobile, hasTouch: mobile });
      await page.emulateTimezone('Europe/Berlin');
      await page.evaluateOnNewDocument(() => {
        const RealDate = Date;
        const monday = RealDate.parse('2026-11-30T08:17:00+01:00');
        window.Date = class extends RealDate {
          constructor(...args) { super(...(args.length ? args : [monday])); }
          static now() { return monday; }
        };
        // Give Tuesday a week badge so its screen-reader label starts offscreen.
        localStorage.setItem('lanis_demo_custom_lessons', JSON.stringify([
          { date: '2026-12-01', period: 3, subject: 'Test lesson', week_type: 'A' },
        ]));
      });
      await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/demo/timetable?android-preview`, {
        waitUntil: 'domcontentloaded',
      });
      await page.waitForSelector('section .week-tag .sr-only');
      const dimensions = await page.evaluate(() => {
        const viewport = document.querySelector('[data-overlayscrollbars-viewport]');
        const heading = document.querySelector('h1');
        const day = document.querySelector('section .week-tag').closest('section');
        const days = day.parentElement;
        viewport.scrollLeft = viewport.scrollWidth;
        const headingLeft = heading.getBoundingClientRect().left;
        days.scrollLeft = days.scrollWidth;
        return {
          pageOverflow: viewport.scrollWidth - viewport.clientWidth,
          headingLeft,
          dayScroll: days.scrollLeft,
          headingLeftAfterDayScroll: heading.getBoundingClientRect().left,
        };
      });
      assert.equal(dimensions.pageOverflow, 0, `Timetable page overflows at ${width}px`);
      assert.ok(dimensions.headingLeft >= 0, `Timetable heading is clipped at ${width}px`);
      assert.equal(dimensions.dayScroll > 0, mobile, `Unexpected day scrolling at ${width}px`);
      assert.equal(dimensions.headingLeftAfterDayScroll, dimensions.headingLeft);
      await page.close();
      console.log(`Timetable layout passed at ${width}px`);
    }
  } finally {
    await browser?.close();
    await server.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
