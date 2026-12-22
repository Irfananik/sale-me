'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { CalendarClock, Eye, MailOpen } from 'lucide-react';
import { markAllNotificationsRead, markNotificationRead } from '@/actions/notificationActions';
import type { NotificationItem } from '@/types';
import { formatRelativeTime } from '@/lib/formatDateTime';
import { useThemeLocale } from '@/components/shared/ThemeLocaleProvider';

export default function NotificationInbox({
  initialItems,
}: {
  initialItems: NotificationItem[];
}) {
  const router = useRouter();
  const { t } = useThemeLocale();
  const [error, setError] = useState('');
  const handleClick = async (item: NotificationItem) => {
    try {
      if (!item.isRead) await markNotificationRead(item.id);
      setError('');
      if (item.linkUrl.startsWith('/') && !item.linkUrl.startsWith('//')) {
        router.push(item.linkUrl);
      } else {
        router.refresh();
      }
    } catch (actionError) {
      console.error('[notifications]', actionError);
      setError('Unable to update this notification.');
    }
  };
  const handleMarkAll = async () => {
    try {
      await markAllNotificationsRead();
      setError('');
      router.refresh();
    } catch (actionError) {
      console.error('[notifications]', actionError);
      setError('Unable to mark notifications as read.');
    }
  };

  return (
    <section className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <header className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{t('notifications.title')}</h1>
          <p className="mt-1 text-sm text-slate-500">{t('notifications.description')}</p>
        </div>
        <button
          type="button"
          onClick={() => void handleMarkAll()}
          disabled={!initialItems.some((item) => !item.isRead)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          {t('notifications.markAllRead')}
        </button>
      </header>
      {error && <p role="alert" className="mt-3 text-sm text-rose-700">{error}</p>}
      <div className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white">
        {initialItems.length ? (
          initialItems.map((item) => {
            const Icon = item.type === 'profile_visit'
              ? Eye
              : item.type === 'deadline_reminder' || item.type === 'deadline_missed'
                ? CalendarClock
                : MailOpen;
            const important = item.type === 'profile_visit' ||
              item.type === 'deadline_reminder' ||
              item.type === 'deadline_missed';
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => void handleClick(item)}
                className={`flex w-full items-start gap-4 border-b border-slate-100 p-4 text-left last:border-0 hover:bg-slate-50 ${
                  item.isRead ? '' : 'bg-indigo-50/50'
                }`}
              >
                <span className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                  important ? 'bg-violet-100 text-violet-700' : 'bg-slate-100 text-slate-600'
                }`}>
                  <Icon className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">{item.title}</span>
                    <time className="text-xs text-slate-500" dateTime={item.createdAt}>
                      {formatRelativeTime(item.createdAt)}
                    </time>
                  </span>
                  <span className="mt-1 block text-sm text-slate-600">{item.message}</span>
                </span>
                {!item.isRead && <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-indigo-600" />}
              </button>
            );
          })
        ) : (
          <p className="px-6 py-12 text-center text-sm text-slate-500">{t('notifications.none')}</p>
        )}
      </div>
    </section>
  );
}
