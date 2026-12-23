import type { HiringPipelineItem } from '@/types';

function getSafeMeetingUrl(value: string): string {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : '';
  } catch {
    return '';
  }
}

function escapeIcsText(value: string): string {
  return value
    .replaceAll('\\', '\\\\')
    .replaceAll(';', '\\;')
    .replaceAll(',', '\\,')
    .replace(/\r?\n/g, '\\n');
}

export function downloadInterviewCalendar(pipeline: HiringPipelineItem): void {
  if (!pipeline.selectedSlot) return;
  const startAt = new Date(pipeline.selectedSlot.startAt)
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '');
  const endAt = new Date(pipeline.selectedSlot.endAt)
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '');
  const meetingUrl = getSafeMeetingUrl(pipeline.interviewDetails.meetingUrl);
  const details = pipeline.interviewDetails;
  const description = [
    details.formalMessage,
    meetingUrl ? `Join: ${meetingUrl}` : '',
  ]
    .filter(Boolean)
    .join('\n\n');
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Sale-Me//Interview//EN',
    'BEGIN:VEVENT',
    `UID:${pipeline.id}@sale-me`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')}`,
    `DTSTART:${startAt}`,
    `DTEND:${endAt}`,
    `SUMMARY:${escapeIcsText(`${pipeline.companyName} - ${pipeline.roleTitle}`)}`,
    `LOCATION:${escapeIcsText(details.locationOrPlatform || (meetingUrl ? 'Online interview' : ''))}`,
    `DESCRIPTION:${escapeIcsText(description)}`,
    ...(meetingUrl ? [`URL:${meetingUrl}`] : []),
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  const blob = new Blob([`${lines.join('\r\n')}\r\n`], {
    type: 'text/calendar;charset=utf-8',
  });
  const downloadUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = downloadUrl;
  link.download = `${pipeline.roleTitle.replace(/[^a-z0-9]+/gi, '-').toLowerCase() || 'interview'}.ics`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
}
