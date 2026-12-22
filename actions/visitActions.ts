'use server';

import mongoose from 'mongoose';
import { requireRoleSession } from '@/lib/authGuard';
import { connectDB } from '@/lib/db';
import { createNotification } from '@/lib/notifications';
import { CandidateProfile } from '@/models/CandidateProfile';
import { ProfileVisit } from '@/models/ProfileVisit';
import { RecruiterProfile } from '@/models/RecruiterProfile';

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === 11000
  );
}

export async function recordCandidateProfileVisit(
  candidateUserId: string
): Promise<void> {
  const { session } = await requireRoleSession(['recruiter'], {
    allowPendingRecruiter: true,
  });
  const candidateId = candidateUserId.trim();
  if (!candidateId || candidateId === session.user.id) return;

  await connectDB();
  if (!mongoose.Types.ObjectId.isValid(candidateId)) {
    throw new Error('Candidate profile is unavailable.');
  }
  const database = mongoose.connection.db;
  if (!database) throw new Error('MongoDB connection is not available.');
  const [candidateProfile, candidateAccount] = await Promise.all([
    CandidateProfile.exists({
      userId: candidateId,
      isPublished: { $ne: false },
    }),
    database.collection('user').findOne({
      _id: new mongoose.Types.ObjectId(candidateId),
      role: 'candidate',
      status: { $ne: 'suspended' },
      deletedAt: null,
    }),
  ]);
  if (!candidateProfile || !candidateAccount) {
    throw new Error('Candidate profile is unavailable.');
  }
  const recruiter = await RecruiterProfile.findOne({ userId: session.user.id })
    .select('companyName')
    .lean<{ companyName?: string } | null>();
  const companyName =
    recruiter?.companyName?.trim() || session.user.name?.trim() || 'Recruiter';
  const visitDateKey = new Date().toISOString().slice(0, 10);

  try {
    await ProfileVisit.create({
      candidateUserId: candidateId,
      recruiterUserId: session.user.id,
      companyName,
      visitDateKey,
    });
  } catch (error) {
    if (isDuplicateKeyError(error)) return;
    throw error;
  }

  await createNotification({
    recipientUserId: candidateId,
    type: 'profile_visit',
    title: 'Profile Viewed',
    message: `${companyName} viewed your profile`,
    actorCompanyName: companyName,
    linkUrl: '/candidate',
    dedupeKey: `profile_visit:${session.user.id}:${visitDateKey}`,
  });
}

