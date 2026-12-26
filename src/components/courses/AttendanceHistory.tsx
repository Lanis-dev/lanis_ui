import { useState } from 'react';
import {
  addMonths,
  differenceInCalendarDays,
  eachDayOfInterval,
  endOfMonth,
  format,
  parseISO,
  startOfMonth,
} from 'date-fns';
import { de } from 'date-fns/locale';
import {
  CalendarDaysIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ClockIcon,
} from '@heroicons/react/24/outline';
import type { AttendanceEntry, AttendanceHistoryResponse, AttendanceStatus } from '../../types';
import { Select, SelectOption } from '../ui/Select';

import { labels, missed } from './attendanceMarks';

const tones = {
  excused: 'bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
  unexcused: 'bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300',
  absent: 'bg-orange-50 text-orange-800 dark:bg-orange-950 dark:text-orange-300',
  leave: 'bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300',
  late: 'bg-violet-50 text-violet-700 dark:bg-violet-950 dark:text-violet-300',
  certified: 'bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
  unexcusable: 'bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300',
  excused_late: 'bg-violet-50 text-violet-700 dark:bg-violet-950 dark:text-violet-300',
  early: 'bg-violet-50 text-violet-700 dark:bg-violet-950 dark:text-violet-300',
  event: 'bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300',
  partial_event: 'bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300',
  suspended: 'bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300',
};
const dots = {
  excused: 'bg-amber-500',
  unexcused: 'bg-red-500',
  absent: 'bg-orange-500',
  leave: 'bg-blue-500',
  late: 'bg-violet-500',
  certified: 'bg-amber-500',
  unexcusable: 'bg-red-500',
  excused_late: 'bg-violet-500',
  early: 'bg-violet-500',
  event: 'bg-blue-500',
  partial_event: 'bg-blue-500',
  suspended: 'bg-blue-500',
};
const display = (day: string, pattern: string) => format(parseISO(day), pattern, { locale: de });
const hours = (rows: AttendanceEntry[]) => rows.reduce((total, row) => total + (row.hours ?? 0), 0);
const statuses = (rows: AttendanceEntry[]) => [...new Set(rows.map((row) => row.status))];

function groupDays(rows: AttendanceEntry[]) {
  const days = new Map<string, AttendanceEntry[]>();
  for (const row of rows) {
    if (!days.has(row.date)) days.set(row.date, []);
    days.get(row.date)!.push(row);
  }
  const ranges: string[][] = [];
  for (const day of [...days.keys()].sort().reverse()) {
    const range = ranges[ranges.length - 1];
    const next = range?.[0];
    const hasAbsence = (date: string) => days.get(date)!.some((row) => missed.has(row.status));
    if (
      next &&
      differenceInCalendarDays(parseISO(next), parseISO(day)) === 1 &&
      hasAbsence(day) &&
      hasAbsence(next)
    ) {
      range.unshift(day);
    } else ranges.push([day]);
  }
  return { days, ranges };
}

function Timeline({ rows }: { rows: AttendanceEntry[] }) {
  const { days, ranges } = groupDays(rows);
  return (
    <div className="space-y-4">
      {ranges.map((range, index) => {
        const first = range[0],
          last = range[range.length - 1];
        const entries = range.flatMap((day) => days.get(day)!);
        const title =
          first === last
            ? display(first, 'EEEE, d. MMMM yyyy')
            : display(first, first.slice(0, 7) === last.slice(0, 7) ? 'd.' : 'd. MMM yyyy') +
              ' – ' +
              display(last, 'd. MMMM yyyy');
        return (
          <details key={first + last} open={index === 0} className="card group min-w-0 p-4">
            <summary className="flex cursor-pointer items-center gap-3 list-none [&::-webkit-details-marker]:hidden">
              <div className="min-w-0 flex-1">
                <h3 className="item-title">{title}</h3>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-surface-500 dark:text-surface-400">
                  {range.length > 1 && <span>{range.length} Tage</span>}
                  {entries.every(row => row.hours != null) && hours(entries) > 0 && <span>{hours(entries)} Fehlstd.</span>}
                  {statuses(entries).map((status) => (
                    <span key={status} className="flex min-w-0 items-center gap-1.5">
                      <span className={'h-2 w-2 rounded-full ' + dots[status]} />
                      {labels[status]}
                    </span>
                  ))}
                </div>
              </div>
              <ChevronDownIcon className="h-5 w-5 shrink-0 text-surface-500 group-open:rotate-180" />
            </summary>
            {range.map((day) => (
              <div key={day} className="mt-3 border-t border-surface-100 pt-2 dark:border-surface-800">
                {range.length > 1 && (
                  <h4 className="my-1 text-sm font-semibold">{display(day, 'EEEE, d. MMMM')}</h4>
                )}
                {days.get(day)!.map((row, i) => (
                  <div
                    key={i}
                    className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-2 py-2 text-sm max-sm:grid-cols-[auto_minmax(0,1fr)]"
                  >
                    <span className="flex w-20 items-center gap-1 text-xs tabular-nums text-surface-500 dark:text-surface-400">
                      <ClockIcon className="h-4 w-4" />
                      {row.period_start
                        ? (row.period_start === row.period_end
                            ? row.period_start
                            : row.period_start + '–' + row.period_end) + '. Std.'
                        : 'Keine Zeit'}
                    </span>
                    <span className="min-w-0 flex-1 basis-24 break-words font-medium">{row.course_name}</span>
                    <span
                      className={
                        'max-w-48 rounded-md px-2 py-1 text-xs font-medium max-sm:col-start-2 max-sm:mt-1 max-sm:justify-self-start ' +
                        tones[row.status]
                      }
                    >
                      {labels[row.status]}
                      {row.minutes != null && ' · ' + row.minutes + ' Min.'}
                    </span>
                  </div>
                ))}
              </div>
            ))}
          </details>
        );
      })}
    </div>
  );
}

