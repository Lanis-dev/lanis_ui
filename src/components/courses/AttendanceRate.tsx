import type { AttendanceOverviewResponse } from '../../types';
import { Skeleton } from '../shared/Skeleton';

import { filters, missed, present } from './attendanceMarks';

export function attendanceRate(totals: Record<string, number>) {
  let attended = 0;
  let absent = 0;
  for (const [label, count] of Object.entries(totals)) {
    if (!Number.isFinite(count) || count < 0) return null;
    const status = filters.get(label);
    if (present.has(label)) attended += count;
    else if (status && missed.has(status)) absent += count;
    else if (count && !status && label !== 'nicht erfasst' && label !== 'unbekannt') return null;
  }
  const total = attended + absent;
  if (!total) return null;
  const percent = attended / total * 100;
  const label = percent.toLocaleString('de-DE', { maximumFractionDigits: 1 }) + ' %';
  return { attended, absent, total, percent, label };
}

export function AttendanceSummary({ data, days }: { data: AttendanceOverviewResponse; days?: number | string }) {
  const rate = data.failed_course_count ? null : attendanceRate(data.totals);
  if (!rate) return null;
  return (
    <section className="card mb-5 grid items-center gap-4 p-4 sm:grid-cols-2 sm:gap-8" aria-label="Gesamte Anwesenheit">
      <div>
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-sm font-semibold">Anwesenheitsquote</h2>
          <strong className="text-xl tabular-nums text-primary-700 dark:text-primary-300">{rate.label}</strong>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-100 dark:bg-surface-700">
          <div className="h-full rounded-full bg-primary-500" style={{ width: rate.percent + '%' }} />
        </div>
      </div>
      <dl className="grid grid-cols-3 divide-x divide-surface-200 text-center dark:divide-surface-700">
        {[
          [days, days === 1 ? 'Fehltag' : 'Fehltage'],
          [rate.absent, 'Fehlstunden'],
          data.totals.fehlend && !data.totals.unentschuldigt
            ? [data.totals.fehlend, 'Fehlend']
            : [data.totals.unentschuldigt ?? 0, 'Unentschuldigt'],
        ].map(([value, name]) => (
          <div key={name} className="flex min-w-0 flex-col-reverse items-center justify-end gap-1">
            <dt className="max-w-full text-xs text-surface-500 [overflow-wrap:anywhere] dark:text-surface-400">{name}</dt>
            <dd className="text-xl font-bold tabular-nums">
              {value === undefined ? <Skeleton className="my-1 h-5 w-7" /> : value.toLocaleString('de-DE')}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
