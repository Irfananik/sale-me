import { Suspense } from 'react';
import { connection } from 'next/server';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { getCandidateDashboardData } from '@/actions/candidateActions';
import { getMyHiringPipelines } from '@/actions/pipelineActions';
import CandidatePipelineList from '@/components/candidate/CandidatePipelineList';
import CommunicationReadTracker from '@/components/shared/CommunicationReadTracker';
import ScrollableCardList from '@/components/ui/ScrollableCardList';
import { formatRelativeTime } from '@/lib/formatDateTime';

async function LiveCandidateInvitations() {
  await connection();

  const [data, pipelines] = await Promise.all([
    getCandidateDashboardData(),
    getMyHiringPipelines(),
  ]);
  if (!data) {
    redirect('/login');
  }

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

      {data.invitations.length > 0 && (
        <details className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <summary className="cursor-pointer text-sm font-semibold text-slate-800">
            Legacy invitations (read-only) · {data.invitations.length}
          </summary>
          <ScrollableCardList itemsCount={data.invitations.length}>
            <ul className="mt-3 divide-y divide-slate-100">
              {data.invitations.map((invitation) => (
                <li key={invitation.id} className="py-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-bold text-slate-900">
                      {invitation.jobRole} · {invitation.companyName}
                    </p>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold capitalize text-slate-600">
                      {invitation.status}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">{invitation.message}</p>
                  <time className="mt-1 block text-[11px] text-slate-400">
                    {formatRelativeTime(invitation.createdAt)}
                  </time>
                </li>
              ))}
            </ul>
          </ScrollableCardList>
        </details>
      )}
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