function Month({
  rows,
  selected,
  select,
}: {
  rows: AttendanceEntry[];
  selected: string;
  select: (date: string) => void;
}) {
  const [month, setMonth] = useState(() => startOfMonth(rows.length ? parseISO(rows[0].date) : new Date()));
  const { days } = groupDays(rows);
  return (
    <div className="card p-4">
      <div className="flex items-center justify-between">
        <h3 className="item-title">{format(month, 'MMMM yyyy', { locale: de })}</h3>
        <div className="flex">
          {[-1, 1].map((n) => (
            <button
              key={n}
              className="btn btn-ghost px-2"
              aria-label={n < 0 ? 'Vorheriger Monat' : 'Nächster Monat'}
              onClick={() => {
                select('');
                setMonth(addMonths(month, n));
              }}
            >
              {n < 0 ? <ChevronLeftIcon className="h-4 w-4" /> : <ChevronRightIcon className="h-4 w-4" />}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-2 grid grid-cols-7 gap-y-1 text-center text-sm">
        {['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map((day) => (
          <span className="py-1 text-xs text-surface-500" key={day}>
            {day}
          </span>
        ))}
        {eachDayOfInterval({ start: month, end: endOfMonth(month) }).map((day) => {
          const date = format(day, 'yyyy-MM-dd');
          const marks = statuses(days.get(date) ?? []);
          return (
            <button
              key={date}
              style={{ gridColumnStart: ((day.getDay() + 6) % 7) + 1 }}
              disabled={!marks.length}
              aria-label={display(date, 'd. MMMM yyyy') + ' ' + marks.map((s) => labels[s]).join(', ')}
              aria-pressed={selected === date}
              onClick={() => select(selected === date ? '' : date)}
              className="mx-auto flex h-10 w-full max-w-10 flex-col items-center justify-center rounded-lg font-semibold hover:bg-primary-50 disabled:font-normal disabled:text-surface-400 disabled:hover:bg-transparent aria-pressed:bg-primary-100 aria-pressed:text-primary-800 dark:hover:bg-primary-950 dark:aria-pressed:bg-primary-900 dark:aria-pressed:text-primary-100"
            >
              {day.getDate()}
              <span className="flex h-1.5 gap-0.5">
                {marks.map((s) => (
                  <span key={s} className={'h-1.5 w-1.5 rounded-full ' + dots[s]} />
                ))}
              </span>
            </button>
          );
        })}
      </div>
      <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs text-surface-500 dark:text-surface-400">
        {statuses(rows).map((s) => (
          <span key={s} className="flex items-center gap-1">
            <span className={'h-2 w-2 rounded-full ' + dots[s]} />
            {labels[s]}
          </span>
        ))}
      </div>
    </div>
  );
}

export function AttendanceHistory({
  data,
  initialStatus,
  initialCourse,
  retry,
}: {
  data: AttendanceHistoryResponse;
  initialStatus: string;
  initialCourse: string;
  retry: () => void;
}) {
  const [selectedStatus, setStatus] = useState(initialStatus);
  const availableStatuses = new Set<string>(data.entries.map(row => row.status));
  const status = availableStatuses.has(selectedStatus) ? selectedStatus : '';
  const [course, setCourse] = useState(initialCourse);
  const [selected, select] = useState('');
  const [calendar, showCalendar] = useState(false);
  const [period, setPeriod] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const courses = new Map(data.entries.map((row) => [row.course_id, row.course_name]));
  if (course && !courses.has(course)) courses.set(course, 'Gewählter Kurs');
  const months = [...new Set(data.entries.map((row) => row.date.slice(0, 7)))];
  const rows = data.entries.filter(
    (row) =>
      (!status || row.status === status) &&
      (!course || course === row.course_id) &&
      (period === 'custom'
        ? (!from || row.date >= from) && (!to || row.date <= to)
        : row.date.startsWith(period)),
  );
  const visible = selected ? rows.filter((row) => row.date === selected) : rows;
  const dayCount = new Set(visible.filter(e => missed.has(e.status)).map(e => e.date)).size;
  const hasUnknown = visible.some((e) => e.hours == null);
  const invalidRange = period === 'custom' && from && to && from > to;
  const { coverage } = data;
  return (
    <section className="space-y-4">
      {coverage.incomplete_courses > 0 && (
        <div role="status" className="card flex flex-wrap items-center justify-between gap-2 text-sm">
          {coverage.checked_courses} von {coverage.total_courses} Kursen vollständig geladen.
          <button className="btn btn-secondary" onClick={retry}>
            Erneut versuchen
          </button>
        </div>
      )}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <Select
          aria-label="Status"
          value={status}
          onValueChange={(v) => {
            setStatus(v);
            select('');
          }}
        >
          <SelectOption value="">Alle Kategorien</SelectOption>
          {Object.entries(labels).filter(([value]) => availableStatuses.has(value)).map(([v, label]) => (
            <SelectOption value={v} key={v}>
              {label}
            </SelectOption>
          ))}
        </Select>
        <Select
          aria-label="Kurs"
          value={course}
          onValueChange={(v) => {
            setCourse(v);
            select('');
          }}
        >
          <SelectOption value="">Alle Kurse</SelectOption>
          {[...courses].map(([id, name]) => (
            <SelectOption key={id} value={id}>
              {name}
            </SelectOption>
          ))}
        </Select>
        <Select
          aria-label="Zeitraum"
          value={period}
          onValueChange={(v) => {
            setPeriod(v);
            select('');
          }}
        >
          <SelectOption value="">Alle Monate</SelectOption>
          {months.map((m) => (
            <SelectOption key={m} value={m}>
              {display(m + '-01', 'MMMM yyyy')}
            </SelectOption>
          ))}
          <SelectOption value="custom">Zeitraum wählen</SelectOption>
        </Select>
        <button
          className="btn btn-secondary sm:col-span-3 lg:hidden"
          aria-expanded={calendar}
          onClick={() => showCalendar(!calendar)}
        >
          <CalendarDaysIcon className="mr-2 h-4 w-4" />
          Kalender
        </button>
      </div>
      {period === 'custom' && (
        <div className="grid grid-cols-2 gap-2">
          <label className="text-sm">
            Von
            <input
              className="input min-w-0"
              type="date"
              value={from}
              max={to}
              onChange={(e) => {
                setFrom(e.target.value);
                select('');
              }}
            />
          </label>
          <label className="text-sm">
            Bis
            <input
              className="input min-w-0"
              type="date"
              value={to}
              min={from}
              onChange={(e) => {
                setTo(e.target.value);
                select('');
              }}
            />
          </label>
        </div>
      )}
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <aside className={(calendar ? '' : 'hidden ') + 'lg:col-start-2 lg:row-start-1 lg:block'}>
          <Month key={period + course + status + from + to} rows={rows} selected={selected} select={select} />
        </aside>
        <div className="min-w-0 space-y-4 lg:col-start-1 lg:row-start-1">
          {selected && (
            <button className="btn btn-secondary" onClick={() => select('')}>
              Alle Tage anzeigen
            </button>
          )}
          {visible.length ? (
            <>
              {(status || course || period || selected) && (
                <p className="text-sm font-medium text-surface-600 dark:text-surface-300" role="status">
                  {visible.length} {visible.length === 1 ? 'Eintrag' : 'Einträge'}
                  {dayCount > 0 && !hasUnknown && <> · {hours(visible)} Fehlstd. an {dayCount} {dayCount === 1 ? 'Tag' : 'Tagen'}</>}
                </p>
              )}
              <Timeline rows={visible} />
            </>
          ) : (
            <div className="card py-12 text-center">
              <h3 className="empty-state-title">
                {invalidRange
                  ? 'Das Enddatum liegt vor dem Startdatum.'
                  : coverage.incomplete_courses
                    ? 'Keine passenden Einträge in den geladenen Kursen'
                    : 'Keine passenden Fehlzeiten'}
              </h3>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
