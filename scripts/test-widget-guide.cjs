const assert = require('node:assert/strict');
const fs = require('node:fs');
const puppeteer = require('puppeteer-core');
const esbuild = require('esbuild');

(async () => {
  const bundle = await esbuild.build({
    stdin: { resolveDir: process.cwd(), loader: 'tsx', contents: `
      import React from 'react';
      import { createRoot } from 'react-dom/client';
      import WidgetGuide, { WidgetFeedback } from './src/components/android/WidgetGuide';
      const root = createRoot(document.querySelector('main'));
      window.renderGuide = welcome => root.render(
        <WidgetFeedback.Provider value={() => window.feedback = true}>
          <WidgetGuide key={String(welcome)} welcome={welcome} />
        </WidgetFeedback.Provider>
      );
      window.renderGuide(true);` },
    bundle: true, write: false, format: 'iife', jsx: 'automatic',
    plugins: [{ name: 'fixtures', setup(build) {
      build.onLoad({filter: /platform\/native.ts$/}, () => ({
        contents: 'export const LanisNative={pinWidget:async ({kind})=>{window.pins.push(kind);return {requested:kind==="today"}}}'
      }));
      build.onLoad({filter: /analytics\/client.ts$/}, () => ({
        contents: 'export const capture=event=>window.events.push(event)'
      }));
    } }],
  });
  const { css } = await require('postcss')([require('tailwindcss')])
    .process(fs.readFileSync('src/index.css', 'utf8'), { from: 'src/index.css' });
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/chromium', args: ['--no-sandbox'] });
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 390, height: 640 });
    await page.setRequestInterception(true);
    page.on('request', request => request.respond({ contentType: 'text/html', body: '<!doctype html><meta charset="utf-8"><main class="p-4"></main>' }));
    await page.goto('https://fixture.invalid');
    await page.addStyleTag({ content: css });
    await page.evaluate(() => { window.pins = []; window.events = []; });
    await page.addScriptTag({ content: bundle.outputFiles[0].text });
    await page.waitForSelector('button.btn');
    await page.click('button.btn');
    await page.waitForSelector('[aria-label="Stundenplan hinzufügen"]');
    await page.screenshot({path: '/tmp/lanis-widget-choice.png'});
    await page.click('[aria-label="Stundenplan hinzufügen"]');
    await page.waitForFunction(() => document.querySelector('[role=status]').textContent.includes('Bestätige'));
    await page.click('[aria-label="Änderungen hinzufügen"]');
    await page.waitForFunction(() => document.querySelector('[role=status]').textContent.includes('gedrückt'));
    assert.deepEqual(await page.evaluate(() => window.pins), ['today', 'changes']);
    await page.evaluate(() => document.documentElement.classList.add('dark'));
    await page.screenshot({path: '/tmp/lanis-widget-fallback.png'});
    await page.evaluate(() => [...document.querySelectorAll('button')].find(button => button.textContent === 'Feedback geben').click());
    assert.equal(await page.evaluate(() => window.feedback), true);
    await page.click('[aria-label="Widget-Tipp ausblenden"]');
    await page.waitForSelector('section', {hidden: true});
    await page.evaluate(() => window.renderGuide(false));
    await page.waitForSelector('[aria-label="Stundenplan hinzufügen"]');
    await page.evaluate(() => window.renderGuide(true));
    await page.waitForSelector('section', {hidden: true});
    assert.deepEqual(await page.evaluate(() => window.events), ['android_dashboard_ready', 'android_dashboard_ready']);
    console.log('Widget selection, pin requests, manual fallback, feedback and persistent dismissal passed.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
