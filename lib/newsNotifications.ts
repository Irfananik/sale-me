import 'server-only';

import { createNotification } from '@/lib/notifications';

export async function notifyNewsOwner(input: {
  postId: string;
  recipientUserId: string;
  actorUserId: string;
  actorName: string;
  title: string;
  message: string;
}): Promise<void> {
  if (input.recipientUserId === input.actorUserId) return;

  await createNotification({
    recipientUserId: input.recipientUserId,
    type: 'news_posted',
    title: input.title,
    message: input.message,
    linkUrl: `/news#post-${input.postId}`,
    actorCompanyName: input.actorName,
  });
}
