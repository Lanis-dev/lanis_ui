const assert = require('node:assert/strict');
const fs = require('node:fs');
const puppeteer = require('puppeteer-core');
const esbuild = require('esbuild');

async function run() {
  const bundle = await esbuild.build({
    stdin: { loader: 'tsx', resolveDir: process.cwd(), contents: `
      import React from 'react';
      import { createRoot } from 'react-dom/client';
      import { HelmetProvider } from 'react-helmet-async';
      import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
      import { ThemeProvider } from './src/contexts/ThemeContext';
      import { PreferencesProvider, usePreferences } from './src/contexts/PreferencesContext';
      import Onboarding from './src/components/onboarding/Onboarding';
      function Done() {
        const { preferences } = usePreferences();
        const { pathname, search, hash } = useLocation();
        return <output>{JSON.stringify({ path: pathname + search + hash, preferences })}</output>;
      }
      createRoot(document.querySelector('main')).render(
        <HelmetProvider><ThemeProvider><PreferencesProvider sync={false}>
          <MemoryRouter initialEntries={[{ pathname: '/onboarding', state: { returnTo: new URLSearchParams(location.search).get('target'), messagesReturnTo: '/messages/42' } }]}>
            <Routes><Route path="/onboarding" element={<Onboarding />} /><Route path="*" element={<Done />} /></Routes>
          </MemoryRouter>
        </PreferencesProvider></ThemeProvider></HelmetProvider>
      );
    ` },
    define: { 'import.meta.env': '{}' }, bundle: true, write: false, jsx: 'automatic',
    plugins: [{ name: 'fixtures', setup(build) {
      const mock = (filter, contents) => build.onLoad({ filter }, () => ({ contents, loader: 'js' }));
      mock(/analytics\/client.ts$/, 'export const capture = () => {}, analyticsEnabled = () => false, analyticsEpoch = () => 0, analyticsSessionId = capture, captureSanitizedException = capture, storeDiagnostic = capture;');
      mock(/contexts\/AuthContext.tsx$/, "export const useAuth = () => ({token:'test', user:{username:'Mia'}});");
      mock(/services\/api.ts$/, `
        export const settingsAPI = {};
        export const notificationsAPI = {
          getConfig: async () => ({ success: true, configured: true, public_key: window.testKey }),
          getPreferences: async () => {
            if (location.search.includes('loading')) return new Promise(() => {});
            if (location.search.includes('offline')) {
              window.loadCount = (window.loadCount || 0) + 1;
              throw Error('offline');
            }
            return { success: true, preferences: {
              enabled: location.search.includes('subscribed'), messages_enabled: true, vertretungsplan_enabled: false,
            }};
          },
          registerSubscription: async () => ({ success: true }),
          updatePreferences: async (_, preferences) => {
            const { messages_enabled, vertretungsplan_enabled } = preferences;
            window.activation = { messages_enabled, vertretungsplan_enabled };
            return { success: true, preferences };
          },
        };
      `);
    } }],
  });
  const { css } = await require('postcss')([require('tailwindcss')]).process(fs.readFileSync('src/index.css'), { from: 'src/index.css' });
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/chromium', args: ['--no-sandbox'] });
  try {
    const page = await browser.newPage();
    page.on('pageerror', error => { throw error; });
    await page.setRequestInterception(true);
    page.on('request', request => {
      const path = new URL(request.url()).pathname;
      if (/^\/fonts\/[a-z0-9-]+\.(css|woff2)$/.test(path)) {
        return request.respond({ contentType: path.endsWith('.css') ? 'text/css' : 'font/woff2', body: fs.readFileSync('public' + path) });
      }
      if (/^\/favicon\/themes\/[a-z]+\/icon.svg$/.test(path)) {
        return request.respond({ contentType: 'image/svg+xml', body: fs.readFileSync('public' + path) });
      }
      return request.respond({ contentType: 'text/html', body: '<!doctype html><html lang="de"><head><link rel="stylesheet" href="/fonts/fonts.css"></head><body><main></main></body></html>' });
    });
    async function open(query = '', step = 'welcome') {
      await page.goto('https://fixture.invalid/?' + query);
      await page.evaluate(last_step => {
        localStorage.clear();
        // Exercise the real push hook against a local browser and API fixture.
        const key = new Uint8Array(65);
        key[0] = 4;
        window.testKey = btoa(String.fromCharCode(...key));
        const subscription = {
          options: { applicationServerKey: key.buffer },
          endpoint: 'https://fixture.invalid/push',
          toJSON() { return { endpoint: this.endpoint, keys: { auth: 'test', p256dh: 'test' } }; },
        };
        let current = location.search.includes('subscribed') ? subscription : null;
        const pushManager = {
          getSubscription: async () => current,
          subscribe: async () => (current = subscription),
        };
        Object.defineProperty(navigator, 'serviceWorker', { value: { getRegistration: async () => ({ active: true, pushManager }) } });
        Object.defineProperty(window, 'Notification', { configurable: true, value: {
          permission: current ? 'granted' : location.search.includes('blocked') ? 'denied' : 'default',
          async requestPermission() {
            window.prompted = true;
            return this.permission = location.search.includes('dismiss') ? 'default' : 'granted';
          },
        } });
        if (location.search.includes('unsupported')) delete window.Notification;
        localStorage.setItem('lanis_preferences:school:mia', JSON.stringify({
          preferences: {
            appearance: location.search.includes('custom') ? { theme_mode: 'dark', theme_color: '#ead1ba' } : undefined,
            onboarding: location.search.includes('replay')
              ? { version: 1, status: 'completed', last_step: 'complete' }
              : { status: 'in_progress', last_step } },
        }));
      }, step);
      await page.addStyleTag({ content: css });
      await page.addScriptTag({ content: bundle.outputFiles[0].text });
      await page.waitForSelector('h1');
    }
    const result = async () => {
      await page.waitForSelector('output');
      return page.$eval('output', node => JSON.parse(node.textContent));
    };
    const check = async step => {
      await page.waitForFunction(step => document.activeElement?.textContent?.startsWith('Schritt ' + step), {}, step);
      assert.equal(await page.evaluate(() => document.querySelector('main main').scrollWidth <= innerWidth), true);
      if (page.viewport().width === 414) {
        const { barTop, balance } = await page.evaluate(() => {
          const bars = document.querySelector('ol[aria-label="Fortschritt"]').getBoundingClientRect();
          const title = document.querySelector('h1').getBoundingClientRect();
          const card = document.querySelector('.card').getBoundingClientRect();
          const bottom = document.querySelector('main main').getBoundingClientRect().bottom - 16;
          return { barTop: bars.top, balance: (title.top - bars.bottom) - (bottom - card.bottom) };
        });
        assert.equal(barTop, 76, 'Progress stays below the header on every step');
        assert.ok(Math.abs(balance) < 2, 'Heading and card are centered below progress');
      }
      if (process.env.ONBOARDING_SCREENSHOTS) await page.screenshot({ path: '/tmp/onboarding-' + page.viewport().width + '-' + step + '.png', fullPage: true });
    };
    await page.setViewport({ width: 414, height: 852, deviceScaleFactor: 2 });
    await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'dark' }]);
    await open();
    await page.evaluate(() => document.fonts.ready);
    await check(1);
    assert.equal(await page.$eval('.btn-primary', node => node.innerText.trim()), 'Weiter');
    await page.click('.btn-primary');
    await check(2);
    await page.click('.btn-primary');
    await page.waitForSelector('[aria-pressed=true]');
    await check(3);
    await page.emulateMediaFeatures([]);
    await page.setViewport({ width: 320, height: 568, deviceScaleFactor: 1 });
    await open();
    const picker = '[aria-haspopup=dialog]';
    await page.click(picker);
    await page.waitForSelector('dialog[open]');
    await page.evaluate(() => window.dispatchEvent(new Event('lanis:back', { cancelable: true })));
    await page.waitForFunction(() => !document.querySelector('dialog'));
    await page.click(picker);
    await page.waitForSelector('dialog[open]');
    await page.focus('#onboarding-accent');
    await page.keyboard.down('Control');
    await page.keyboard.press('a');
    await page.keyboard.up('Control');
    await page.keyboard.type('12ab34');
    assert.equal(await page.$eval('#onboarding-accent', node => node.value), '#12ab34');
    await page.click('dialog [type=submit]');
    await page.waitForSelector('label:has([aria-label="Eigene Farbe"]:checked)');
    await page.waitForFunction(() => !document.querySelector('dialog'));
    await page.click('.btn-primary');
    await page.click('header button');
    assert.equal((await result()).preferences.appearance.theme_color, '#12ab34');
    for (const width of [320, 390, 768, 1280]) {
      await page.setViewport({ width, height: width === 320 ? 568 : 844 });
      await open();
      await check(1);
      assert.equal(await page.$$eval('input:checked', nodes => nodes.length), 2);
      await page.focus('[name=appearance]:checked');
      await page.keyboard.press('ArrowRight');
      await page.waitForSelector('html:not(.dark)');
      if (width === 390 || width === 768) await page.click('label:has([name=appearance]):last-child');
      await page.click('label:has([aria-label=Saphir])');
      await page.click('.btn-primary');
      await check(2);
      const firstDay = () => page.$eval('[name=layout] + span .settings-preview', node => node.textContent.slice(0, 2));
      assert.equal(await firstDay(), 'Mi');
      await page.click('label:has([name=range]):last-child');
      assert.equal(await firstDay(), 'Mo');
      await page.click('label:has([name=layout]):last-child');
      await page.click('.btn-primary');
      await check(3);
      if (width === 390) {
        assert.equal(await page.evaluate(() => window.dispatchEvent(new Event('lanis:back', { cancelable: true }))), false);
      } else {
        await page.click('.card .btn-ghost');
      }
      await check(2);
      assert.equal(await page.$$eval('label:last-child input:checked', nodes => nodes.length), 2);
      await page.click('.btn-primary');
      await page.click('[aria-pressed=true]');
      await page.click('.btn-primary');
      const { path, preferences } = await result();
      assert.equal(path, '/messages/42');
      assert.equal(preferences.appearance.theme_color, '#3b82f6');
      assert.equal(preferences.appearance.theme_mode, width === 390 || width === 768 ? 'oled' : 'light');
      assert.equal(preferences.timetable.view_mode, 'week');
      assert.equal(preferences.timetable.layout_mode, 'compact');
      assert.equal(preferences.onboarding.status, 'completed');
      assert.deepEqual(await page.evaluate(() => window.activation), { messages_enabled: false, vertretungsplan_enabled: true });
    }
    for (const scenario of ['unsupported', 'blocked', 'empty', 'decline', 'subscribed', 'offline', 'loading']) {
      await open(scenario, 'complete');
      if (scenario === 'empty') {
        await page.click('[aria-pressed=true]');
        await page.click('[aria-pressed=true]');
      }
      if (scenario === 'offline') {
        await page.click('.btn-secondary');
        await page.waitForFunction(() => window.loadCount === 2);
      }
      await page.click(scenario === 'decline' || scenario === 'loading' ? '.card .btn-ghost:nth-child(2)' : '.btn-primary');
      assert.equal((await result()).preferences.onboarding.status, 'completed');
      assert.equal(await page.evaluate(() => window.activation), undefined);
    }
    await open('dismiss', 'complete');
    await page.click('.btn-primary');
    await page.waitForSelector('[role=alert]');
    assert.equal(await page.evaluate(() => window.prompted), true);
    await page.click('.card .btn-ghost:nth-child(2)');
    assert.equal((await result()).preferences.onboarding.status, 'completed');
    assert.equal(await page.evaluate(() => window.activation), undefined);
    await open('subscribed', 'guide');
    await page.click('[aria-pressed=false]');
    await page.click('.btn-primary');
    await result();
    assert.deepEqual(await page.evaluate(() => window.activation), { messages_enabled: true, vertretungsplan_enabled: true });
    await open('custom');
    await page.waitForSelector('html.dark');
    assert.equal(await page.$eval('[name=accent]:checked', node => node.getAttribute('aria-label')), 'Eigene Farbe');
    await page.click('label:has([aria-label=Rubin])');
    await page.click('.btn-primary');
    await page.click('.card .btn-ghost');
    await page.click('label:has([aria-label="Eigene Farbe"])');
    await page.click('.btn-primary');
    await page.click('header button');
    assert.equal((await result()).preferences.appearance.theme_color, '#ead1ba');
    await open('', 'dashboard');
    await check(2);
    await page.click('header button');
    assert.equal((await result()).preferences.onboarding.status, 'skipped');
    await open('replay&target=/settings/help');
    assert.equal(await page.evaluate(() => window.dispatchEvent(new Event('lanis:back', { cancelable: true }))), true);
    await page.click('label:has([aria-label=Saphir])');
    await page.click('.btn-primary');
    await check(2);
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('lanis_preferences:school:mia')).preferences.onboarding.status), 'completed');
    await page.click('header button');
    const replay = await result();
    assert.equal(replay.path, '/settings/help');
    assert.equal(replay.preferences.onboarding.status, 'completed');
    assert.equal(replay.preferences.appearance.theme_color, '#3b82f6');
    for (const [target, expected] of [
      ['/courses/42?tab=homework#today', '/courses/42?tab=homework#today'],
      ['/timetable', '/timetable'],
      ['//outside.invalid/dashboard', '/dashboard'],
      ['/onboarding', '/dashboard'],
      ['/settings/agents?issuer=invalid', '/dashboard'],
    ]) {
      await open('unsupported&target=' + encodeURIComponent(target), 'complete');
      await page.click('.btn-primary');
      assert.equal((await result()).path, expected);
    }
    console.log('Onboarding browser checks passed');
  } finally {
    await browser.close();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
