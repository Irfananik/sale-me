import 'server-only';

import { Types } from 'mongoose';
import { connectDB } from '@/lib/db';
import { Notification } from '@/models/Notification';
import { getNotificationLink } from '@/lib/notificationLinks';
import type { NotificationType } from '@/types';

export interface CreateNotificationInput {
  recipientUserId: string;
  type: NotificationType;
  title: string;
  message: string;
  linkUrl?: string;
  actorCompanyName?: string;
  dedupeKey?: string;
  pipelineId?: string;
  candidateId?: string;
}

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === 11000
  );
}

export async function createNotification(
  input: CreateNotificationInput
): Promise<void> {
  if (!Types.ObjectId.isValid(input.recipientUserId)) {
    throw new Error('Cannot create a notification for an invalid user ID.');
  }
  const recipientUserId = new Types.ObjectId(input.recipientUserId).toString();
  await connectDB();
  const notification = {
    recipientUserId,
    type: input.type,
    title: input.title,
    message: input.message,
    linkUrl: getNotificationLink(input.type, input.linkUrl, input.pipelineId),
    actorCompanyName: input.actorCompanyName || '',
    dedupeKey: input.dedupeKey || '',
    isRead: false,
    ...(input.pipelineId ? { pipelineId: input.pipelineId } : {}),
    ...(input.candidateId ? { candidateId: input.candidateId } : {}),
  };

  if (input.dedupeKey) {
    try {
      await Notification.updateOne(
        { recipientUserId, dedupeKey: input.dedupeKey },
        { $setOnInsert: notification },
        { upsert: true }
      );
    } catch (error) {
      if (isDuplicateKeyError(error)) return;
      throw error;
    }
    return;
  }

  await Notification.create(notification);
}
