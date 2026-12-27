import { Suspense } from 'react';
import { connection } from 'next/server';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { getActiveCandidateProfile } from '@/actions/candidateActions';
import { getMyHiringPipelines } from '@/actions/pipelineActions';
import CandidatePipelineList from '@/components/candidate/CandidatePipelineList';
import CommunicationReadTracker from '@/components/shared/CommunicationReadTracker';

async function LiveCandidateInvitations() {
  await connection();

  const [candidate, pipelines] = await Promise.all([
    getActiveCandidateProfile(),
    getMyHiringPipelines(),
  ]);
  if (!candidate) redirect('/login');

  return (
    <section className="space-y-5">
      <CommunicationReadTracker mode="candidate-invitations" />
      <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div>
          <h1 className="text-base font-bold text-slate-900">Hiring Pipeline</h1>
          <p className="text-xs text-slate-500">
            Manage current invitations, assessments, interviews, and offers.
          </p>
        </div>
        <Link
          href="/candidate"
          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Hub
        </Link>
      </div>

      <CandidatePipelineList pipelines={pipelines} />
    </section>
  );
}

export default function CandidateInvitationsPage() {
  return (
    <Suspense
      fallback={
        <div className="h-80 animate-pulse rounded-2xl bg-slate-100" />
      }
    >
      <LiveCandidateInvitations />
    </Suspense>
  );
}