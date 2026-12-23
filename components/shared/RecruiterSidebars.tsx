'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import {
  Search,
  Send,
  MessageSquarePlus,
  Building2,
  Users,
  UserCheck,
  GraduationCap,
  Flame,
  CalendarDays,
  LifeBuoy,
} from 'lucide-react';
import { RecruiterRightSidebarStats } from '@/actions/recruiterActions';
import { authClient } from '@/lib/auth-client';
import type { RecruiterProfileData } from '@/types';
import type { RecruiterLeftSidebarCounts } from '@/actions/recruiterActions';
import PublicIdTag from '@/components/ui/PublicIdTag';

const SIDEBAR_SCROLL_CLASSES =
  'space-y-4 lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto lg:self-start lg:pr-1';

interface RecruiterRightSidebarProps {
  stats?: RecruiterRightSidebarStats;
  totalCandidates?: number;
  onSelectSkill?: (skill: string) => void;
}

export function RecruiterLeftSidebar({
  recruiterProfile,
  counts,
  supportBadgeCount = 0,
}: {
  recruiterProfile?: RecruiterProfileData | null;
  counts?: RecruiterLeftSidebarCounts;
  supportBadgeCount?: number;
}) {
  const pathname = usePathname();
  const { data: session, isPending } = authClient.useSession();
  const user = session?.user as
    | {
        name: string;
        image?: string | null;
        role?: string;
        companyName?: string;
      }
    | undefined;

  if (isPending) {
    return (
      <aside className={SIDEBAR_SCROLL_CLASSES}>
        <div className="h-48 animate-pulse rounded-xl bg-slate-100" />
      </aside>
    );
  }

  const isRecruiter = user?.role === 'recruiter' || user?.role === 'admin';
  const displayName =
    recruiterProfile?.fullName || user?.name?.trim() || 'Recruiter';
  const displayCompanyName =
    recruiterProfile?.companyName || user?.companyName?.trim() || 'Hiring Partner';
  const jobTitle = recruiterProfile?.jobTitle || 'Technical Recruiter';
  const location = recruiterProfile?.location || 'Kyoto, Japan';
  const avatarUrl = recruiterProfile?.avatarUrl || user?.image || '';
  const badges = counts || {
    pipelineCount: 0,
    feedbackRepliesCount: 0,
    interviewRepliesCount: 0,
  };
  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  if (!isRecruiter) {
    return (
      <aside className={SIDEBAR_SCROLL_CLASSES}>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-indigo-100 font-bold text-indigo-700">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">Talent Hub</h2>
              <p className="text-xs text-slate-500">Discover and connect with talent</p>
            </div>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-slate-600">
            Sign in as a recruiter to contact candidates, or manage your candidate profile.
          </p>
          <nav className="mt-4 space-y-2">
            <Link
              href="/login"
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700"
            >
              <Building2 className="h-3.5 w-3.5" />
              Recruiter Sign In
            </Link>
            <Link
              href="/candidate/profile"
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <UserCheck className="h-3.5 w-3.5" />
              Edit Candidate Profile
            </Link>
          </nav>
        </div>
      </aside>
    );
  }

  return (
    <aside className={SIDEBAR_SCROLL_CLASSES}>
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-center gap-3">
          {avatarUrl ? (
            <Image
              src={avatarUrl}
              alt={displayName}
              width={44}
              height={44}
              unoptimized
              className="h-11 w-11 shrink-0 rounded-full border border-slate-200 object-cover"
            />
          ) : (
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-indigo-600 font-bold text-white">
              {initials || 'RC'}
            </div>
          )}
          <div className="min-w-0">
            <h2 className="truncate text-sm font-bold text-slate-900">{displayName}</h2>
            <PublicIdTag publicId={recruiterProfile?.publicId} />
            <p className="truncate text-xs text-slate-600">{jobTitle}</p>
            <span className="mt-1 inline-flex max-w-full items-center gap-1 truncate rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
              {recruiterProfile?.companyLogoUrl && (
                <Image
                  src={recruiterProfile.companyLogoUrl}
                  alt=""
                  width={16}
                  height={16}
                  unoptimized
                  className="h-4 w-4 rounded-full border border-white bg-white object-contain p-0.5"
                />
              )}
              {displayCompanyName}
            </span>
          </div>
        </div>
        <p className="mt-2 text-[11px] text-slate-500">{location}</p>
        <p className="mt-3 text-xs leading-relaxed text-slate-600">
          Browse candidate profiles, manage your pipeline, and connect with talent.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <h3 className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
          My Shortcuts
        </h3>
        <nav className="mt-3 flex flex-col space-y-1.5 text-sm">
          {[
            { href: '/', label: 'Talent Feed', icon: Search, badgeCount: 0 },
            {
              href: '/recruiter/pipeline',
              label: 'Active Pipeline',
              icon: Users,
              badgeCount: badges.pipelineCount,
            },
            { href: '/recruiter', label: 'My Profile Overview', icon: Building2, badgeCount: 0 },
            { href: '/recruiter/profile', label: 'Edit Profile', icon: UserCheck, badgeCount: 0 },
            {
              href: '/recruiter/feedback',
              label: 'Candidate Feedback Replies',
              icon: MessageSquarePlus,
              badgeCount: badges.feedbackRepliesCount,
            },
            {
              href: '/recruiter/invitations',
              label: 'Candidate Interview Replies',
              icon: CalendarDays,
              badgeCount: badges.interviewRepliesCount,
            },
            {
              href: '/recruiter/support',
              label: 'Platform Support',
              icon: LifeBuoy,
              badgeCount: supportBadgeCount,
            },
          ]
            .filter(
              ({ href }) =>
                href !== '/recruiter/support' || user?.role === 'recruiter'
            )
            .map(({ href, label, icon: Icon, badgeCount }) => {
            const isActive =
              href === '/'
                ? pathname === '/'
                : href === '/recruiter'
                  ? pathname === href
                  : pathname?.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium transition ${
                  isActive
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Icon className="h-4 w-4 text-indigo-600" />
                <span className="min-w-0 flex-1">{label}</span>
                {badgeCount > 0 && (
                  <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                    {badgeCount}
                  </span>
                )}
              </Link>
            );
            })}
        </nav>
      </div>
    </aside>
  );
}

