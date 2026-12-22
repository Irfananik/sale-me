import { Suspense } from 'react';
import Link from 'next/link';
import { connection } from 'next/server';
import { redirect } from 'next/navigation';
import {
  CheckCircle2,
  Clock3,
  MessageSquareText,
  XCircle,
} from 'lucide-react';
import { getRecruiterCommunications } from '@/actions/recruiterActions';
import { getMyHiringPipelines } from '@/actions/pipelineActions';
import { getRecruiterAssessments } from '@/actions/assessmentActions';
import HiringPipelineManager from '@/components/recruiter/HiringPipelineManager';
import type {
  RecruiterFeedbackThread,
  RecruiterInterviewThread,
} from '@/types';
import { requireRoleSession } from '@/lib/authGuard';
import VerifiedBadge from '@/components/ui/VerifiedBadge';

type PipelineEntry =
  | { kind: 'invite'; item: RecruiterInterviewThread }
  | { kind: 'feedback'; item: RecruiterFeedbackThread };

async function RecruiterPipelineContent() {
  await connection();
  await requireRoleSession(['recruiter'], { allowPendingRecruiter: false });
  const [communications, hiringPipelines, assessments] = await Promise.all([
    getRecruiterCommunications(),
    getMyHiringPipelines(),
    getRecruiterAssessments(),
  ]);
  if (!communications) {
    redirect('/login');
  }

  const stages: Array<{
    title: string;
    icon: typeof Clock3;
    style: string;
    entries: PipelineEntry[];
  }> = [
    {
      title: 'Pending Invite',
      icon: Clock3,
      style: 'text-amber-600',
      entries: communications.invitations
        .filter((invite) => invite.status === 'pending')
        .map((item) => ({ kind: 'invite', item })),
    },
    {
      title: 'Accepted / Interviewing',
      icon: CheckCircle2,
      style: 'text-emerald-600',
      entries: communications.invitations
        .filter((invite) => invite.status === 'accepted')
        .map((item) => ({ kind: 'invite', item })),
    },
    {
      title: 'Declined',
      icon: XCircle,
      style: 'text-rose-600',
      entries: communications.invitations
        .filter((invite) => invite.status === 'declined')
        .map((item) => ({ kind: 'invite', item })),
    },
    {
      title: 'Feedback Given',
      icon: MessageSquareText,
      style: 'text-indigo-600',
      entries: communications.feedback.map((item) => ({ kind: 'feedback', item })),
    },
  ];

  return (
    <section className="space-y-5">
      <HiringPipelineManager pipelines={hiringPipelines} assessments={assessments} />
      <header className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <h1 className="text-lg font-bold text-slate-900">Active Pipeline</h1>
        <p className="mt-1 text-xs text-slate-500">
          Follow invitation decisions and feedback across your candidate conversations.
        </p>
      </header>

      {stages.map(({ title, icon: Icon, style, entries }) => (
        <section key={title} className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Icon className={`h-4 w-4 ${style}`} />
            {title}
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">
              {entries.length}
            </span>
          </h2>
          {entries.length > 0 ? (
            <div className="mt-3 space-y-2">
              {entries.map(({ kind, item }) => (
                <article key={`${kind}-${item.id}`} className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Link
                          href={`/recruiter/candidates/${item.candidate.id}`}
                          className="text-xs font-bold text-indigo-700 hover:underline"
                        >
                          {item.candidate.fullName}
                        </Link>
                        {item.candidate.isVerifiedByAdmin && (
                          <VerifiedBadge role="candidate" variant="icon" />
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500">{item.candidate.headline}</p>
                    </div>
                    <span className="text-[11px] text-slate-400">{item.createdAt}</span>
                  </div>
                  <p className="mt-2 text-xs text-slate-700">
                    {kind === 'invite' ? `${item.jobRole}: ${item.message}` : item.comment}
                  </p>
                </article>
              ))}
            </div>
          ) : (
            <p className="mt-3 text-xs text-slate-500">
              {title === 'Pending Invite' && communications.invitations.length === 0
                ? "You haven't sent any invitations yet."
                : 'No candidates in this stage.'}
            </p>
          )}
        </section>
      ))}
    </section>
  );
}

export default function RecruiterPipelinePage() {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-slate-100" />}>
      <RecruiterPipelineContent />
    </Suspense>
  );
}
