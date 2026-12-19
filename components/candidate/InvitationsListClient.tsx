'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { CheckCircle2, XCircle, Clock, Building2, Trash2 } from 'lucide-react';
import type { InterviewInviteItem } from '@/types';
import { respondToInterviewInvite } from '@/actions/candidateActions';
import {
  deleteInterviewInvite,
  deleteInviteReply,
  replyToInterviewInvite,
} from '@/actions/recruiterActions';
import { authClient } from '@/lib/auth-client';
import {
  formatDateTimeLabel,
  formatProfessionalDateTime,
} from '@/lib/formatDateTime';
import ConfirmActionModal from '@/components/shared/ConfirmActionModal';
import RecruiterProfileButton from '@/components/candidate/RecruiterProfileButton';
import VerifiedBadge from '@/components/ui/VerifiedBadge';

type DeleteTarget =
  | { type: 'invite'; inviteId: string }
  | { type: 'reply'; inviteId: string; replyId: string };

interface InvitationsListClientProps {
  initialInvitations: InterviewInviteItem[];
}

export default function InvitationsListClient({
  initialInvitations,
}: InvitationsListClientProps) {
  const router = useRouter();
  const { data: session } = authClient.useSession();
  const user = session?.user as
    | { name: string; role?: string }
    | undefined;
  const [isPending, startTransition] = useTransition();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [activeAction, setActiveAction] = useState<
    'status' | 'reply' | 'delete' | 'delete-reply' | null
  >(null);

  const handleStatusChange = (
    inviteId: string,
    status: 'accepted' | 'declined'
  ) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setActiveId(inviteId);
    setActiveAction('status');
    startTransition(async () => {
      const res = await respondToInterviewInvite(inviteId, status);
      setActiveId(null);
      setActiveAction(null);
      if (!res.success) {
        setErrorMsg(res.error || 'Could not update invitation status.');
        return;
      }
      setSuccessMsg('Invitation response saved.');
      router.refresh();
    });
  };

  const handleReply = (event: React.FormEvent<HTMLFormElement>, inviteId: string) => {
    event.preventDefault();
    const message = (replyDrafts[inviteId] || '').trim();
    if (!message) return;

    setErrorMsg(null);
    setSuccessMsg(null);
    setActiveId(inviteId);
    setActiveAction('reply');
    startTransition(async () => {
      const res = await replyToInterviewInvite(inviteId, message);
      setActiveId(null);
      setActiveAction(null);
      if (!res.success) {
        setErrorMsg(res.error || 'Could not send reply.');
        return;
      }

      setReplyDrafts((current) => ({ ...current, [inviteId]: '' }));
      setSuccessMsg('Reply sent to the recruiter.');
      router.refresh();
    });
  };

  const handleDeleteInvite = (inviteId: string) => {
    setDeleteTarget({ type: 'invite', inviteId });
  };

  const handleDeleteReply = (inviteId: string, replyId: string) => {
    setDeleteTarget({ type: 'reply', inviteId, replyId });
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;

    const target = deleteTarget;
    setErrorMsg(null);
    setSuccessMsg(null);
    setActiveId(target.inviteId);
    setActiveAction(target.type === 'invite' ? 'delete' : 'delete-reply');
    startTransition(async () => {
      try {
        const result =
          target.type === 'invite'
            ? await deleteInterviewInvite(target.inviteId)
            : await deleteInviteReply(target.inviteId, target.replyId);
        if (!result.success) {
          setErrorMsg(
            result.error ||
              `Could not delete ${target.type === 'invite' ? 'invitation' : 'reply'}.`
          );
          return;
        }
        setSuccessMsg(
          target.type === 'invite'
            ? 'Invitation removed from your view.'
            : 'Reply deleted.'
        );
        router.refresh();
      } catch (error) {
        setErrorMsg(
          error instanceof Error
            ? error.message
            : `Could not delete ${target.type === 'invite' ? 'invitation' : 'reply'}.`
        );
      } finally {
        setActiveId(null);
        setActiveAction(null);
        setDeleteTarget(null);
      }
    });
  };

  if (initialInvitations.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
        <p className="text-sm font-bold text-slate-800">
          No interview invitations yet.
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
      {successMsg && (
        <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          {successMsg}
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

              <div className="flex items-center gap-2">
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
                {(user?.role === 'candidate' || user?.role === 'admin') && (
                  <button
                    type="button"
                    onClick={() => handleDeleteInvite(invite.id)}
                    disabled={isUpdating}
                    aria-label="Delete invitation"
                    title="Delete invitation"
                    className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            <p className="mt-3 rounded-xl bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-700">
              {invite.message}
            </p>

            {invite.replies.length > 0 && (
              <div className="mt-3 space-y-2" aria-label="Invitation conversation">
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
                      <span className="font-semibold">
                        {reply.senderRole === 'candidate' ? (
                          <span className="inline-flex items-center gap-1.5">
                            {reply.senderName}
                            {reply.candidateIsVerified && (
                              <VerifiedBadge role="candidate" variant="icon" />
                            )}
                          </span>
                        ) : (
                          reply.senderName
                        )}
                        <span className="ml-1 font-normal capitalize">({reply.senderRole})</span>
                      </span>
                      <div className="flex items-center gap-2">
                        <time
                          dateTime={reply.createdAt}
                          title={formatProfessionalDateTime(reply.createdAt)}
                          className="text-[10px] opacity-70"
                        >
                          {formatDateTimeLabel(reply.createdAt)}
                        </time>
                        {(user?.role === 'admin' ||
                          (user?.role === 'candidate' &&
                            reply.senderRole === 'candidate' &&
                            reply.senderName === user.name)) && (
                          <button
                            type="button"
                            onClick={() => handleDeleteReply(invite.id, reply.id)}
                            disabled={isPending}
                            aria-label="Delete your reply"
                            title="Delete reply"
                            className="rounded p-1 opacity-70 hover:bg-rose-100 hover:text-rose-700 disabled:opacity-40"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="whitespace-pre-wrap">{reply.message}</p>
                  </article>
                ))}
              </div>
            )}

            <div className="mt-4 flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
              <time
                dateTime={invite.createdAt || undefined}
                title={formatProfessionalDateTime(invite.createdAt)}
                className="text-[11px] text-slate-400"
              >
                Received: {formatDateTimeLabel(invite.createdAt)}
              </time>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isUpdating || invite.status === 'accepted' || activeAction === 'reply'}
                  onClick={() => handleStatusChange(invite.id, 'accepted')}
                  className="rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isUpdating && activeAction === 'status' ? 'Saving...' : 'Accept Invite'}
                </button>
                <button
                  type="button"
                  disabled={isUpdating || invite.status === 'declined' || activeAction === 'reply'}
                  onClick={() => handleStatusChange(invite.id, 'declined')}
                  className="rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Decline
                </button>
              </div>
              </div>
              <form onSubmit={(event) => handleReply(event, invite.id)} className="flex flex-col gap-2 sm:flex-row">
                <label htmlFor={`invite-reply-${invite.id}`} className="sr-only">
                  Reply to {invite.jobRole} invitation
                </label>
                <input
                  id={`invite-reply-${invite.id}`}
                  type="text"
                  required
                  value={replyDrafts[invite.id] || ''}
                  onChange={(event) =>
                    setReplyDrafts((current) => ({
                      ...current,
                      [invite.id]: event.target.value,
                    }))
                  }
                  placeholder="Write a reply..."
                  className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  disabled={isUpdating || !replyDrafts[invite.id]?.trim()}
                  className="rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isUpdating && activeAction === 'reply' ? 'Sending...' : 'Send Reply'}
                </button>
              </form>
            </div>
          </div>
        );
      })}
      <ConfirmActionModal
        isOpen={deleteTarget !== null}
        title={deleteTarget?.type === 'invite' ? 'Remove invitation?' : 'Delete reply?'}
        description={
          deleteTarget?.type === 'invite'
            ? 'The invitation will be removed from your view. The recruiter will still see it in their pipeline.'
            : 'This reply will be permanently removed from the conversation.'
        }
        confirmLabel={deleteTarget?.type === 'invite' ? 'Remove Invitation' : 'Delete Reply'}
        variant="danger"
        isLoading={isPending}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}