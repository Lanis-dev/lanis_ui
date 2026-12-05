import type { Module, UserPreferences } from '../types';
import { coursesAPI, readAPI } from '../services/api';
import { normalizeSidebarOrder } from './sidebarNavigation';

export function moduleDestination(module: Module): string | undefined {
  const links = `${module.url} ${module.direct_url || ''}`.toLowerCase();
  const name = module.name.toLowerCase();
  const destinations = [
    ['nachrichten', 'messages'], ['meinunterricht', 'courses'], ['kalender', 'calendar'],
    ['videokonferenz', 'videokonferenz'], ['stundenplan', 'timetable'], ['lerngruppen', 'study-groups'],
    ['oberstufenwahl', 'wahlen'], ['dateispeicher', 'dateispeicher'], ['dateiverteilung', 'dateiverteilung'],
  ];
  for (const [app, route] of destinations) {
    if (links.includes(`/${app}.php`) || name.includes(app) || (route === 'wahlen' && name.includes('wahlen'))) return route;
  }
  if (links.includes('dsb') || name.includes('dsb')) return 'dsb';
  if (links.includes('/vertretungsplan.php') || name.includes('vertretungsplan')) return 'vertretungsplan';
}

export function modulePreloadOrder(modules: Module[], preferences: UserPreferences): string[] {
  const visible = modules.filter(module => !preferences.dashboard.hidden_modules.includes(module.name));
  const ordered = preferences.dashboard.module_order.flatMap(name => visible.filter(module => module.name === name));
  const available = new Set(modules.map(moduleDestination).filter(Boolean));
  return [...new Set([
    ...ordered.map(moduleDestination),
    ...normalizeSidebarOrder(preferences.sidebar.order)
      .filter(id => !preferences.sidebar.hidden_items.includes(id) && available.has(id)),
    ...visible.map(moduleDestination),
  ].filter((id): id is string => Boolean(id)))];
}

function canPrefetchOnConnection(): boolean {
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  return navigator.onLine && !connection?.saveData
    && connection?.effectiveType !== 'slow-2g' && connection?.effectiveType !== '2g';
}

export async function prefetchModule(id: string, token: string, preferences: UserPreferences, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted || !canPrefetchOnConnection()) return;
  const requests: Record<string, [string, Record<string, unknown>?][]> = {
    messages: [['/nachrichten/headers', { get_type: 'All', last: 0 }]],
    courses: [['/meinunterricht']],
    calendar: [['/kalender'], ['/kalender/events', { year: 0, start: 'year', category: '', search: '' }]],
    timetable: [['/stundenplan/view', { view_mode: preferences.timetable.view_mode, plan_mode: 'personal', show_substitutions: preferences.timetable.show_substitutions }]],
    'study-groups': [['/lerngruppen']],
    dateispeicher: [['/dateispeicher', { folder_id: 0 }]],
    dateiverteilung: [['/dateiverteilung']],
    vertretungsplan: [['/vertretungsplan']],
    videokonferenz: [['/videokonferenz']],
    dsb: [['/dsb/school-plan']],
    wahlen: [['/wahlen']],
  };
  for (const [url, params] of requests[id] || []) {
    if (signal?.aborted) return;
    try {
      await readAPI(url, { headers: { 'X-Session-Token': token }, params }, true);
    } catch {
      // Speculation is optional. Navigation retries failures normally.
      return;
    }
  }
}

/** Two workers prevent one slow module from blocking the entire warm-up. */
export async function preloadModules(
  ids: string[], token: string, preferences: UserPreferences, signal: AbortSignal,
): Promise<void> {
  const pending = [...new Set(ids)];
  let index = 0;
  const worker = async () => {
    while (!signal.aborted && index < pending.length) {
      const id = pending[index++];
      await prefetchModule(id, token, preferences, signal);
    }
  };
  await Promise.all([worker(), worker()]);
}

const activeCoursePreloads = new Set<Promise<void>>();

export async function preloadCourseDetails(courseIds: string[], token: string, signal: AbortSignal): Promise<void> {
  const pending = [...new Set(courseIds.filter(Boolean))];
  let index = 0;
  const worker = async () => {
    while (!signal.aborted && index < pending.length && canPrefetchOnConnection()) {
      if (activeCoursePreloads.size >= 2) {
        await Promise.race(activeCoursePreloads);
        continue;
      }

      // Keep requests in flight after navigation so the detail page can reuse them.
      const request = coursesAPI.getCourseDetails(token, pending[index++], undefined, true)
        .then(() => {}, () => {
          // Opening the course will retry any failed preload.
        })
        .finally(() => { activeCoursePreloads.delete(request); });
      activeCoursePreloads.add(request);
      await request;
    }
  };
  await Promise.all([worker(), worker()]);
}
