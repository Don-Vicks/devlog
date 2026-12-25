/** SQLite stores UTC as "2026-01-31 18:05:00", which browsers would read as local time. */
export function toDate(value: string): Date {
  return new Date(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(value) ? `${value.replace(' ', 'T')}Z` : value);
}
