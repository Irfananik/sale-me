'use server';

import { headers } from 'next/headers';
import type { Types } from 'mongoose';
import type { AdminMessageThreadItem } from '@/types';
import { auth } from '@/lib/auth';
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

async function getSignedInUser() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  const role = (session?.user as { role?: string } | undefined)?.role;
  if (
    !session?.user?.id ||
    (role !== 'candidate' && role !== 'recruiter')
  ) {
    return null;
  }
  return { session, role };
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
  const user = await getSignedInUser();
  if (!user) return 0;
  await connectDB();
  return AdminMessage.countDocuments({
    userId: user.session.user.id,
    isReadByUser: false,
  });
}

export async function getUserSupportThreads(): Promise<AdminMessageThreadItem[]> {
  const user = await getSignedInUser();
  if (!user) {
    throw new Error('Only signed-in candidates and recruiters can access support messages.');
  }
  await connectDB();
  const threads = await AdminMessage.find({ userId: user.session.user.id })
    .sort({ updatedAt: -1 })
    .lean<RawSupportThread[]>();
  return threads.map(serializeThread);
}
