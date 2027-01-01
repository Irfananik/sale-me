'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import { Bell, CalendarClock, Eye, Loader2, MailOpen } from 'lucide-react';
import { getMyNotifications, markAllNotificationsRead } from '@/actions/notificationActions';
import { getNotificationLink } from '@/lib/notificationLinks';
import type { NotificationItem } from '@/types';
import { formatRelativeTime } from '@/lib/formatDateTime';
import { useThemeLocale } from '@/components/shared/ThemeLocaleProvider';

export default function NotificationBell() {
  const router = useRouter();
  const pathname = usePathname();
  const { t } = useThemeLocale();
  const containerRef = useRef<HTMLDivElement>(null);
  const refreshInFlight = useRef(false);
  const unreadSnapshotRef = useRef<string | null>(null);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingNewsHash, setPendingNewsHash] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (refreshInFlight.current) return;
    refreshInFlight.current = true;
    setIsLoading(true);
    try {
      const result = await getMyNotifications();
      setItems(result.items);
      setUnreadCount(result.unreadCount);
      const unreadSnapshot = `${result.unreadCount}:${result.items
        .filter((item) => !item.isRead)
        .map((item) => item.id)
        .join(',')}`;
      if (
        unreadSnapshotRef.current !== null &&
        unreadSnapshotRef.current !== unreadSnapshot
      ) {
        router.refresh();
      }
      unreadSnapshotRef.current = unreadSnapshot;
      setError(null);
    } catch (loadError) {
      console.error('[notifications]', loadError);
      setError('Unable to load notifications.');
    } finally {
      refreshInFlight.current = false;
      setIsLoading(false);
    }
  }, [router]);

  useEffect(() => {
    const initialFetch = window.setTimeout(() => void refresh(), 0);
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refresh();
    }, 15_000);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') void refresh();
    };
    const handleWindowFocus = () => void refresh();
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', handleWindowFocus);
    return () => {
      window.clearTimeout(initialFetch);
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', handleWindowFocus);
    };
  }, [refresh]);

  useEffect(() => {
    if (pathname !== '/news' || !pendingNewsHash) return;

    let attempts = 0;
    let frame = 0;
    const scrollToPost = () => {
      const post = document.getElementById(pendingNewsHash);
      if (post) {
        post.scrollIntoView({ behavior: 'smooth', block: 'start' });
        setPendingNewsHash(null);
        return;
      }
      attempts += 1;
      if (attempts < 90) {
        frame = window.requestAnimationFrame(scrollToPost);
      } else {
        setPendingNewsHash(null);
      }
    };

    frame = window.requestAnimationFrame(scrollToPost);
    return () => window.cancelAnimationFrame(frame);
  }, [pathname, pendingNewsHash]);

  useEffect(() => {
    if (!isOpen) return;
    const closeOnOutsideClick = (event: MouseEvent) => {
      if (event.target instanceof Node && !containerRef.current?.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', closeOnOutsideClick);
    return () => document.removeEventListener('mousedown', closeOnOutsideClick);
  }, [isOpen]);

  const handleNotificationClick = async (item: NotificationItem) => {
    const destination = getNotificationLink(item.type, item.linkUrl, item.pipelineId);
    setItems((current) =>
      current.map((entry) => (entry.id === item.id ? { ...entry, isRead: true } : entry))
    );
    setUnreadCount((count) => (item.isRead ? count : Math.max(0, count - 1)));
    setIsOpen(false);

    if (!item.isRead) {
      try {
        const response = await fetch(
          `/api/notifications/${encodeURIComponent(item.id)}/read`,
          { method: 'PATCH' }
        );
        if (!response.ok) {
          throw new Error('Unable to update this notification.');
        }
        setError(null);
      } catch (actionError) {
        console.error('[notifications]', actionError);
        setError('Unable to update this notification.');
      }
    }

    const destinationUrl = new URL(destination, window.location.origin);
    if (destinationUrl.pathname === '/news' && destinationUrl.hash) {
      const encodedHash = destinationUrl.hash.slice(1);
      try {
        setPendingNewsHash(decodeURIComponent(encodedHash));
      } catch {
        setPendingNewsHash(encodedHash);
      }
    }
    router.push(destination);
  };

  const handleMarkAllRead = async () => {
    try {
      await markAllNotificationsRead();
      setItems((current) => current.map((item) => ({ ...item, isRead: true })));
      setUnreadCount(0);
      setError(null);
    } catch (actionError) {
      console.error('[notifications]', actionError);
      setError('Unable to mark notifications as read.');
    }
  };

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ''}`}
        aria-expanded={isOpen}
        onClick={() => {
          setIsOpen((open) => !open);
          if (!isOpen) void refresh();
        }}
        className="relative inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
      >
        <Bell className="h-5 w-5" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-4 rounded-full bg-rose-600 px-1 text-center text-[10px] font-bold leading-4 text-white">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>
      {isOpen && (
        <section
          role="dialog"
          aria-label="Notifications"
          className="absolute right-0 z-50 mt-2 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
        >
          <header className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <h2 className="text-sm font-bold text-slate-900">{t('notifications.title')}</h2>
            <button
              type="button"
              onClick={() => void handleMarkAllRead()}
              disabled={unreadCount === 0}
              className="text-xs font-semibold text-indigo-600 hover:underline disabled:text-slate-400 disabled:no-underline"
            >
              {t('notifications.markAllRead')}
            </button>
          </header>
          {error && <p role="alert" className="px-4 py-2 text-xs text-rose-700">{error}</p>}
          <div className="max-h-96 overflow-y-auto">
            {isLoading && items.length === 0 ? (
              <div className="flex items-center justify-center gap-2 px-4 py-8 text-xs text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin" />
                {t('notifications.loading')}
              </div>
            ) : items.length ? (
              items.map((item) => {
                const Icon = item.type === 'profile_visit'
                  ? Eye
                  : item.type === 'deadline_reminder' || item.type === 'deadline_missed'
                    ? CalendarClock
                    : MailOpen;
                const emphasized = item.type === 'profile_visit' ||
                  item.type === 'deadline_reminder' ||
                  item.type === 'deadline_missed';
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => void handleNotificationClick(item)}
                    className={`flex w-full gap-3 border-b border-slate-100 px-4 py-3 text-left transition hover:bg-slate-50 ${
                      item.isRead ? 'bg-white' : 'bg-indigo-50/60'
                    }`}
                  >
                    <span className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                      emphasized ? 'bg-violet-100 text-violet-700' : 'bg-slate-100 text-slate-600'
                    }`}>
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-bold text-slate-900">{item.title}</span>
                        <time className="shrink-0 text-[10px] text-slate-500" dateTime={item.createdAt}>
                          {formatRelativeTime(item.createdAt)}
                        </time>
                      </span>
                      <span className="mt-1 block text-xs leading-relaxed text-slate-600">{item.message}</span>
                    </span>
                  </button>
                );
              })
            ) : (
              <p className="px-4 py-8 text-center text-xs text-slate-500">{t('notifications.empty')}</p>
            )}
          </div>
          <LinkFooter onClick={() => setIsOpen(false)} />
        </section>
      )}
    </div>
  );
}

function LinkFooter({ onClick }: { onClick: () => void }) {
  const { t } = useThemeLocale();
  return (
    <Link
      href="/notifications"
      onClick={onClick}
      className="block border-t border-slate-100 px-4 py-3 text-center text-xs font-semibold text-indigo-600 hover:bg-slate-50"
    >
      {t('notifications.viewAll')}
    </Link>
  );
}
