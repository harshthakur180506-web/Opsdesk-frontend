import type { BalanceResponseDto } from './leave-api.generated';
export function localDay(date = new Date()) {
  return [
    date.getFullYear().toString().padStart(4, '0'),
    pad(date.getMonth() + 1),
    pad(date.getDate()),
  ].join('-');
}
function pad(n: number) {
  return String(n).padStart(2, '0');
}
export function monthRange(year: number, month: number) {
  const start = new Date(2000, 0, 1, 12);
  start.setFullYear(year, month - 1, 1);
  const offset = (start.getDay() + 6) % 7;
  start.setMonth(start.getMonth() + 1, 0);
  const prefix = String(year).padStart(4, '0') + '-' + pad(month) + '-';
  const days = Array.from({ length: start.getDate() }, (_, i) => prefix + pad(i + 1));
  return { days, offset, from: days[0], to: days[days.length - 1] };
}
export function available(b: BalanceResponseDto) {
  return Math.round((b.allocated + b.carriedForward - b.used - b.pending) * 100) / 100;
}
