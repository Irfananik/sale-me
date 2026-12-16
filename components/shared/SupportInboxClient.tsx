'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { LifeBuoy, Send } from 'lucide-react';
import { markAdminMessagesRead, replyToAdminMessage } from '@/actions/adminActions';
import { formatProfessionalDateTime } from '@/lib/formatDateTime';
import type { AdminMessageThreadItem } from '@/types';

export default function SupportInboxClient({
  initialThreads,
}: {
  initialThreads: AdminMessageThreadItem[];
}) {
  const router = useRouter();
  const [selectedId, setSelectedId] = useState(initialThreads[0]?.id ?? '');
  const [reply, setReply] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const selectedThread = useMemo(
    () => initialThreads.find((thread) => thread.id === selectedId) ?? initialThreads[0],
    [initialThreads, selectedId]
  );
  const unreadThreadCount = initialThreads.filter((thread) => !thread.isReadByUser).length;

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

  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
      <header className="flex items-center justify-between border-b border-slate-100 p-5">
        <div>
          <div className="flex items-center gap-2">
            <LifeBuoy className="h-4 w-4 text-indigo-600" />
            <h1 className="text-base font-bold text-slate-900">Platform Support</h1>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Read and reply to official messages from the sale-me administration team.
          </p>
        </div>
        <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700">
          {initialThreads.length} {initialThreads.length === 1 ? 'thread' : 'threads'}
        </span>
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
                    <span className="block truncate text-xs font-semibold text-slate-900">
                      {thread.subject}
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
              <h2 className="font-semibold text-slate-900">{selectedThread.subject}</h2>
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
            Official platform notices and replies will appear here.
          </p>
        </div>
      )}
    </section>
  );
}
