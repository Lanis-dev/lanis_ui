import type { TimetableResponse } from '../types';
import { hessenDate, upcomingBreak } from './hessenHolidays';
import { lessonPeriods, throughPeriod, timetableEntries } from './timetableExams';

const clock = new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', hour: '2-digit', minute: '2-digit' });

export function startedBreak(now: Date, district: string | undefined, data: TimetableResponse | undefined, cutoff: number | null) {
  const today = hessenDate(now);
  const next = upcomingBreak(today, district);
  if (!next || today < next.date) return;
  if (today > next.date) return next;
  const day = data?.days.find(day => day.date === today);
  if (!day) return;
  const slots = data?.time_slots || [];
  const lessons = cutoff ? throughPeriod(day.lessons, slots, cutoff) : day.lessons;
  const entries = timetableEntries(lessons, data?.exams?.filter(exam => exam.date === today) || [], slots, day.lessons);
  const time = clock.format(now);
  if (entries.every(({ lesson }) => {
    if (lesson.cancelled) return true;
    const period = lessonPeriods(lesson).slice(-1)[0];
    const end = lesson.end_time || slots.find(slot => slot.period === period)?.end_time;
    return end && /^([01]\d|2[0-3]):[0-5]\d/.test(end) && end.slice(0, 5) <= time;
  })) return next;
}
