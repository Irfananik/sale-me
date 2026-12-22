import { Suspense } from 'react';
import { connection } from 'next/server';
import {
  getFilteredCandidates,
  getActiveRecruiterProfile,
  getRecruiterRightSidebarStats,
  getRecruiterShortlistedCandidateUserIds,
} from '@/actions/recruiterActions';
import { getRecruiterAssessments } from '@/actions/assessmentActions';
import { getMyHiringPipelines } from '@/actions/pipelineActions';
import { ACTIVE_PIPELINE_STATUSES } from '@/lib/pipelineStatus';
import TalentFeedClient from '@/components/recruiter/TalentFeedClient';

async function LiveTalentFeed() {
  await connection();
  const recruiterProfile = await getActiveRecruiterProfile();
  const [
    candidates,
    sidebarStats,
    savedCandidateIds,
    assessments,
    pipelines,
  ] = await Promise.all([
    getFilteredCandidates(),
    getRecruiterRightSidebarStats(),
    getRecruiterShortlistedCandidateUserIds(),
    getRecruiterAssessments(),
    getMyHiringPipelines(),
  ]);
  const activePipelineStatuses = Object.fromEntries(
    pipelines
      .filter((pipeline) => ACTIVE_PIPELINE_STATUSES.includes(pipeline.status))
      .map((pipeline) => [pipeline.candidateUserId, pipeline.status])
  );

  return (
    <TalentFeedClient
      initialCandidates={candidates}
      sidebarStats={sidebarStats}
      recruiterProfile={recruiterProfile}
      viewerRole={recruiterProfile ? 'recruiter' : null}
      initialSavedCandidateIds={savedCandidateIds}
      assessments={assessments}
      activePipelineStatuses={activePipelineStatuses}
    />
  );
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="h-72 animate-pulse rounded-2xl bg-slate-100 lg:col-span-3" />
            <div className="space-y-4 lg:col-span-6">
              <div className="h-36 animate-pulse rounded-2xl bg-slate-100" />
              <div className="h-44 animate-pulse rounded-2xl bg-slate-100" />
              <div className="h-44 animate-pulse rounded-2xl bg-slate-100" />
            </div>
            <div className="h-72 animate-pulse rounded-2xl bg-slate-100 lg:col-span-3" />
          </div>
        </div>
      }
    >
      <LiveTalentFeed />
    </Suspense>
  );
}