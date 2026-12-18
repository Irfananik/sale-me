'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bell, LifeBuoy, Plus, Send } from 'lucide-react';
import { markAdminMessagesRead, replyToAdminMessage } from '@/actions/adminActions';
import {
  createUserSupportTicket,
  markAnnouncementAsRead,
} from '@/actions/supportActions';
import { formatProfessionalDateTime } from '@/lib/formatDateTime';
import type { AdminMessageThreadItem, PlatformAnnouncementItem } from '@/types';

export default function SupportInboxClient({
  initialThreads,
  initialAnnouncements,
}: {
  initialThreads: AdminMessageThreadItem[];
  initialAnnouncements: PlatformAnnouncementItem[];
}) {
  const router = useRouter();
  const [selectedId, setSelectedId] = useState(initialThreads[0]?.id ?? '');
  const [reply, setReply] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showTicketForm, setShowTicketForm] = useState(false);
  const [ticketReason, setTicketReason] = useState('Technical Issue');
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketMessage, setTicketMessage] = useState('');
  const [ticketIsUrgent, setTicketIsUrgent] = useState(false);
  const [ticketPending, setTicketPending] = useState(false);
  const [announcementPendingId, setAnnouncementPendingId] = useState<string | null>(null);
  const selectedThread = useMemo(
    () => initialThreads.find((thread) => thread.id === selectedId) ?? initialThreads[0],
    [initialThreads, selectedId]
  );
  const unreadThreadCount = initialThreads.filter((thread) => !thread.isReadByUser).length;
  const unreadAnnouncements = initialAnnouncements.filter((announcement) => !announcement.isRead);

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

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
      <header className="flex items-center justify-between gap-3 border-b border-slate-100 p-5">
        <div>
          <div className="flex items-center gap-2">
            <LifeBuoy className="h-4 w-4 text-indigo-600" />
            <h1 className="text-base font-bold text-slate-900">Platform Support</h1>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Read and reply to official messages from the sale-me administration team.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700">
            {initialThreads.length} {initialThreads.length === 1 ? 'thread' : 'threads'}
          </span>
          <button
            type="button"
            onClick={() => {
              setErrorMessage(null);
              setShowTicketForm(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700"
          >
            <Plus className="h-3.5 w-3.5" />
            Contact Admin / Report Issue
          </button>
        </div>
      </header>

      {errorMessage && (
        <p role="alert" className="mx-5 mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {errorMessage}
        </p>
      )}

      {selectedThread ? (
        <div className="grid min-h-[30rem] md:grid-cols-[minmax(190px,0.7fr)_minmax(0,1.5fr)]">
          <nav aria-label="Support conversations" className="border-b border-slate-100 p-3 md:border-r md:border-b-0">
            <ul className="space-y-2">
              {initialThreads.map((thread) => (
                <li key={thread.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(thread.id)}
                    className={`w-full rounded-lg border p-3 text-left transition ${
                      selectedThread.id === thread.id
                        ? 'border-indigo-200 bg-indigo-50'
                        : 'border-transparent hover:bg-slate-50'
                    }`}
                  >
                    <span className="flex items-center gap-1.5">
                      <span className="truncate text-xs font-semibold text-slate-900">
                        {thread.subject}
                      </span>
                      {thread.isUrgent && (
                        <span className="shrink-0 rounded-full bg-rose-50 px-1.5 py-0.5 text-[9px] font-semibold text-rose-700">
                          Urgent
                        </span>
                      )}
                    </span>
                    <span className="mt-1 block text-[11px] text-slate-500">
                      {thread.reason}
                    </span>
                    <time className="mt-2 block text-[11px] text-slate-400">
                      {formatProfessionalDateTime(thread.updatedAt)}
                    </time>
                  </button>
                </li>
              ))}
            </ul>
          </nav>

          <div className="flex min-h-[30rem] flex-col">
            <div className="border-b border-slate-100 px-5 py-4">
              <div className="flex items-center gap-2">
                <h2 className="font-semibold text-slate-900">{selectedThread.subject}</h2>
                {selectedThread.isUrgent && (
                  <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700">
                    Urgent
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs text-slate-500">
                {selectedThread.reason} · sale-me Platform Support
              </p>
            </div>
            <ol className="flex-1 space-y-3 overflow-y-auto p-5">
              {selectedThread.replies.map((item) => {
                const isAdminReply = item.senderRole === 'admin';
                return (
                  <li
                    key={item.id}
                    className={`max-w-[90%] rounded-xl px-4 py-3 ${
                      isAdminReply
                        ? 'mr-auto bg-slate-100 text-slate-800'
                        : 'ml-auto bg-indigo-600 text-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-4 text-[11px]">
                      <span className="font-semibold">
                        {isAdminReply ? 'Platform Support' : 'You'}
                      </span>
                      <time className={isAdminReply ? 'text-slate-500' : 'text-indigo-100'}>
                        {formatProfessionalDateTime(item.createdAt)}
                      </time>
                    </div>
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed">
                      {item.message}
                    </p>
                  </li>
                );
              })}
            </ol>
            <form onSubmit={submitReply} className="border-t border-slate-100 p-4">
              <label htmlFor="support-reply" className="sr-only">Your reply</label>
              <textarea
                id="support-reply"
                required
                maxLength={4000}
                rows={3}
                value={reply}
                onChange={(event) => setReply(event.target.value)}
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
        <div className="p-10 text-center">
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
