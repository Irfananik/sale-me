'use server';

import { headers } from 'next/headers';
import { ObjectId, type Document as MongoDocument } from 'mongodb';
import type { UserRole } from '@/types';
import { adminEmails, auth, client } from '@/lib/auth';
import { isPersonalEmailAddress } from '@/lib/emailDomains';
import { generateRolePublicId } from '@/lib/publicId';

type LoginUserStatus =
  | { status: 'eligible'; role: UserRole }
  | { status: 'suspended'; message: string }
  | { status: 'not-found'; message: string };

interface AuthDatabaseUser extends MongoDocument {
  email: string;
  role?: string;
  status?: string;
  profileSetupPending?: boolean;
  deletedAt?: Date | null;
}

function isUserRole(role: unknown): role is UserRole {
  return role === 'candidate' || role === 'recruiter' || role === 'admin';
}

export async function checkLoginUserStatus(
  emailInput: string
): Promise<LoginUserStatus> {
  const email = emailInput.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return {
      status: 'not-found',
      message: 'Enter a valid email address.',
    };
  }

  const isAllowlistedAdmin = adminEmails.includes(email);
  const userCollection = client.db().collection<AuthDatabaseUser>('user');
  const existingUser = await userCollection.findOne({ email });

  if (existingUser?.status === 'suspended') {
    return {
      status: 'suspended',
      message: 'Your account has been suspended. Please contact platform administration.',
    };
  }
  if (existingUser?.deletedAt != null) {
    return {
      status: 'suspended',
      message: 'This account has been deactivated.',
    };
  }

  if (existingUser) {
    const role = isAllowlistedAdmin
      ? 'admin'
      : isUserRole(existingUser.role)
        ? existingUser.role
        : 'candidate';
    return { status: 'eligible', role };
  }

  if (isAllowlistedAdmin) {
    return { status: 'eligible', role: 'admin' };
  }

  return {
    status: 'not-found',
    message:
      'No account found for this email. Please create an account first to choose Candidate or Recruiter',
  };
}

export async function checkRegistrationEmailStatus(
  emailInput: string
): Promise<{ available: true } | { available: false; message: string }> {
  const email = emailInput.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return {
      available: false,
      message: 'Enter a valid email address.',
    };
  }

  if (adminEmails.includes(email)) {
    return {
      available: false,
      message: 'This email is reserved for platform administration. Please sign in instead.',
    };
  }

  const existingUser = await client
    .db()
    .collection<AuthDatabaseUser>('user')
    .findOne({ email });
  if (existingUser) {
    return {
      available: false,
      message: 'An account already exists for this email. Please sign in instead.',
    };
  }

  return { available: true };
}

export async function completePasswordlessRegistration(input: {
  name: string;
  role: 'candidate' | 'recruiter';
  companyName: string;
}): Promise<{ success: true } | { success: false; message: string }> {
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  if (!session?.user?.id || !session.user.email) {
    return {
      success: false,
      message: 'Your sign-in expired. Please request a new verification code.',
    };
  }

  const name = input.name.trim();
  const companyName = input.companyName.trim();
  if (
    !name ||
    (input.role !== 'candidate' && input.role !== 'recruiter') ||
    (input.role === 'recruiter' && !companyName)
  ) {
    return { success: false, message: 'Please provide valid account details.' };
  }
  if (adminEmails.includes(session.user.email.toLowerCase())) {
    return {
      success: false,
      message: 'This email is reserved for platform administration. Please sign in instead.',
    };
  }
  if (!ObjectId.isValid(session.user.id)) {
    return { success: false, message: 'Unable to complete account registration.' };
  }

  const result = await client
    .db()
    .collection<AuthDatabaseUser>('user')
    .updateOne(
      {
        _id: new ObjectId(session.user.id),
        email: session.user.email.toLowerCase(),
        role: { $ne: 'admin' },
        profileSetupPending: true,
      },
      {
        $set: {
          name,
          role: input.role,
          companyName: input.role === 'recruiter' ? companyName : '',
          status:
            input.role === 'recruiter' && isPersonalEmailAddress(session.user.email)
              ? 'pending_approval'
              : 'active',
          profileSetupPending: false,
          publicId: await generateRolePublicId(input.role),
        },
      }
    );

  if (result.matchedCount !== 1) {
    return {
      success: false,
      message: 'This email already has an account. Please sign in instead.',
    };
  }

  return { success: true };
}
