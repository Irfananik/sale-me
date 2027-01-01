'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  Bell,
  LifeBuoy,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Send,
} from 'lucide-react';
import { markAdminMessagesRead, replyToAdminMessage } from '@/actions/adminActions';
import {
  createUserSupportTicket,
  markAnnouncementAsRead,
} from '@/actions/supportActions';
import {
  formatProfessionalDateTime,
  formatRelativeTime,
} from '@/lib/formatDateTime';
import type { AdminMessageThreadItem, PlatformAnnouncementItem } from '@/types';

export default function SupportInboxClient({
  initialThreads,
  initialAnnouncements,
}: {
  initialThreads: AdminMessageThreadItem[];
  initialAnnouncements: PlatformAnnouncementItem[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [selectedId, setSelectedId] = useState(initialThreads[0]?.id ?? '');
  const [reply, setReply] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isThreadListOpen, setIsThreadListOpen] = useState(true);
  const [showTicketForm, setShowTicketForm] = useState(false);
  const [ticketReason, setTicketReason] = useState('Technical Issue');
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketMessage, setTicketMessage] = useState('');
  const [ticketIsUrgent, setTicketIsUrgent] = useState(false);
  const [ticketPending, setTicketPending] = useState(false);
  const [announcementPendingId, setAnnouncementPendingId] = useState<string | null>(null);
  const unreadThreadCount = initialThreads.filter((thread) => !thread.isReadByUser).length;
  const unreadAnnouncements = initialAnnouncements.filter((announcement) => !announcement.isRead);
  const requestedThreadId = searchParams.get('thread');
  const deepLinkedThreadId = initialThreads.some(
    (thread) => thread.id === requestedThreadId
  )
    ? requestedThreadId
    : null;
  const activeThreadId = deepLinkedThreadId || selectedId;
  const selectedThread = useMemo(
    () =>
      initialThreads.find((thread) => thread.id === activeThreadId) ??
      initialThreads[0],
    [activeThreadId, initialThreads]
  );
  const messagesEndRef = useRef<HTMLLIElement>(null);
  const lastReplyId = selectedThread?.replies[selectedThread.replies.length - 1]?.id;
  const selectThread = (threadId: string) => {
    setSelectedId(threadId);
    const nextSearchParams = new URLSearchParams(searchParams.toString());
    nextSearchParams.set('thread', threadId);
    router.replace(
      `${pathname}?${nextSearchParams.toString()}#thread-${threadId}`,
      { scroll: false }
    );
  };

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [lastReplyId, selectedThread?.id]);

  useEffect(() => {
    if (unreadThreadCount === 0) return;
    void markAdminMessagesRead('user').then((result) => {
      if (result.success) router.refresh();
      else setErrorMessage(result.error || 'Unable to mark support messages as read.');
    });
  }, [router, unreadThreadCount]);

  const submitReply = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedThread || !reply.trim()) return;

    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      const result = await replyToAdminMessage(selectedThread.id, reply);
      if (!result.success) {
        setErrorMessage(result.error || 'Unable to send your reply.');
        return;
      }
      setReply('');
      router.refresh();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Unable to send your reply.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const markRead = async (announcementId: string) => {
    setAnnouncementPendingId(announcementId);
    setErrorMessage(null);
    try {
      const result = await markAnnouncementAsRead(announcementId);
      if (!result.success) {
        setErrorMessage(result.error || 'Unable to mark the announcement as read.');
        return;
      }
      router.refresh();
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Unable to mark the announcement as read.'
      );
    } finally {
      setAnnouncementPendingId(null);
    }
  };

  const submitTicket = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setTicketPending(true);
    setErrorMessage(null);
    try {
      const result = await createUserSupportTicket({
        reason: ticketReason,
        subject: ticketSubject,
        message: ticketMessage,
        isUrgent: ticketIsUrgent,
      });
      if (!result.success) {
        setErrorMessage(result.error || 'Unable to submit your report.');
        return;
      }
      setTicketSubject('');
      setTicketMessage('');
      setTicketReason('Technical Issue');
      setTicketIsUrgent(false);
      setShowTicketForm(false);
      router.refresh();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Unable to submit your report.');
    } finally {
      setTicketPending(false);
    }
  };

  return (
    <div className="space-y-5">
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        <header className="flex items-center justify-between border-b border-slate-100 p-5">
          <div>
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-amber-600" />
              <h1 className="text-base font-bold text-slate-900">Platform Announcements</h1>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Important updates from the sale-me administration team.
            </p>
          </div>
          <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700">
            {unreadAnnouncements.length} unread
          </span>
        </header>
        <div className="space-y-3 p-4">
          {unreadAnnouncements.map((announcement) => (
            <article
              key={announcement.id}
              className={`rounded-xl border p-4 ${
                announcement.severity === 'urgent'
                  ? 'border-rose-200 bg-rose-50/60'
                  : announcement.severity === 'warning'
                    ? 'border-amber-200 bg-amber-50/60'
                    : 'border-indigo-100 bg-indigo-50/40'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm font-semibold text-slate-900">{announcement.title}</h2>
                    <span className="rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-semibold capitalize text-slate-600">
                      {announcement.severity}
                    </span>
                  </div>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
                    {announcement.message}
                  </p>
                  <time className="mt-2 block text-[11px] text-slate-500">
                    {formatProfessionalDateTime(announcement.createdAt)}
                  </time>
                </div>
                <button
                  type="button"
                  onClick={() => void markRead(announcement.id)}
                  disabled={announcementPendingId === announcement.id}
                  className="shrink-0 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-indigo-200 hover:text-indigo-700 disabled:opacity-50"
                >
                  {announcementPendingId === announcement.id ? 'Saving...' : 'Mark as read'}
                </button>
              </div>
            </article>
          ))}
          {!unreadAnnouncements.length && (
            <p className="rounded-lg border border-dashed border-slate-200 px-4 py-6 text-center text-sm text-slate-500">
              You&apos;re all caught up on platform announcements.
            </p>
          )}
        </div>
      </section>

      <section className="flex h-[560px] min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3.5 sm:flex-nowrap">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <LifeBuoy className="h-4 w-4 shrink-0 text-indigo-600" />
              <h1 className="truncate text-base font-bold text-slate-900">
                Platform Support
              </h1>
            </div>
            <p className="truncate pl-6 text-xs text-slate-500">
              Read and reply to official messages from the sale-me administration team.
            </p>
          </div>
          <div className="ml-auto flex shrink-0 items-center gap-2">
            <span className="whitespace-nowrap rounded-full bg-indigo-50 px-2 py-1 text-[11px] font-semibold text-indigo-700">
              {initialThreads.length} {initialThreads.length === 1 ? 'thread' : 'threads'}
            </span>
            <button
              type="button"
              onClick={() => {
                setErrorMessage(null);
                setShowTicketForm(true);
              }}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-indigo-600 px-2.5 py-2 text-[11px] font-semibold text-white transition hover:bg-indigo-700 sm:px-3 sm:text-xs"
            >
              <Plus className="h-3.5 w-3.5" />
              Contact Admin / Report Issue
            </button>
          </div>
        </header>

        {errorMessage && (
          <p
            role="alert"
            className="mx-3 mt-2 shrink-0 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 sm:mx-4"
          >
            {errorMessage}
          </p>
        )}

        {selectedThread ? (
          <div className="flex min-h-0 min-w-0 flex-1 overflow-hidden">
            {isThreadListOpen && (
              <aside className="flex w-44 min-h-0 shrink-0 flex-col border-r border-slate-200 sm:w-48">
                <nav aria-label="Support conversations" className="flex min-h-0 flex-1 flex-col">
                  <ul className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain scroll-smooth p-2 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-slate-300 [&::-webkit-scrollbar-track]:bg-transparent">
                    {initialThreads.map((thread) => (
                      <li key={thread.id} id={`thread-${thread.id}`} className="min-w-0">
                        <button
                          type="button"
                          onClick={() => selectThread(thread.id)}
                          className={`min-w-0 w-full rounded-lg border px-3 py-2.5 text-left transition ${
                            selectedThread.id === thread.id
                              ? 'border-orange-100 border-l-2 border-l-rose-500 bg-orange-50/70'
                              : 'border-transparent hover:bg-slate-50'
                          }`}
                        >
                          <span className="flex min-w-0 items-center justify-between gap-2">
                            <span className="min-w-0 truncate text-xs font-semibold text-slate-900">
                              {thread.subject}
                            </span>
                            {!thread.isReadByUser && (
                              <span
                                aria-label="Unread"
                                className="h-2 w-2 shrink-0 rounded-full bg-rose-500"
                              />
                            )}
                          </span>
                          <span className="mt-1 inline-flex max-w-full truncate rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                            {thread.reason}
                          </span>
                          <span className="mt-1 flex min-w-0 items-center justify-between gap-1">
                            {thread.isUrgent && (
                              <span className="truncate rounded-full bg-rose-50 px-1.5 py-0.5 text-[9px] font-semibold text-rose-700">
                                Urgent
                              </span>
                            )}
                            <time className="shrink-0 text-[10px] text-slate-500">
                              {formatRelativeTime(thread.updatedAt)}
                            </time>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </nav>
              </aside>
            )}

            <div className="flex min-h-0 min-w-0 flex-1 flex-col">
              <header className="flex shrink-0 items-start justify-between gap-2 border-b border-slate-200 px-4 py-2.5">
                <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
                  <h2 className="min-w-0 max-w-full truncate text-sm font-semibold text-slate-900">
                    {selectedThread.subject}
                  </h2>
                  <span className="max-w-full truncate rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                    {selectedThread.reason}
                  </span>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      selectedThread.status === 'open'
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {selectedThread.status === 'open' ? 'Open' : 'Closed'}
                  </span>
                  {selectedThread.isUrgent && (
                    <span className="shrink-0 rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700">
                      Urgent
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setIsThreadListOpen((open) => !open)}
                  aria-label={isThreadListOpen ? 'Hide conversation list' : 'Show conversation list'}
                  aria-expanded={isThreadListOpen}
                  title={isThreadListOpen ? 'Hide conversation list' : 'Show conversation list'}
                  className="shrink-0 rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
                >
                  {isThreadListOpen ? (
                    <PanelLeftClose className="h-4 w-4" />
                  ) : (
                    <PanelLeftOpen className="h-4 w-4" />
                  )}
                </button>
              </header>

              <ol className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 py-3 scroll-smooth [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-slate-300 [&::-webkit-scrollbar-track]:bg-transparent">
                {selectedThread.replies.map((item) => {
                  const isAdminReply = item.senderRole === 'admin';
                  return (
                    <li
                      key={item.id}
                      className={`max-w-[92%] rounded-xl px-3.5 py-2.5 text-sm leading-relaxed break-words whitespace-pre-wrap ${
                        isAdminReply
                          ? 'mr-auto border border-orange-100 bg-orange-50/60 text-slate-800'
                          : 'ml-auto bg-indigo-600 text-white'
                      }`}
                    >
                      <p>{item.message}</p>
                      <div
                        className={`mt-2 flex flex-wrap items-center justify-between gap-2 text-xs ${
                          isAdminReply ? 'text-slate-600' : 'text-indigo-100'
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-1.5">
                          <span className="min-w-0 truncate font-semibold">
                            {isAdminReply ? 'sale-me Support & Moderation Team' : 'You'}
                          </span>
                          {isAdminReply && (
                            <span className="shrink-0 rounded-full bg-orange-100 px-1.5 py-0.5 text-[9px] font-semibold text-orange-800">
                              Official
                            </span>
                          )}
                        </span>
                        <time className="shrink-0">
                          {formatProfessionalDateTime(item.createdAt)}
                        </time>
                      </div>
                    </li>
                  );
                })}
                <li ref={messagesEndRef} aria-hidden="true" className="!mt-0 h-0 list-none" />
              </ol>

              <form
                onSubmit={submitReply}
                className="shrink-0 border-t border-slate-200 bg-slate-50/50 p-3"
              >
                <label htmlFor="support-reply" className="sr-only">
                  Your reply
                </label>
                <textarea
                  id="support-reply"
                  required
                  maxLength={4000}
                  rows={3}
                  value={reply}
                  onChange={(event) => setReply(event.target.value)}
                  onKeyDown={(event) => {
                    if (
                      event.key === 'Enter' &&
                      (event.ctrlKey || event.metaKey)
                    ) {
                      event.preventDefault();
                      if (!isSubmitting && reply.trim()) {
                        event.currentTarget.form?.requestSubmit();
                      }
                    }
                  }}
                  placeholder="Write a reply..."
                  className="w-full resize-y rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
                />
                <div className="mt-2 flex justify-end">
                  <button
                    type="submit"
                    disabled={isSubmitting || !reply.trim()}
                    className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Send className="h-3.5 w-3.5" />
                    {isSubmitting ? 'Sending...' : 'Send reply'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center p-10 text-center">
            <LifeBuoy className="mx-auto h-8 w-8 text-slate-300" />
            <h2 className="mt-3 text-sm font-semibold text-slate-800">No support messages yet</h2>
            <p className="mt-1 text-xs text-slate-500">
              Your issue reports and official platform replies will appear here.
            </p>
          </div>
        )}
      </section>

        {showTicketForm && (
          <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="support-ticket-title"
              className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 id="support-ticket-title" className="text-lg font-bold text-slate-900">
                    Contact Admin / Report Issue
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    Our team will respond in your support inbox.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowTicketForm(false)}
                  aria-label="Close support form"
                  className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <span aria-hidden="true">×</span>
                </button>
              </div>
              {errorMessage && (
                <p role="alert" className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {errorMessage}
                </p>
              )}
              <form onSubmit={submitTicket} className="mt-4 space-y-3">
                <label className="block text-xs font-semibold text-slate-700">
                  Category
                  <select
                    required
                    value={ticketReason}
                    onChange={(event) => setTicketReason(event.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-normal text-slate-900"
                  >
                    <option>Technical Issue</option>
                    <option>Account / Verification</option>
                    <option>Report Suspicious Activity</option>
                    <option>Feedback / Suggestion</option>
                  </select>
                </label>
                <label className="flex items-start gap-2 text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={ticketIsUrgent}
                    onChange={(event) => setTicketIsUrgent(event.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span>Mark as urgent (notifies administrators by email)</span>
                </label>
                <label className="block text-xs font-semibold text-slate-700">
                  Subject
                  <input
                    required
                    maxLength={160}
                    value={ticketSubject}
                    onChange={(event) => setTicketSubject(event.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-normal text-slate-900 outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
                  />
                </label>
                <label className="block text-xs font-semibold text-slate-700">
                  Message
                  <textarea
                    required
                    maxLength={4000}
                    rows={5}
                    value={ticketMessage}
                    onChange={(event) => setTicketMessage(event.target.value)}
                    className="mt-1 w-full resize-y rounded-lg border border-slate-200 px-3 py-2 text-sm font-normal text-slate-900 outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
                  />
                </label>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowTicketForm(false)}
                    disabled={ticketPending}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={ticketPending || !ticketSubject.trim() || !ticketMessage.trim()}
                    className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Send className="h-3.5 w-3.5" />
                    {ticketPending ? 'Submitting...' : 'Submit report'}
                  </button>
                </div>
              </form>
            </section>
          </div>
        )}
    </div>
  );
}
