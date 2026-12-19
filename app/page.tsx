import { Suspense } from 'react';
import { connection } from 'next/server';
import {
  getFilteredCandidates,
  getActiveRecruiterProfile,
  getRecruiterRightSidebarStats,
  getRecruiterShortlistedCandidateUserIds,
} from '@/actions/recruiterActions';
import TalentFeedClient from '@/components/recruiter/TalentFeedClient';

async function LiveTalentFeed() {
  await connection();
  const recruiterProfile = await getActiveRecruiterProfile();
  const [candidates, sidebarStats, savedCandidateIds] = await Promise.all([
    getFilteredCandidates(),
    getRecruiterRightSidebarStats(),
    getRecruiterShortlistedCandidateUserIds(),
  ]);

  return (
    <TalentFeedClient
      initialCandidates={candidates}
      sidebarStats={sidebarStats}
      recruiterProfile={recruiterProfile}
      viewerRole={recruiterProfile ? 'recruiter' : null}
      initialSavedCandidateIds={savedCandidateIds}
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