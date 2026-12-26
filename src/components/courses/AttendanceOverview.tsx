import { filters, missed, present, timed } from './attendanceMarks';
import { AttendanceSummary, attendanceRate } from './AttendanceRate';
import { Skeleton, SkeletonRegion } from '../shared/Skeleton';
import { AttendanceHistory } from './AttendanceHistory';
import { AttendanceSkeleton } from '../shared/ModuleLoadingSkeletons';
import React, { useMemo } from 'react';
import { useCachedResource } from '../../hooks/useCachedResource';
import { useBackNavigation } from '../../hooks/useBackNavigation';
import {
  AcademicCapIcon,
  ArrowLeftIcon,
  ArrowPathIcon,
  ChartBarIcon,
  CheckCircleIcon,
  ExclamationCircleIcon,
  XCircleIcon,
} from '@heroicons/react/24/outline';
import { useAuth } from '../../contexts/AuthContext';
import { useBasePath } from '../../contexts/BasePathContext';
import { coursesAPI } from '../../services/api';
import { AttendanceCourse } from '../../types';
import SEO from '../seo/SEO';

const preferredOrder = ['anwesend', 'entschuldigt', 'unentschuldigt', 'fehlend'];

function labelFor(key: string): string {
  const labels: Record<string, string> = {
    anwesend: 'Anwesend',
    entschuldigt: 'Entschuldigt',
    unentschuldigt: 'Unentschuldigt',
    fehlend: 'Fehlend',
  };
  return labels[key] || key.charAt(0).toUpperCase() + key.slice(1);
}

function formatCount(value: number): string {
  return Number.isInteger(value)
    ? value.toLocaleString('de-DE')
    : value.toLocaleString('de-DE', { maximumFractionDigits: 2 });
}

function iconFor(key: string): React.ElementType {
  if (present.has(key)) return CheckCircleIcon;
  if (key === 'unentschuldigt' || key === 'unentschuldbar') return XCircleIcon;
  return ExclamationCircleIcon;
}

function toneFor(key: string): string {
  if (present.has(key)) return 'text-emerald-600 dark:text-emerald-400';
  if (key === 'unentschuldigt' || key === 'unentschuldbar') return 'text-red-600 dark:text-red-400';
  if (key === 'entschuldigt' || key === 'entschuldigt durch attest') return 'text-amber-600 dark:text-amber-400';
  return 'text-primary-600 dark:text-primary-400';
}

const AttendanceStat: React.FC<{ name: string; value: number; total?: number; onOpen: () => void }> = ({ name, value, total, onOpen }) => {
  const Icon = iconFor(name);
  const status = filters.get(name);
  const clickable = status && value > 0;
  const Root = clickable ? "button" : "div";
  return (
    <Root onClick={clickable ? onOpen : undefined} className="max-sm:flex max-sm:items-center max-sm:gap-2 max-sm:py-2 text-left enabled:hover:ring-2 enabled:hover:ring-primary-300 min-w-0 rounded-xl border border-surface-100 bg-surface-50 p-3 dark:border-surface-800 dark:bg-surface-800/60">
      <div className="flex items-center gap-2">
        <Icon className={`h-4 w-4 shrink-0 ${toneFor(name)}`} />
        <span className="min-w-0 break-words [overflow-wrap:anywhere] text-xs font-medium text-surface-500 dark:text-surface-400">{labelFor(name)}</span>
      </div>
      <p className="max-sm:ml-auto max-sm:mt-0 max-sm:text-base mt-2 text-xl font-bold text-surface-900 dark:text-white">{formatCount(value)}{total != null && <span className="font-normal text-surface-500 dark:text-surface-400"> / {formatCount(total)}</span>}</p>
      <p className="text-xs text-surface-500 [overflow-wrap:anywhere] dark:text-surface-400"><span className="hidden sm:inline">{status && timed.has(status) ? (value === 1 ? 'Eintrag' : 'Einträge') : 'Unterrichtsstunden'}</span> {clickable && '→'}</p>
    </Root>
  );
};

