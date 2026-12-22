import test from 'node:test';
import assert from 'node:assert/strict';
import { hessenDate, hessenHoliday, holidayMessage, preBreakDay, widgetHolidays } from '../src/utils/hessenHolidays';

test('Berlin calendar date in winter and summer', () => {
  assert.equal(hessenDate(new Date('2026-12-22T23:00Z')), '2026-12-23');
  assert.equal(hessenDate(new Date('2027-06-27T22:00Z')), '2027-06-28');
});

test('Hessen holidays and Easter offsets', () => {
  const dates = ['01-01', '04-03', '04-06', '05-01', '05-14', '05-25', '06-04', '10-03', '12-25', '12-26'];
  for (const date of dates) assert.ok(hessenHoliday('2026-' + date).holiday, date);
  assert.equal(hessenHoliday('2027-03-26').holiday, 'Karfreitag');
  assert.equal(hessenHoliday('2028-04-17').holiday, 'Ostermontag');
  assert.equal(hessenHoliday('2027-11-01').holiday, undefined);
});

test('Christmas, break boundaries and school return across adjacent holidays', () => {
  assert.match(holidayMessage('2026-12-22')!.title, /Morgen/);
  assert.equal(holidayMessage('2026-12-25')!.title, 'Frohe Weihnachten!');
  assert.match(holidayMessage('2026-12-21', '14')!.detail, /13. Januar/);
  assert.equal(hessenHoliday('2027-01-12').vacation?.name, 'Weihnachtsferien');
  assert.equal(hessenHoliday('2027-01-13').vacation, undefined);
  assert.match(holidayMessage('2028-04-14')!.detail, /18. April/);
  assert.equal(holidayMessage('2027-06-15'), undefined);
});

test('district days stay local and unknown years fall back to statewide dates', () => {
  assert.ok(hessenHoliday('2027-02-05', '1').local);
  assert.ok(!hessenHoliday('2027-02-05', '6').local);
  assert.ok(hessenHoliday('2027-02-09', '6').local);
  assert.ok(!hessenHoliday('2027-02-09', '1').local);
  assert.ok(!hessenHoliday('2027-02-09').local);
  assert.ok(!hessenHoliday('2028-02-28', '14').local);
  assert.match(holidayMessage('2027-02-08', '2')!.detail, /abweichend/);
  assert.match(holidayMessage('2027-05-06', '1')!.detail, /10. Mai/);
});

test('dashboard countdown and widget ranges use the same return date', () => {
  assert.equal(holidayMessage('2026-12-20')?.title, 'Noch 3 Tage bis zu den Weihnachtsferien!');
  assert.equal(holidayMessage('2026-12-23')?.title, 'Es sind Weihnachtsferien!');
  assert.equal(holidayMessage('2026-12-23')?.detail, 'Die Schule beginnt wieder am 13. Januar.');
  const ranges = widgetHolidays('14', '2026-12-21');
  assert.deepEqual(ranges.slice(0, 3).map(range => range.back), Array(3).fill('2027-01-13'));
  assert.equal(ranges[2].name, 'Weihnachtsferien');
  assert.equal(ranges[2].end, '2027-01-12');
  assert.equal(widgetHolidays('2', '2027-02-08')[0].name, 'Osterferien');
});

test('dashboard keeps the correct scene from countdown through the break', () => {
  for (const [before, during, name] of [
    ['2027-03-20', '2027-03-26', 'Osterferien'],
    ['2027-06-26', '2027-07-12', 'Sommerferien'],
    ['2027-10-01', '2027-10-06', 'Herbstferien'],
  ]) {
    assert.equal(holidayMessage(before)?.scene, name);
    assert.equal(holidayMessage(during)?.scene, name);
  }
  assert.equal(holidayMessage('2027-05-17')?.scene, 'pause');
  assert.equal(holidayMessage('2027-05-07', '14')?.scene, 'pause');
});

test('only visible final school days before vacations trigger the question', () => {
  assert.equal(preBreakDay(['2026-12-21']), undefined);
  assert.equal(preBreakDay(['2026-12-22'])?.name, 'Weihnachtsferien');
  assert.equal(preBreakDay(['2026-12-22'], '14'), undefined);
  assert.equal(preBreakDay(['2026-12-18'], '14')?.date, '2026-12-18');
  assert.equal(preBreakDay(['2027-05-05'], '1'), undefined);
  assert.equal(preBreakDay(['2027-06-25'])?.name, 'Sommerferien');
  assert.equal(preBreakDay(['2028-12-22'])?.name, 'Weihnachtsferien');
  assert.equal(widgetHolidays('14', '2026-12-18').find(r => r.name === 'Weihnachtsferien')?.lastSchoolDay, '2026-12-18');
});

import { breakStatus } from '../src/utils/breakStart';
import type { TimetableResponse } from '../src/types';
test('break starts at the final Berlin bell and spans the weekend', () => {
  const plan = { days: [{ date: '2027-06-25', lessons: [
    { subject: 'A', period: 3, end_time: '10:25' },
    { subject: 'B', period: 4, end_time: '11:10' },
    { subject: 'C', period: 5, end_time: '12:15', cancelled: true },
  ] }] } as TimetableResponse;
  const at = (time: string, cutoff: number | null) => breakStatus(new Date('2027-06-25T' + time + 'Z'), undefined, plan, cutoff);
  assert.equal(at('08:24', 3)?.title, 'Die Sommerferien beginnen in einer Minute!');
  assert.equal(at('08:25', 3)?.started, true);
  assert.equal(at('08:25', 0)?.title, 'Die Sommerferien beginnen in 45 Minuten!');
  assert.equal(at('09:10', null)?.started, true);
  assert.equal(breakStatus(new Date('2027-06-26T00:00Z'), undefined, undefined, null)?.name, 'Sommerferien');
});

test('countdown follows an explicit exam over a cancelled matching lesson', () => {
  const date = '2026-12-22';
  const plan = { days: [{ date, lessons: [{ subject: 'D', course_name: 'Deutsch', period: '3–4', cancelled: true, end_time: '11:10' }] }],
    exams: [{ date, course_name: 'Deutsch', hours: '3., 4.' }] } as TimetableResponse;
  const at = (time: string) => breakStatus(new Date('2026-12-' + time + 'Z'), undefined, plan, 3);
  assert.match(at('21T10:09')!.title!, /2 Tagen/);
  assert.match(at('21T10:10')!.title!, /24 Stunden/);
  assert.match(at('22T09:10')!.title!, /60 Minuten/);
  assert.match(at('22T10:09')!.title!, /einer Minute/);
  assert.equal(at('22T10:10')?.started, true);
});

test('deadlines do not extend classes, failed exam lookups defer the switch, and Christmas keeps its greeting', () => {
  const date = '2026-12-22';
  const plan = { days: [{ date, lessons: [{ subject: 'D', period: 3, end_time: '10:25' }] }],
    exams: [{ date, hours: 'Abgabe bis 23:59 Uhr' }] } as TimetableResponse;
  const now = new Date('2026-12-22T09:25Z');
  assert.equal(breakStatus(now, undefined, plan, 3)?.started, true);
  assert.equal(breakStatus(now, undefined, { ...plan, exams_error: 'offline' }, 3), undefined);
  assert.equal(holidayMessage('2028-12-24', undefined, '2028-12-27')?.title, 'Frohe Weihnachten!');
});
