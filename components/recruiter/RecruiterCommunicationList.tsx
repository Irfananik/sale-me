"use client";

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Loader2,
  Send,
  Trash2,
} from 'lucide-react';
import {
  FeedbackMessageBody,
  type FeedbackThreadMessage,
  type PipelineFeedbackMessage,
} from '@/components/candidate/FeedbackListClient';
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
  | {
      mode: 'feedback';
      threads: RecruiterFeedbackThread[];
      pipelineMessages?: RecruiterPipelineFeedbackMessage[];
    }
  | { mode: 'invitations'; threads: RecruiterInterviewThread[] };

interface RecruiterPipelineFeedbackMessage extends PipelineFeedbackMessage {
  candidateName: string;
}

type Entry =
  | { type: 'feedback'; thread: RecruiterFeedbackThread }
  | { type: 'invitation'; thread: RecruiterInterviewThread }
  | { type: 'pipeline'; message: RecruiterPipelineFeedbackMessage };

type ConversationEntry = Exclude<Entry, { type: 'pipeline' }>;

type DeleteTarget =
  | { type: 'thread'; entry: ConversationEntry }
  | { type: 'reply'; entry: ConversationEntry; replyId: string };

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
  const [showAll, setShowAll] = useState(false);
  const [expandedThreadKeys, setExpandedThreadKeys] = useState<Record<string, boolean>>({});
  const [expandedMsgKeys, setExpandedMsgKeys] = useState<Record<string, boolean>>({});

  const entries: Entry[] =
    props.mode === 'feedback'
      ? [
          ...(props.pipelineMessages?.map((message) => ({ type: 'pipeline' as const, message })) ?? []),
          ...props.threads.map((thread) => ({ type: 'feedback' as const, thread })),
        ]
      : props.threads.map((thread) => ({ type: 'invitation', thread }));
  if (props.mode === 'feedback') {
    entries.sort((left, right) => {
      const leftDate = left.type === 'pipeline' ? left.message.createdAt : left.thread.createdAt || '';
      const rightDate = right.type === 'pipeline' ? right.message.createdAt : right.thread.createdAt || '';
      return rightDate.localeCompare(leftDate);
    });
  }
  const visibleEntries =
    props.mode === 'feedback' && !showAll ? entries.slice(0, 3) : entries;
  const toggleExpandedMessage = (key: string) =>
    setExpandedMsgKeys((previous) => ({ ...previous, [key]: !previous[key] }));
  const toggleExpandedThread = (key: string) =>
    setExpandedThreadKeys((previous) => ({ ...previous, [key]: !previous[key] }));

  const canDeleteThread = (entry: Entry) => {
    if (entry.type === 'pipeline') return false;
    return (
      user?.role === 'admin' ||
      (user?.role === 'recruiter' &&
        (entry.thread.recruiterId === user.id ||
          entry.thread.recruiterName === user.name))
    );
  };

  const canReplyToThread = (entry: Entry) => {
    if (entry.type === 'pipeline') return false;
    return (
      user?.role === 'admin' ||
      (user?.role === 'recruiter' &&
        (entry.thread.recruiterId === user.id ||
          (!entry.thread.recruiterId && entry.thread.recruiterName === user.name)))
    );
  };

  const handleDeleteThread = (entry: ConversationEntry) => {
    setDeleteTarget({ type: 'thread', entry });
  };

  const handleDeleteReply = (entry: ConversationEntry, replyId: string) => {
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
    entry: ConversationEntry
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
        visibleEntries.map((entry, idx) => {
          if (entry.type === 'pipeline') {
            const { message } = entry;
            return (
              <article
                key={`pipeline:${message.id}`}
                className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <header className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-slate-800">
                      {message.candidateName}
                    </p>
                    <p className="text-xs text-slate-500">
                      {message.companyName} · {message.roleTitle}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-semibold capitalize text-slate-700">
                      {message.type}
                    </p>
                    <time
                      dateTime={message.createdAt || undefined}
                      title={formatProfessionalDateTime(message.createdAt)}
                      className="text-[11px] text-slate-400"
                    >
                      {formatDateTimeLabel(message.createdAt)}
                    </time>
                  </div>
                </header>
                <div className="mt-3 rounded-lg bg-indigo-50/70 p-3 text-xs leading-relaxed text-slate-700">
                  <FeedbackMessageBody
                    itemKey={`pipeline:${message.id}`}
                    message={message.message}
                    expandedMsgKeys={expandedMsgKeys}
                    onToggle={toggleExpandedMessage}
                  />
                </div>
              </article>
            );
          }

          const thread = entry.thread;
          const isSending = isPending && pendingId === thread.id;
          const initialMessage =
            entry.type === 'feedback' ? entry.thread.comment : entry.thread.message;
          const heading =
            entry.type === 'feedback'
              ? 'Recruiter feedback'
              : `${entry.thread.jobRole} invitation`;
          const createdAt = thread.createdAt;
          const threadMessages: FeedbackThreadMessage[] = [
            {
              id: thread.id,
              senderRole: 'recruiter' as const,
              senderName: thread.recruiterName,
              text: initialMessage,
              createdAt: thread.createdAt || '',
              isInitial: true,
            },
            ...thread.replies.map((reply) => ({
              id: reply.id,
              senderRole: reply.senderRole,
              senderName: reply.senderName,
              ...(reply.candidateIsVerified
                ? { candidateIsVerified: reply.candidateIsVerified }
                : {}),
              text: reply.message,
              createdAt: reply.createdAt,
              replyId: reply.id,
            })),
          ].sort((left, right) => left.createdAt.localeCompare(right.createdAt));
          const threadKey = String(thread.id || idx);
          const hasMoreThanThree =
            entry.type === 'feedback' && threadMessages.length > 3;
          const isThreadExpanded = Boolean(expandedThreadKeys[threadKey]);
          const indexedMessages = threadMessages.map((msg, actualIndex) => ({
            msg,
            actualIndex,
          }));
          const visibleThreadMessages =
            hasMoreThanThree && !isThreadExpanded
              ? indexedMessages.slice(-3)
              : indexedMessages;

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

              {hasMoreThanThree && (
                <button
                  type="button"
                  onClick={() => toggleExpandedThread(threadKey)}
                  aria-expanded={isThreadExpanded}
                  className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline"
                >
                  {isThreadExpanded ? (
                    <>
                      Collapse
                      <ChevronUp className="h-3.5 w-3.5" />
                    </>
                  ) : (
                    <>
                      Expand ({threadMessages.length - 3} older messages)
                      <ChevronDown className="h-3.5 w-3.5" />
                    </>
                  )}
                </button>
              )}

              <div className="mt-3 space-y-2">
                {visibleThreadMessages.map(({ msg, actualIndex }) => {
                  const messageKey = String(
                    msg.id || msg._id || `${threadKey}-msg-${actualIndex}`
                  );
                  const replyId = msg.replyId;

                  return (
                    <div
                      key={messageKey}
                      className={`rounded-lg p-3 text-xs ${
                        msg.isInitial
                          ? 'bg-indigo-50/70 text-slate-700'
                          : msg.senderRole === 'candidate'
                            ? 'bg-slate-100 text-slate-700'
                            : 'ml-4 bg-emerald-50 text-emerald-900'
                      }`}
                    >
                      {msg.isInitial ? (
                        <p className="mb-1 text-[11px] font-semibold text-indigo-700">
                          {entry.type === 'feedback' ? 'Your feedback' : 'Your invitation'}
                        </p>
                      ) : (
                        <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold">
                            {msg.senderRole === 'candidate' && msg.candidateIsVerified ? (
                              <span className="inline-flex items-center gap-1.5">
                                {msg.senderName}
                                <VerifiedBadge role="candidate" variant="icon" />
                              </span>
                            ) : (
                              msg.senderName
                            )}
                            <span className="ml-1 font-normal capitalize">
                              ({msg.senderRole})
                            </span>
                          </span>
                          <div className="flex items-center gap-2">
                            <time
                              dateTime={msg.createdAt}
                              title={formatProfessionalDateTime(msg.createdAt)}
                              className="text-[10px] opacity-70"
                            >
                              {formatDateTimeLabel(msg.createdAt)}
                            </time>
                            {replyId &&
                              (user?.role === 'admin' ||
                                (user?.role === 'recruiter' &&
                                  msg.senderRole === 'recruiter' &&
                                  msg.senderName === user.name)) && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteReply(entry, replyId)}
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
                      )}
                      <FeedbackMessageBody
                        itemKey={messageKey}
                        message={msg.text}
                        expandedMsgKeys={expandedMsgKeys}
                        onToggle={toggleExpandedMessage}
                      />
                    </div>
                  );
                })}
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
      {props.mode === 'feedback' && entries.length > 3 && (
        <button
          type="button"
          onClick={() => setShowAll((current) => !current)}
          aria-expanded={showAll}
          className="text-xs font-semibold text-indigo-600 hover:underline"
        >
          {showAll ? 'Show less' : `Show all (${entries.length})`}
        </button>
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
