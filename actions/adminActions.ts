'use server';

import { createHash, randomInt, timingSafeEqual } from 'node:crypto';
import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import mongoose, { Types } from 'mongoose';
import type { Document as MongoDocument } from 'mongodb';
import type {
  AccountStatus,
  AdminInvitationOverviewItem,
  AdminMessageThreadItem,
  AdminProfileItem,
  AdminRosterItem,
  CommunicationSenderRole,
  PlatformAnnouncementItem,
} from '@/types';
import type {
  AdminActivityRow,
  AdminDashboardData,
  AdminFeedbackRow,
  ManagedUserRow,
} from '@/types/admin';
import { auth } from '@/lib/auth';
import { requireRoleSession } from '@/lib/authGuard';
import { connectDB } from '@/lib/db';
import { isPersonalEmailAddress } from '@/lib/emailDomains';
import { validateDataUrlImage } from '@/lib/validateDataUrlImage';
import { sendOtpEmail } from '@/lib/mailer';
import { AdminLog } from '@/models/AdminLog';
import { AdminMessage } from '@/models/AdminMessage';
import { AdminOtpRequest } from '@/models/AdminOtpRequest';
import { AdminProfile } from '@/models/AdminProfile';
import { PlatformAnnouncement } from '@/models/PlatformAnnouncement';
import { CandidateProfile } from '@/models/CandidateProfile';
import { FeedbackNote } from '@/models/FeedbackNote';
import { InterviewInvite } from '@/models/InterviewInvite';
import { RecruiterProfile } from '@/models/RecruiterProfile';
import { Notification } from '@/models/Notification';
import { ensureUserPublicId, generateRolePublicId } from '@/lib/publicId';

type AuthSession = NonNullable<Awaited<ReturnType<typeof auth.api.getSession>>>;

interface BetterAuthUserDocument extends MongoDocument {
  name?: string;
  email?: string;
  role?: string;
  status?: string;
  image?: string | null;
  companyName?: string;
  createdAt?: Date | string;
  publicId?: string;
  deletedAt?: Date | null;
}

interface RawCandidateProfile {
  _id: Types.ObjectId;
  userId?: string;
  fullName?: string;
  avatarUrl?: string;
  isPublished?: boolean;
  isVerifiedByAdmin?: boolean;
}

interface RawRecruiterProfile {
  _id: Types.ObjectId;
  userId: string;
  companyName?: string;
  companyLogoUrl?: string;
  isVerifiedByAdmin?: boolean;
}

