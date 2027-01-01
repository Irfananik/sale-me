'use server';

import mongoose, { Types } from 'mongoose';
import type { Document as MongoDocument } from 'mongodb';
import { revalidatePath } from 'next/cache';
import type { AdminMessageThreadItem, PlatformAnnouncementItem } from '@/types';
import { requireRoleSession } from '@/lib/authGuard';
import { connectDB } from '@/lib/db';
import { AdminMessage } from '@/models/AdminMessage';
import { PlatformAnnouncement } from '@/models/PlatformAnnouncement';
import { sendUrgentSupportAlertEmail } from '@/lib/mailer';
import { notifyAdminsOfUserMessage } from '@/lib/adminMessageNotifications';

interface AdminEmailRecord extends MongoDocument {
  email?: unknown;
}

interface RawSupportThread {
  _id: Types.ObjectId;
  userId: string;
  userName: string;
  userEmail: string;
  userRole: 'candidate' | 'recruiter';
  subject: string;
  reason: string;
  initiatedBy?: 'admin' | 'user';
  status?: 'open' | 'resolved';
  isUrgent?: boolean;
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

interface RawPlatformAnnouncement {
  _id: Types.ObjectId;
  title: string;
  message: string;
  audience: 'all' | 'candidate' | 'recruiter';
  severity: 'info' | 'warning' | 'urgent';
  createdByAdminName: string;
  readByUserIds: string[];
  createdAt: Date;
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
    initiatedBy: thread.initiatedBy || 'admin',
    status: thread.status || 'open',
    isUrgent: thread.isUrgent === true,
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
  const { session, user } = await requireRoleSession(
    ['candidate', 'recruiter'],
    { allowPendingRecruiter: true }
  );
  const userRole = user.role === 'recruiter' ? 'recruiter' : 'candidate';
  await connectDB();
  const [unreadThreads, unreadAnnouncements] = await Promise.all([
    AdminMessage.countDocuments({
      userId: session.user.id,
      isReadByUser: false,
    }),
    PlatformAnnouncement.countDocuments({
      audience: { $in: ['all', userRole] as const },
      readByUserIds: { $nin: [session.user.id] },
    }),
  ]);
  return unreadThreads + unreadAnnouncements;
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

export async function getUserAnnouncementsAndUnreadCount(): Promise<{
  announcements: PlatformAnnouncementItem[];
  unreadCount: number;
}> {
  const { session, user } = await requireRoleSession(
    ['candidate', 'recruiter'],
    { allowPendingRecruiter: true }
  );
  const userRole = user.role === 'recruiter' ? 'recruiter' : 'candidate';
  await connectDB();
  const announcements = await PlatformAnnouncement.find({
    audience: { $in: ['all', userRole] as const },
  })
    .sort({ createdAt: -1 })
    .lean<RawPlatformAnnouncement[]>();
  const items = announcements.map((announcement) => ({
    id: announcement._id.toString(),
    title: announcement.title,
    message: announcement.message,
    audience: announcement.audience,
    severity: announcement.severity,
    createdByAdminName: announcement.createdByAdminName,
    createdAt: announcement.createdAt.toISOString(),
    isRead: announcement.readByUserIds.includes(session.user.id),
  }));
  return {
    announcements: items,
    unreadCount: items.filter((announcement) => !announcement.isRead).length,
  };
}

export async function markAnnouncementAsRead(
  announcementId: string
): Promise<{ success: boolean; error?: string }> {
  const { session, user } = await requireRoleSession(
    ['candidate', 'recruiter'],
    { allowPendingRecruiter: true }
  );
  const userRole = user.role === 'recruiter' ? 'recruiter' : 'candidate';
  if (!Types.ObjectId.isValid(announcementId)) {
    return { success: false, error: 'Announcement not found.' };
  }
  await connectDB();
  const result = await PlatformAnnouncement.updateOne(
    {
      _id: announcementId,
      audience: { $in: ['all', userRole] as const },
    },
    { $addToSet: { readByUserIds: session.user.id } }
  );
  if (result.matchedCount === 0) {
    return { success: false, error: 'Announcement not found.' };
  }

  revalidatePath(`/${userRole}`);
  revalidatePath(`/${userRole}/support`);
  return { success: true };
}

const SUPPORT_REASONS = [
  'Technical Issue',
  'Account / Verification',
  'Report Suspicious Activity',
  'Feedback / Suggestion',
] as const;

export async function createUserSupportTicket(input: {
  reason: string;
  subject: string;
  message: string;
  isUrgent?: boolean;
}): Promise<{ success: boolean; error?: string }> {
  const { session, user } = await requireRoleSession(
    ['candidate', 'recruiter'],
    { allowPendingRecruiter: true }
  );
  const userRole = user.role === 'recruiter' ? 'recruiter' : 'candidate';
  if (
    !input ||
    typeof input.reason !== 'string' ||
    typeof input.subject !== 'string' ||
    typeof input.message !== 'string' ||
    (input.isUrgent !== undefined && typeof input.isUrgent !== 'boolean')
  ) {
    return { success: false, error: 'Enter a category, subject, and message.' };
  }
  const reason = input.reason.trim();
  const subject = input.subject.trim();
  const message = input.message.trim();
  const isUrgent = input.isUrgent === true;
  if (
    !SUPPORT_REASONS.includes(reason as (typeof SUPPORT_REASONS)[number]) ||
    !subject ||
    subject.length > 160 ||
    !message ||
    message.length > 4000
  ) {
    return {
      success: false,
      error: 'Choose a category and enter a subject and message of up to 4,000 characters.',
    };
  }

  await connectDB();
  const ticket = await AdminMessage.create({
    userId: session.user.id,
    userName: session.user.name || session.user.email || 'Member',
    userEmail: session.user.email || '',
    userRole,
    subject,
    reason,
    initiatedBy: 'user',
    status: 'open',
    isUrgent,
    isReadByUser: true,
    isReadByAdmin: false,
    replies: [
      {
        senderRole: userRole,
        senderName: session.user.name || session.user.email || 'Member',
        message,
      },
    ],
  });
  await notifyAdminsOfUserMessage({
    senderUserId: session.user.id,
    senderName: session.user.name || session.user.email || 'Member',
    threadId: ticket._id.toString(),
    message,
    dedupeKey: `admin-message-${ticket._id.toString()}`,
  });
  if (reason === 'Report Suspicious Activity' || isUrgent) {
    try {
      const recipientSet = new Set<string>();
      for (const email of (process.env.ADMIN_EMAILS ?? '').split(',')) {
        const normalized = email.trim().toLowerCase();
        if (normalized) recipientSet.add(normalized);
      }

      const database = mongoose.connection.db;
      if (!database) {
        throw new Error('MongoDB connection is not available.');
      }
      const activeAdmins = await database
        .collection<AdminEmailRecord>('user')
        .find(
          { role: 'admin', status: { $ne: 'suspended' } },
          { projection: { email: 1 } }
        )
        .toArray();
      for (const admin of activeAdmins) {
        const normalized = String(admin.email ?? '').trim().toLowerCase();
        if (normalized) recipientSet.add(normalized);
      }

      await sendUrgentSupportAlertEmail({
        userName: session.user.name || session.user.email || 'Member',
        userEmail: session.user.email || '',
        userRole,
        reason,
        subject,
        message,
        ticketId: ticket._id.toString(),
        recipientEmails: Array.from(recipientSet),
      });
    } catch (err) {
      console.error('[support-alert-email]', err);
    }
  }
  revalidatePath('/admin');
  revalidatePath('/candidate/support');
  revalidatePath('/recruiter/support');
  return { success: true };
}
