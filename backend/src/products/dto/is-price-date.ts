const FORMAT =
  /^(\d{4})-(\d{2})-(\d{2})(T([01]\d|2[0-3]):[0-5]\d(:[0-5]\d(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2}))?$/;
const OLDEST = Date.UTC(2000, 0, 1);
const CLOCK_SKEW_MS = 5 * 60 * 1000;

/** A real calendar date (YYYY-MM-DD, or ISO 8601 with a zone), not future. */
export function isPriceDate(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  const parts = FORMAT.exec(value);
  if (!parts) return false;

  const [year, month, day] = parts.slice(1, 4).map(Number);
  const calendar = new Date(Date.UTC(year, month - 1, day));
  if (calendar.getUTCMonth() !== month - 1 || calendar.getUTCDate() !== day) {
    return false;
  }

  const time = new Date(value).getTime();
  return time >= OLDEST && time <= Date.now() + CLOCK_SKEW_MS;
}
