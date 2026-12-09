import Link from 'next/link';
import { ArrowLeft, Eye, MessageSquare } from 'lucide-react';
import {
  MOCK_CANDIDATES,
  MOCK_FEEDBACK_NOTES,
  MOCK_PROFILE_VIEWS,
} from '@/lib/mockData';
import {
  CandidateLeftSidebar,
  CandidateRightSidebar,
} from '@/components/shared/CandidateSidebars';

export default function CandidateInsightsPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div className="lg:col-span-3">
          <CandidateLeftSidebar />
        </div>

        <section className="space-y-5 lg:col-span-6">
          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <div>
              <h1 className="text-base font-bold text-slate-900">
                Engagement Insights &amp; Feedback
              </h1>
              <p className="text-xs text-slate-500">
                Review recruiter screening comments and recent profile views
              </p>
            </div>
            <Link
              href="/candidate"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Hub
            </Link>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <MessageSquare className="h-4 w-4 text-indigo-600" />
              <span>Recruiter Feedback Notes</span>
            </div>
            <div className="mt-3 space-y-3">
              {MOCK_FEEDBACK_NOTES.map((fb) => (
                <div
                  key={fb.id}
                  className="rounded-lg border border-slate-100 bg-slate-50 p-3.5"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800">
                      {fb.recruiterName} ({fb.companyName})
                    </span>
                    <span className="text-slate-400">{fb.createdAt}</span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                    {fb.comment}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Eye className="h-4 w-4 text-indigo-600" />
              <span>Profile Views</span>
            </div>
            <ul className="mt-3 divide-y divide-slate-100">
              {MOCK_PROFILE_VIEWS.map((view) => (
                <li
                  key={view.id}
                  className="flex items-center justify-between py-2.5 text-xs"
                >
                  <div>
                    <p className="font-semibold text-slate-800">
                      {view.recruiterName}
                    </p>
                    <p className="text-slate-500">
                      {view.roleTitle} at{' '}
                      <span className="font-medium">{view.companyName}</span>
                    </p>
                  </div>
                  <span className="text-slate-400">{view.viewedAt}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <div className="lg:col-span-3">
          <CandidateRightSidebar />
        </div>
      </div>
    </div>
  );
}