interface RawInterviewInvite {
  _id: Types.ObjectId;
  candidateId: Types.ObjectId;
  recruiterId?: string;
  recruiterName?: string;
  companyName?: string;
  jobRole?: string;
  status?: 'pending' | 'accepted' | 'declined';
  hiddenForCandidate?: boolean;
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

interface RawAdminLog {
  _id: Types.ObjectId;
  adminName?: string;
  description?: string;
  createdAt?: Date | string;
}

interface RawAdminMessage {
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
    senderRole: CommunicationSenderRole;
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
  createdAt: Date;
}

async function requireAdminSession(): Promise<AuthSession> {
  const { session } = await requireRoleSession(['admin']);
  return session;
}

function getUserCollection() {
  const database = mongoose.connection.db;
  if (!database) {
    throw new Error('MongoDB connection is not available.');
  }
  return database.collection<BetterAuthUserDocument>('user');
}

function normalizeStatus(status?: string): AccountStatus {
  if (status === 'suspended' || status === 'pending_approval') return status;
  return 'active';
}

function serializeCreatedAt(value?: Date | string): string {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toISOString();
}

function getActorName(session: AuthSession): string {
  return session.user.name || session.user.email || 'Platform Administrator';
}

async function logActivity(session: AuthSession, description: string): Promise<void> {
  await AdminLog.create({
    adminName: getActorName(session),
    description,
  });
}

function revalidateAdminAndPublic(): void {
  revalidatePath('/admin');
  revalidatePath('/');
}

function serializeMessageThread(thread: RawAdminMessage): AdminMessageThreadItem {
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

export async function getAdminDashboardData(): Promise<AdminDashboardData> {
  const session = await requireAdminSession();
  await connectDB();

  const userCollection = getUserCollection();
  const currentUserId = session.user.id;
  if (!Types.ObjectId.isValid(currentUserId)) {
    throw new Error('Administrator account has an invalid user ID.');
  }

  const currentUser = await userCollection.findOne({
    _id: new Types.ObjectId(currentUserId),
    role: 'admin',
  });
  if (!currentUser) {
    throw new Error('Administrator account not found.');
  }

  let currentProfile = await AdminProfile.findOne({ userId: currentUserId }).lean();
  if (!currentProfile) {
    currentProfile = await AdminProfile.create({
      userId: currentUserId,
      fullName: currentUser.name || 'System Administrator',
      avatarUrl: currentUser.image || '',
    }).then((profile) => profile.toObject());
    await logActivity(session, 'Created the starter administrator profile.');
  }
  if (!currentProfile) {
    throw new Error('Unable to load the administrator profile.');
  }

  const allUsers = await userCollection
    .find({})
    .sort({ createdAt: -1 })
    .toArray();
  await Promise.all(
    allUsers.map(async (user) => {
      if (user.publicId || user.deletedAt != null) return;
      user.publicId = (await ensureUserPublicId(user._id.toString())) || undefined;
    })
  );
  const recruiterUserIds = allUsers
    .filter((user) => user.role === 'recruiter')
    .map((user) => user._id.toString());

  const [
    allCandidateProfiles,
    recruiterProfiles,
    rawInvitations,
    rawNotes,
    rawThreads,
    rawAnnouncements,
    rawActivities,
    adminProfiles,
  ] = await Promise.all([
    CandidateProfile.find()
      .select('_id userId fullName avatarUrl isPublished isVerifiedByAdmin')
      .lean<RawCandidateProfile[]>(),
    recruiterUserIds.length
      ? RecruiterProfile.find({ userId: { $in: recruiterUserIds } })
          .select('_id userId companyName companyLogoUrl isVerifiedByAdmin')
          .lean<RawRecruiterProfile[]>()
      : Promise.resolve([] as RawRecruiterProfile[]),
    InterviewInvite.find().sort({ createdAt: -1 }).lean<RawInterviewInvite[]>(),
    FeedbackNote.find().sort({ createdAt: -1 }).lean<RawFeedbackNote[]>(),
    AdminMessage.find().sort({ updatedAt: -1 }).lean<RawAdminMessage[]>(),
    PlatformAnnouncement.find().sort({ createdAt: -1 }).limit(100).lean<RawPlatformAnnouncement[]>(),
    AdminLog.find().sort({ createdAt: -1 }).limit(12).lean<RawAdminLog[]>(),
    AdminProfile.find().lean(),
  ]);

  const usersById = new Map(
    allUsers.map((user) => [user._id.toString(), user])
  );
  const candidatesById = new Map(
    allCandidateProfiles.map((candidate) => [candidate._id.toString(), candidate])
  );
  const candidatesByUserId = new Map(
    allCandidateProfiles
      .filter((candidate) => candidate.userId)
      .map((candidate) => [candidate.userId as string, candidate])
  );
  const adminProfilesByUserId = new Map(
    adminProfiles.map((profile) => [profile.userId, profile])
  );

  const currentAdmin: AdminProfileItem = {
    userId: currentUserId,
    email: currentUser.email || session.user.email || '',
    fullName: currentProfile.fullName,
    publicId: currentUser.publicId,
    avatarUrl: currentProfile.avatarUrl || '',
    jobTitle: currentProfile.jobTitle || 'System Administrator',
    bio: currentProfile.bio || '',
  };

  const adminRoster: AdminRosterItem[] = allUsers
    .filter((user) => user.role === 'admin')
    .map((user) => {
      const profile = adminProfilesByUserId.get(user._id.toString());
      return {
        userId: user._id.toString(),
        email: user.email || '',
        fullName: user.name || profile?.fullName || 'Administrator',
        publicId: user.publicId,
        avatarUrl: profile?.avatarUrl || user.image || '',
        jobTitle: profile?.jobTitle || 'System Administrator',
        status: normalizeStatus(user.status),
      };
    });

  const users: ManagedUserRow[] = allUsers
    .filter((user) => user.role === 'candidate' || user.role === 'recruiter')
    .map((user) => {
      const id = user._id.toString();
      const role = user.role === 'recruiter' ? 'recruiter' : 'candidate';
      const candidate =
        role === 'candidate' ? candidatesByUserId.get(id) : undefined;
      const recruiter = recruiterProfiles.find((profile) => profile.userId === id);
      return {
        id,
        name: user.name || '',
        publicId: user.publicId,
        email: user.email || '',
        avatarUrl: user.image || candidate?.avatarUrl || '',
        role,
        status: normalizeStatus(user.status),
        createdAt: serializeCreatedAt(user.createdAt),
        isPersonalEmail: role === 'recruiter' && isPersonalEmailAddress(user.email || ''),
        candidateProfileId: candidate?._id.toString() || null,
        isPublished: candidate ? candidate.isPublished !== false : false,
        isVerifiedByAdmin: candidate?.isVerifiedByAdmin === true,
        companyName: recruiter?.companyName || user.companyName || '',
        recruiterProfileId: recruiter?._id.toString(),
        isRecruiterVerified: Boolean(recruiter?.isVerifiedByAdmin),
      };
    });

  const invitations: AdminInvitationOverviewItem[] = rawInvitations.map((invite) => {
    const candidate = candidatesById.get(invite.candidateId.toString());
    const candidateUser = candidate?.userId
      ? usersById.get(candidate.userId)
      : undefined;
    const recruiterUser =
      (invite.recruiterId ? usersById.get(invite.recruiterId) : undefined) ||
      allUsers.find(
        (user) =>
          user.name?.trim().toLowerCase() === invite.recruiterName?.trim().toLowerCase()
      );
    const recruiterProfile = recruiterProfiles.find(
      (profile) =>
        profile.userId === invite.recruiterId ||
        profile._id.toString() === invite.recruiterId
    );
    return {
      id: invite._id.toString(),
      recruiterName: recruiterUser?.name || invite.recruiterName || 'Recruiter',
      recruiterEmail: recruiterUser?.email || '',
      companyName: invite.companyName || '',
      companyLogoUrl: recruiterProfile?.companyLogoUrl || '',
      candidateName: candidate?.fullName || 'Candidate unavailable',
      candidateEmail: candidateUser?.email || '',
      jobTitle: invite.jobRole || 'Software Engineer',
      status: invite.status || 'pending',
      hiddenForCandidate: invite.hiddenForCandidate === true,
      createdAt: serializeCreatedAt(invite.createdAt),
    };
  });

  const comments: AdminFeedbackRow[] = rawNotes.map((note) => ({
    id: note._id.toString(),
    candidateName:
      candidatesById.get(note.candidateId.toString())?.fullName ||
      'Candidate unavailable',
    recruiterName: note.recruiterName || '',
    companyName: note.companyName || '',
    comment: note.comment || '',
    createdAt: serializeCreatedAt(note.createdAt),
    isFlagged: Boolean(note.isFlagged),
  }));

  const activities: AdminActivityRow[] = rawActivities.map((activity) => ({
    id: activity._id.toString(),
    adminName: activity.adminName || 'Admin',
    description: activity.description || '',
    createdAt: serializeCreatedAt(activity.createdAt),
  }));
  const announcements: PlatformAnnouncementItem[] = rawAnnouncements.map((announcement) => ({
    id: announcement._id.toString(),
    title: announcement.title,
    message: announcement.message,
    audience: announcement.audience,
    severity: announcement.severity,
    createdByAdminName: announcement.createdByAdminName,
    createdAt: serializeCreatedAt(announcement.createdAt),
  }));

  return {
    currentAdmin,
    adminRoster,
    users,
    invitations,
    comments,
    messageThreads: rawThreads.map(serializeMessageThread),
    announcements,
    activities,
  };
}

export async function updateAdminProfile(payload: {
  fullName: string;
  avatarUrl: string;
  jobTitle: string;
  bio: string;
}): Promise<{ success: boolean; error?: string }> {
  const session = await requireAdminSession();
  const fullName = payload.fullName.trim();
  const jobTitle = payload.jobTitle.trim();
  const bio = payload.bio.trim();
  const avatarUrl = payload.avatarUrl.trim();
  if (!fullName || fullName.length > 120 || !jobTitle || jobTitle.length > 120 || bio.length > 2000) {
    return { success: false, error: 'Enter valid profile details.' };
  }
  if (avatarUrl.startsWith('data:')) {
    const validation = validateDataUrlImage(avatarUrl);
    if (!validation.valid) {
      return {
        success: false,
        error: validation.tooLarge
          ? 'Profile photo must be 100 KB or smaller.'
          : 'Choose a supported PNG, JPG, or WebP profile photo.',
      };
    }
  } else if (avatarUrl) {
    try {
      const avatarUrlObject = new URL(avatarUrl);
      if (avatarUrlObject.protocol !== 'https:' && avatarUrlObject.protocol !== 'http:') {
        return { success: false, error: 'Profile image URLs must use HTTP or HTTPS.' };
      }
    } catch {
      return { success: false, error: 'Enter a valid profile image URL.' };
    }
  }

  await connectDB();
  await AdminProfile.findOneAndUpdate(
    { userId: session.user.id },
    {
      $set: { fullName, avatarUrl, jobTitle, bio },
      $setOnInsert: { userId: session.user.id },
    },
    { upsert: true, returnDocument: 'after', runValidators: true, setDefaultsOnInsert: true }
  );
  await auth.api.updateUser({
    headers: await headers(),
    body: { name: fullName, image: avatarUrl },
  });
  await logActivity(session, `Updated administrator profile for ${fullName}.`);
  revalidatePath('/admin');
  revalidatePath('/');
  return { success: true };
}

function hashAdminOtp(email: string, otp: string): string {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret) throw new Error('BETTER_AUTH_SECRET is required for administrator OTP verification.');
  return createHash('sha256').update(`${secret}:${email}:${otp}`).digest('hex');
}

export async function requestNewAdminOtp(
  nameInput: string,
  emailInput: string
): Promise<{ success: boolean; error?: string }> {
  const session = await requireAdminSession();
  const name = nameInput.trim();
  const email = emailInput.trim().toLowerCase();
  if (name.length < 2 || name.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { success: false, error: 'Enter a valid name and email address.' };
  }

  await connectDB();
  const userCollection = getUserCollection();
  const existingUser = await userCollection.findOne({ email });
  if (existingUser?.role === 'admin') {
    return { success: false, error: 'This email is already an administrator.' };
  }

  const now = new Date();
  const previousRequest = await AdminOtpRequest.findOne({
    email,
    requestedByUserId: session.user.id,
    createdAt: { $gte: new Date(now.getTime() - 60_000) },
  }).lean();
  if (previousRequest) {
    return { success: false, error: 'Please wait a minute before requesting another code.' };
  }

  const otp = randomInt(0, 1_000_000).toString().padStart(6, '0');
  await AdminOtpRequest.deleteMany({
    email,
    requestedByUserId: session.user.id,
  });
  const otpRequest = await AdminOtpRequest.create({
    email,
    name,
    codeHash: hashAdminOtp(email, otp),
    requestedByUserId: session.user.id,
    expiresAt: new Date(now.getTime() + 10 * 60_000),
  });

  try {
    await sendOtpEmail({ to: email, otp, type: 'admin-onboarding' });
  } catch (error) {
    await AdminOtpRequest.deleteOne({ _id: otpRequest._id });
    throw error;
  }

  await logActivity(session, `Requested administrator onboarding verification for ${email}.`);
  return { success: true };
}

export async function verifyAndCreateAdmin(
  emailInput: string,
  otpInput: string
): Promise<{ success: boolean; error?: string }> {
  const session = await requireAdminSession();
  const email = emailInput.trim().toLowerCase();
  const otp = otpInput.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !/^\d{6}$/.test(otp)) {
    return { success: false, error: 'Enter a valid email address and 6-digit code.' };
  }

