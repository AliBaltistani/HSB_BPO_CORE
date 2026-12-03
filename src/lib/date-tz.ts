import { formatInTimeZone, fromZonedTime, toZonedTime } from "date-fns-tz";
import { endOfDay, startOfDay } from "date-fns";

export const DEFAULT_APP_TIMEZONE = "Europe/Paris";

/**
 * Compute UTC [startOfToday, endOfToday] bounds corresponding to the business timezone.
 */
export function getDayBoundsInTimezone(
  referenceDate: Date = new Date(),
  timeZone: string = DEFAULT_APP_TIMEZONE
): { startOfDayUtc: Date; endOfDayUtc: Date } {
  const zonedNow = toZonedTime(referenceDate, timeZone);
  const zonedStart = startOfDay(zonedNow);
  const zonedEnd = endOfDay(zonedNow);

  return {
    startOfDayUtc: fromZonedTime(zonedStart, timeZone),
    endOfDayUtc: fromZonedTime(zonedEnd, timeZone),
  };
}

/**
 * Format a UTC Date into a localized display string in the operational timezone.
 */
export function formatDateTimeInTz(
  value: Date | string | null | undefined,
  pattern: string = "dd/MM/yyyy HH:mm",
  timeZone: string = DEFAULT_APP_TIMEZONE
): string {
  if (!value) return "";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "";
  return formatInTimeZone(date, timeZone, pattern);
}

/**
 * Convert a datetime-local HTML input string ("YYYY-MM-DDTHH:mm") interpreted in the
 * operational timezone into a UTC Date. Returns null for empty/invalid values.
 */
export function parseLocalDateTimeInput(
  input: string | null | undefined,
  timeZone: string = DEFAULT_APP_TIMEZONE
): Date | null {
  if (!input || !input.trim()) return null;
  const trimmed = input.trim();
  const hasOffset = /(?:Z|[+-]\d{2}:\d{2})$/i.test(trimmed);
  const parsed = hasOffset ? new Date(trimmed) : fromZonedTime(trimmed, timeZone);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}
