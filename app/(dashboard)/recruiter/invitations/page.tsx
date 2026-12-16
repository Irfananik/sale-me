import { Suspense } from 'react';
import { connection } from 'next/server';
import { redirect } from 'next/navigation';
import { getRecruiterCommunications } from '@/actions/recruiterActions';
import RecruiterCommunicationList from '@/components/recruiter/RecruiterCommunicationList';
import CommunicationReadTracker from '@/components/shared/CommunicationReadTracker';
import { requireRoleSession } from '@/lib/authGuard';

async function RecruiterInvitationsContent() {
  await connection();
  await requireRoleSession(['recruiter'], { allowPendingRecruiter: false });
  const communications = await getRecruiterCommunications();
  if (!communications) {
    redirect('/login');
  }

  return (
    <section className="space-y-5">
      <CommunicationReadTracker mode="recruiter-invitations" />
      <header className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <h1 className="text-lg font-bold text-slate-900">Candidate Interview Replies</h1>
        <p className="mt-1 text-xs text-slate-500">
          Track invitation status and reply to candidates in each thread.
        </p>
      </header>
      <RecruiterCommunicationList
        mode="invitations"
        threads={communications.invitations}
      />
    </section>
  );
}

export default function RecruiterInvitationsPage() {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-slate-100" />}>
      <RecruiterInvitationsContent />
    </Suspense>
  );
}