  await connectDB();
  const otpRequest = await AdminOtpRequest.findOne({
    email,
    requestedByUserId: session.user.id,
    expiresAt: { $gt: new Date() },
  }).lean();
  if (!otpRequest) {
    return { success: false, error: 'The verification code expired. Request a new code.' };
  }
  const submittedHash = Buffer.from(hashAdminOtp(email, otp), 'hex');
  const storedHash = Buffer.from(otpRequest.codeHash, 'hex');
  if (
    submittedHash.length !== storedHash.length ||
    !timingSafeEqual(submittedHash, storedHash)
  ) {
    return { success: false, error: 'The verification code is incorrect.' };
  }

  const consumed = await AdminOtpRequest.deleteOne({
    _id: otpRequest._id,
    codeHash: otpRequest.codeHash,
  });
  if (consumed.deletedCount !== 1) {
    return { success: false, error: 'This verification code has already been used.' };
  }

  const userCollection = getUserCollection();
  const existingUser = await userCollection.findOne({ email });
  const now = new Date();
  let userId: string;
  if (existingUser) {
    userId = existingUser._id.toString();
    const publicId =
      existingUser.role === 'admin' && typeof existingUser.publicId === 'string'
        ? existingUser.publicId
        : await generateRolePublicId('admin');
    await userCollection.updateOne(
      { _id: existingUser._id },
      { $set: { role: 'admin', status: 'active', publicId, updatedAt: now } }
    );
  } else {
    const inserted = await userCollection.insertOne({
      name: otpRequest.name,
      email,
      emailVerified: true,
      image: '',
      role: 'admin',
      publicId: await generateRolePublicId('admin'),
      companyName: '',
      status: 'active',
      createdAt: now,
      updatedAt: now,
    });
    userId = inserted.insertedId.toString();
  }

