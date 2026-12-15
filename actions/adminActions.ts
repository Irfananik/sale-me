'use server';

import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import mongoose, { Types } from 'mongoose';
import type { Document as MongoDocument } from 'mongodb';
import type { AccountStatus } from '@/types';
import type {
  AdminActivityRow,
  AdminFeedbackRow,
  ManagedUserRow,
} from '@/types/admin';
import { auth } from '@/lib/auth';
import { connectDB } from '@/lib/db';
import { AdminLog } from '@/models/AdminLog';
import { CandidateProfile } from '@/models/CandidateProfile';
import { FeedbackNote } from '@/models/FeedbackNote';

type AuthSession = NonNullable<Awaited<ReturnType<typeof auth.api.getSession>>>;

interface BetterAuthUserDocument extends MongoDocument {
  name?: string;
  email?: string;
  role?: string;
  status?: string;
  createdAt?: Date | string;
}

interface RawFeedbackNote {
  _id: Types.ObjectId;
  candidateId: Types.ObjectId;
  recruiterName?: string;
  companyName?: string;
  comment?: string;
  createdAt?: Date | string;
  isFlagged?: boolean;
}

interface CandidateNameDocument {
  _id: Types.ObjectId;
  fullName?: string;
}

interface RawAdminLog {
  _id: Types.ObjectId;
  adminName?: string;
  description?: string;
  createdAt?: Date | string;
}

async function requireAdminSession(): Promise<AuthSession> {
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  const role = (session?.user as { role?: string } | undefined)?.role;

  if (!session?.user?.id || role !== 'admin') {
    throw new Error('Unauthorized: Admin access required.');
  }

  return session;
}

function getUserCollection() {
  const database = mongoose.connection.db;
  if (!database) {
    throw new Error('MongoDB connection is not available.');
  }

  return database.collection<BetterAuthUserDocument>('user');
}

function serializeCreatedAt(value?: Date | string): string {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toISOString();
}

export async function getAdminDashboardData(): Promise<{
  users: ManagedUserRow[];
  comments: AdminFeedbackRow[];
  activities: AdminActivityRow[];
}> {
  await requireAdminSession();
  await connectDB();

  const userDocuments = await getUserCollection()
    .find({})
    .sort({ createdAt: -1 })
    .toArray();

  const users: ManagedUserRow[] = userDocuments.map((doc) => ({
    id: doc._id.toString(),
    name: doc.name || '',
    email: doc.email || '',
    role:
      doc.role === 'admin'
        ? 'admin'
        : doc.role === 'recruiter'
          ? 'recruiter'
          : 'candidate',
    status:
      doc.status === 'suspended' || doc.status === 'pending_approval'
        ? doc.status
        : 'active',
    createdAt: serializeCreatedAt(doc.createdAt),
  }));

  const rawNotes = await FeedbackNote.find()
    .sort({ createdAt: -1 })
    .lean<RawFeedbackNote[]>();
  const candidateProfiles = rawNotes.length
    ? await CandidateProfile.find({
        _id: { $in: rawNotes.map((note) => note.candidateId) },
      })
        .select({ fullName: 1 })
        .lean<CandidateNameDocument[]>()
    : [];
  const candidateNames = new Map(
    candidateProfiles.map((candidate) => [
      candidate._id.toString(),
      candidate.fullName || 'Candidate',
    ])
  );
  const comments: AdminFeedbackRow[] = rawNotes.map((note) => ({
    id: note._id.toString(),
    candidateName: candidateNames.get(note.candidateId.toString()) || 'Candidate unavailable',
    recruiterName: note.recruiterName || '',
    companyName: note.companyName || '',
    comment: note.comment || '',
    createdAt: serializeCreatedAt(note.createdAt),
    isFlagged: Boolean(note.isFlagged),
  }));

  const rawActivities = await AdminLog.find()
    .sort({ createdAt: -1 })
    .limit(10)
    .lean<RawAdminLog[]>();
  const activities: AdminActivityRow[] = rawActivities.map((activity) => ({
    id: activity._id.toString(),
    adminName: activity.adminName || 'Admin',
    description: activity.description || '',
    createdAt: serializeCreatedAt(activity.createdAt),
  }));

  return { users, comments, activities };
}

