import type { CareerFunnelData } from '@/types';

const stages = [
  { key: 'invitesReceived', label: 'Invites Received', color: 'bg-indigo-600' },
  { key: 'assessmentsTaken', label: 'Assessments Taken', color: 'bg-violet-600' },
  { key: 'interviewsAttended', label: 'Interviews Attended', color: 'bg-sky-600' },
  { key: 'offersReceived', label: 'Offers Received', color: 'bg-amber-500' },
  { key: 'hired', label: 'Hired', color: 'bg-emerald-600' },
] as const;

export default function CandidateCareerChart({ data }: { data: CareerFunnelData }) {
  const maximum = Math.max(data.invitesReceived, 1);
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-slate-900">Career Funnel</h2>
          <p className="mt-1 text-xs text-slate-500">Your hiring journey across all invitations.</p>
        </div>
        <span className="rounded-full bg-violet-50 px-2.5 py-1 text-[11px] font-semibold text-violet-700">
          {data.averageAssessmentScorePercent}% avg. assessment
        </span>
      </div>
      <div className="mt-4 space-y-3" role="img" aria-label="Career funnel activity">
        {stages.map(({ key, label, color }) => {
          const value = data[key];
          const width = value === 0 ? 0 : Math.max(8, (value / maximum) * 100);
          return (
            <div key={key} className="grid grid-cols-[9rem_minmax(0,1fr)_2rem] items-center gap-2">
              <span className="truncate text-xs text-slate-600">{label}</span>
              <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                <div className={`h-full rounded-full ${color}`} style={{ width: `${width}%` }} />
              </div>
              <span className="text-right text-xs font-bold text-slate-800">{value}</span>
            </div>
          );
        })}
      </div>
      <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3 text-[11px]">
        <span className="rounded-full bg-rose-50 px-2.5 py-1 font-medium text-rose-700">
          Rejected {data.rejected}
        </span>
        <span className="rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
          No-show {data.noShows}
        </span>
      </div>
    </section>
  );
}
