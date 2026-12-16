import { Suspense, type ReactNode } from 'react';
import { connection } from 'next/server';
import { redirect } from 'next/navigation';
import {
  getCandidateLeftSidebarCounts,
  getActiveCandidateProfile,
  getCandidateRightSidebarStats,
} from '@/actions/candidateActions';
import {
  CandidateLeftSidebar,
  CandidateRightSidebar,
} from '@/components/shared/CandidateSidebars';
import { getCurrentAccountAccessStatus } from '@/lib/accountStatus';
import { getUnreadAdminMessagesCount } from '@/actions/supportActions';

async function CandidateShell({ children }: { children: ReactNode }) {
  await connection();

  const accountStatus = await getCurrentAccountAccessStatus();
  if (accountStatus === 'unauthenticated') {
    redirect('/login');
  }
  if (accountStatus === 'suspended') {
    redirect('/login?error=suspended');
  }

  const candidate = await getActiveCandidateProfile();
  if (!candidate) {
    redirect('/login');
  }

  const [rightStats, leftCounts, supportBadgeCount] = await Promise.all([
    getCandidateRightSidebarStats(candidate),
    getCandidateLeftSidebarCounts(candidate),
    getUnreadAdminMessagesCount(),
  ]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div className="lg:col-span-3">
          <CandidateLeftSidebar
            candidate={candidate}
            supportBadgeCount={supportBadgeCount}
            {...leftCounts}
          />
        </div>
        <main className="space-y-6 lg:col-span-6">{children}</main>
        <div className="lg:col-span-3">
          <CandidateRightSidebar stats={rightStats} />
        </div>
      </div>
    </div>
  );
}

export default function CandidateLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="h-72 animate-pulse rounded-2xl bg-slate-100 lg:col-span-3" />
            <div className="space-y-4 lg:col-span-6">
              <div className="h-44 animate-pulse rounded-2xl bg-slate-100" />
              <div className="h-28 animate-pulse rounded-2xl bg-slate-100" />
              <div className="h-56 animate-pulse rounded-2xl bg-slate-100" />
            </div>
            <div className="h-72 animate-pulse rounded-2xl bg-slate-100 lg:col-span-3" />
          </div>
        </div>
      }
    >
      <CandidateShell>{children}</CandidateShell>
    </Suspense>
  );
}