  await AdminProfile.findOneAndUpdate(
    { userId },
    {
      $setOnInsert: {
        userId,
        fullName: existingUser?.name || otpRequest.name,
        avatarUrl: existingUser?.image || '',
      },
    },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
  );
  await logActivity(session, `Added ${email} as a platform administrator.`);
  revalidatePath('/admin');
  return { success: true };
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
  if (!Types.ObjectId.isValid(userId)) {
    return { success: false, error: 'Account not found.' };
  }

  await connectDB();
  const userCollection = getUserCollection();
  const objectId = new Types.ObjectId(userId);
  const user = await userCollection.findOne({ _id: objectId });
  if (!user) return { success: false, error: 'Account not found.' };
  if (user._id.toString() === session.user.id && nextStatus !== 'active') {
    return { success: false, error: 'You cannot suspend or disable your own administrator account.' };
  }
  if (user.status === nextStatus) return { success: true };

  if (user.role === 'admin' && user.status === 'active' && nextStatus !== 'active') {
    const activeAdminCount = await userCollection.countDocuments({
      role: 'admin',
      status: 'active',
    });
    if (activeAdminCount <= 1) {
      return { success: false, error: 'Cannot suspend the last active administrator.' };
    }
  }

  const result = await userCollection.updateOne(
    { _id: objectId },
    { $set: { status: nextStatus, updatedAt: new Date() } }
  );
  if (result.matchedCount === 0) return { success: false, error: 'Account not found.' };

