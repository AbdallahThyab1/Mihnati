const zone = 'Asia/Hebron';
export function bookingDays(now: Date, arabic: boolean) {
  const local = new Intl.DateTimeFormat('en-CA', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const part = (type: string) => Number(local.find((p) => p.type === type)?.value);
  const start = Date.UTC(part('year'), part('month') - 1, part('day'), 12);
  const fmt = new Intl.DateTimeFormat(arabic ? 'ar-PS' : 'en-GB', {
    timeZone: zone,
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
  return Array.from({ length: 14 }, (_, index) => {
    const date = new Date(start + index * 86400000);
    return { id: date.toISOString().slice(0, 10), title: fmt.format(date) };
  });
}
export function validDate(value: string) {
  if (!/^\d{4}-\d\d-\d\d$/.test(value)) return false;
  const date = new Date(value + 'T12:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
