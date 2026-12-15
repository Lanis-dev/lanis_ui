import { telemetryFetch } from '../../analytics/requestTelemetry';
export interface SchoolListItem { school_id: string; name: string; city: string }
export interface SchoolProfile extends SchoolListItem {
  palette: { primary: string | null };
  assets: { logo: string | null; campus: Record<'xs' | 'sm' | 'md' | 'lg', string | null> };
}
export interface SchoolPageData { school: SchoolProfile; slug: string | null }

export const schoolPath = (segment: string) => `/schule/${segment}`;
export const isSchoolId = (value: string) => /^[0-9]{1,10}$/.test(value);

export function parseDirectory(value: unknown): SchoolListItem[] {
  const payload = value as { success?: boolean; schools?: SchoolListItem[] };
  if (!payload?.success || !Array.isArray(payload.schools) || !payload.schools.length || payload.schools.length > 10000) {
    throw new Error('Invalid school directory');
  }
  const ids = new Set<string>();
  return payload.schools.map((school) => {
    if (!school || typeof school.school_id !== 'string' || !isSchoolId(school.school_id)
      || ids.has(school.school_id) || typeof school.name !== 'string' || !school.name.trim()
      || school.name.length > 500 || typeof school.city !== 'string' || school.city.length > 500) {
      throw new Error('Invalid school directory entry');
    }
    ids.add(school.school_id);
    return { school_id: school.school_id, name: school.name.trim(), city: school.city.trim() };
  }).sort((a, b) => a.name.localeCompare(b.name, 'de') || a.city.localeCompare(b.city, 'de') || a.school_id.localeCompare(b.school_id, 'en'));
}

export function parseProfile(value: unknown, id: string, apiBase: string): SchoolProfile {
  const school = value as SchoolProfile;
  if (!isSchoolId(id) || school?.school_id !== id || typeof school.name !== 'string'
    || !school.name.trim() || school.name.length > 500 || typeof school.city !== 'string' || school.city.length > 500) {
    throw new Error('Invalid school profile');
  }
  // Both production hostnames reach lanis_api. Load images from the configured API.
  const asset = (value: unknown, suffix: string) => {
    const path = `/schools/${id}/${suffix}`;
    const expected = `${apiBase}${path}`;
    return value === expected || value === `https://lanis-backend.joancode.dev${path}`
      ? expected : null;
  };
  const primary = school.palette?.primary;
  return {
    school_id: id, name: school.name.trim(), city: school.city.trim(),
    palette: { primary: typeof primary === 'string' && /^#[0-9a-f]{3}(?:[0-9a-f]{3})?$/i.test(primary) ? primary : null },
    assets: {
      logo: asset(school.assets?.logo, 'logo'),
      campus: {
        xs: asset(school.assets?.campus?.xs, 'campus?size=xs'),
        sm: asset(school.assets?.campus?.sm, 'campus?size=sm'),
        md: asset(school.assets?.campus?.md, 'campus?size=md'),
        lg: asset(school.assets?.campus?.lg, 'campus?size=lg'),
      },
    },
  };
}

export const directoryProfile = (school: SchoolListItem): SchoolProfile => ({
  ...school, palette: { primary: null },
  assets: { logo: null, campus: { xs: null, sm: null, md: null, lg: null } },
});

const slugify = (value: string) => value.toLowerCase()
  .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

const isSchoolSlug = (value: string) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) && !isSchoolId(value);

export function schoolSlugs(schools: SchoolListItem[]) {
  const slugs = new Map<string, string>();
  const used = new Set<string>();
  function assignUnique(candidateFor: (school: SchoolListItem) => string) {
    const groups = new Map<string, string[]>();
    for (const school of schools) {
      if (slugs.has(school.school_id)) continue;
      const candidate = candidateFor(school);
      if (isSchoolSlug(candidate) && !used.has(candidate)) {
        const ids = groups.get(candidate) ?? [];
        ids.push(school.school_id);
        groups.set(candidate, ids);
      }
    }
    for (const [candidate, ids] of groups) {
      if (ids.length !== 1) continue;
      slugs.set(ids[0], candidate);
      used.add(candidate);
    }
  }
  assignUnique((school) => slugify(school.name));
  assignUnique((school) => slugify(`${school.name} ${school.city}`));
  // Directory order breaks ties for schools with identical names and cities.
  for (const school of schools) {
    if (slugs.has(school.school_id)) continue;
    const base = slugify(`${school.name} ${school.city}`) || 'schule';
    let suffix = 1;
    let slug = `${base}-${suffix}`;
    while (used.has(slug)) slug = `${base}-${++suffix}`;
    slugs.set(school.school_id, slug);
    used.add(slug);
  }
  return slugs;
}

export async function fetchDirectory(apiBase: string, signal: AbortSignal) {
  const response = await telemetryFetch(`${apiBase}/schools`, '/schools', { signal, credentials: 'omit' });
  if (!response.ok) throw new Error('School directory unavailable');
  return parseDirectory(await response.json());
}

export async function loadSchool(value: string, apiBase: string, signal: AbortSignal, initial: SchoolPageData | null): Promise<SchoolPageData | null> {
  let id = initial?.school.school_id ?? value;
  let slug = initial?.slug ?? null;
  if (!slug) {
    const numeric = isSchoolId(value);
    const name = value.toLowerCase();
    if (!numeric && !isSchoolSlug(name)) return null;
    const directory = await fetchDirectory(apiBase, signal).catch((error) => {
      if (!numeric || signal.aborted) throw error;
      return [];
    });
    const slugs = schoolSlugs(directory);
    if (!numeric) {
      const canonical = directory.find((school) => slugs.get(school.school_id) === name);
      // Older name-and-city links stay valid when they identify a single school.
      const aliases = canonical ? [canonical] : directory.filter((school) =>
        slugify(`${school.name} ${school.city}`) === name);
      if (aliases.length !== 1) return null;
      id = aliases[0].school_id;
    }
    slug = slugs.get(id) ?? null;
  }
  const response = await telemetryFetch(`${apiBase}/schools/${id}/data`, '/schools/:id/data', { signal, credentials: 'omit' });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error('School profile unavailable');
  const payload = await response.json();
  if (!payload.success) throw new Error('School profile unavailable');
  return { school: parseProfile(payload.school, id, apiBase), slug };
}

export function readSchoolBootstrap(route: string, apiBase: string): SchoolPageData | null {
  if (typeof document === 'undefined') return null;
  try {
    const value = document.getElementById('school-page-data')?.textContent;
    if (!value) return null;
    const payload = JSON.parse(value);
    const school = payload.school ?? payload;
    const slug = typeof payload.slug === 'string' && isSchoolSlug(payload.slug) ? payload.slug : null;
    if (route !== school.school_id && route !== slug) return null;
    return { school: parseProfile(school, school.school_id, apiBase), slug };
  } catch { return null; }
}
