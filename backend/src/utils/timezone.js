/**
 * Validates whether an IANA timezone string is supported by Intl.DateTimeFormat.
 * @param {string} timezone
 * @returns {boolean}
 */
export function isValidTimezone(timezone) {
  if (!timezone || typeof timezone !== 'string') return false;
  try {
    Intl.DateTimeFormat(undefined, { timeZone: timezone });
    return true;
  } catch {
    return false;
  }
}

/**
 * Formats a Date into a YYYY-MM-DD local date key for the given IANA timezone.
 * Prevents UTC midnight boundary drift in daily nutrition calculations.
 * @param {Date|string|number} [date]
 * @param {string} [timezone='UTC']
 * @returns {string}
 */
export function toLocalDateKey(date = new Date(), timezone = 'UTC') {
  const resolvedTz = isValidTimezone(timezone) ? timezone : 'UTC';
  const d = date instanceof Date ? date : new Date(date);

  if (Number.isNaN(d.getTime())) {
    throw new Error('Invalid date provided to toLocalDateKey');
  }

  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: resolvedTz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(d);

  const year = parts.find((p) => p.type === 'year')?.value;
  const month = parts.find((p) => p.type === 'month')?.value;
  const day = parts.find((p) => p.type === 'day')?.value;

  return `${year}-${month}-${day}`;
}