export async function updateUserAccountStatus(
  userId: string,
  nextStatus: AccountStatus
): Promise<{ success: boolean; error?: string }> {
  const session = await requireAdminSession();
  if (
    nextStatus !== 'active' &&
    nextStatus !== 'pending_approval' &&
    nextStatus !== 'suspended'
  ) {
    return { success: false, error: 'Invalid account status.' };
  }
  if (!mongoose.Types.ObjectId.isValid(userId)) {
    return { success: false, error: 'Account not found.' };
  }

  await connectDB();
  const userCollection = getUserCollection();
  const objectId = new mongoose.Types.ObjectId(userId);
  const user = await userCollection.findOne({
    _id: objectId,
    role: { $ne: 'admin' },
  });
  if (!user) {
    return { success: false, error: 'Account not found.' };
  }

  const result = await userCollection.updateOne(
    { _id: objectId, role: { $ne: 'admin' } },
    { $set: { status: nextStatus } }
  );
  if (result.matchedCount === 0) {
    return { success: false, error: 'Account not found.' };
  }

  const statusDescription =
    nextStatus === 'active' ? 'Approved / Activated' : 'Suspended';
  await AdminLog.create({
    adminName: session.user.name || session.user.email,
    description: `${statusDescription} account for ${user.name || user.email || 'Unknown user'}`,
  });

  revalidatePath('/admin');
  revalidatePath('/');
  return { success: true };
}

export async function updateUserRole(
  targetUserId: string,
  nextRole: 'candidate' | 'recruiter' | 'admin'
): Promise<{ success: boolean; error?: string }> {
  const session = await requireAdminSession();
  if (
    nextRole !== 'candidate' &&
    nextRole !== 'recruiter' &&
    nextRole !== 'admin'
  ) {
    return { success: false, error: 'Invalid account role.' };
  }
  if (!mongoose.Types.ObjectId.isValid(targetUserId)) {
    return { success: false, error: 'Account not found.' };
  }

  await connectDB();
  const userCollection = getUserCollection();
  const objectId = new mongoose.Types.ObjectId(targetUserId);
  const user = await userCollection.findOne({ _id: objectId });
  if (!user) {
    return { success: false, error: 'Account not found.' };
  }
  if (user.role === nextRole) {
    return { success: true };
  }

  if (user.role === 'admin' && nextRole !== 'admin') {
    const activeAdminCount = await userCollection.countDocuments({
      role: 'admin',
      status: 'active',
    });
    if (activeAdminCount <= 1) {
      return {
        success: false,
        error: 'Cannot demote the last active administrator.',
      };
    }
  }

  const result = await userCollection.updateOne(
    { _id: objectId },
    { $set: { role: nextRole } }
  );
  if (result.matchedCount === 0) {
    return { success: false, error: 'Account not found.' };
  }

  await AdminLog.create({
    adminName: session.user.name || session.user.email,
    description: `Changed role for ${user.name || user.email || 'Unknown user'} from ${user.role || 'candidate'} to ${nextRole}`,
  });

  revalidatePath('/admin');
  revalidatePath('/');
  return { success: true };
}

export async function adminDeleteFeedbackNote(
  feedbackId: string
): Promise<{ success: boolean; error?: string }> {
  const session = await requireAdminSession();
  if (!mongoose.Types.ObjectId.isValid(feedbackId)) {
    return { success: false, error: 'Feedback note not found.' };
  }

  await connectDB();
  const note = await FeedbackNote.findByIdAndDelete(feedbackId).lean<RawFeedbackNote>();
  if (!note) {
    return { success: false, error: 'Feedback note not found.' };
  }

  await CandidateProfile.updateOne(
    { _id: note.candidateId, feedbackCount: { $gt: 0 } },
    { $inc: { feedbackCount: -1 } }
  );
  await AdminLog.create({
    adminName: session.user.name || session.user.email,
    description: `Removed feedback from ${note.recruiterName || 'Unknown recruiter'}`,
  });

  revalidatePath('/admin');
  revalidatePath('/');
  revalidatePath('/candidate');
  revalidatePath('/candidate/insights');
  revalidatePath('/recruiter/feedback');
  return { success: true };
}
