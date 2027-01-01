import 'server-only';

import mongoose, { Types } from 'mongoose';
import type { Document as MongoDocument } from 'mongodb';
import { connectDB } from '@/lib/db';
import { createNotification } from '@/lib/notifications';

interface AdminNotificationRecipient extends MongoDocument {
  _id: Types.ObjectId;
}

function messagePreview(message: string): string {
  const characters = Array.from(message.replace(/\s+/g, ' ').trim());
  if (characters.length <= 100) return characters.join('');
  return `${characters.slice(0, 99).join('').trimEnd()}…`;
}

function validateThreadId(threadId: string): string {
  if (!Types.ObjectId.isValid(threadId)) {
    throw new Error('Cannot create a message notification for an invalid thread ID.');
  }
  return new Types.ObjectId(threadId).toString();
}

export async function notifyUserOfAdminMessage(input: {
  userId: string;
  userRole: 'candidate' | 'recruiter';
  threadId: string;
  senderName: string;
  message: string;
  dedupeKey: string;
}): Promise<void> {
  const threadId = validateThreadId(input.threadId);
  await createNotification({
    recipientUserId: input.userId,
    type: 'admin_message',
    title: 'New message from Admin',
    message: messagePreview(input.message),
    linkUrl: `/${input.userRole}/support?thread=${threadId}#thread-${threadId}`,
    actorCompanyName: input.senderName,
    dedupeKey: input.dedupeKey,
  });
}

export async function notifyAdminsOfUserMessage(input: {
  senderUserId: string;
  senderName: string;
  threadId: string;
  message: string;
  dedupeKey: string;
}): Promise<void> {
  if (!Types.ObjectId.isValid(input.senderUserId)) {
    throw new Error('Cannot create an admin notification for an invalid sender ID.');
  }
  const senderId = new Types.ObjectId(input.senderUserId);
  const threadId = validateThreadId(input.threadId);
  await connectDB();
  const database = mongoose.connection.db;
  if (!database) throw new Error('MongoDB connection is not available.');

  const admins = await database
    .collection<AdminNotificationRecipient>('user')
    .find(
      {
        _id: { $ne: senderId },
        role: 'admin',
        status: { $in: ['active', null] },
        deletedAt: null,
      },
      { projection: { _id: 1 } }
    )
    .toArray();

  await Promise.all(
    admins.map((admin) =>
      createNotification({
        recipientUserId: admin._id.toString(),
        type: 'message',
        title: `New message from ${input.senderName}`,
        message: messagePreview(input.message),
        linkUrl: `/admin?thread=${threadId}#thread-${threadId}`,
        actorCompanyName: input.senderName,
        dedupeKey: input.dedupeKey,
      })
    )
  );
}
