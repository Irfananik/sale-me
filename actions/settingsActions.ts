'use server';

import { headers, cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import mongoose from 'mongoose';
import type { PreferredLocale, PreferredTheme } from '@/types';
import { auth } from '@/lib/auth';
import { requireRoleSession } from '@/lib/authGuard';
import { connectDB } from '@/lib/db';
import { CandidateProfile } from '@/models/CandidateProfile';

interface AccountSettingsDocument {
  preferredTheme?: PreferredTheme;
  preferredLocale?: PreferredLocale;
}

export async function getMySettings(): Promise<{
  preferredTheme: PreferredTheme;
  preferredLocale: PreferredLocale;
}> {
  const { session } = await requireRoleSession(
    ['candidate', 'recruiter', 'admin'],
    { allowPendingRecruiter: true }
  );
  await connectDB();
  const database = mongoose.connection.db;
  if (!database) throw new Error('MongoDB connection is not available.');
  const user = await database
    .collection<AccountSettingsDocument>('user')
    .findOne(
      { _id: new mongoose.Types.ObjectId(session.user.id) },
      { projection: { preferredTheme: 1, preferredLocale: 1 } }
    );
  return {
    preferredTheme:
      user?.preferredTheme === 'light' || user?.preferredTheme === 'dark'
        ? user.preferredTheme
        : 'system',
    preferredLocale: user?.preferredLocale === 'ja' ? 'ja' : 'en',
  };
}

export async function updateMyPreferences(input: {
  preferredTheme: PreferredTheme;
  preferredLocale: PreferredLocale;
}): Promise<void> {
  const { session } = await requireRoleSession(
    ['candidate', 'recruiter', 'admin'],
    { allowPendingRecruiter: true }
  );
  if (
    !['light', 'dark', 'system'].includes(input.preferredTheme) ||
    !['en', 'ja'].includes(input.preferredLocale)
  ) {
    throw new Error('Invalid account preference.');
  }
  await connectDB();
  const database = mongoose.connection.db;
  if (!database) throw new Error('MongoDB connection is not available.');
  await database.collection('user').updateOne(
    { _id: new mongoose.Types.ObjectId(session.user.id) },
    {
      $set: {
        preferredTheme: input.preferredTheme,
        preferredLocale: input.preferredLocale,
      },
    }
  );
  (await cookies()).set('NEXT_LOCALE', input.preferredLocale, {
    path: '/',
    maxAge: 31_536_000,
    sameSite: 'lax',
  });
}

export async function softDeleteMyAccount(confirmation: string): Promise<never> {
  if (confirmation !== 'DELETE') {
    throw new Error('Type DELETE to confirm account deactivation.');
  }
  const { session } = await requireRoleSession(
    ['candidate', 'recruiter', 'admin'],
    { allowPendingRecruiter: true }
  );
  await connectDB();
  const database = mongoose.connection.db;
  if (!database) throw new Error('MongoDB connection is not available.');
  const timestamp = Date.now();
  const result = await database.collection('user').updateOne(
    { _id: new mongoose.Types.ObjectId(session.user.id), deletedAt: null },
    {
      $set: {
        deletedAt: new Date(timestamp),
        email: `deleted_${timestamp}_${session.user.email || session.user.id}`,
        name: 'Deleted User',
        image: '',
      },
    }
  );
  if (result.matchedCount !== 1) {
    throw new Error('The account could not be deactivated.');
  }
  await CandidateProfile.updateOne(
    { userId: session.user.id },
    { $set: { isPublished: false } }
  );
  await auth.api.signOut({ headers: await headers() });
  const cookieStore = await cookies();
  for (const cookieName of [
    'better-auth.session_token',
    '__Secure-better-auth.session_token',
    'better-auth.session_data',
    '__Secure-better-auth.session_data',
  ]) {
    cookieStore.delete(cookieName);
  }
  redirect('/');
}
