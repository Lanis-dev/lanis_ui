// Inclusive statewide dates. District-specific bewegliche Ferientage vary by Schulamt.
// https://kultus.hessen.de/schulsystem/ferien/ferientermine
const breaks = [
  ['2025-12-22', '2026-01-10', 'Weihnachtsferien'],
  ['2026-03-30', '2026-04-10', 'Osterferien'],
  ['2026-06-29', '2026-08-07', 'Sommerferien'],
  ['2026-10-05', '2026-10-17', 'Herbstferien'],
  ['2026-12-23', '2027-01-12', 'Weihnachtsferien'],
  ['2027-03-22', '2027-04-02', 'Osterferien'],
  ['2027-06-28', '2027-08-06', 'Sommerferien'],
  ['2027-10-04', '2027-10-16', 'Herbstferien'],
  ['2027-12-23', '2028-01-11', 'Weihnachtsferien'],
  ['2028-04-03', '2028-04-14', 'Osterferien'],
  ['2028-07-03', '2028-08-11', 'Sommerferien'],
  ['2028-10-09', '2028-10-20', 'Herbstferien'],
  ['2028-12-27', '2029-01-12', 'Weihnachtsferien'],
  ['2029-03-29', '2029-04-13', 'Osterferien'],
  ['2029-07-16', '2029-08-24', 'Sommerferien'],
  ['2029-10-15', '2029-10-26', 'Herbstferien'],
  ['2029-12-24', '2030-01-11', 'Weihnachtsferien'],
  ['2030-04-08', '2030-04-22', 'Osterferien'],
  ['2030-07-22', '2030-08-30', 'Sommerferien'],
].map(([start, end, name]) => ({ start, end, name }));

const berlin = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' });
export const hessenDate = (now = new Date()) => berlin.format(now);

// Treat ISO civil dates as UTC midnights for day arithmetic across DST changes.
const dayMs = 86400000;
const shift = (date: string, days: number) =>
  new Date(Date.parse(date) + days * dayMs).toISOString().slice(0, 10);

// https://innen.hessen.de/buerger-staat/feiertage
const fixed: Partial<Record<string, string>> = {
  '01-01': 'Neujahr', '05-01': 'Tag der Arbeit', '10-03': 'Tag der Deutschen Einheit',
  '12-25': '1. Weihnachtsfeiertag', '12-26': '2. Weihnachtsfeiertag',
};
const movable: Partial<Record<number, string>> = {
  [-2]: 'Karfreitag', 1: 'Ostermontag', 39: 'Christi Himmelfahrt',
  50: 'Pfingstmontag', 60: 'Fronleichnam',
};

// Gregorian Easter (Oudin's algorithm).
function easter(year: number) {
  const century = Math.floor(year / 100);
  const cycle = year % 19;
  const correction = Math.floor((century - 17) / 25);
  const epact = (century - Math.floor(century / 4) - Math.floor((century - correction) / 3) + 19 * cycle + 15) % 30;
  const moon = epact === 29 || (epact === 28 && cycle > 10) ? epact - 1 : epact;
  const weekday = (year + Math.floor(year / 4) + moon + 2 - century + Math.floor(century / 4)) % 7;
  return Date.UTC(year, 2, 28 + moon - weekday);
}

// SPH /school-list district IDs. Publish only confirmed school years.
// https://schulaemter.hessen.de/schulbesuch/bewegliche-ferientage
const districtDays: Record<string, string[]> = {
  '2026-10-02': ['10', '3'], // Weilburg, Wiesbaden
  '2026-12-21': ['14'], // Kassel
  '2026-12-22': ['14'],
  '2027-02-01': ['13', '15', '8'], // Bebra, Fritzlar, Marburg
  '2027-02-02': ['13', '15'],
  '2027-02-05': ['1'], // Frankfurt
  '2027-02-08': ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'],
  '2027-02-09': ['2', '4', '5', '6', '7', '9', '11', '12'],
  '2027-05-07': Array.from({ length: 15 }, (_, i) => String(i + 1)),
  '2027-05-28': Array.from({ length: 15 }, (_, i) => String(i + 1)),
  '2028-02-28': ['1', '6', '7'], // Frankfurt, Offenbach, Heppenheim
  '2028-05-26': ['1', '6', '7'],
  '2028-06-16': ['1', '6', '7'],
};

