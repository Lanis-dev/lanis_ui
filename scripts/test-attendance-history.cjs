// Run against the local Vite demo with BROWSER_EXECUTABLE set to Chromium.
const assert = require('node:assert/strict');
const puppeteer = require('puppeteer-core');

(async () => {
  const browser = await puppeteer.launch({
    executablePath: process.env.BROWSER_EXECUTABLE, args: ['--no-sandbox'],
  });
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1366, height: 900 });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const origin = process.env.CACHE_TEST_ORIGIN || 'http://localhost:5187';
    await page.goto(origin + '/demo/dashboard', { waitUntil: 'networkidle0' });
    const rates = await page.evaluate(async () => {
      const { attendanceRate } = await import('/src/components/courses/AttendanceRate.tsx');
      const { coursesAPI } = await import('/src/services/api.ts');
      const original = coursesAPI.getAttendanceHistory;
      coursesAPI.getAttendanceHistory = async (...args) => {
        await new Promise(resolve => { window.releaseHistory = resolve; });
        coursesAPI.getAttendanceHistory = original;
        return original(...args);
      };
      history.pushState({}, '', '/demo/courses/attendance');
      dispatchEvent(new PopStateEvent('popstate'));
      return [
        attendanceRate({ anwesend: 7, 'ohne sportsachen anwesend': 1, beurlaubt: 2, verspätet: 1 }).percent,
        attendanceRate({ anwesend: 2, unknown: 1 }),
        attendanceRate({ verspätet: 2 }),
      ];
    });
    assert.deepEqual(rates, [80, null, null]);
    await page.waitForFunction(() => window.releaseHistory && document.body.innerText.includes('86 %'));
    assert.equal(await page.$('details'), null);
    await page.evaluate(() => window.releaseHistory());
    const text = () => page.evaluate(() => document.body.innerText);
    const count = () => page.$$eval('details', nodes => nodes.length);
    await page.waitForSelector('summary');
    assert.equal(await count(), 5);
    assert.doesNotMatch(await text(), /Unterrichtsstunden anwesend/);
    assert.match(await text(), /86 %/);
    await page.click('[role=radio]:last-child');
    assert.match(await text(), /81,8 %/);
    assert.match(await text(), /111 \/ 129/);
    assert.doesNotMatch(await text(), /von 6 Kursen/);
    await page.evaluate(() => Array.from(document.querySelectorAll('button'))
      .find(el => el.innerText.startsWith('Unentschuldigt')).click());
    await page.waitForSelector('summary');
    assert.equal(await count(), 1);
    assert.match(await text(), /Mathematik/);
    await page.click('[role=radio]:last-child');
    await page.click('[role=radio]:first-child');
    await page.waitForSelector('summary');
    assert.equal(await count(), 5);
    assert.match(await text(), /3 Tage/);
    await page.click('details:nth-child(2) summary');
    assert.match(await text(), /Informatik/);
    await page.click('section aside button[aria-pressed=false]:enabled');
    assert.equal(await count(), 1);
    await page.click('section aside button[aria-pressed=true]');
    assert.equal(await count(), 5);
    for (const width of [320, 390, 768, 1366]) {
      await page.setViewport({ width, height: 900 });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    }
    await page.click('[aria-label="Zeitraum"]');
    await page.waitForSelector('[role=option]', {visible:true});
    await page.click('[role=option]:last-child');
    await page.waitForSelector('input[type=date]', {timeout: 3000});
    await page.$eval('input[type=date]', el => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, '2099-01-01');
      el.dispatchEvent(new Event('input',{bubbles:true}));
    });
    await page.waitForFunction(() => document.body.innerText.includes('Keine passenden Fehlzeiten'), {timeout: 3000});
    const navigate = path => page.evaluate(route => {
      history.pushState({}, '', '/demo/' + route);
      dispatchEvent(new PopStateEvent('popstate'));
    }, path);
    await navigate('settings/appearance');
    const oled = '[aria-label="Design"] button:last-child';
    await page.waitForSelector(oled, {timeout: 4000});
    await page.click(oled);
    await page.waitForSelector('html.oled', {timeout: 4000});
    await navigate('courses/attendance');
    await page.waitForSelector('summary');
    await page.click('[role=radio]:last-child');
    await page.waitForSelector('article button');
    await page.click('article button');
    await page.waitForSelector('summary');
    assert.match(await text(), /Deutsch 9c/);
    assert.doesNotMatch(await text(), /Mathematik 9c/);
    assert.ok(await page.evaluate(() => document.documentElement.classList.contains('oled')));
    assert.deepEqual(errors, []);
    console.log('Attendance history checks passed');
  } finally { await browser.close(); }
})();