  await logActivity(
    session,
    `${nextStatus === 'active' ? 'Activated' : nextStatus === 'suspended' ? 'Suspended' : 'Set pending approval for'} account ${user.name || user.email || userId}.`
  );
  revalidateAdminAndPublic();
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
  if (!Types.ObjectId.isValid(targetUserId)) {
    return { success: false, error: 'Account not found.' };
  }

  await connectDB();
  const userCollection = getUserCollection();
  const objectId = new Types.ObjectId(targetUserId);
  const user = await userCollection.findOne({ _id: objectId });
  if (!user) return { success: false, error: 'Account not found.' };
  if (nextRole === 'admin' && user.role !== 'admin') {
    return {
      success: false,
      error: 'Use OTP-verified administrator onboarding to add an admin.',
    };
  }
  if (user._id.toString() === session.user.id && nextRole !== 'admin') {
    return { success: false, error: 'You cannot remove your own administrator access.' };
  }
  if (user.role === nextRole) return { success: true };
  if (
    user.role === 'admin' &&
    user.status === 'active' &&
    nextRole !== 'admin'
  ) {
    const activeAdminCount = await userCollection.countDocuments({
      role: 'admin',
      status: 'active',
    });
    if (activeAdminCount <= 1) {
      return { success: false, error: 'Cannot demote the last active administrator.' };
    }
  }

  await userCollection.updateOne(
    { _id: objectId },
    {
      $set: {
        role: nextRole,
        publicId: await generateRolePublicId(nextRole),
        ...(nextRole === 'admin' ? { status: 'active' } : {}),
        updatedAt: new Date(),
      },
    }
  );
  if (nextRole === 'admin') {
    await AdminProfile.findOneAndUpdate(
      { userId: targetUserId },
      {
        $setOnInsert: {
          userId: targetUserId,
          fullName: user.name || 'Administrator',
          avatarUrl: user.image || '',
        },
      },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
    );
  }

  await logActivity(
    session,
    `Changed ${user.name || user.email || 'member'} from ${user.role || 'candidate'} to ${nextRole}.`
  );
  revalidateAdminAndPublic();
  return { success: true };
}

export async function toggleCandidateProfileVisibility(
  profileId: string,
  isPublished: boolean
): Promise<{ success: boolean; error?: string }> {
  const session = await requireAdminSession();
  if (!Types.ObjectId.isValid(profileId)) {
    return { success: false, error: 'Candidate profile not found.' };
  }
  await connectDB();
  const profile = await CandidateProfile.findByIdAndUpdate(
    profileId,
    { $set: { isPublished } },
    { returnDocument: 'after' }
  ).select('fullName');
  if (!profile) return { success: false, error: 'Candidate profile not found.' };
  await logActivity(
    session,
    `${isPublished ? 'Published' : 'Unlisted'} candidate profile for ${profile.fullName}.`
  );
  revalidateAdminAndPublic();
  return { success: true };
}

export async function toggleCandidateAdminVerified(
  profileId: string,
  isVerifiedByAdmin: boolean
): Promise<{ success: boolean; error?: string }> {
  const session = await requireAdminSession();
  if (!Types.ObjectId.isValid(profileId)) {
    return { success: false, error: 'Candidate profile not found.' };
  }
  await connectDB();
  const profile = await CandidateProfile.findByIdAndUpdate(
    profileId,
    { $set: { isVerifiedByAdmin } },
    { returnDocument: 'after' }
  ).select('fullName');
  if (!profile) return { success: false, error: 'Candidate profile not found.' };
  await logActivity(
    session,
    `${isVerifiedByAdmin ? 'Verified' : 'Removed verification from'} candidate ${profile.fullName}.`
  );
  revalidateAdminAndPublic();
  return { success: true };
}

