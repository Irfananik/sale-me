import { Types } from 'mongoose';
import { NextResponse } from 'next/server';
import { requireRoleSession } from '@/lib/authGuard';
import { connectDB } from '@/lib/db';
import { Notification } from '@/models/Notification';

type NotificationReadRouteContext = {
  params: Promise<{ id: string }>;
};

export async function PATCH(
  _request: Request,
  { params }: NotificationReadRouteContext
) {
  const { id } = await params;
  if (!Types.ObjectId.isValid(id)) {
    return NextResponse.json(
      { error: 'Invalid notification ID.' },
      { status: 400 }
    );
  }

  const { session } = await requireRoleSession(
    ['candidate', 'recruiter', 'admin'],
    { allowPendingRecruiter: true }
  );
  await connectDB();
  const result = await Notification.updateOne(
    { _id: new Types.ObjectId(id), recipientUserId: session.user.id },
    { $set: { isRead: true } }
  );
  if (result.matchedCount === 0) {
    return NextResponse.json(
      { error: 'Notification not found.' },
      { status: 404 }
    );
  }
  return NextResponse.json({ success: true, isRead: true });
}
