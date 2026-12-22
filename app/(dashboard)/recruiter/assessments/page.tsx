import { Suspense } from 'react';
import { connection } from 'next/server';
import { getRecruiterAssessments } from '@/actions/assessmentActions';
import AssessmentBuilder from '@/components/recruiter/AssessmentBuilder';
import { requireRoleSession } from '@/lib/authGuard';

async function RecruiterAssessmentsContent() {
  await connection();
  await requireRoleSession(['recruiter']);
  const assessments = await getRecruiterAssessments();
  return <AssessmentBuilder savedAssessments={assessments} />;
}

export default function RecruiterAssessmentsPage() {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-slate-100" />}>
      <RecruiterAssessmentsContent />
    </Suspense>
  );
}