export async function toggleRecruiterAdminVerified(
  userId: string
): Promise<{ success: boolean; error?: string; isVerifiedByAdmin?: boolean }> {
  const session = await requireAdminSession();
  if (!Types.ObjectId.isValid(userId)) {
    return { success: false, error: 'Recruiter account not found.' };
  }

  await connectDB();
  const user = await getUserCollection().findOne({
    _id: new Types.ObjectId(userId),
    role: 'recruiter',
  });
  if (!user) return { success: false, error: 'Recruiter account not found.' };

  const existingProfile = await RecruiterProfile.findOne({ userId }).lean();
  let isVerifiedByAdmin: boolean;
  if (existingProfile) {
    isVerifiedByAdmin = !Boolean(existingProfile.isVerifiedByAdmin);
    await RecruiterProfile.updateOne(
      { _id: existingProfile._id },
      { $set: { isVerifiedByAdmin } }
    );
  } else {
    const starterProfile = await RecruiterProfile.findOneAndUpdate(
      { userId },
      {
        $setOnInsert: {
          userId,
          fullName: user.name?.trim() || 'Recruiter',
          companyName: user.companyName?.trim() || 'Independent Recruiter',
          isVerifiedByAdmin: true,
        },
      },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
    ).lean();
    if (!starterProfile) {
      throw new Error('Unable to create the recruiter profile.');
    }
    isVerifiedByAdmin = Boolean(starterProfile.isVerifiedByAdmin);
  }

  const recruiterName = user.name?.trim() || user.email || 'Recruiter';
  await logActivity(
    session,
    `${isVerifiedByAdmin ? 'Verified' : 'Removed verification from'} recruiter ${recruiterName}.`
  );
  revalidatePath('/admin');
  revalidatePath('/');
  revalidatePath('/recruiter');
  return { success: true, isVerifiedByAdmin };
}

export async function adminDeleteUserAccount(
  userId: string
): Promise<{ success: boolean; error?: string }> {
  const session = await requireAdminSession();
  if (!Types.ObjectId.isValid(userId)) {
    return { success: false, error: 'Account not found.' };
  }
  if (userId === session.user.id) {
    return { success: false, error: 'You cannot delete your own administrator account.' };
  }

  await connectDB();
  const userCollection = getUserCollection();
  const objectId = new Types.ObjectId(userId);
  const user = await userCollection.findOne({ _id: objectId });
  if (!user) return { success: false, error: 'Account not found.' };
  if (user.role === 'admin' && user.status === 'active') {
    const activeAdminCount = await userCollection.countDocuments({
      role: 'admin',
      status: 'active',
    });
    if (activeAdminCount <= 1) {
      return { success: false, error: 'Cannot delete the last active administrator.' };
    }
  }

  await logActivity(session, `Deleted account ${user.name || user.email || userId}.`);
  await userCollection.deleteOne({ _id: objectId });
  await Promise.all([
    CandidateProfile.deleteOne({ userId }),
    RecruiterProfile.deleteOne({ userId }),
    AdminProfile.deleteOne({ userId }),
    AdminMessage.deleteMany({ userId }),
  ]);
  revalidateAdminAndPublic();
  revalidatePath('/candidate');
  revalidatePath('/recruiter');
  return { success: true };
}

export async function adminDeleteInvitationBothSides(
  inviteId: string
): Promise<{ success: boolean; error?: string }> {
  const session = await requireAdminSession();
  if (!Types.ObjectId.isValid(inviteId)) {
    return { success: false, error: 'Invitation not found.' };
  }
  await connectDB();
  const invitation = await InterviewInvite.findByIdAndDelete(inviteId)
    .select('candidateId recruiterName jobRole')
    .lean<{ candidateId: Types.ObjectId; recruiterName?: string; jobRole?: string }>();
  if (!invitation) return { success: false, error: 'Invitation not found.' };

  await CandidateProfile.updateOne(
    { _id: invitation.candidateId, invitationsCount: { $gt: 0 } },
    { $inc: { invitationsCount: -1 } }
  );
  await logActivity(
    session,
    `Removed ${invitation.jobRole || 'interview'} invitation from ${invitation.recruiterName || 'Recruiter'}.`
  );
  revalidatePath('/admin');
  revalidatePath('/');
  revalidatePath('/candidate');
  revalidatePath('/candidate/invitations');
  revalidatePath('/recruiter/invitations');
  revalidatePath('/recruiter/pipeline');
  return { success: true };
}

