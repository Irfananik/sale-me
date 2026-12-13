import { Suspense } from 'react';
import { connection } from 'next/server';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  Eye,
  MessageSquareText,
  Sparkles,
  PencilLine,
} from 'lucide-react';
import {
  getCandidateDashboardData,
  getCandidateRightSidebarStats,
} from '@/actions/candidateActions';
import {
  CandidateLeftSidebar,
  CandidateRightSidebar,
} from '@/components/shared/CandidateSidebars';

async function LiveCandidateInsights() {
  await connection();

  const data = await getCandidateDashboardData();
  if (!data) {
    redirect('/login');
  }

  const { candidate, feedback } = data;
  const rightStats = await getCandidateRightSidebarStats(candidate);

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div className="lg:col-span-3">
          <CandidateLeftSidebar candidate={candidate} />
        </div>

        <section className="space-y-5 lg:col-span-6">
          <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <div>
              <h1 className="text-base font-bold text-slate-900">
                Engagement Insights &amp; Feedback
              </h1>
              <p className="text-xs text-slate-500">
                Live visibility metrics, indexed skills, and feedback notes for{' '}
                {candidate.fullName}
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

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Profile Visibility &amp; Skills
                </h2>
                <p className="text-xs text-slate-500">
                  Skills recruiters use to filter and discover your profile
                </p>
              </div>
              <Link
                href="/candidate/profile"
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <PencilLine className="h-3.5 w-3.5" />
                Update Skills
              </Link>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-slate-100 bg-slate-50 p-3.5">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                  <span>Total Profile Views</span>
                  <Eye className="h-4 w-4 text-indigo-600" />
                </div>
                <p className="mt-1.5 text-xl font-bold text-slate-900">
                  {candidate.profileViewsCount}
                </p>
              </div>

              <div className="rounded-lg border border-slate-100 bg-slate-50 p-3.5">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                  <span>Published Skills</span>
                  <Sparkles className="h-4 w-4 text-indigo-600" />
                </div>
                <p className="mt-1.5 text-xl font-bold text-slate-900">
                  {candidate.skills.length}
                </p>
              </div>
            </div>

            <div className="mt-4">
              <p className="text-xs font-bold tracking-wide text-slate-500 uppercase">
                Skills Indexed in Talent Hub
              </p>
              {candidate.skills.length > 0 ? (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {candidate.skills.map((skill) => (
                    <span
                      key={skill}
                      className="rounded-md border border-indigo-100 bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="mt-2 text-xs text-slate-500">
                  No skills published yet. Add skills in Edit Profile to appear in
                  skill filters.
                </p>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <MessageSquareText className="h-4 w-4 text-emerald-600" />
              <span>Recruiter Feedback Notes ({feedback.length})</span>
            </div>

            {feedback.length > 0 ? (
              <div className="mt-3 space-y-3">
                {feedback.map((fb) => (
                  <article
                    key={fb.id}
                    className="rounded-lg border border-slate-100 bg-slate-50 p-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-800">
                        {fb.recruiterName}{' '}
                        <span className="font-normal text-indigo-600">
                          ({fb.companyName})
                        </span>
                      </span>
                      {fb.createdAt && (
                        <span className="text-slate-400">{fb.createdAt}</span>
                      )}
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                      “{fb.comment}”
                    </p>
                  </article>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-xs text-slate-500">
                No recruiter feedback notes recorded for your profile yet.
              </p>
            )}
          </div>
        </section>

        <div className="lg:col-span-3">
          <CandidateRightSidebar stats={rightStats} />
        </div>
      </div>
    </div>
  );
}

export default function CandidateInsightsPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="h-72 animate-pulse rounded-2xl bg-slate-100 lg:col-span-3" />
            <div className="h-80 animate-pulse rounded-2xl bg-slate-100 lg:col-span-6" />
            <div className="h-72 animate-pulse rounded-2xl bg-slate-100 lg:col-span-3" />
          </div>
        </div>
      }
    >
      <LiveCandidateInsights />
    </Suspense>
  );
}