const dateFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
});

const interviewDateFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
});

const timeFormatter = new Intl.DateTimeFormat('en-US', {
  hour: 'numeric',
  minute: '2-digit',
});

function parseDate(value?: string | Date | null): Date | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function getCalendarDay(date: Date): number {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
}

export function formatProfessionalDateTime(
  isoString?: string | Date | null
): string {
  const date = parseDate(isoString);
  if (!date) return 'Date unavailable';

  const dayDifference = Math.round(
    (getCalendarDay(new Date()) - getCalendarDay(date)) / 86_400_000
  );
  const time = timeFormatter.format(date);
  if (dayDifference === 0) return `Today at ${time}`;
  if (dayDifference === 1) return `Yesterday at ${time}`;
  return `${dateFormatter.format(date)} · ${time}`;
}

export function formatInterviewDateTime(
  isoString?: string | Date | null
): string {
  const date = parseDate(isoString);
  if (!date) return 'Date unavailable';
  return `${interviewDateFormatter.format(date)} · ${timeFormatter.format(date)}`;
}

export function formatRelativeTime(
  isoString?: string | Date | null
): string {
  const date = parseDate(isoString);
  if (!date) return 'Date unavailable';

  const elapsedMilliseconds = Date.now() - date.getTime();
  if (elapsedMilliseconds < 0) return dateFormatter.format(date);
  if (elapsedMilliseconds < 60_000) return 'Just now';
  if (elapsedMilliseconds < 3_600_000) {
    return `${Math.floor(elapsedMilliseconds / 60_000)}m ago`;
  }
  if (elapsedMilliseconds < 86_400_000) {
    return `${Math.floor(elapsedMilliseconds / 3_600_000)}h ago`;
  }
  return dateFormatter.format(date);
}

export function formatDateTimeLabel(
  isoString?: string | Date | null
): string {
  const relative = formatRelativeTime(isoString);
  const exact = formatProfessionalDateTime(isoString);
  return relative === exact ? exact : `${relative} · ${exact}`;
}
