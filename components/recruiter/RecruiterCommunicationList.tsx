'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, CheckCircle2, Loader2, Send, Trash2 } from 'lucide-react';
import {
  deleteFeedbackNote,
  deleteFeedbackReply,
  deleteInterviewInvite,
  deleteInviteReply,
  replyToFeedbackNote,
  replyToInterviewInvite,
} from '@/actions/recruiterActions';
import { authClient } from '@/lib/auth-client';
import ConfirmActionModal from '@/components/shared/ConfirmActionModal';
import {
  formatDateTimeLabel,
  formatProfessionalDateTime,
} from '@/lib/formatDateTime';
import type {
  RecruiterFeedbackThread,
  RecruiterInterviewThread,
} from '@/types';
import VerifiedBadge from '@/components/ui/VerifiedBadge';

type Props =
  | { mode: 'feedback'; threads: RecruiterFeedbackThread[] }
  | { mode: 'invitations'; threads: RecruiterInterviewThread[] };

type Entry =
  | { type: 'feedback'; thread: RecruiterFeedbackThread }
  | { type: 'invitation'; thread: RecruiterInterviewThread };

type DeleteTarget =
  | { type: 'thread'; entry: Entry }
  | { type: 'reply'; entry: Entry; replyId: string };

export default function RecruiterCommunicationList(props: Props) {
  const router = useRouter();
  const { data: session } = authClient.useSession();
  const user = session?.user as
    | { id: string; name: string; role?: string }
    | undefined;
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [isPending, startTransition] = useTransition();

  const entries: Entry[] =
    props.mode === 'feedback'
      ? props.threads.map((thread) => ({ type: 'feedback', thread }))
      : props.threads.map((thread) => ({ type: 'invitation', thread }));

  const canDeleteThread = (entry: Entry) =>
    user?.role === 'admin' ||
    (user?.role === 'recruiter' &&
      (entry.thread.recruiterId === user.id ||
        entry.thread.recruiterName === user.name));

  const canReplyToThread = (entry: Entry) =>
    user?.role === 'admin' ||
    (user?.role === 'recruiter' &&
      (entry.thread.recruiterId === user.id ||
        (!entry.thread.recruiterId && entry.thread.recruiterName === user.name)));

  const handleDeleteThread = (entry: Entry) => {
    setDeleteTarget({ type: 'thread', entry });
  };

  const handleDeleteReply = (entry: Entry, replyId: string) => {
    setDeleteTarget({ type: 'reply', entry, replyId });
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;

    const target = deleteTarget;
    setNotice(null);
    setPendingId(
      target.type === 'thread'
        ? `delete:${target.entry.thread.id}`
        : `delete-reply:${target.replyId}`
    );
    startTransition(async () => {
      try {
        const result =
          target.type === 'thread'
            ? target.entry.type === 'feedback'
              ? await deleteFeedbackNote(target.entry.thread.id)
              : await deleteInterviewInvite(target.entry.thread.id)
            : target.entry.type === 'feedback'
              ? await deleteFeedbackReply(target.entry.thread.id, target.replyId)
              : await deleteInviteReply(target.entry.thread.id, target.replyId);
        if (!result.success) {
          setNotice({
            type: 'error',
            text: result.error || 'Could not delete the selected item.',
          });
          return;
        }
        setNotice({
          type: 'success',
          text: target.type === 'thread' ? 'Conversation deleted.' : 'Reply deleted.',
        });
        router.refresh();
      } catch (error) {
        setNotice({
          type: 'error',
          text: error instanceof Error ? error.message : 'Could not delete the selected item.',
        });
      } finally {
        setPendingId(null);
        setDeleteTarget(null);
      }
    });
  };

  const handleReply = (
    event: React.FormEvent<HTMLFormElement>,
    entry: Entry
  ) => {
    event.preventDefault();
    const message = (drafts[entry.thread.id] || '').trim();
    if (!message) return;

    setNotice(null);
    setPendingId(entry.thread.id);
    startTransition(async () => {
      try {
        const result =
          entry.type === 'feedback'
            ? await replyToFeedbackNote(entry.thread.id, message)
            : await replyToInterviewInvite(entry.thread.id, message);
        if (!result.success) {
          setNotice({ type: 'error', text: result.error || 'Could not send reply.' });
          return;
        }

        setDrafts((current) => ({ ...current, [entry.thread.id]: '' }));
        setNotice({ type: 'success', text: 'Reply sent.' });
        router.refresh();
      } catch (error) {
        setNotice({
          type: 'error',
          text: error instanceof Error ? error.message : 'Could not send reply.',
        });
      } finally {
        setPendingId(null);
      }
    });
  };

  return (
    <div className="space-y-4">
      {notice && (
        <div
          role={notice.type === 'error' ? 'alert' : 'status'}
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-medium ${
            notice.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          {notice.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          {notice.text}
        </div>
      )}

      {entries.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <p className="text-sm font-semibold text-slate-800">
            {props.mode === 'invitations'
              ? "You haven't sent any invitations yet."
              : 'No recruiter feedback notes yet.'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {props.mode === 'invitations'
              ? 'Invitations you send to candidates will appear here.'
              : 'Feedback notes you leave for candidates will appear here.'}
          </p>
        </div>
      ) : (
        entries.map((entry) => {
          const thread = entry.thread;
          const isSending = isPending && pendingId === thread.id;
          const initialMessage =
            entry.type === 'feedback' ? entry.thread.comment : entry.thread.message;
          const heading =
            entry.type === 'feedback'
              ? 'Recruiter feedback'
              : `${entry.thread.jobRole} invitation`;
          const createdAt = thread.createdAt;

          return (
            <article key={`${entry.type}-${thread.id}`} className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <header className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Link
                      href={`/recruiter/candidates/${thread.candidate.id}`}
                      className="text-sm font-bold text-indigo-700 hover:underline"
                    >
                      {thread.candidate.fullName}
                    </Link>
                    {thread.candidate.isVerifiedByAdmin && (
                      <VerifiedBadge role="candidate" variant="icon" />
                    )}
                  </div>
                  <p className="text-xs text-slate-500">{thread.candidate.headline}</p>
                </div>
                <div className="text-right">
                  <p className="text-xs font-semibold text-slate-700">{heading}</p>
                  {entry.type === 'invitation' && (
                    <p className="text-[11px] font-medium capitalize text-slate-500">
                      {entry.thread.status}
                    </p>
                  )}
                  {entry.type === 'invitation' && entry.thread.hiddenForCandidate && (
                    <span className="mt-1 inline-block rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500">
                      Archived by candidate
                    </span>
                  )}
                  <time
                    dateTime={createdAt || undefined}
                    title={formatProfessionalDateTime(createdAt)}
                    className="text-[11px] text-slate-400"
                  >
                    {formatDateTimeLabel(createdAt)}
                  </time>
                  {canDeleteThread(entry) && (
                    <button
                      type="button"
                      onClick={() => handleDeleteThread(entry)}
                      disabled={isPending}
                      className="mt-2 inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                    >
                      <Trash2 className="h-3 w-3" />
                      Delete
                    </button>
                  )}
                </div>
              </header>

              <div className="mt-3 rounded-lg bg-indigo-50/70 p-3 text-xs leading-relaxed text-slate-700">
                <p className="mb-1 text-[11px] font-semibold text-indigo-700">
                  {entry.type === 'feedback' ? 'Your feedback' : 'Your invitation'}
                </p>
                {initialMessage}
              </div>

              <div className="mt-3 space-y-2">
                {thread.replies.map((reply) => (
                  <div
                    key={reply.id}
                    className={`rounded-lg p-3 text-xs ${
                      reply.senderRole === 'candidate'
                        ? 'bg-slate-100 text-slate-700'
                        : 'ml-4 bg-emerald-50 text-emerald-900'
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
                          (user?.role === 'recruiter' &&
                            reply.senderRole === 'recruiter' &&
                            reply.senderName === user.name)) && (
                          <button
                            type="button"
                            onClick={() => handleDeleteReply(entry, reply.id)}
                            disabled={isPending}
                            aria-label="Delete reply"
                            title="Delete reply"
                            className="rounded p-1 opacity-70 hover:bg-rose-100 hover:text-rose-700 disabled:opacity-40"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="whitespace-pre-wrap">{reply.message}</p>
                  </div>
                ))}
              </div>

              {canReplyToThread(entry) && (
                <form onSubmit={(event) => handleReply(event, entry)} className="mt-4 flex flex-col gap-2 sm:flex-row">
                <label htmlFor={`reply-${thread.id}`} className="sr-only">
                  Reply to {thread.candidate.fullName}
                </label>
                <textarea
                  id={`reply-${thread.id}`}
                  rows={2}
                  required
                  value={drafts[thread.id] || ''}
                  onChange={(event) =>
                    setDrafts((current) => ({
                      ...current,
                      [thread.id]: event.target.value,
                    }))
                  }
                  placeholder="Write a reply..."
                  className="min-w-0 flex-1 resize-y rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  disabled={isSending || !drafts[thread.id]?.trim()}
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 self-end rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isSending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                  {isSending ? 'Sending...' : 'Send Reply'}
                </button>
                </form>
              )}
            </article>
          );
        })
      )}
      <ConfirmActionModal
        isOpen={deleteTarget !== null}
        title={
          deleteTarget?.type === 'reply'
            ? 'Delete reply?'
            : deleteTarget?.entry.type === 'feedback'
              ? 'Delete feedback note?'
              : 'Delete interview invitation?'
        }
        description={
          deleteTarget?.type === 'reply'
            ? 'This reply will be permanently removed from the conversation.'
            : deleteTarget?.entry.type === 'feedback'
              ? 'This feedback note will be removed from recruiter and candidate views.'
              : 'This invitation will be permanently removed from both recruiter and candidate views.'
        }
        confirmLabel={
          deleteTarget?.type === 'thread' &&
          deleteTarget.entry.type === 'invitation'
            ? 'Delete Invitation'
            : 'Delete'
        }
        variant="danger"
        isLoading={isPending}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
