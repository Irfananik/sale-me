'use server';

import { revalidatePath } from 'next/cache';
import { Types } from 'mongoose';
import { requireRoleSession } from '@/lib/authGuard';
import { connectDB } from '@/lib/db';
import { Notification } from '@/models/Notification';
import { getNotificationLink } from '@/lib/notificationLinks';
import type { NotificationItem } from '@/types';

interface RawNotification {
  _id: Types.ObjectId;
  type: NotificationItem['type'];
  title: string;
  message: string;
  linkUrl?: string;
  actorCompanyName?: string;
  pipelineId?: string;
  candidateId?: string;
  isRead: boolean;
  createdAt: Date;
}

function serializeNotification(doc: RawNotification): NotificationItem {
  return {
    id: doc._id.toString(),
    type: doc.type,
    title: doc.title,
    message: doc.message,
    linkUrl: getNotificationLink(doc.type, doc.linkUrl, doc.pipelineId),
    actorCompanyName: doc.actorCompanyName || '',
    isRead: doc.isRead,
    createdAt: new Date(doc.createdAt).toISOString(),
    ...(doc.pipelineId ? { pipelineId: doc.pipelineId } : {}),
    ...(doc.candidateId ? { candidateId: doc.candidateId } : {}),
  };
}

export async function getMyNotifications(limit = 20): Promise<{
  items: NotificationItem[];
  unreadCount: number;
}> {
  const { session } = await requireRoleSession(
    ['candidate', 'recruiter', 'admin'],
    { allowPendingRecruiter: true }
  );
  await connectDB();
  const safeLimit = Number.isInteger(limit) ? Math.min(Math.max(limit, 1), 100) : 20;
  const [docs, unreadCount] = await Promise.all([
    Notification.find({ recipientUserId: session.user.id })
      .sort({ createdAt: -1 })
      .limit(safeLimit)
      .lean<RawNotification[]>(),
    Notification.countDocuments({ recipientUserId: session.user.id, isRead: false }),
  ]);
  return { items: docs.map(serializeNotification), unreadCount };
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  const { session } = await requireRoleSession(
    ['candidate', 'recruiter', 'admin'],
    { allowPendingRecruiter: true }
  );
  if (!Types.ObjectId.isValid(notificationId)) {
    throw new Error('Invalid notification ID.');
  }
  await connectDB();
  await Notification.updateOne(
    { _id: new Types.ObjectId(notificationId), recipientUserId: session.user.id },
    { $set: { isRead: true } }
  );
  revalidatePath('/notifications');
}

export async function markAllNotificationsRead(): Promise<void> {
  const { session } = await requireRoleSession(
    ['candidate', 'recruiter', 'admin'],
    { allowPendingRecruiter: true }
  );
  await connectDB();
  await Notification.updateMany(
    { recipientUserId: session.user.id, isRead: false },
    { $set: { isRead: true } }
  );
  revalidatePath('/notifications');
}
