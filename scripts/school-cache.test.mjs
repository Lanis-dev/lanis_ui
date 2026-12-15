import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'vite';
import { loadSchools } from './school-cache.mjs';
import { rendererFingerprint } from './school-renderer-fingerprint.mjs';

test('school name and ID routes load the same profile and advertise working image URLs', async () => {
  const vite = await createServer({
    mode: 'production', appType: 'custom',
    server: { middlewareMode: true, hmr: false, watch: null },
  });
  const originalFetch = globalThis.fetch;
  try {
    const { loadSchool, schoolSlugs } = await vite.ssrLoadModule('/src/components/schools/schoolData.ts');
    const { render } = await vite.ssrLoadModule('/src/entry-prerender.tsx');
    const apiBase = 'https://api.lanis.arg-server.de';
    const school = {
      school_id: '5201', name: 'Adolf-Reichwein-Gymnasium', city: 'Heusenstamm',
      assets: {
        logo: 'https://lanis-backend.joancode.dev/schools/5201/logo',
        campus: {
          lg: 'https://lanis-backend.joancode.dev/schools/5201/campus?size=lg',
          sm: 'https://unrelated.test/schools/5201/campus?size=sm',
          xs: 'https://lanis-backend.joancode.dev/schools/5502/campus?size=xs',
        },
      },
    };
    const schools = [school, { school_id: '10', name: 'Goetheschule', city: 'Kassel' },
      { school_id: '11', name: 'Goetheschule', city: 'Fulda' }];
    const slug = 'adolf-reichwein-gymnasium';
    assert.deepEqual([...schoolSlugs(schools)], [
      ['5201', slug], ['10', 'goetheschule-kassel'], ['11', 'goetheschule-fulda'],
    ]);
    const twins = [schools[1], { ...schools[1], school_id: '12345' }];
    assert.deepEqual([...schoolSlugs(twins).values()], ['goetheschule-kassel-1', 'goetheschule-kassel-2']);
    globalThis.fetch = async (url) => {
      if (url === `${apiBase}/schools`) return Response.json({ success: true, schools });
      assert.equal(url, `${apiBase}/schools/5201/data`);
      return Response.json({ success: true, school });
    };
    const signal = new AbortController().signal;
    const schoolPage = await loadSchool(slug, apiBase, signal, null);
    assert.deepEqual(await loadSchool('5201', apiBase, signal, null), schoolPage);
    assert.deepEqual(await loadSchool(`${slug}-heusenstamm`, apiBase, signal, null), schoolPage);
    assert.equal(schoolPage.school.assets.logo, `${apiBase}/schools/5201/logo`);
    assert.equal(schoolPage.school.assets.campus.lg, `${apiBase}/schools/5201/campus?size=lg`);
    assert.equal(schoolPage.school.assets.campus.sm, null);
    assert.equal(schoolPage.school.assets.campus.xs, null);

    const { body, head } = render(`/schule/${slug}`, { schoolPage });
    assert.ok(body.includes(schoolPage.school.assets.campus.lg));
    const faq = render('/').body.match(/<section aria-labelledby="landing-faq".*?<\/section>/s);
    assert.ok(faq && body.includes(faq[0]));
    assert.doesNotMatch(body, /Wie melde ich mich bei Lanis an|Schule in Hessen finden/);
    assert.ok(head.includes(`href="https://lanis.arg-server.de/schule/${slug}"`));
  } finally {
    globalThis.fetch = originalFetch;
    await vite.close();
  }
});

test('school data survives 29 days, refreshes at 30 days and survives a refresh outage', async () => {
  const cacheDir = await mkdtemp(join(tmpdir(), 'school-cache-'));
  const originalFetch = globalThis.fetch;
  const apiBase = 'https://example.test';
  const school = { school_id: '1', name: 'School', city: 'City' };
  const options = { cacheDir, apiBase,
    parseDirectory: value => { assert(Array.isArray(value.schools)); return value.schools; },
    parseProfile: value => { assert(value); return value; },
    directoryProfile: value => value };
  const DAY = 86400000;
  async function seed(days, format = 2) {
    const timestamp = Date.now() - days * DAY;
    await writeFile(join(cacheDir, 'data.json'), JSON.stringify({ version: 1, apiBase,
      directoryFetchedAt: timestamp, schools: [school],
      profiles: { 1: { school, fetchedAt: timestamp, changedAt: timestamp, source: 'profile', format } } }));
  }
  try {
    let requests = [];
    globalThis.fetch = async url => {
      requests.push(url);
      return { ok: true, json: async () => url.endsWith('/schools')
        ? { success: true, schools: [school] } : { success: true, school } };
    };
    await seed(29);
    await loadSchools(options);
    assert.deepEqual(requests, [`${apiBase}/schools`]);
    requests = [];
    await seed(1, 1);
    await loadSchools(options);
    assert.deepEqual(requests, [`${apiBase}/schools`, `${apiBase}/schools/1/data`]);
    requests = [];
    await seed(30);
    await loadSchools(options);
    assert.deepEqual(requests, [`${apiBase}/schools`, `${apiBase}/schools/1/data`]);
    await seed(31);
    globalThis.fetch = async () => { throw new Error('offline'); };
    const result = await loadSchools(options);
    assert.deepEqual(result.entries[0].school, school);
    const saved = JSON.parse(await readFile(join(cacheDir, 'data.json'), 'utf8'));
    assert.equal(saved.profiles[1].source, 'profile');
  } finally {
    globalThis.fetch = originalFetch;
    await rm(cacheDir, { recursive: true, force: true });
  }
});

test('school markup ignores unrelated modules and invalidates for shared school content', async () => {
  const root = process.cwd();
  const fingerprint = () => rendererFingerprint(root, 'https://example.test');
  const unrelated = join(root, 'src/__school_cache_unrelated_test.ts');
  const shared = join(root, 'src/components/landing/LandingImage.tsx');
  const original = await readFile(shared, 'utf8');
  try {
    const before = await fingerprint();
    await writeFile(unrelated, 'export const unrelated = true;');
    assert.equal(await fingerprint(), before);
    await writeFile(shared, original + '\n// School cache dependency regression check.\n');
    assert.notEqual(await fingerprint(), before);
  } finally {
    await writeFile(shared, original);
    await rm(unrelated, { force: true });
  }
});
