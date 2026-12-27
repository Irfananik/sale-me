"use client";

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, ChevronDown, ChevronUp, Loader2, Trash2 } from 'lucide-react';
import {
  deleteFeedbackNote,
  deleteFeedbackReply,
  replyToFeedbackNote,
} from '@/actions/recruiterActions';
import { authClient } from '@/lib/auth-client';
import type { CommunicationSenderRole, FeedbackNoteItem } from '@/types';
import {
  formatDateTimeLabel,
  formatProfessionalDateTime,
} from '@/lib/formatDateTime';
import ConfirmActionModal from '@/components/shared/ConfirmActionModal';
import RecruiterProfileButton from '@/components/candidate/RecruiterProfileButton';
import VerifiedBadge from '@/components/ui/VerifiedBadge';

const MESSAGE_CHAR_LIMIT = 100;

interface FeedbackMessageBodyProps {
  itemKey: string;
  message: string;
  expandedMsgKeys: Record<string, boolean>;
  onToggle: (key: string) => void;
}

export interface FeedbackThreadMessage {
  id?: string;
  _id?: string;
  senderRole: CommunicationSenderRole;
  senderName: string;
  candidateIsVerified?: boolean;
  text: string;
  createdAt: string;
  isInitial?: boolean;
  replyId?: string;
}

export function FeedbackMessageBody({
  itemKey,
  message,
  expandedMsgKeys,
  onToggle,
}: FeedbackMessageBodyProps) {
  const key = itemKey;
  const isLong = message.trim().length > MESSAGE_CHAR_LIMIT;
  const isExpanded = Boolean(expandedMsgKeys[key]);

  return (
    <>
      <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap break-words">
        {isLong && !isExpanded
          ? `${message.slice(0, MESSAGE_CHAR_LIMIT).trimEnd()}...`
          : message}
      </p>
      {isLong && (
        <button
          type="button"
          onClick={() => onToggle(key)}
          className="relative z-10 mt-1.5 inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-500 dark:text-indigo-400"
        >
          {isExpanded ? 'Collapse' : 'Expand'}
        </button>
      )}
    </>
  );
}

export interface PipelineFeedbackMessage {
  id: string;
  type: string;
  companyName: string;
  roleTitle: string;
  message: string;
  createdAt: string;
}

type DeleteTarget =
  | { type: 'note'; feedbackId: string }
  | { type: 'reply'; feedbackId: string; replyId: string };

interface FeedbackDisplayItem {
  id?: string;
  _id?: string;
  roleTitle: string;
  companyName: string;
  type: string;
  message: string;
  createdAt: string;
  note?: FeedbackNoteItem;
}

interface FeedbackListClientProps {
  feedback: FeedbackNoteItem[];
  pipelineMessages?: PipelineFeedbackMessage[];
}

