'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, XCircle, Clock, Building2 } from 'lucide-react';
import { InterviewInviteItem } from '@/types';
import { respondToInterviewInvite } from '@/actions/candidateActions';

interface InvitationsListClientProps {
  initialInvitations: InterviewInviteItem[];
}

export default function InvitationsListClient({
  initialInvitations,
}: InvitationsListClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleStatusChange = (
    inviteId: string,
    status: 'accepted' | 'declined'
  ) => {
    setErrorMsg(null);
    setActiveId(inviteId);
    startTransition(async () => {
      const res = await respondToInterviewInvite(inviteId, status);
      setActiveId(null);
      if (!res.success) {
        setErrorMsg(res.error || 'Could not update invitation status.');
        return;
      }
      router.refresh();
    });
  };

  if (initialInvitations.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
        <p className="text-sm font-bold text-slate-800">
          No interview invitations yet
        </p>
        <p className="mt-1 text-xs text-slate-500">
          When recruiters invite you to an interview from Talent Hub, invitations appear here in real time.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {errorMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
          {errorMsg}
        </div>
      )}

      {initialInvitations.map((invite) => {
        const isUpdating = isPending && activeId === invite.id;

        return (
          <div
            key={invite.id}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {invite.jobRole}
                </h2>
                <p className="mt-0.5 flex items-center gap-1.5 text-xs font-semibold text-indigo-600">
                  <Building2 className="h-3.5 w-3.5" />
                  {invite.companyName} · Invited by {invite.recruiterName}
                </p>
              </div>

              <span
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold capitalize ${
                  invite.status === 'accepted'
                    ? 'bg-emerald-50 text-emerald-700'
                    : invite.status === 'declined'
                    ? 'bg-rose-50 text-rose-700'
                    : 'bg-amber-50 text-amber-700'
                }`}
              >
                {invite.status === 'accepted' ? (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                ) : invite.status === 'declined' ? (
                  <XCircle className="h-3.5 w-3.5" />
                ) : (
                  <Clock className="h-3.5 w-3.5" />
                )}
                {invite.status}
              </span>
            </div>

            <p className="mt-3 rounded-xl bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-700">
              {invite.message}
            </p>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <span className="text-[11px] text-slate-400">
                {invite.createdAt ? `Received: ${invite.createdAt}` : ''}
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isUpdating || invite.status === 'accepted'}
                  onClick={() => handleStatusChange(invite.id, 'accepted')}
                  className="rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isUpdating ? 'Saving...' : 'Accept Invite'}
                </button>
                <button
                  type="button"
                  disabled={isUpdating || invite.status === 'declined'}
                  onClick={() => handleStatusChange(invite.id, 'declined')}
                  className="rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Decline
                </button>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}