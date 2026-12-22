import { Suspense } from 'react';
import { connection } from 'next/server';
import { startAssessmentAttempt } from '@/actions/assessmentActions';
import { syncPipelineDeadlinesForUser } from '@/actions/pipelineActions';
import TimedAssessment from '@/components/candidate/TimedAssessment';
import { requireRoleSession } from '@/lib/authGuard';

async function CandidateAssessmentContent({
  params,
}: {
  params: Promise<{ pipelineId: string }>;
}) {
  await connection();
  const { session } = await requireRoleSession(['candidate']);
  await syncPipelineDeadlinesForUser(session.user.id, 'candidate');
  const { pipelineId } = await params;
  const attempt = await startAssessmentAttempt(pipelineId);
  return <TimedAssessment attempt={attempt} />;
}

export default function CandidateAssessmentPage({
  params,
}: {
  params: Promise<{ pipelineId: string }>;
}) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-slate-100" />}>
      <CandidateAssessmentContent params={params} />
    </Suspense>
  );
}