const CourseAttendanceCard: React.FC<{ course: AttendanceCourse; onOpen: () => void }> = ({ course, onOpen }) => {
  const stats = Object.entries(course.attendance_summary);
  const rate = attendanceRate(course.attendance_summary);
  return (
    <article className="card min-w-0">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-50 dark:bg-primary-950/40">
          <AcademicCapIcon className="h-5 w-5 text-primary-600 dark:text-primary-400" />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-semibold text-surface-900 dark:text-white">{course.course_name}</h3>
          {(course.teacher_short || course.teacher_full) && (
            <p className="mt-1 truncate text-sm text-surface-500 dark:text-surface-400">
              {course.teacher_full || course.teacher_short}
              {course.teacher_full && course.teacher_short ? ` · ${course.teacher_short}` : ''}
            </p>
          )}
        </div>
        {rate && <span className="shrink-0 text-sm font-semibold tabular-nums text-primary-700 dark:text-primary-300" aria-label={'Anwesenheitsquote ' + rate.label}>{rate.label}</span>}
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {stats.map(([name, value]) => (
          <div key={name} className="rounded-lg bg-surface-50 px-3 py-2 dark:bg-surface-800/60">
            <dt className="break-words text-xs font-medium text-surface-500 dark:text-surface-400">{labelFor(name)}</dt>
            <dd className={`mt-1 font-semibold ${toneFor(name)}`}>{formatCount(value)}</dd>
          </div>
        ))}
      </dl>
      {stats.some(([name, value]) => filters.get(name) && value > 0) &&
        <button className="btn btn-ghost mt-2" onClick={onOpen}>Fehlzeiten anzeigen →</button>}
    </article>
  );
};

