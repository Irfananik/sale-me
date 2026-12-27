import { Suspense } from 'react';
import { connection } from 'next/server';
import { redirect } from 'next/navigation';
import { getRecruiterCommunications } from '@/actions/recruiterActions';
import { getMyHiringPipelines } from '@/actions/pipelineActions';
import { getRecruiterAssessments } from '@/actions/assessmentActions';
import HiringPipelineManager from '@/components/recruiter/HiringPipelineManager';
import { formatDateTimeLabel, formatProfessionalDateTime } from '@/lib/formatDateTime';
import { requireRoleSession } from '@/lib/authGuard';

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

  return (
    <section className="space-y-5">
      <header className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <h1 className="text-lg font-bold text-slate-900">Hiring Pipeline</h1>
        <p className="mt-1 text-xs text-slate-500">
          Manage candidate assessments, interviews, and hiring outcomes.
        </p>
      </header>

      <HiringPipelineManager pipelines={hiringPipelines} assessments={assessments} />

      {communications.invitations.length > 0 && (
        <details className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <summary className="cursor-pointer text-sm font-semibold text-slate-700">
            Legacy Archive ({communications.invitations.length})
          </summary>
          <div className="mt-3 space-y-3">
            {communications.invitations.map((invitation) => (
              <article
                key={invitation.id}
                className="rounded-lg border border-slate-100 bg-slate-50 p-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-slate-800">
                      {invitation.candidate.fullName} · {invitation.jobRole}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {invitation.candidate.headline}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-semibold capitalize text-slate-600">
                      {invitation.status}
                    </span>
                    <time
                      dateTime={invitation.createdAt || undefined}
                      title={formatProfessionalDateTime(invitation.createdAt || '')}
                      className="mt-1 block text-[10px] text-slate-400"
                    >
                      {formatDateTimeLabel(invitation.createdAt || '')}
                    </time>
                  </div>
                </div>
                {invitation.message && (
                  <p className="mt-2 whitespace-pre-wrap break-words text-xs text-slate-600">
                    {invitation.message}
                  </p>
                )}
                {invitation.replies.length > 0 && (
                  <div className="mt-2 space-y-1 border-t border-slate-200 pt-2">
                    {invitation.replies.map((reply) => (
                      <p
                        key={reply.id}
                        className="whitespace-pre-wrap break-words text-[11px] text-slate-500"
                      >
                        <span className="font-semibold">{reply.senderName}:</span>{' '}
                        {reply.message}
                      </p>
                    ))}
                  </div>
                )}
              </article>
            ))}
          </div>
        </details>
      )}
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
