'use server';

import type { Types } from 'mongoose';
import type { AdminMessageThreadItem } from '@/types';
import { requireRoleSession } from '@/lib/authGuard';
import { connectDB } from '@/lib/db';
import { AdminMessage } from '@/models/AdminMessage';

interface RawSupportThread {
  _id: Types.ObjectId;
  userId: string;
  userName: string;
  userEmail: string;
  userRole: 'candidate' | 'recruiter';
  subject: string;
  reason: string;
  isReadByUser: boolean;
  isReadByAdmin: boolean;
  replies: Array<{
    _id?: Types.ObjectId;
    senderRole: 'admin' | 'candidate' | 'recruiter';
    senderName: string;
    message: string;
    createdAt: Date;
  }>;
  createdAt: Date;
  updatedAt: Date;
}

function serializeThread(thread: RawSupportThread): AdminMessageThreadItem {
  return {
    id: thread._id.toString(),
    userId: thread.userId,
    userName: thread.userName,
    userEmail: thread.userEmail,
    userRole: thread.userRole,
    subject: thread.subject,
    reason: thread.reason,
    isReadByUser: thread.isReadByUser,
    isReadByAdmin: thread.isReadByAdmin,
    replies: thread.replies.map((reply) => ({
      id: reply._id?.toString() || '',
      senderRole: reply.senderRole,
      senderName: reply.senderName,
      message: reply.message,
      createdAt: reply.createdAt.toISOString(),
    })),
    createdAt: thread.createdAt.toISOString(),
    updatedAt: thread.updatedAt.toISOString(),
  };
}

export async function getUnreadAdminMessagesCount(): Promise<number> {
  const { session } = await requireRoleSession(
    ['candidate', 'recruiter'],
    { allowPendingRecruiter: true }
  );
  await connectDB();
  return AdminMessage.countDocuments({
    userId: session.user.id,
    isReadByUser: false,
  });
}

export async function getUserSupportThreads(): Promise<AdminMessageThreadItem[]> {
  const { session } = await requireRoleSession(
    ['candidate', 'recruiter'],
    { allowPendingRecruiter: true }
  );
  await connectDB();
  const threads = await AdminMessage.find({ userId: session.user.id })
    .sort({ updatedAt: -1 })
    .lean<RawSupportThread[]>();
  return threads.map(serializeThread);
}
