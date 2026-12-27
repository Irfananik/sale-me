import { Suspense } from 'react';
import { connection } from 'next/server';
import { getMyHiringPipelines } from '@/actions/pipelineActions';
import { getRecruiterAssessments } from '@/actions/assessmentActions';
import HiringPipelineManager from '@/components/recruiter/HiringPipelineManager';
import { requireRoleSession } from '@/lib/authGuard';

async function RecruiterPipelineContent() {
  await connection();
  await requireRoleSession(['recruiter'], { allowPendingRecruiter: false });
  const [hiringPipelines, assessments] = await Promise.all([
    getMyHiringPipelines(),
    getRecruiterAssessments(),
  ]);

  return (
    <section className="space-y-5">
      <header className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <h1 className="text-lg font-bold text-slate-900">Hiring Pipeline</h1>
        <p className="mt-1 text-xs text-slate-500">
          Manage candidate assessments, interviews, and hiring outcomes.
        </p>
      </header>

      <HiringPipelineManager pipelines={hiringPipelines} assessments={assessments} />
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
