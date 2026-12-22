import { CheckCircle2, Eye, XCircle } from 'lucide-react';
import CandidateCareerChart from '@/components/charts/CandidateCareerChart';
import { formatRelativeTime } from '@/lib/formatDateTime';
import type { CareerFunnelData, CandidateProfileData, ProfileVisitItem } from '@/types';

export default function CandidateProfileInsight({
  candidate,
  careerFunnel,
  recentProfileViews,
  totalProfileVisits,
}: {
  candidate: CandidateProfileData;
  careerFunnel: CareerFunnelData;
  recentProfileViews: ProfileVisitItem[];
  totalProfileVisits: number;
}) {
  const statuses = [
    { label: 'Profile Published', enabled: candidate.isPublished === true },
    { label: 'Admin Verified', enabled: candidate.isVerifiedByAdmin === true },
  ];

  return (
    <section className="space-y-4" aria-label="Profile insights">
      <CandidateCareerChart data={careerFunnel} />

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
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

        {recentProfileViews.length > 0 ? (
          <ul className="mt-3 divide-y divide-slate-100">
            {recentProfileViews.map((visit) => (
              <li
                key={visit.id}
                className="flex items-center justify-between gap-3 py-2 text-xs"
              >
                <span className="font-semibold text-slate-800">
                  {visit.companyName}
                </span>
                <time
                  className="shrink-0 text-slate-500"
                  dateTime={visit.visitedAt}
                >
                  {formatRelativeTime(visit.visitedAt)}
                </time>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-xs text-slate-500">
            No company profile views yet. Keep your profile up to date to attract recruiters.
          </p>
        )}
      </div>
    </section>
  );
}