export async function sendAdminMessageToUser(input: {
  userId: string;
  subject: string;
  reason: string;
  message: string;
}): Promise<{ success: boolean; error?: string }> {
  const session = await requireAdminSession();
  const subject = input.subject.trim();
  const reason = input.reason.trim() || 'Platform Notice';
  const message = input.message.trim();
  if (!Types.ObjectId.isValid(input.userId)) {
    return { success: false, error: 'Recipient account not found.' };
  }
  if (
    !subject ||
    subject.length > 160 ||
    reason.length > 80 ||
    !message ||
    message.length > 4000
  ) {
    return { success: false, error: 'Enter a subject and a message of up to 4,000 characters.' };
  }
  await connectDB();
  const recipient = await getUserCollection().findOne({
    _id: new Types.ObjectId(input.userId),
    role: { $in: ['candidate', 'recruiter'] },
  });
  if (!recipient) return { success: false, error: 'Candidate or recruiter account not found.' };

  const userRole = recipient.role === 'recruiter' ? 'recruiter' : 'candidate';
  await AdminMessage.create({
    userId: recipient._id.toString(),
    userName: recipient.name || 'Member',
    userEmail: recipient.email || '',
    userRole,
    subject,
    reason,
    isReadByUser: false,
    isReadByAdmin: true,
    replies: [
      {
        senderRole: 'admin',
        senderName: getActorName(session),
        message,
      },
    ],
  });
  await logActivity(session, `Sent a ${reason.toLowerCase()} message to ${recipient.email || recipient.name}.`);
  revalidatePath('/admin');
  revalidatePath('/candidate');
  revalidatePath('/recruiter');
  revalidatePath(`/${userRole}/support`);
  return { success: true };
}

function revalidateAnnouncementPaths(): void {
  revalidatePath('/admin');
  revalidatePath('/candidate');
  revalidatePath('/recruiter');
  revalidatePath('/candidate/support');
  revalidatePath('/recruiter/support');
}

export async function sendPlatformAnnouncement(input: {
  title: string;
  message: string;
  audience: 'all' | 'candidate' | 'recruiter';
  severity: 'info' | 'warning' | 'urgent';
}): Promise<{ success: boolean; error?: string }> {
  const { session } = await requireRoleSession(['admin']);
  if (
    !input ||
    typeof input.title !== 'string' ||
    typeof input.message !== 'string'
  ) {
    return { success: false, error: 'Enter a valid title, message, audience, and priority.' };
  }
  const title = input.title.trim();
  const message = input.message.trim();
  if (
    !title ||
    title.length > 160 ||
    !message ||
    message.length > 4000 ||
    !['all', 'candidate', 'recruiter'].includes(input.audience) ||
    !['info', 'warning', 'urgent'].includes(input.severity)
  ) {
    return {
      success: false,
      error: 'Enter a title and message, and choose a valid audience and priority.',
    };
  }

  await connectDB();
  const announcement = await PlatformAnnouncement.create({
    title,
    message,
    audience: input.audience,
    severity: input.severity,
    createdByAdminName: getActorName(session),
  });
  const roles = input.audience === 'all'
    ? ['candidate', 'recruiter', 'admin']
    : [input.audience];
  const recipients = await getUserCollection()
    .find({
      role: { $in: roles },
      status: { $ne: 'suspended' },
      deletedAt: null,
    })
    .project<{ _id: Types.ObjectId }>({ _id: 1 })
    .toArray();
  if (recipients.length) {
    await Notification.insertMany(
      recipients.map((recipient) => ({
        recipientUserId: recipient._id.toString(),
        type: 'news_posted',
        title,
        message,
        linkUrl: '/',
        dedupeKey: `news_posted:${announcement._id.toString()}`,
      }))
    );
  }
  await logActivity(session, `Broadcast "${title}" to ${input.audience} users.`);
  revalidateAnnouncementPaths();
  return { success: true };
}

export async function deletePlatformAnnouncement(
  id: string
): Promise<{ success: boolean; error?: string }> {
  const { session } = await requireRoleSession(['admin']);
  if (!Types.ObjectId.isValid(id)) {
    return { success: false, error: 'Announcement not found.' };
  }

  await connectDB();
  const announcement = await PlatformAnnouncement.findByIdAndDelete(id).lean<{
    title: string;
    audience: string;
  } | null>();
  if (!announcement) return { success: false, error: 'Announcement not found.' };

  await logActivity(session, `Deleted the "${announcement.title}" announcement.`);
  revalidateAnnouncementPaths();
  return { success: true };
}

export async function updateAdminMessageStatus(
  threadId: string,
  status: 'open' | 'resolved'
): Promise<{ success: boolean; error?: string }> {
  const { session } = await requireRoleSession(['admin']);
  if (
    !Types.ObjectId.isValid(threadId) ||
    (status !== 'open' && status !== 'resolved')
  ) {
    return { success: false, error: 'Choose a valid support thread status.' };
  }

  await connectDB();
  const thread = await AdminMessage.findOne({
    _id: new Types.ObjectId(threadId),
    initiatedBy: 'user',
  }).lean<RawAdminMessage | null>();
  if (!thread) return { success: false, error: 'User report not found.' };

  await AdminMessage.updateOne(
    { _id: thread._id, initiatedBy: 'user' },
    { $set: { status } }
  );
  await logActivity(
    session,
    `${status === 'resolved' ? 'Resolved' : 'Reopened'} user report "${thread.subject}".`
  );
  revalidatePath('/admin');
  revalidatePath(`/${thread.userRole}/support`);
  return { success: true };
}

