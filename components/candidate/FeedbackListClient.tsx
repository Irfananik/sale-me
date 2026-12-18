'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, Loader2, Trash2 } from 'lucide-react';
import {
  deleteFeedbackNote,
  deleteFeedbackReply,
  replyToFeedbackNote,
} from '@/actions/recruiterActions';
import { authClient } from '@/lib/auth-client';
import type { FeedbackNoteItem } from '@/types';
import {
  formatDateTimeLabel,
  formatProfessionalDateTime,
} from '@/lib/formatDateTime';
import ConfirmActionModal from '@/components/shared/ConfirmActionModal';
import RecruiterProfileButton from '@/components/candidate/RecruiterProfileButton';
import VerifiedBadge from '@/components/ui/VerifiedBadge';

type DeleteTarget =
  | { type: 'note'; feedbackId: string }
  | { type: 'reply'; feedbackId: string; replyId: string };

interface FeedbackListClientProps {
  feedback: FeedbackNoteItem[];
}

export default function FeedbackListClient({
  feedback,
}: FeedbackListClientProps) {
  const router = useRouter();
  const { data: session } = authClient.useSession();
  const user = session?.user as
    | { name: string; role?: string }
    | undefined;
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleDeleteNote = (feedbackId: string) => {
    setDeleteTarget({ type: 'note', feedbackId });
  };

  const handleDeleteReply = (feedbackId: string, replyId: string) => {
    setDeleteTarget({ type: 'reply', feedbackId, replyId });
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;

    const target = deleteTarget;
    setNotice(null);
    setPendingId(
      target.type === 'note' ? `note:${target.feedbackId}` : `reply:${target.replyId}`
    );
    startTransition(async () => {
      try {
        const result =
          target.type === 'note'
            ? await deleteFeedbackNote(target.feedbackId)
            : await deleteFeedbackReply(target.feedbackId, target.replyId);
        if (!result.success) {
          setNotice({
            type: 'error',
            text: result.error || `Could not delete ${target.type === 'note' ? 'feedback' : 'reply'}.`,
          });
          return;
        }
        setNotice({
          type: 'success',
          text: target.type === 'note' ? 'Feedback note deleted.' : 'Reply deleted.',
        });
        router.refresh();
      } catch (error) {
        setNotice({
          type: 'error',
          text:
            error instanceof Error
              ? error.message
              : `Could not delete ${target.type === 'note' ? 'feedback' : 'reply'}.`,
        });
      } finally {
        setPendingId(null);
        setDeleteTarget(null);
      }
    });
  };

  const handleReply = (event: React.FormEvent<HTMLFormElement>, feedbackId: string) => {
    event.preventDefault();
    const message = (drafts[feedbackId] || '').trim();
    if (!message) return;

    setNotice(null);
    setPendingId(feedbackId);
    startTransition(async () => {
      try {
        const result = await replyToFeedbackNote(feedbackId, message);
        if (!result.success) {
          setNotice({ type: 'error', text: result.error || 'Could not send reply.' });
          return;
        }
        setDrafts((current) => ({ ...current, [feedbackId]: '' }));
        setNotice({ type: 'success', text: 'Reply sent to the recruiter.' });
        router.refresh();
      } catch (replyError) {
        setNotice({
          type: 'error',
          text: replyError instanceof Error ? replyError.message : 'Could not send reply.',
        });
      } finally {
        setPendingId(null);
      }
    });
  };

  if (feedback.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
        <p className="text-sm font-semibold text-slate-800">No recruiter feedback notes yet.</p>
        <p className="mt-1 text-xs text-slate-500">
          Recruiter feedback and follow-up replies will appear here.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {notice && (
        <div
          role={notice.type === 'error' ? 'alert' : 'status'}
          className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs ${
            notice.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          {notice.type === 'error' && <AlertCircle className="h-4 w-4 shrink-0" />}
          {notice.text}
        </div>
      )}
      {feedback.map((note) => {
        const isSending = isPending && pendingId === note.id;
        return (
          <article key={note.id} className="rounded-lg border border-slate-100 bg-slate-50 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-800">
                <RecruiterProfileButton
                  recruiterUserId={note.recruiterId}
                  recruiterName={note.recruiterName}
                  isVerifiedByAdmin={note.isVerifiedByAdmin}
                />{' '}
                <span className="font-normal text-indigo-600">({note.companyName})</span>
              </span>
              <div className="flex items-center gap-2">
                <time
                  dateTime={note.createdAt || undefined}
                  title={formatProfessionalDateTime(note.createdAt)}
                  className="text-slate-400"
                >
                  {formatDateTimeLabel(note.createdAt)}
                </time>
                {(user?.role === 'candidate' || user?.role === 'admin') && (
                  <button
                    type="button"
                    onClick={() => handleDeleteNote(note.id)}
                    disabled={isPending}
                    aria-label="Delete feedback note"
                    title="Delete feedback note"
                    className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-700">{note.comment}</p>

            {note.replies.length > 0 && (
              <div className="mt-3 space-y-2" aria-label="Feedback conversation">
                {note.replies.map((reply) => (
                  <div
                    key={reply.id}
                    className={`rounded-lg p-3 text-xs ${
                      reply.senderRole === 'recruiter'
                        ? 'bg-indigo-50 text-indigo-900'
                        : 'bg-white text-slate-700'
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
                            onClick={() => handleDeleteReply(note.id, reply.id)}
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
                  </div>
                ))}
              </div>
            )}

            <form onSubmit={(event) => handleReply(event, note.id)} className="mt-3 flex gap-2">
              <label htmlFor={`feedback-reply-${note.id}`} className="sr-only">
                Reply to recruiter feedback
              </label>
              <input
                id={`feedback-reply-${note.id}`}
                value={drafts[note.id] || ''}
                onChange={(event) =>
                  setDrafts((current) => ({
                    ...current,
                    [note.id]: event.target.value,
                  }))
                }
                placeholder="Reply to this feedback..."
                className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
              />
              <button
                type="submit"
                disabled={isSending || !drafts[note.id]?.trim()}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isSending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {isSending ? 'Sending...' : 'Send Reply'}
              </button>
            </form>
          </article>
        );
      })}
      <ConfirmActionModal
        isOpen={deleteTarget !== null}
        title={deleteTarget?.type === 'note' ? 'Delete feedback note?' : 'Delete reply?'}
        description={
          deleteTarget?.type === 'note'
            ? 'This feedback note will be removed from both Candidate and Recruiter views.'
            : 'This reply will be permanently removed from the conversation.'
        }
        confirmLabel="Delete"
        variant="danger"
        isLoading={isPending}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
