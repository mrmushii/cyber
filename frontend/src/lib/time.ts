/**
 * The API sends UTC timestamps without a timezone suffix (for example "2026-12-05T05:57:40.299667").
 * `new Date()` would read those as local time, so treat a missing offset as UTC.
 */
export function parseServerTime(iso: string): Date {
  const hasZone = /(Z|[+-]\d{2}:?\d{2})$/i.test(iso);
  return new Date(hasZone ? iso : `${iso}Z`);
}
