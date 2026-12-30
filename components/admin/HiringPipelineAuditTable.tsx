import type { HiringPipelineAuditItem, HiringPipelineStatus } from '@/types';
import PublicIdTag from '@/components/ui/PublicIdTag';
import { formatProfessionalDateTime } from '@/lib/formatDateTime';

const statusStyles: Record<HiringPipelineStatus, string> = {
  invited: 'bg-slate-100 text-slate-700',
  slot_selected: 'bg-indigo-50 text-indigo-700',
  assessment_in_progress: 'bg-violet-50 text-violet-700',
  assessment_completed: 'bg-sky-50 text-sky-700',
  interview_slots_proposed: 'bg-purple-50 text-purple-700',
  interview_scheduled: 'bg-indigo-100 text-indigo-800',
  interview_completed: 'bg-blue-50 text-blue-700',
  hired: 'bg-emerald-100 text-emerald-800',
  offer_sent: 'bg-amber-50 text-amber-800',
  rejected: 'bg-rose-50 text-rose-700',
  no_show: 'bg-slate-200 text-slate-700',
};

function statusLabel(item: HiringPipelineAuditItem): string {
  if (item.status === 'hired' && item.recruiterConfirmedAt && item.candidateConfirmedAt) {
    return 'Hired · Both confirmed';
  }
  if (item.status === 'offer_sent') return 'Offer sent · Awaiting candidate';
  return item.status.replaceAll('_', ' ');
}

export default function HiringPipelineAuditTable({
  items,
}: {
  items: HiringPipelineAuditItem[];
}) {
  return (
    <section
      id="pipeline-audit"
      className="mx-auto max-w-7xl px-4 pb-8 sm:px-6 lg:px-8"
    >
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">Hiring Outcomes &amp; Pipeline Audit</h2>
            <p className="mt-1 text-xs text-slate-500">Pipeline status, assessment scores, and two-sided confirmations.</p>
          </div>
          <span className="text-xs text-slate-500">{items.length} pipelines</span>
        </div>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[900px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-[10px] font-semibold tracking-wide text-slate-500 uppercase">
                <th className="px-3 py-2">Candidate</th>
                <th className="px-3 py-2">Recruiter / Company</th>
                <th className="px-3 py-2">Role / Track</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Assessment score</th>
                <th className="px-3 py-2">Confirmations</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((item) => (
                <tr key={item.id} className="align-top">
                  <td className="px-3 py-3">
                    <p className="font-semibold text-slate-800">{item.candidateName}</p>
                    <PublicIdTag publicId={item.candidatePublicId} />
                  </td>
                  <td className="px-3 py-3">
                    <p className="font-semibold text-slate-800">{item.recruiterName}</p>
                    <PublicIdTag publicId={item.recruiterPublicId} />
                    <p className="mt-1 text-[11px] text-slate-500">{item.companyName}</p>
                  </td>
                  <td className="px-3 py-3">
                    <p className="font-semibold text-slate-800">{item.roleTitle}</p>
                    <p className="mt-1 text-[11px] text-slate-500">
                      {item.track === 'assessment_first' ? 'Assessment first' : 'Direct interview'}
                    </p>
                  </td>
                  <td className="px-3 py-3">
                    <span className={`inline-flex rounded-full px-2 py-1 text-[10px] font-semibold capitalize ${statusStyles[item.status]}`}>
                      {statusLabel(item)}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-slate-600">
                    {item.scoreEarned === null || item.maxScore === null
                      ? '—'
                      : `${item.scoreEarned} / ${item.maxScore}`}
                    {item.assessmentTitle && <p className="mt-1 text-[10px] text-slate-400">{item.assessmentTitle}</p>}
                  </td>
                  <td className="px-3 py-3 text-[10px] text-slate-500">
                    <p>Recruiter: {item.recruiterConfirmedAt ? formatProfessionalDateTime(item.recruiterConfirmedAt) : '—'}</p>
                    <p className="mt-1">Candidate: {item.candidateConfirmedAt ? formatProfessionalDateTime(item.candidateConfirmedAt) : '—'}</p>
                  </td>
                </tr>
              ))}
              {items.length === 0 && (
                <tr><td colSpan={6} className="px-3 py-8 text-center text-slate-500">No hiring pipelines yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