export function hessenHoliday(date: string, district?: string) {
  const offset = (Date.parse(date) - easter(Number(date.slice(0, 4)))) / dayMs;
  const holiday = fixed[date.slice(5)] || movable[offset];
  const vacation = breaks.find(b => b.start <= date && date <= b.end);
  const local = Boolean(district && districtDays[date]?.includes(district));
  const regional = local && (district === '2' || district === '7');
  return { holiday: local ? 'Beweglicher Ferientag' : holiday, vacation, local, regional };
}

const shortDate = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'long', timeZone: 'UTC' });

// Only a vacation triggers early dismissal. Bridge days and weekends can
// move the final school day back, but do not trigger it on their own.
function lastSchoolDay(start: string, district?: string) {
  let date = shift(start, -1);
  while (true) {
    const { holiday, vacation, regional } = hessenHoliday(date, district);
    if ((!holiday || regional) && !vacation && ![0, 6].includes(new Date(date).getUTCDay())) return date;
    date = shift(date, -1);
  }
}

export function upcomingBreak(today: string, district?: string) {
  const next = breaks.find(b => b.start > today);
  if (next) return { ...next, date: lastSchoolDay(next.start, district) };
}

export function preBreakDay(dates: string[], district?: string) {
  const next = breaks.find(b => dates.some(date => date < b.start));
  if (!next) return;
  const date = lastSchoolDay(next.start, district);
  if (dates.includes(date)) return { date, name: next.name };
}

export function nextSchoolDay(date: string, district?: string) {
  let next = shift(date, 1);
  while (true) {
    const day = hessenHoliday(next, district);
    if (!day.holiday && !day.vacation && ![0, 6].includes(new Date(next).getUTCDay())) break;
    next = shift(next, 1);
  }
  return next;
}

export const returnText = (date: string, district?: string) =>
  'Die Schule beginnt wieder am ' + shortDate.format(Date.parse(nextSchoolDay(date, district))) + '.';

export function holidayMessage(date: string, district?: string, activeBreakStart?: string) {
  const { holiday, vacation, regional } = hessenHoliday(activeBreakStart ?? date, district);
  const md = date.slice(5);
  const winter = md >= '12-01' || md < '03-01';
  const greeting = md >= '12-24' && md <= '12-26' ? 'Frohe Weihnachten!'
    : md === '12-31' ? 'Guten Rutsch!'
    : md === '01-01' ? 'Frohes neues Jahr!'
    : md === '12-06' ? 'Schönen Nikolaustag!' : undefined;
  if (vacation || holiday) {
    const title = greeting || (vacation ? 'Es sind ' + vacation.name + '!' : holiday!);
    const detail = [regional && 'Regional abweichend', greeting && vacation?.name, returnText(vacation?.end || date, district)]
      .filter(Boolean).join(' · ');
    return { winter, title, detail, scene: vacation?.name ?? 'pause' };
  }
  const upcoming = breaks.find(b => b.start > date);
  if (upcoming && upcoming.start <= shift(date, 7)) {
    const days = (Date.parse(upcoming.start) - Date.parse(date)) / dayMs;
    return { winter, scene: upcoming.name, title: greeting || (days === 1 ? 'Morgen beginnen die ' + upcoming.name + '!' : 'Noch ' + days + ' Tage bis zu den ' + upcoming.name + '!'),
      detail: shortDate.format(Date.parse(upcoming.start)) + ' – ' + shortDate.format(Date.parse(upcoming.end)) };
  }
  if (winter) return { winter, scene: 'winter', title: greeting || (md < '03-01' || md > '12-26' ? 'Schöne Winterzeit!' : 'Schöne Adventszeit!'), detail: 'Schüttle die Schneekugel' };
}

// Send compact ranges with the account preferences so native widgets can roll
// over at Berlin midnight without a WebView, network access or a second calendar.
export function widgetHolidays(district?: string, today = hessenDate()) {
  const ranges = [];
  const until = shift(today, 730);
  for (let date = today; date <= until; date = shift(date, 1)) {
    const { holiday, vacation, regional } = hessenHoliday(date, district);
    if (!vacation && (!holiday || regional)) continue;
    const end = vacation?.end || date;
    ranges.push({ start: vacation?.start || date, end, name: vacation?.name || holiday!,
      ...(vacation ? { lastSchoolDay: lastSchoolDay(vacation.start, district) } : {}),
      back: nextSchoolDay(end, district) });
    date = end;
  }
  return ranges;
}
