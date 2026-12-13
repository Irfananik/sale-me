import { Suspense } from 'react';
import { connection } from 'next/server';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import {
  getActiveCandidateProfile,
  getCandidateRightSidebarStats,
} from '@/actions/candidateActions';
import {
  CandidateLeftSidebar,
  CandidateRightSidebar,
} from '@/components/shared/CandidateSidebars';
import CandidateProfileForm from '@/components/form/CandidateProfileForm';

async function LiveCandidateProfileEditor() {
  await connection();

  const candidate = await getActiveCandidateProfile();
  if (!candidate) {
    redirect('/login');
  }

  const rightStats = await getCandidateRightSidebarStats(candidate);

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div className="lg:col-span-3">
          <CandidateLeftSidebar candidate={candidate} />
        </div>

        <section className="space-y-4 lg:col-span-6 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto lg:self-start lg:pr-2">
          <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <div>
              <h1 className="text-base font-bold text-slate-900">Edit Candidate Profile</h1>
              <p className="text-xs text-slate-500">
                Keep your skills and availability updated for recruiters
              </p>
            </div>
            <Link
              href="/candidate"
              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Hub
            </Link>
          </div>

          <CandidateProfileForm initialData={candidate} />
        </section>

        <div className="lg:col-span-3">
          <CandidateRightSidebar stats={rightStats} />
        </div>
      </div>
    </div>
  );
}

export default function CandidateProfilePage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="h-72 animate-pulse rounded-2xl bg-slate-100 lg:col-span-3" />
            <div className="h-96 animate-pulse rounded-2xl bg-slate-100 lg:col-span-6" />
            <div className="h-72 animate-pulse rounded-2xl bg-slate-100 lg:col-span-3" />
          </div>
        </div>
      }
    >
      <LiveCandidateProfileEditor />
    </Suspense>
  );
}