import { Suspense } from 'react';
import { connection } from 'next/server';
import { redirect } from 'next/navigation';
import { getRecruiterCommunications } from '@/actions/recruiterActions';
import RecruiterCommunicationList from '@/components/recruiter/RecruiterCommunicationList';
import CommunicationReadTracker from '@/components/shared/CommunicationReadTracker';

async function RecruiterFeedbackContent() {
  await connection();
  const communications = await getRecruiterCommunications();
  if (!communications) {
    redirect('/login');
  }

  return (
    <section className="space-y-5">
      <CommunicationReadTracker mode="recruiter-feedback" />
      <header className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <h1 className="text-lg font-bold text-slate-900">Candidate Feedback Replies</h1>
        <p className="mt-1 text-xs text-slate-500">
          Review candidate replies to your feedback and continue the conversation.
        </p>
      </header>
      <RecruiterCommunicationList
        mode="feedback"
        threads={communications.feedback}
      />
    </section>
  );
}

export default function RecruiterFeedbackPage() {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-slate-100" />}>
      <RecruiterFeedbackContent />
    </Suspense>
  );
}
