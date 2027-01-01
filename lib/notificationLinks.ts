import type { NotificationType } from '@/types';

const fallbackLinks: Record<NotificationType, string> = {
  profile_visit: '/candidate',
  invite_received: '/candidate/invitations',
  assessment_assigned: '/candidate/invitations',
  deadline_reminder: '/notifications',
  deadline_missed: '/notifications',
  hiring_update: '/notifications',
  news_posted: '/news',
  message: '/admin',
  admin_message: '/candidate/support',
};

export function isSafeInternalNotificationLink(link: unknown): link is string {
  if (
    typeof link !== 'string' ||
    !link.startsWith('/') ||
    link.startsWith('//') ||
    /[\\\u0000-\u001f]/.test(link)
  ) {
    return false;
  }

  try {
    return new URL(link, 'https://sale-me.invalid').origin === 'https://sale-me.invalid';
  } catch {
    return false;
  }
}

export function getNotificationLink(
  type: NotificationType,
  link: unknown,
  pipelineId?: string
): string {
  if (isSafeInternalNotificationLink(link)) return link;

  if (type === 'assessment_assigned' && pipelineId && /^[\da-f]{24}$/i.test(pipelineId)) {
    return `/candidate/assessments/${pipelineId}`;
  }

  return fallbackLinks[type];
}
