import 'server-only';

import mongoose from 'mongoose';
import { Counter } from '@/models/Counter';
import { connectDB } from '@/lib/db';
import type { UserRole } from '@/types';

const rolePrefixes: Record<UserRole, string> = {
  candidate: 'SMC',
  recruiter: 'SMR',
  admin: 'SMA',
};

interface PublicIdUser {
  _id: mongoose.Types.ObjectId;
  role?: UserRole;
  publicId?: string | null;
}

export async function generateRolePublicId(
  role: UserRole
): Promise<string> {
  await connectDB();
  const counter = await Counter.findByIdAndUpdate(
    `publicId_${role}`,
    { $inc: { seq: 1 } },
    { new: true, upsert: true }
  );
  if (!counter) {
    throw new Error(`Unable to generate a public ID for role "${role}".`);
  }
  return `${rolePrefixes[role]}-${String(counter.seq).padStart(6, '0')}`;
}

export async function ensureUserPublicId(userId: string): Promise<string | null> {
  if (!mongoose.Types.ObjectId.isValid(userId)) return null;
  await connectDB();

  const database = mongoose.connection.db;
  if (!database) throw new Error('MongoDB connection is not available.');

  const users = database.collection<PublicIdUser>('user');
  const id = new mongoose.Types.ObjectId(userId);
  const user = await users.findOne(
    { _id: id },
    { projection: { role: 1, publicId: 1 } }
  );
  if (!user) return null;
  if (typeof user.publicId === 'string' && user.publicId) return user.publicId;

  const role = user.role === 'recruiter' || user.role === 'admin' ? user.role : 'candidate';
  const publicId = await generateRolePublicId(role);
  await users.updateOne(
    {
      _id: id,
      $or: [{ publicId: { $exists: false } }, { publicId: null }, { publicId: '' }],
    },
    { $set: { publicId } }
  );
  const updatedUser = await users.findOne(
    { _id: id },
    { projection: { publicId: 1 } }
  );
  return typeof updatedUser?.publicId === 'string' ? updatedUser.publicId : null;
}
