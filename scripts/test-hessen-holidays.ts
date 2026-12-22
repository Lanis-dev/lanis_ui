import test from 'node:test';
import assert from 'node:assert/strict';
import { hessenDate, hessenHoliday, holidayMessage } from '../src/utils/hessenHolidays';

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