export async function replyToAdminMessage(
  threadId: string,
  messageInput: string
): Promise<{ success: boolean; error?: string }> {
  const { session, user } = await requireRoleSession(
    ['admin', 'candidate', 'recruiter'],
    { allowPendingRecruiter: true }
  );
  const role = user.role;
  const message = messageInput.trim();
  if (!Types.ObjectId.isValid(threadId) || !message || message.length > 4000) {
    return { success: false, error: 'Enter a valid reply of up to 4,000 characters.' };
  }
  await connectDB();
  const thread = await AdminMessage.findById(threadId).lean<RawAdminMessage | null>();
  if (!thread) return { success: false, error: 'Support thread not found.' };
  const isAdmin = role === 'admin';
  if (
    !isAdmin &&
    (thread.userId !== session.user.id || thread.userRole !== role)
  ) {
    return { success: false, error: 'You are not allowed to reply to this support thread.' };
  }

  await AdminMessage.updateOne(
    { _id: new Types.ObjectId(threadId) },
    {
      $push: {
        replies: {
          senderRole: role,
          senderName: session.user.name || session.user.email || 'Member',
          message,
          createdAt: new Date(),
        },
      },
      $set: isAdmin
        ? { isReadByUser: false, isReadByAdmin: true }
        : { isReadByAdmin: false, isReadByUser: true },
    }
  );
  await AdminLog.create({
    adminName: session.user.name || session.user.email || 'Member',
    description: `${isAdmin ? 'Replied to' : `${thread.userRole} replied to`} support thread "${thread.subject}".`,
  });
  revalidatePath('/admin');
  revalidatePath(`/${thread.userRole}`);
  revalidatePath(`/${thread.userRole}/support`);
  return { success: true };
}

export async function markAdminMessagesRead(
  role: 'admin' | 'user',
  threadId?: string
): Promise<{ success: boolean; error?: string }> {
  const { session, user } = await requireRoleSession(
    ['admin', 'candidate', 'recruiter'],
    { allowPendingRecruiter: true }
  );
  const sessionRole = user.role;
  if (
    (role === 'admin' && sessionRole !== 'admin') ||
    (role === 'user' && sessionRole !== 'candidate' && sessionRole !== 'recruiter')
  ) {
    return { success: false, error: 'You are not allowed to mark these messages as read.' };
  }
  if (threadId && !Types.ObjectId.isValid(threadId)) {
    return { success: false, error: 'Support thread not found.' };
  }

  await connectDB();
  const filter: Record<string, unknown> = role === 'admin'
    ? { isReadByAdmin: false }
    : { userId: session.user.id, isReadByUser: false };
  if (threadId) filter._id = new Types.ObjectId(threadId);

  const result = await AdminMessage.updateMany(filter, {
    $set: role === 'admin' ? { isReadByAdmin: true } : { isReadByUser: true },
  });
  if (result.modifiedCount > 0) {
    await AdminLog.create({
      adminName: getActorName(session),
      description: `${role === 'admin' ? 'Viewed' : 'Member viewed'} ${result.modifiedCount} support message${result.modifiedCount === 1 ? '' : 's'}.`,
    });
  }
  revalidatePath('/admin');
  revalidatePath('/candidate');
  revalidatePath('/recruiter');
  return { success: true };
}

export async function adminDeleteFeedbackNote(
  feedbackId: string
): Promise<{ success: boolean; error?: string }> {
  const session = await requireAdminSession();
  if (!Types.ObjectId.isValid(feedbackId)) {
    return { success: false, error: 'Feedback note not found.' };
  }

  await connectDB();
  const note = await FeedbackNote.findByIdAndDelete(feedbackId)
    .lean<RawFeedbackNote | null>();
  if (!note) return { success: false, error: 'Feedback note not found.' };

  await CandidateProfile.updateOne(
    { _id: note.candidateId, feedbackCount: { $gt: 0 } },
    { $inc: { feedbackCount: -1 } }
  );
  await logActivity(
    session,
    `Removed feedback from ${note.recruiterName || 'Unknown recruiter'}.`
  );
  revalidatePath('/admin');
  revalidatePath('/');
  revalidatePath('/candidate');
  revalidatePath('/candidate/insights');
  revalidatePath('/recruiter/feedback');
  return { success: true };
}
