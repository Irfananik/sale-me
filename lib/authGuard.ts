import 'server-only';

import mongoose, { Types } from 'mongoose';
import type { Document as MongoDocument } from 'mongodb';
import { headers } from 'next/headers';
import { connection } from 'next/server';
import { redirect } from 'next/navigation';
import type { UserRole } from '@/types';
import { auth } from '@/lib/auth';
import { connectDB } from '@/lib/db';
import { ensureUserPublicId } from '@/lib/publicId';

type AuthSession = NonNullable<Awaited<ReturnType<typeof auth.api.getSession>>>;

interface DatabaseAuthUser extends MongoDocument {
  _id: Types.ObjectId;
  role?: unknown;
  status?: unknown;
  name?: string;
  email?: string;
  publicId?: string;
  deletedAt?: Date | null;
}

const roleHome: Record<UserRole, string> = {
  admin: '/admin',
  recruiter: '/recruiter',
  candidate: '/candidate',
};

function isUserRole(role: unknown): role is UserRole {
  return role === 'candidate' || role === 'recruiter' || role === 'admin';
}

async function getCurrentDatabaseUser(): Promise<{
  session: AuthSession;
  user: DatabaseAuthUser;
} | null> {
  await connection();
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id || !Types.ObjectId.isValid(session.user.id)) {
    return null;
  }

  await connectDB();
  const database = mongoose.connection.db;
  if (!database) {
    throw new Error('MongoDB connection is not available.');
  }

  const user = await database
    .collection<DatabaseAuthUser>('user')
    .findOne(
      { _id: new Types.ObjectId(session.user.id) },
      { projection: { role: 1, status: 1, name: 1, email: 1, publicId: 1, deletedAt: 1 } }
    );

  if (!user) return null;
  const publicId = user.publicId || await ensureUserPublicId(session.user.id);
  return { session, user: { ...user, ...(publicId ? { publicId } : {}) } };
}

export async function getAuthenticatedRoleHome(): Promise<string | null> {
  const current = await getCurrentDatabaseUser();
  if (
    !current ||
    current.user.status === 'suspended' ||
    current.user.deletedAt != null ||
    !isUserRole(current.user.role)
  ) {
    return null;
  }
  return roleHome[current.user.role];
}

export async function requireRoleSession(
  allowedRoles: Array<'candidate' | 'recruiter' | 'admin'>,
  options?: { allowPendingRecruiter?: boolean }
): Promise<{ user: DatabaseAuthUser & { role: UserRole }; session: AuthSession }> {
  const current = await getCurrentDatabaseUser();
  if (!current) {
    redirect('/login');
  }

  const { user, session } = current;
  if (user.deletedAt != null) {
    redirect('/login?error=deactivated');
  }
  if (user.status === 'suspended') {
    redirect('/login?error=suspended');
  }
  if (!isUserRole(user.role)) {
    redirect('/login');
  }
  if (!allowedRoles.includes(user.role)) {
    redirect(roleHome[user.role]);
  }
  if (
    user.role === 'recruiter' &&
    user.status === 'pending_approval' &&
    options?.allowPendingRecruiter !== true
  ) {
    redirect('/recruiter?notice=pending_approval');
  }

  const role = user.role;
  return { user: { ...user, role }, session };
}