export default function FeedbackListClient({
  feedback,
  pipelineMessages = [],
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
  const [showAll, setShowAll] = useState(false);
  const [expandedThreadKeys, setExpandedThreadKeys] = useState<Record<string, boolean>>({});
  const [expandedMsgKeys, setExpandedMsgKeys] = useState<Record<string, boolean>>({});

  const items: FeedbackDisplayItem[] = [
    ...pipelineMessages.map((message) => ({
      ...message,
      type: message.type,
    })),
    ...feedback.map((note) => ({
      id: note.id,
      roleTitle: 'Feedback note',
      companyName: note.companyName,
      type: 'Recruiter feedback',
      message: note.comment,
      createdAt: note.createdAt,
      note,
    })),
  ].sort((left, right) => right.createdAt.localeCompare(left.createdAt));
  const visibleItems = showAll ? items : items.slice(0, 3);
  const toggleExpandedMessage = (key: string) =>
    setExpandedMsgKeys((previous) => ({ ...previous, [key]: !previous[key] }));
  const toggleExpandedThread = (key: string) =>
    setExpandedThreadKeys((previous) => ({ ...previous, [key]: !previous[key] }));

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

  if (items.length === 0) {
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
      {visibleItems.map((item, idx) => {
        const key = String(item.id || item._id || `${item.type || 'msg'}-${item.createdAt}-${idx}`);
        const note = item.note;
        const isSending = note ? isPending && pendingId === note.id : false;
        const threadMessages: FeedbackThreadMessage[] = note
          ? [
              {
                id: note.id,
                senderRole: 'recruiter',
                senderName: note.recruiterName,
                text: note.comment,
                createdAt: note.createdAt,
                isInitial: true,
              },
              ...note.replies.map((reply) => ({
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
            ]
          : [];
        const thread = note
          ? {
              id: note.id,
              messages: threadMessages.sort((left, right) =>
                left.createdAt.localeCompare(right.createdAt)
              ),
            }
          : null;
        const threadKey = String(thread?.id || item.id || item._id || idx);
        const hasMoreThanThree = thread ? thread.messages.length > 3 : false;
        const isThreadExpanded = Boolean(expandedThreadKeys[threadKey]);
        const indexedMessages =
          thread?.messages.map((msg, actualIndex) => ({ msg, actualIndex })) ?? [];
        const visibleThreadMessages =
          hasMoreThanThree && !isThreadExpanded
            ? indexedMessages.slice(-3)
            : indexedMessages;

        return (
          <article key={key} className="rounded-lg border border-slate-100 bg-slate-50 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              {note ? (
                <span className="font-semibold text-slate-800">
                  <RecruiterProfileButton
                    recruiterUserId={note.recruiterId}
                    recruiterName={note.recruiterName}
                    isVerifiedByAdmin={note.isVerifiedByAdmin}
                  />{' '}
                  <span className="font-normal text-indigo-600">({note.companyName})</span>
                </span>
              ) : (
                <span className="font-semibold text-slate-800">
                  {item.companyName}
                  <span className="font-normal text-indigo-600">
                    {' '}· {item.roleTitle}
                  </span>
                </span>
              )}
              <time
                dateTime={item.createdAt || undefined}
                title={formatProfessionalDateTime(item.createdAt)}
                className="text-slate-400"
              >
                {formatDateTimeLabel(item.createdAt)}
              </time>
            </div>
            {!note && (
              <p className="mt-1 text-[10px] font-semibold text-indigo-600">{item.type}</p>
            )}
            {thread ? (
              <>
                {hasMoreThanThree && (
                  <button
                    type="button"
                    onClick={() => toggleExpandedThread(threadKey)}
                    aria-expanded={isThreadExpanded}
                    className="mb-2 inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline"
                  >
                    {isThreadExpanded ? (
                      <>
                        Collapse
                        <ChevronUp className="h-3.5 w-3.5" />
                      </>
                    ) : (
                      <>
                        Expand ({thread.messages.length - 3} older messages)
                        <ChevronDown className="h-3.5 w-3.5" />
                      </>
                    )}
                  </button>
                )}
                <div className="mt-3 space-y-2" aria-label="Feedback conversation">
                  {visibleThreadMessages.map(({ msg, actualIndex }) => {
                    const messageKey = String(
                      msg.id || msg._id || `${threadKey}-msg-${actualIndex}`
                    );
                    const replyId = msg.replyId;

                    return (
                      <div
                        key={messageKey}
                        className={`rounded-lg p-3 text-xs ${
                          msg.senderRole === 'recruiter'
                            ? 'bg-indigo-50 text-indigo-900'
                            : 'bg-white text-slate-700'
                        }`}
                      >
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
                            {note &&
                              replyId &&
                              (user?.role === 'admin' ||
                                (user?.role === 'candidate' &&
                                  msg.senderRole === 'candidate' &&
                                  msg.senderName === user.name)) && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteReply(note.id, replyId)}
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
              </>
            ) : (
              <FeedbackMessageBody
                itemKey={key}
                message={item.message}
                expandedMsgKeys={expandedMsgKeys}
                onToggle={toggleExpandedMessage}
              />
            )}

            {note && (user?.role === 'candidate' || user?.role === 'admin') && (
              <button
                type="button"
                onClick={() => handleDeleteNote(note.id)}
                disabled={isPending}
                aria-label="Delete feedback note"
                title="Delete feedback note"
                className="ml-2 rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}

            {note && (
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
            )}
          </article>
        );
      })}
      {items.length > 3 && (
        <button
          type="button"
          onClick={() => setShowAll((current) => !current)}
          aria-expanded={showAll}
          className="text-xs font-semibold text-indigo-600 hover:underline"
        >
          {showAll ? 'Show less' : `Show all (${items.length})`}
        </button>
      )}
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
