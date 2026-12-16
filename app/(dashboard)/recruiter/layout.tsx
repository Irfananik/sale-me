import { Suspense, type ReactNode } from 'react';
import { connection } from 'next/server';
import { redirect } from 'next/navigation';
import {
  getActiveRecruiterProfile,
  getRecruiterLeftSidebarCounts,
  getRecruiterRightSidebarStats,
} from '@/actions/recruiterActions';
import {
  RecruiterLeftSidebar,
  RecruiterRightSidebar,
} from '@/components/shared/RecruiterSidebars';
import { getCurrentAccountAccessStatus } from '@/lib/accountStatus';
import { getUnreadAdminMessagesCount } from '@/actions/supportActions';

async function RecruiterShell({ children }: { children: ReactNode }) {
  await connection();

  const accountStatus = await getCurrentAccountAccessStatus();
  if (accountStatus === 'unauthenticated') {
    redirect('/login');
  }
  if (accountStatus === 'suspended') {
    redirect('/login?error=suspended');
  }

  const recruiterProfile = await getActiveRecruiterProfile();
  if (!recruiterProfile) {
    redirect('/login');
  }

  const [rightStats, leftCounts, supportBadgeCount] = await Promise.all([
    getRecruiterRightSidebarStats(),
    getRecruiterLeftSidebarCounts(),
    getUnreadAdminMessagesCount(),
  ]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div className="lg:col-span-3">
          <RecruiterLeftSidebar
            recruiterProfile={recruiterProfile}
            counts={leftCounts}
            supportBadgeCount={supportBadgeCount}
          />
        </div>
        <main className="space-y-6 lg:col-span-6">{children}</main>
        <div className="lg:col-span-3">
          <RecruiterRightSidebar stats={rightStats} />
        </div>
      </div>
    </div>
  );
}

export default function RecruiterLayout({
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
              <div className="h-36 animate-pulse rounded-2xl bg-slate-100" />
              <div className="h-44 animate-pulse rounded-2xl bg-slate-100" />
              <div className="h-44 animate-pulse rounded-2xl bg-slate-100" />
            </div>
            <div className="h-72 animate-pulse rounded-2xl bg-slate-100 lg:col-span-3" />
          </div>
        </div>
      }
    >
      <RecruiterShell>{children}</RecruiterShell>
    </Suspense>
  );
}
