'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { MessageSquarePlus, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import { submitRecruiterFeedback } from '@/actions/recruiterActions';
import VerifiedBadge from '@/components/ui/VerifiedBadge';

interface CandidateActionPanelsProps {
  candidateId: string;
  candidateName: string;
  recruiterName: string;
  companyName: string;
  candidateIsVerified: boolean;
}

export default function CandidateActionPanels({
  candidateId,
  candidateName,
  recruiterName: initialRecruiterName,
  companyName: initialCompanyName,
  candidateIsVerified,
}: CandidateActionPanelsProps) {
  const router = useRouter();
  // Feedback state
  const [recruiterName, setRecruiterName] = useState(initialRecruiterName);
  const [companyName, setCompanyName] = useState(initialCompanyName);
  const [comment, setComment] = useState('');
  const [feedbackMsg, setFeedbackMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [isFeedbackPending, startFeedbackTransition] = useTransition();

  const handleFeedbackSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedbackMsg(null);

    startFeedbackTransition(async () => {
      const res = await submitRecruiterFeedback({
        candidateId,
        recruiterName,
        companyName,
        comment,
      });

      if (res.success) {
        setComment('');
        setFeedbackMsg({ type: 'ok', text: 'Feedback note saved to MongoDB.' });
        router.refresh();
      } else {
        setFeedbackMsg({ type: 'err', text: res.error || 'Could not post feedback.' });
      }
    });
  };

  return (
    <div className="space-y-4">
      {/* Leave Recruiter Feedback Note Card */}
      <form
        onSubmit={handleFeedbackSubmit}
        className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
      >
        <div className="flex items-center gap-2">
          <MessageSquarePlus className="h-4 w-4 text-indigo-600" />
          <h2 className="text-sm font-bold text-slate-900">Leave Constructive Feedback</h2>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-semibold text-slate-700">{candidateName}</span>
          {candidateIsVerified && <VerifiedBadge role="candidate" variant="icon" />}
        </div>
        <p className="mt-0.5 text-xs text-slate-500">
          Share portfolio or technical evaluation notes visible in candidate insights
        </p>

        {feedbackMsg && (
          <div
            className={`mt-3 flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium ${
              feedbackMsg.type === 'ok'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-rose-200 bg-rose-50 text-rose-800'
            }`}
          >
            {feedbackMsg.type === 'ok' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            )}
            <span>{feedbackMsg.text}</span>
          </div>
        )}

        <div className="mt-3.5 space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-600">Recruiter Name</label>
              <input
                type="text"
                required
                value={recruiterName}
                onChange={(e) => setRecruiterName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600">Company</label>
              <input
                type="text"
                required
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600">Feedback Note *</label>
            <textarea
              rows={2}
              required
              placeholder="Write constructive feedback on skills, projects, or fit..."
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
            />
          </div>

          <button
            type="submit"
            disabled={isFeedbackPending}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
          >
            {isFeedbackPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <MessageSquarePlus className="h-3.5 w-3.5" />
            )}
            {isFeedbackPending ? 'Posting...' : 'Post Feedback'}
          </button>
        </div>
      </form>
    </div>
  );
}