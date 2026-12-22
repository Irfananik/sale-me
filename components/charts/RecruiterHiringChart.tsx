import type { HiringFunnelData } from '@/types';

const stages = [
  { key: 'invitationsSent', label: 'Invitations Sent', color: 'bg-indigo-600' },
  { key: 'assessmentsTaken', label: 'Assessments Taken', color: 'bg-violet-600' },
  { key: 'interviewsConducted', label: 'Interviews Conducted', color: 'bg-sky-600' },
  { key: 'offersOrHired', label: 'Offers / Hired', color: 'bg-emerald-600' },
] as const;

export default function RecruiterHiringChart({ data }: { data: HiringFunnelData }) {
  const maximum = Math.max(data.invitationsSent, 1);
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      <div>
        <h2 className="text-sm font-bold text-slate-900">Hiring Funnel</h2>
        <p className="mt-1 text-xs text-slate-500">Hiring activity across your open pipelines.</p>
      </div>
      <div className="mt-4 space-y-3" role="img" aria-label="Recruiter hiring funnel">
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
          Rejections {data.rejections}
        </span>
        <span className="rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
          Candidate no-shows {data.candidateNoShows}
        </span>
      </div>
    </section>
  );
}
