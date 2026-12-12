import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/db';
import { User } from '@/models/User';
import { CandidateProfile } from '@/models/CandidateProfile';
import { FeedbackNote } from '@/models/FeedbackNote';
import { InterviewInvite } from '@/models/InterviewInvite';

export async function GET() {
  try {
    await connectDB();

    return NextResponse.json({
      status: 'connected',
      readyState: mongoose.connection.readyState, // 1 = connected
      database: mongoose.connection.name,
      registeredModels: [
        User.modelName,
        CandidateProfile.modelName,
        FeedbackNote.modelName,
        InterviewInvite.modelName,
      ],
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown database error';
    return NextResponse.json(
      { status: 'error', message },
      { status: 500 }
    );
  }
}