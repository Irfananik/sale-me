import mongoose, { Types } from 'mongoose';
import { NextResponse } from 'next/server';
import type { Document as MongoDocument } from 'mongodb';
import { connectDB } from '@/lib/db';
import { AdminProfile } from '@/models/AdminProfile';
import { CandidateProfile } from '@/models/CandidateProfile';
import { RecruiterProfile } from '@/models/RecruiterProfile';
import type { UserPublicProfileData } from '@/types/publicProfile';

interface PublicAccount extends MongoDocument {
  name?: unknown;
  image?: unknown;
  role?: unknown;
  status?: unknown;
  deletedAt?: Date | null;
}

type PublicProfileContext = {
  params: Promise<{ id: string }>;
};

function safeString(value: unknown, maxLength = 2000): string {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : '';
}

function safeSkills(value: unknown): string[] {
  return Array.isArray(value)
    ? value
        .filter((skill): skill is string => typeof skill === 'string')
        .map((skill) => skill.trim())
        .filter(Boolean)
        .slice(0, 5)
    : [];
}

export async function GET(
  _request: Request,
  { params }: PublicProfileContext
) {
  const { id } = await params;
  if (!Types.ObjectId.isValid(id)) {
    return NextResponse.json({ error: 'Invalid user ID.' }, { status: 400 });
  }

  await connectDB();
  const database = mongoose.connection.db;
  if (!database) {
    throw new Error('MongoDB connection is not available.');
  }
  const account = await database.collection<PublicAccount>('user').findOne(
    { _id: new Types.ObjectId(id), deletedAt: null },
    { projection: { name: 1, image: 1, role: 1, status: 1, deletedAt: 1 } }
  );
  if (
    !account ||
    account.status === 'suspended' ||
    (account.role !== 'candidate' &&
      account.role !== 'recruiter' &&
      account.role !== 'admin')
  ) {
    return NextResponse.json({ error: 'Public profile not found.' }, { status: 404 });
  }

  const profile: UserPublicProfileData = {
    id,
    name: safeString(account.name, 120) || 'sale-me member',
    avatar: safeString(account.image, 204800),
    role:
      account.role === 'admin'
        ? 'ADMIN'
        : account.role === 'recruiter'
          ? 'RECRUITER'
          : 'CANDIDATE',
    isVerified: account.role === 'admin',
    title: '',
    designation: '',
    companyName: '',
    location: '',
    bio: '',
    headline: '',
    topSkills: [],
    viewProfileUrl: null,
  };

  if (account.role === 'candidate') {
    const candidate = await CandidateProfile.findOne({
      userId: id,
      isPublished: { $ne: false },
    })
      .select('fullName avatarUrl headline bio skills location isVerifiedByAdmin')
      .lean<{
        fullName?: string;
        avatarUrl?: string;
        headline?: string;
        bio?: string;
        skills?: string[];
        location?: string;
        isVerifiedByAdmin?: boolean;
      } | null>();
    if (!candidate) {
      return NextResponse.json(
        { error: 'Public profile not found.' },
        { status: 404 }
      );
    }
    profile.name = safeString(candidate.fullName, 120) || profile.name;
    profile.avatar = safeString(candidate.avatarUrl, 204800) || profile.avatar;
    profile.headline = safeString(candidate.headline, 240);
    profile.bio = safeString(candidate.bio);
    profile.location = safeString(candidate.location, 160);
    profile.topSkills = safeSkills(candidate.skills);
    profile.isVerified = candidate.isVerifiedByAdmin === true;
  } else if (account.role === 'recruiter') {
    const recruiter = await RecruiterProfile.findOne({ userId: id })
      .select('fullName avatarUrl jobTitle companyName location bio isVerifiedByAdmin')
      .lean<{
        fullName?: string;
        avatarUrl?: string;
        jobTitle?: string;
        companyName?: string;
        location?: string;
        bio?: string;
        isVerifiedByAdmin?: boolean;
      } | null>();
    if (recruiter) {
      profile.name = safeString(recruiter.fullName, 120) || profile.name;
      profile.avatar = safeString(recruiter.avatarUrl, 204800) || profile.avatar;
      profile.title = safeString(recruiter.jobTitle, 160);
      profile.companyName = safeString(recruiter.companyName, 160);
      profile.location = safeString(recruiter.location, 160);
      profile.bio = safeString(recruiter.bio);
      profile.isVerified = recruiter.isVerifiedByAdmin === true;
    }
  } else {
    const admin = await AdminProfile.findOne({ userId: id })
      .select('fullName avatarUrl jobTitle bio')
      .lean<{
        fullName?: string;
        avatarUrl?: string;
        jobTitle?: string;
        bio?: string;
      } | null>();
    if (admin) {
      profile.name = safeString(admin.fullName, 120) || profile.name;
      profile.avatar = safeString(admin.avatarUrl, 204800) || profile.avatar;
      profile.designation = safeString(admin.jobTitle, 160);
      profile.bio = safeString(admin.bio);
    }
  }

  return NextResponse.json(profile);
}
