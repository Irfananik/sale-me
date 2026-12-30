'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import {
  Briefcase,
  UserCheck,
  ShieldCheck,
  UserCircle2,
  Menu,
  X,
  Settings2,
  Newspaper,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { signOut, useSession } from '@/lib/auth-client';
import PublicIdTag from '@/components/ui/PublicIdTag';
import NotificationBell from '@/components/layout/NotificationBell';
import { useThemeLocale } from '@/components/shared/ThemeLocaleProvider';
import type { PreferredLocale, PreferredTheme } from '@/types';

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { data: session, isPending } = useSession();
  const { t, setLocale, setTheme } = useThemeLocale();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [newsReadState, setNewsReadState] = useState<{
    pathname: string | null;
    unread: boolean;
  } | null>(null);
  const hasUnreadNews =
    newsReadState?.pathname === pathname && newsReadState.unread;

  const user = session?.user as
    | {
        id: string;
        name: string;
        email: string;
        image?: string | null;
        role?: string;
        companyName?: string;
        publicId?: string;
        preferredTheme?: PreferredTheme;
        preferredLocale?: PreferredLocale;
      }
    | undefined;

  useEffect(() => {
    if (user?.preferredTheme === 'light' || user?.preferredTheme === 'dark' || user?.preferredTheme === 'system') {
      setTheme(user.preferredTheme);
    }
    if (user?.preferredLocale === 'en' || user?.preferredLocale === 'ja') {
      setLocale(user.preferredLocale);
    }
  }, [setLocale, setTheme, user?.preferredLocale, user?.preferredTheme]);

  useEffect(() => {
    let isCurrent = true;
    const checkLatestNews = async () => {
      try {
        const response = await fetch('/api/news/latest-meta', {
          cache: 'no-store',
        });
        if (!isCurrent) return;
        if (!response.ok) {
          throw new Error(`Latest news request failed with status ${response.status}.`);
        }
        const result: unknown = await response.json();
        if (!isCurrent) return;
        if (
          typeof result !== 'object' ||
          result === null ||
          !('latestCreatedAt' in result) ||
          (typeof result.latestCreatedAt !== 'string' &&
            result.latestCreatedAt !== null)
        ) {
          throw new Error('Latest news response was invalid.');
        }

        const latestCreatedAt = result.latestCreatedAt;
        if (!latestCreatedAt) {
          setNewsReadState({ pathname, unread: false });
          return;
        }
        const latestTime = Date.parse(latestCreatedAt);
        if (!Number.isFinite(latestTime)) {
          throw new Error('Latest news timestamp was invalid.');
        }

        if (pathname === '/news') {
          window.localStorage.setItem('sale_me_last_seen_news_at', latestCreatedAt);
          setNewsReadState({ pathname, unread: false });
          return;
        }

        const lastSeen = window.localStorage.getItem('sale_me_last_seen_news_at');
        const lastSeenTime = lastSeen ? Date.parse(lastSeen) : Number.NaN;
        setNewsReadState({
          pathname,
          unread: !Number.isFinite(lastSeenTime) || latestTime > lastSeenTime,
        });
      } catch (error) {
        console.error('Unable to check latest platform news.', error);
      }
    };

    void checkLatestNews();
    const intervalId = window.setInterval(() => void checkLatestNews(), 60_000);
    return () => {
      isCurrent = false;
      window.clearInterval(intervalId);
    };
  }, [pathname]);

  const role = (session?.user as { role?: string } | undefined)?.role;
  const newsFeedItem = { href: '/news', label: 'News Feed', icon: Newspaper };
  const navItems = isPending
    ? []
    : !session?.user
      ? [{ href: '/', label: t('nav.talentHub'), icon: Briefcase }, newsFeedItem]
      : role === 'candidate'
        ? [{ href: '/candidate', label: t('nav.myProfile'), icon: UserCheck }, newsFeedItem]
        : role === 'recruiter'
          ? [{ href: '/', label: t('nav.talentHub'), icon: Briefcase }, newsFeedItem]
          : role === 'admin'
            ? [{ href: '/admin', label: t('nav.admin'), icon: ShieldCheck }, newsFeedItem]
            : [];

  const handleSignOut = async () => {
    setAuthError(null);
    try {
      const result = await signOut();
      if (result.error) {
        setAuthError(result.error.message ?? 'Unable to sign out.');
        return;
      }

      setMobileOpen(false);
      router.replace('/login');
      router.refresh();
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Unable to sign out.');
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Brand */}
        <Link href="/" className="flex items-center gap-1">
          <Image
            src="/sale-me_logo.jpeg"
            alt="sale-me logo"
            width={96}
            height={96}
            priority
            className="h-20 w-20 object-contain"
          />
          <span className="-ml-5 text-xl font-bold tracking-tight text-slate-900">
            sale
            <span className="bg-gradient-to-r from-orange-500 to-violet-600 bg-clip-text text-transparent">
              -me
            </span>
          </span>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden items-center gap-1 md:flex">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === '/' ? pathname === '/' : pathname?.startsWith(item.href);
            const showUnreadDot =
              item.href === '/news' && hasUnreadNews && pathname !== '/news';
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-label={
                  showUnreadDot ? `${item.label} (unread updates)` : item.label
                }
                className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition ${
                  isActive
                    ? 'bg-gradient-to-r from-orange-50 to-violet-50 text-violet-700'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
                {showUnreadDot && (
                  <span className="relative ml-0.5 flex h-2.5 w-2.5" aria-hidden="true">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-400 opacity-60" />
                    <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-rose-500 ring-2 ring-white" />
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Auth Actions */}
        <div className="hidden items-center gap-3 md:flex">
          {!isPending &&
            (user ? (
              <>
                <NotificationBell />
                <Link
                  href={user.role === 'candidate' ? '/candidate/profile' : '/'}
                  className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                >
                  {user.image ? (
                    <img
                      src={user.image}
                      alt={user.name}
                      className="h-6 w-6 rounded-full border border-slate-200 object-cover"
                    />
                  ) : user.role === 'admin' ? (
                    <ShieldCheck className="h-4 w-4 text-indigo-600" />
                  ) : (
                    <UserCircle2 className="h-4 w-4 text-indigo-600" />
                  )}
                  <span className="flex min-w-0 flex-col items-start">
                    <span className="max-w-[120px] truncate">{user.name}</span>
                    <PublicIdTag publicId={user.publicId} />
                  </span>
                  <span className="rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-indigo-700">
                    {user.role || 'member'}
                  </span>
                </Link>
                <Link
                  href="/settings"
                  className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100"
                >
                  <Settings2 className="h-4 w-4" />
                  {t('nav.settings')}
                </Link>
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="rounded-lg px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-orange-50 hover:text-violet-700"
                >
                  {t('nav.logOut')}
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className={`rounded-lg px-3.5 py-2 text-sm font-medium transition ${
                    pathname === '/login'
                      ? 'bg-gradient-to-r from-orange-50 to-violet-50 text-violet-700'
                      : 'text-slate-700 hover:bg-orange-50 hover:text-violet-700'
                  }`}
                >
                  {t('nav.signIn')}
                </Link>
                <Link
                  href="/register"
                  className={`rounded-lg px-4 py-2 text-sm font-medium text-white shadow-sm transition ${
                    pathname === '/register'
                      ? 'bg-gradient-to-r from-orange-500 via-pink-500 to-violet-600 ring-2 ring-pink-300'
                      : 'bg-gradient-to-r from-orange-500 via-pink-500 to-violet-600 hover:brightness-110'
                  }`}
                >
                  {t('nav.getStarted')}
                </Link>
              </>
            ))}
        </div>

        {/* Mobile Toggle */}
        <button
          type="button"
          onClick={() => setMobileOpen(!mobileOpen)}
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 md:hidden"
          aria-label="Toggle Menu"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-4 md:hidden">
          <div className="flex flex-col space-y-2">
            {user && (
              <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-3 pb-3">
                <div>
                  <p className="text-sm font-semibold text-slate-900">{user.name}</p>
                  <PublicIdTag publicId={user.publicId} />
                  <p className="text-xs capitalize text-violet-700">{user.role}</p>
                </div>
                <NotificationBell />
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="rounded-lg px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-orange-50 hover:text-violet-700"
                >
                  {t('nav.logOut')}
                </button>
              </div>
            )}
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.href === '/' ? pathname === '/' : pathname?.startsWith(item.href);
              const showUnreadDot =
                item.href === '/news' && hasUnreadNews && pathname !== '/news';
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  aria-label={
                    showUnreadDot ? `${item.label} (unread updates)` : item.label
                  }
                  className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
                    isActive
                      ? 'bg-gradient-to-r from-orange-50 to-violet-50 text-violet-700'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                  {showUnreadDot && (
                    <span className="relative ml-0.5 flex h-2.5 w-2.5" aria-hidden="true">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-400 opacity-60" />
                      <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-rose-500 ring-2 ring-white" />
                    </span>
                  )}
                </Link>
              );
            })}
            {user && (
              <Link
                href="/settings"
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                <Settings2 className="h-4 w-4" />
                {t('nav.settings')}
              </Link>
            )}
            {!user && !isPending && (
              <div className="mt-2 flex gap-2 border-t border-slate-100 pt-3">
                <Link
                  href="/login"
                  onClick={() => setMobileOpen(false)}
                  className={`flex-1 rounded-lg border px-3 py-2 text-center text-sm font-medium transition ${
                    pathname === '/login'
                      ? 'border-pink-200 bg-gradient-to-r from-orange-50 to-violet-50 text-violet-700'
                      : 'border-slate-300 text-slate-700 hover:border-pink-200 hover:bg-orange-50 hover:text-violet-700'
                  }`}
                >
                  {t('nav.signIn')}
                </Link>
                <Link
                  href="/register"
                  onClick={() => setMobileOpen(false)}
                  className={`flex-1 rounded-lg px-3 py-2 text-center text-sm font-medium text-white transition ${
                    pathname === '/register'
                      ? 'bg-gradient-to-r from-orange-500 via-pink-500 to-violet-600 ring-2 ring-pink-300'
                      : 'bg-gradient-to-r from-orange-500 via-pink-500 to-violet-600 hover:brightness-110'
                  }`}
                >
                  {t('nav.getStarted')}
                </Link>
              </div>
            )}
            {authError && (
              <p role="alert" className="mt-2 text-xs font-medium text-rose-700">
                {authError}
              </p>
            )}
          </div>
        </div>
      )}
    </header>
  );
}