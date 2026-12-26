import type { AttendanceStatus } from '../../types';

export const labels: Record<AttendanceStatus, string> = {
  excused: 'Entschuldigt',
  unexcused: 'Unentschuldigt',
  leave: 'Beurlaubt',
  late: 'Verspätet',
  absent: 'Fehlend',
  certified: 'Entschuldigt durch Attest',
  unexcusable: 'Unentschuldbar',
  excused_late: 'Schuldlos verspätet',
  early: 'Früher gehend',
  event: 'Andere schulische Veranstaltung',
  partial_event: 'Tlw. andere schulische Veranstaltung',
  suspended: 'Anwesenheitspflicht ausgesetzt',
};

export const filters = new Map(
  Object.entries(labels).map(([status, label]) => [label.toLowerCase(), status as AttendanceStatus]),
);
export const present = new Set([
  'anwesend', 'ohne sportsachen anwesend', 'ohne sportsachen teilnehmend',
  'ohne arbeitsmittel anwesend', 'verletzt anwesend', 'verletzt anwesend mit attest',
  'verletzt anwesend mit entschuldigung',
]);
export const missed = new Set<AttendanceStatus>([
  'excused', 'unexcused', 'absent', 'leave', 'certified', 'unexcusable',
]);
export const timed = new Set<AttendanceStatus>(['late', 'early', 'excused_late']);
