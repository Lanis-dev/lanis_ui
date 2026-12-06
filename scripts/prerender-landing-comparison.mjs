import { access, readFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import sharp from 'sharp';
import { preview } from 'vite';

const root = fileURLToPath(new URL('../', import.meta.url));
const landing = join(root, 'dist', 'landing');
const fontAwesome = join(root, 'node_modules', '@fortawesome', 'fontawesome-free');
const width = 1680;
const height = 1050;
const bannerHeight = 41;
const output = (name) => join(landing, `comparison-${name}.webp`);

async function writeImage(source, name) {
  await sharp(source).resize(1280, 800).webp({ quality: 84, effort: 6 }).toFile(output(name));
}

async function browserExecutable() {
  const configured = process.env.CHROMIUM_PATH || process.env.CHROME_PATH;
  if (configured) return configured;
  for (const candidate of ['/usr/bin/chromium', '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']) {
    try { await access(candidate); return candidate; } catch { /* Try the next installation. */ }
  }
}

async function renderComparison() {
  await writeImage(join(landing, 'sph-dashboard.png'), 'schulportal');
  const executablePath = await browserExecutable();
  if (!executablePath) {
    if (process.env.CI === 'true') throw new Error('Chromium is required to prerender the landing comparison.');
    console.warn('Chromium unavailable. Using the existing Lanis screenshot for this local build. Set CHROMIUM_PATH to render fresh previews.');
    for (const name of ['lanis', 'lanis-dark']) await writeImage(join(landing, 'lanis-dashboard.png'), name);
    return;
  }

  const server = await preview({
    root, configFile: false, preview: { host: '127.0.0.1', port: 0 },
  });
  const origin = `http://127.0.0.1:${server.httpServer.address().port}`;
  try {
    const browser = await puppeteer.launch({ executablePath, args: ['--no-sandbox'] });
    try {
      for (const scheme of ['light', 'dark']) {
        const page = await browser.newPage();
        await page.setViewport({ width, height: height + bannerHeight });
        await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: scheme }]);
        await page.setBypassServiceWorker(true);
        await page.setRequestInterception(true);
        page.on('request', async (request) => {
          const url = new URL(request.url());
          if (url.origin === origin) {
            if (url.pathname !== '/_capture-dashboard') return request.continue();
            // The real embedded demo uses sample data. The frame includes its banner, which is cropped below.
            return request.respond({
              contentType: 'text/html',
              body: `<!doctype html><body style="margin:0;overflow:hidden"><iframe style="display:block;border:0;width:${width}px;height:${height + bannerHeight}px" src="/demo/dashboard?preview=1&amp;view=compare"></iframe>`,
            });
          }
          if (url.hostname === 'cdnjs.cloudflare.com') {
            const name = basename(url.pathname);
            const isCss = ['all.min.css', 'v4-shims.min.css'].includes(name);
            const isFont = /^fa-[\w-]+\.(?:woff2|ttf)$/.test(name);
            if (isCss || isFont) {
              return request.respond({
                contentType: isCss ? 'text/css' : 'application/octet-stream',
                headers: { 'access-control-allow-origin': '*' },
                body: await readFile(join(fontAwesome, isCss ? 'css' : 'webfonts', name)),
              });
            }
          }
          return request.abort();
        });
        await page.goto(`${origin}/_capture-dashboard`, { waitUntil: 'domcontentloaded' });
        const frame = await (await page.waitForSelector('iframe')).contentFrame();
        await frame.waitForSelector('[data-dashboard-module]');
        await frame.waitForFunction(
          (dark) => document.documentElement.classList.contains('dark') === dark
            && [...document.fonts].some(font => font.family.includes('Font Awesome') && font.status === 'loaded')
            && getComputedStyle(document.querySelector('.layout-main').firstElementChild).opacity === '1',
          {}, scheme === 'dark',
        );
        await frame.evaluate(() => document.fonts.ready);
        const screenshot = await page.screenshot({ clip: { x: 0, y: bannerHeight, width, height } });
        await writeImage(screenshot, scheme === 'dark' ? 'lanis-dark' : 'lanis');
        await page.close();
      }
    } finally { await browser.close(); }
  } finally { await server.close(); }
  console.log('Prerendered light and dark screenshots for the landing comparison.');
}

await renderComparison();
