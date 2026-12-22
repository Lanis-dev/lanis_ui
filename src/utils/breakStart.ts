import type { TimetableResponse } from '../types';
import { hessenDate, upcomingBreak } from './hessenHolidays';
import { lessonPeriods, throughPeriod, timetableEntries } from './timetableExams';

const berlinHour = new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', hour: '2-digit', hourCycle: 'h23' });

function finalBell(date: string, data: TimetableResponse | undefined, cutoff: number | null) {
  const day = data?.days.find(day => day.date === date);
  if (!day || data?.exams_error) return;
  const slots = data?.time_slots || [];
  const lessons = cutoff ? throughPeriod(day.lessons, slots, cutoff) : day.lessons;
  const entries = timetableEntries(lessons, data?.exams?.filter(exam => exam.date === date) || [], slots, day.lessons);
  let latest = '';
  for (const { lesson, exam } of entries) {
    if (exam && /abgabe|frist/i.test(exam.hours || '') && !lesson.period) continue;
    if (!exam && lesson.cancelled) continue;
    const period = lessonPeriods(lesson).slice(-1)[0];
    const end = lesson.end_time || slots.find(slot => slot.period === period)?.end_time;
    if (!end || !/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(end)) return;
    if (end > latest) latest = end;
  }
  if (!latest) return null;
  // School days are weekdays. Use the offset on the target day, even across a DST weekend.
  const offset = Number(berlinHour.formatToParts(Date.parse(date + 'T12:00Z')).find(part => part.type === 'hour')?.value) - 12;
  return Date.parse(date + 'T' + latest + 'Z') - offset * 3600000;
}

export function breakStatus(now: Date, district: string | undefined, data: TimetableResponse | undefined, cutoff: number | null) {
  const today = hessenDate(now);
  const next = upcomingBreak(today, district);
  if (!next) return;
  if (today > next.date) return { ...next, started: true, title: undefined };
  const end = finalBell(next.date, data, cutoff);
  if (end === undefined || (end === null && today < next.date)) return;
  if (end === null || now.getTime() >= end) return { ...next, started: true, title: undefined };
  const minutes = Math.ceil((end - now.getTime()) / 60000);
  const [size, singular, plural] = minutes <= 60 ? [1, 'Minute', 'Minuten'] as const
    : minutes <= 1440 ? [60, 'Stunde', 'Stunden'] as const : [1440, 'Tag', 'Tagen'] as const;
  const count = Math.ceil(minutes / size);
  const duration = count === 1 ? (size === 1440 ? 'einem ' : 'einer ') + singular : count + ' ' + plural;
  return { ...next, started: false, title: 'Die ' + next.name + ' beginnen in ' + duration + '!' };
}