export function RecruiterRightSidebar({
  stats,
  totalCandidates = 0,
  onSelectSkill,
}: RecruiterRightSidebarProps) {
  const total = stats?.totalCandidates ?? totalCandidates;
  const activeCount = stats?.activelyLookingCount ?? 0;
  const freshGradCount = stats?.freshGraduatesCount ?? 0;
  const invitesSent = stats?.totalInvitesSent ?? 0;
  const topSkills = stats?.topSkills ?? [];

  return (
    <aside className={SIDEBAR_SCROLL_CLASSES}>
      {/* Live Talent Pool Pulse */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <h3 className="text-xs font-bold tracking-wide text-slate-500 uppercase">
          Live Talent Pool
        </h3>

        <div className="mt-3 space-y-2.5">
          <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2">
            <span className="flex items-center gap-2 text-xs font-medium text-slate-700">
              <Users className="h-4 w-4 text-indigo-600" />
              Total Profiles
            </span>
            <span className="text-sm font-extrabold text-slate-900">{total}</span>
          </div>

          <div className="flex items-center justify-between rounded-xl bg-emerald-50/70 px-3 py-2">
            <span className="flex items-center gap-2 text-xs font-medium text-emerald-800">
              <UserCheck className="h-4 w-4 text-emerald-600" />
              Actively Looking
            </span>
            <span className="text-sm font-extrabold text-emerald-700">
              {activeCount}
            </span>
          </div>

          <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2">
            <span className="flex items-center gap-2 text-xs font-medium text-slate-700">
              <GraduationCap className="h-4 w-4 text-indigo-600" />
              Fresh Graduates
            </span>
            <span className="text-sm font-extrabold text-slate-900">
              {freshGradCount}
            </span>
          </div>

          <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2">
            <span className="flex items-center gap-2 text-xs font-medium text-slate-700">
              <Send className="h-4 w-4 text-indigo-600" />
              Invites Dispatched
            </span>
            <span className="text-sm font-extrabold text-slate-900">
              {invitesSent}
            </span>
          </div>
        </div>
      </div>

      {/* Trending Candidate Skills (Click to filter Talent Hub) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-center gap-1.5 text-xs font-bold tracking-wide text-slate-500 uppercase">
          <Flame className="h-3.5 w-3.5 text-amber-500" />
          <span>Top Indexed Skills</span>
        </div>

        {topSkills.length > 0 ? (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {topSkills.map(({ skill, count }) => (
              <button
                key={skill}
                type="button"
                onClick={() => onSelectSkill?.(skill)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
              >
                <span>{skill}</span>
                <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-bold text-slate-500">
                  {count}
                </span>
              </button>
            ))}
          </div>
        ) : (
          <p className="mt-2 text-xs text-slate-500">No skills indexed yet.</p>
        )}
      </div>
    </aside>
  );
}