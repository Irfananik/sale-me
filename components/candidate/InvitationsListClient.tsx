'use client';

import Image from 'next/image';
import { Building2, Clock } from 'lucide-react';
import type { InterviewInviteItem } from '@/types';
import {
  formatDateTimeLabel,
  formatProfessionalDateTime,
} from '@/lib/formatDateTime';
import RecruiterProfileButton from '@/components/candidate/RecruiterProfileButton';
import VerifiedBadge from '@/components/ui/VerifiedBadge';

export default function InvitationsListClient({
  initialInvitations,
}: {
  initialInvitations: InterviewInviteItem[];
}) {
  if (initialInvitations.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
        <p className="text-sm font-bold text-slate-800">No legacy invitations to show.</p>
        <p className="mt-1 text-xs text-slate-500">
          New opportunities and replies are managed from your Hiring Pipelines.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {initialInvitations.map((invite) => (
        <article
          key={invite.id}
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">{invite.jobRole}</h2>
              <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs font-semibold text-indigo-600">
                <Building2 className="h-3.5 w-3.5" />
                {invite.companyLogoUrl && (
                  <Image
                    src={invite.companyLogoUrl}
                    alt=""
                    width={20}
                    height={20}
                    unoptimized
                    className="h-5 w-5 rounded border border-slate-200 bg-white object-contain p-0.5"
                  />
                )}
                {invite.companyName} · Invited by
                <RecruiterProfileButton
                  recruiterUserId={invite.recruiterId}
                  recruiterName={invite.recruiterName}
                  isVerifiedByAdmin={invite.isVerifiedByAdmin}
                />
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
              <Clock className="h-3.5 w-3.5" />
              Legacy: {invite.status}
            </span>
          </div>

          <p className="mt-3 rounded-xl bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-700">
            {invite.message}
          </p>

          {invite.replies.length > 0 && (
            <div className="mt-3 space-y-2" aria-label="Read-only legacy invitation conversation">
              {invite.replies.map((reply) => (
                <article
                  key={reply.id}
                  className={`rounded-lg p-3 text-xs ${
                    reply.senderRole === 'recruiter'
                      ? 'bg-indigo-50 text-indigo-900'
                      : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-semibold">
                      {reply.senderName}
                      {reply.senderRole === 'candidate' && reply.candidateIsVerified && (
                        <VerifiedBadge role="candidate" variant="icon" />
                      )}
                      <span className="font-normal capitalize">({reply.senderRole})</span>
                    </span>
                    <time
                      dateTime={reply.createdAt}
                      title={formatProfessionalDateTime(reply.createdAt)}
                      className="text-[10px] opacity-70"
                    >
                      {formatDateTimeLabel(reply.createdAt)}
                    </time>
                  </div>
                  <p className="whitespace-pre-wrap">{reply.message}</p>
                </article>
              ))}
            </div>
          )}

          <time
            dateTime={invite.createdAt || undefined}
            title={formatProfessionalDateTime(invite.createdAt)}
            className="mt-3 block text-[11px] text-slate-400"
          >
            Received: {formatDateTimeLabel(invite.createdAt)}
          </time>
        </article>
      ))}
    </div>
  );
}
