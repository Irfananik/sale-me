import { Suspense } from 'react';
import { connection } from 'next/server';
import { redirect } from 'next/navigation';
import { getRecruiterCommunications } from '@/actions/recruiterActions';
import { getMyHiringPipelines } from '@/actions/pipelineActions';
import RecruiterCommunicationList from '@/components/recruiter/RecruiterCommunicationList';
import CommunicationReadTracker from '@/components/shared/CommunicationReadTracker';

async function RecruiterFeedbackContent() {
  await connection();
  const [communications, pipelines] = await Promise.all([
    getRecruiterCommunications(),
    getMyHiringPipelines(),
  ]);
  if (!communications) {
    redirect('/login');
  }

  const pipelineMessages = pipelines
    .flatMap((pipeline) => [
      {
        id: `${pipeline.id}-interview-message`,
        type: 'Interview update',
        companyName: pipeline.companyName,
        roleTitle: pipeline.roleTitle,
        candidateName: pipeline.candidateName,
        message: pipeline.interviewDetails.formalMessage,
        createdAt: pipeline.interviewDetails.sharedAt || pipeline.updatedAt,
      },
      {
        id: `${pipeline.id}-outcome-reason`,
        type: 'Hiring outcome',
        companyName: pipeline.companyName,
        roleTitle: pipeline.roleTitle,
        candidateName: pipeline.candidateName,
        message: pipeline.outcomeReason,
        createdAt: pipeline.updatedAt,
      },
    ])
    .filter(
      (message) =>
        message.type !== 'Interview update' && message.message.trim().length > 0
    );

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
        pipelineMessages={pipelineMessages}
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
