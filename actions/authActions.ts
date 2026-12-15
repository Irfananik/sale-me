'use server';

import type { UserRole } from '@/types';
import type { Document as MongoDocument } from 'mongodb';
import { adminEmails, auth, client } from '@/lib/auth';

type LoginEmailEligibility =
  | { eligible: true; role: UserRole }
  | { eligible: false; error: string };

interface AuthDatabaseUser extends MongoDocument {
  email: string;
  role?: string;
}

function isUserRole(role: unknown): role is UserRole {
  return role === 'candidate' || role === 'recruiter' || role === 'admin';
}

export async function checkLoginEmailEligibility(
  emailInput: string
): Promise<LoginEmailEligibility> {
  const email = emailInput.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { eligible: false, error: 'Enter a valid email address.' };
  }

  const isAllowlistedAdmin = adminEmails.includes(email);
  const userCollection = client.db().collection<AuthDatabaseUser>('user');
  const existingUser = await userCollection.findOne({ email });

  if (existingUser) {
    const role = isAllowlistedAdmin
      ? 'admin'
      : isUserRole(existingUser.role)
        ? existingUser.role
        : 'candidate';
    return { eligible: true, role };
  }

  if (!isAllowlistedAdmin) {
    return {
      eligible: false,
      error: 'No account exists for this email. Register as a Candidate or Recruiter first.',
    };
  }

  const internalAdapter = (await auth.$context).internalAdapter;
  await internalAdapter.createUser(
    {
      email,
      name: email.slice(0, email.indexOf('@')) || 'Admin',
      emailVerified: false,
      role: 'admin',
      status: 'active',
    },
    { method: 'email-otp' }
  );

  return { eligible: true, role: 'admin' };
}
