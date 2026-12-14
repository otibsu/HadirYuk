export function shiftDate(date, offset) {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
}
export function weekDates(end) {
  return Array.from({length: 7}, (_, i) => shiftDate(end, i - 6));
}
export function count(row, key) {
  const n = row?.[key];
  return typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : 0;
}
export function dailyTotals(row) {
  const students = count(row, 'studentIn');
  const staff = count(row, 'teacherIn') + count(row, 'employeeIn');
  return {students, staff, in: students + staff, out: count(row, 'studentOut') + count(row, 'teacherOut') + count(row, 'employeeOut'), late: count(row, 'late')};
}
export function shortDate(date) {
  return new Intl.DateTimeFormat('id-ID', {day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(`${date}T12:00:00Z`));
}
export function longDate(date) {
  return new Intl.DateTimeFormat('id-ID', {weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(`${date}T12:00:00Z`));
}
