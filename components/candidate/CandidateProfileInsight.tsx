import { CheckCircle2, Eye, XCircle } from 'lucide-react';
import Link from 'next/link';
import CandidateCareerChart from '@/components/charts/CandidateCareerChart';
import FeedbackListClient from '@/components/candidate/FeedbackListClient';
import { formatRelativeTime } from '@/lib/formatDateTime';
import type {
  CareerFunnelData,
  CandidateProfileData,
  FeedbackNoteItem,
  HiringPipelineItem,
  ProfileVisitItem,
} from '@/types';

export default function CandidateProfileInsight({
  candidate,
  careerFunnel,
  recentProfileViews,
  totalProfileVisits,
  feedback,
  pipelines,
  compact = false,
}: {
  candidate: CandidateProfileData;
  careerFunnel: CareerFunnelData;
  recentProfileViews: ProfileVisitItem[];
  totalProfileVisits: number;
  feedback: FeedbackNoteItem[];
  pipelines: HiringPipelineItem[];
  compact?: boolean;
}) {
  const statuses = [
    { label: 'Profile Published', enabled: candidate.isPublished === true },
    { label: 'Admin Verified', enabled: candidate.isVerifiedByAdmin === true },
  ];
  const pipelineMessages = pipelines
    .flatMap((pipeline) => [
      {
        id: `${pipeline.id}-interview-message`,
        type: 'Interview update',
        companyName: pipeline.companyName,
        roleTitle: pipeline.roleTitle,
        message: pipeline.interviewDetails.formalMessage,
        createdAt: pipeline.interviewDetails.sharedAt || pipeline.updatedAt,
      },
      {
        id: `${pipeline.id}-outcome-reason`,
        type: 'Hiring outcome',
        companyName: pipeline.companyName,
        roleTitle: pipeline.roleTitle,
        message: pipeline.outcomeReason,
        createdAt: pipeline.updatedAt,
      },
    ])
    .filter((message) => message.message.trim().length > 0)
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt));
  const totalFeedbackItems = pipelineMessages.length + feedback.length;
  const visibleProfileViews = compact
    ? recentProfileViews.slice(0, 3)
    : recentProfileViews;

  return (
    <section className="space-y-4" aria-label="Profile insights">
      <CandidateCareerChart data={careerFunnel} />

      <div id="profile-views" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Companies Who Viewed Your Profile
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Recruiter interest tracked from verified company profile visits.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700">
            <Eye className="h-3.5 w-3.5" />
            {totalProfileVisits} total views
          </span>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          {statuses.map((status) => (
            <span
              key={status.label}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                status.enabled
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              {status.enabled ? (
                <CheckCircle2 className="h-3.5 w-3.5" />
              ) : (
                <XCircle className="h-3.5 w-3.5" />
              )}
              {status.label}: {status.enabled ? 'Yes' : 'No'}
            </span>
          ))}
        </div>

        {visibleProfileViews.length > 0 ? (
          <ul className="mt-3 divide-y divide-slate-100">
              {visibleProfileViews.map((visit) => (
                <li
                  key={visit.id}
                  className="flex items-center justify-between gap-3 py-2 text-xs"
                >
                  <span className="font-semibold text-slate-800">
                    {visit.companyName}
                  </span>
                  <span className="flex shrink-0 items-center gap-2">
                    <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
                      {visit.visitCount} {visit.visitCount === 1 ? 'view' : 'views'}
                    </span>
                    <time className="text-slate-500" dateTime={visit.visitedAt}>
                      {formatRelativeTime(visit.visitedAt)}
                    </time>
                  </span>
                </li>
              ))}
          </ul>
        ) : (
          <p className="mt-3 text-xs text-slate-500">
            No company profile views yet. Keep your profile up to date to attract recruiters.
          </p>
        )}
        {compact && recentProfileViews.length > 3 && (
          <Link
            href="/candidate/insights#profile-views"
            className="mt-2 inline-block text-xs font-semibold text-indigo-600 hover:underline"
          >
            View all companies
          </Link>
        )}
      </div>

      <div id="feedback-notes" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="text-sm font-bold text-slate-900">
          Recruiter Feedback Notes ({totalFeedbackItems})
        </h2>
        <div className="mt-3">
          {totalFeedbackItems > 0 ? (
            <FeedbackListClient
              feedback={feedback}
              pipelineMessages={pipelineMessages}
            />
          ) : (
            <p className="text-xs text-slate-500">
              No recruiter feedback notes yet.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