const AttendanceOverview: React.FC = () => {
  const { token } = useAuth();
  const basePath = useBasePath();
  const goBack = useBackNavigation(`${basePath}/courses`);
  const [history, setHistory] = React.useState<{ status: string; course: string } | null>({ status: '', course: '' });
  const header = React.useRef<HTMLElement>(null);
  const openHistory = (status = '', course = '') => {
    setHistory({ status, course });
    header.current?.scrollIntoView({ block: 'nearest' });
  };
  const pendingOverview = React.useRef<ReturnType<typeof coursesAPI.getAttendanceOverview> | null>(null);
  const overview = useCachedResource('attendance', async (signal, force) => {
    const request = coursesAPI.getAttendanceOverview(token!, force, signal);
    pendingOverview.current = request;
    const response = await request;
    if (!response.success) throw new Error(response.error || 'Die Anwesenheitsdaten konnten nicht geladen werden.');
    return response;
  });

  const { data } = overview;
  // Let the first summary populate the server cache before requesting course details.
  const details = useCachedResource('attendance-history', async (signal, force, manual) => {
    // Revisits reuse the summary. A manual refresh must bypass every cache,
    // including the summary used to decide which courses to fetch.
    const summary = await pendingOverview.current;
    if (signal.aborted || summary?.success === false) throw new Error('Fehlzeiten konnten nicht geladen werden.');
    const response = await coursesAPI.getAttendanceHistory(token!, manual ? 'full' : force ? 'courses' : 'cached', signal);
    if (!response.success) throw new Error('Fehlzeiten konnten nicht geladen werden.');
    return response;
  }, !!token && !!data);
  const loading = overview.loading || (!!history && !!data && details.loading);
  const refreshing = overview.refreshing || details.refreshing;
  const error = overview.error || details.error;
  const refresh = () => {
    overview.refresh();
    if (data) details.refresh();
  };
  const days = details.data?.coverage.incomplete_courses || details.error
    ? '–'
    : details.data && new Set(details.data.entries.filter(row => missed.has(row.status)).map(row => row.date)).size;
  const rate = data && !data.failed_course_count ? attendanceRate(data.totals) : null;
  const totalStats = useMemo(() => {
    if (!data) return [];
    return Object.entries(data.totals).sort(([left], [right]) => {
      const leftIndex = preferredOrder.indexOf(left);
      const rightIndex = preferredOrder.indexOf(right);
      if (leftIndex === -1 && rightIndex === -1) return left.localeCompare(right, 'de');
      if (leftIndex === -1) return 1;
      if (rightIndex === -1) return -1;
      return leftIndex - rightIndex;
    });
  }, [data]);

  if (!token) {
    return (
      <div className="p-6">
        <div className="text-center py-12">
          <h3 className="text-lg font-medium text-surface-900 dark:text-surface-100">Nicht authentifiziert</h3>
          <p className="text-surface-500">Bitte melden Sie sich an, um die Anwesenheit zu sehen.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-full min-w-0 module-padding">
      <SEO title="Anwesenheit" description="Deine Anwesenheitsübersicht aus Mein Unterricht im Schulportal Hessen." noindex />
      <div className="mx-auto max-w-7xl">
        <header ref={header} className="page-header page-header-actions max-sm:flex-row max-sm:justify-between">
          <div className="flex items-start gap-3">
            <button
              type="button"
              className="mt-0.5 rounded-lg p-2 text-surface-500 transition-colors hover:bg-surface-100 hover:text-surface-800 dark:text-surface-400 dark:hover:bg-surface-800 dark:hover:text-white"
              onClick={goBack}
              aria-label="Zurück"
            >
              <ArrowLeftIcon className="h-5 w-5" />
            </button>
            <div>
              <h1 className="page-title">Anwesenheit</h1>
              <p className="page-subtitle">{history ? 'Fehlzeiten aus Mein Unterricht' : 'Gesamtübersicht aus Mein Unterricht'}</p>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-secondary self-start max-sm:px-3" aria-label="Aktualisieren"
            onClick={refresh}
            disabled={loading || refreshing}
          >
            <ArrowPathIcon className={`sm:mr-2 h-4 w-4 ${loading || refreshing ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Aktualisieren</span>
          </button>
        </header>

        <div className="segmented-control mb-5 max-w-sm grid-cols-2" role="radiogroup" aria-label="Ansicht">
          {['Fehlzeiten', 'Statistik'].map((label, index) => (
            <button key={label} role="radio" aria-checked={!history === !!index} className="segmented-control-option"
              onKeyDown={event => {
                if (['ArrowLeft', 'ArrowRight'].includes(event.key)) {
                  event.preventDefault();
                  const other = event.currentTarget.parentElement?.children[1 - index] as HTMLButtonElement;
                  other.focus();
                  other.click();
                }
              }}
              tabIndex={!history === !!index ? 0 : -1}
              onClick={() => index ? setHistory(null) : openHistory()}>{label}</button>
          ))}
        </div>

        {data && <AttendanceSummary data={data} days={days} />}

        {error && (
          <div className="card mb-5 border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
            {(history ? details.data : data) && 'Aktualisierung fehlgeschlagen. Der zuletzt geladene Stand wird angezeigt. '}{error}
          </div>
        )}

        {loading ? (
          history ? (
            <SkeletonRegion label="Fehlzeiten werden geladen" className="space-y-4">
              {!data && <Skeleton className="h-28 w-full rounded-xl" />}
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {[0, 1, 2].map(n => <Skeleton key={n} className="h-11 w-full rounded-lg" />)}
              </div>
              <Skeleton className="h-40 w-full rounded-xl" />
              <Skeleton className="h-24 w-full rounded-xl" />
            </SkeletonRegion>
          ) : <AttendanceSkeleton />
        ) : history ? (
          details.data && <AttendanceHistory data={details.data} initialStatus={history.status} initialCourse={history.course} retry={refresh}/>
        ) : data?.available === false ? (
          <div className="card flex min-h-64 flex-col items-center justify-center text-center">
            <ChartBarIcon className="mb-3 h-10 w-10 text-surface-300" />
            <h2 className="empty-state-title">Keine Anwesenheitsdaten</h2>
            <p className="mt-1 max-w-md text-sm text-surface-500 dark:text-surface-400">
              {data.failed_course_count > 0
                ? 'Die Anwesenheitsdaten konnten nicht geladen werden. Bitte versuche es erneut.'
                : 'Für dieses Schulportal-Konto wurden in Mein Unterricht noch keine Anwesenheitsübersichten gefunden.'}
            </p>
          </div>
        ) : data ? (
          <>
            {data.failed_course_count > 0 && (
              <p className="mb-4 text-sm text-amber-700 dark:text-amber-300">
                {data.failed_course_count === 1 ? 'Ein Kurs konnte' : data.failed_course_count + ' Kurse konnten'} nicht geladen werden.
              </p>
            )}
            <section className="mb-8">
              <div className="mb-3 flex items-center gap-2">
                <ChartBarIcon className="h-5 w-5 text-primary-600 dark:text-primary-400" />
                <h2 className="section-title">Gesamt</h2>
              </div>
              {totalStats.length > 0 ? (
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-5">
                  {totalStats.map(([name, value]) => <AttendanceStat key={name} name={name} value={name === 'anwesend' && rate ? rate.attended : value} total={name === 'anwesend' ? rate?.total : undefined} onOpen={() => openHistory(filters.get(name))} />)}
                </div>
              ) : (
                <div className="card text-sm text-surface-500">Keine auswertbaren Summen vorhanden.</div>
              )}
            </section>

            <section>
              <h2 className="mb-3 section-title">Nach Kurs</h2>
              <div className="grid gap-4 md:grid-cols-2">
                {data.courses.map(course => <CourseAttendanceCard key={course.course_id} course={course} onOpen={() => openHistory('', course.course_id)} />)}
              </div>
            </section>
          </>
        ) : null}
      </div>
    </div>
  );
};

export default AttendanceOverview;
