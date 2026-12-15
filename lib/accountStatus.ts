import { headers } from 'next/headers';
import mongoose from 'mongoose';
import type { Document as MongoDocument } from 'mongodb';
import { auth } from '@/lib/auth';
import { connectDB } from '@/lib/db';

interface AccountDocument extends MongoDocument {
  status?: unknown;
}

export async function getCurrentAccountAccessStatus(): Promise<
  'unauthenticated' | 'active' | 'suspended'
> {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user?.id) {
    return 'unauthenticated';
  }

  if (!mongoose.Types.ObjectId.isValid(session.user.id)) {
    return 'unauthenticated';
  }

  await connectDB();
  const database = mongoose.connection.db;
  if (!database) {
    throw new Error('MongoDB connection is not available.');
  }

  const account = await database
    .collection<AccountDocument>('user')
    .findOne(
      { _id: new mongoose.Types.ObjectId(session.user.id) },
      { projection: { status: 1 } }
    );

  if (!account) {
    return 'unauthenticated';
  }

  return account.status === 'suspended' ? 'suspended' : 'active';
}
