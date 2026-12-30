'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  Edit3,
  Eye,
  CalendarCheck,
  MapPin,
  CheckCircle2,
  AlertCircle,
  TrendingUp,
  Sparkles,
  LifeBuoy,
} from 'lucide-react';
import { CandidateProfileData } from '@/types';
import { CandidateRightSidebarStats } from '@/actions/candidateActions';
import PublicIdTag from '@/components/ui/PublicIdTag';
import LatestNewsWidget from '@/components/shared/LatestNewsWidget';
import type { LatestNewsItem } from '@/types/news';

interface CandidateLeftSidebarProps {
  candidate?: CandidateProfileData | null;
  feedbackBadgeCount?: number;
  hiringPipelineBadgeCount?: number;
  supportBadgeCount?: number;
}

interface CandidateRightSidebarProps {
  stats?: CandidateRightSidebarStats | null;
  latestNews?: LatestNewsItem[];
}

const SIDEBAR_SCROLL_CLASSES =
  'space-y-4 lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto lg:self-start lg:pr-1';

function getInitials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

export function CandidateLeftSidebar({
  candidate,
  feedbackBadgeCount = 0,
  hiringPipelineBadgeCount = 0,
  supportBadgeCount = 0,
}: CandidateLeftSidebarProps) {
  const pathname = usePathname();
  const [hash, setHash] = useState('');

  useEffect(() => {
    const updateHash = () => setHash(window.location.hash);
    updateHash();
    window.addEventListener('hashchange', updateHash);
    return () => window.removeEventListener('hashchange', updateHash);
  }, []);

  const displayName = candidate?.fullName || 'Candidate Profile';
  const displayHeadline = candidate?.headline || 'Full-Stack Developer';
  const displayLocation = candidate?.location || 'Kyoto, Japan';
  const avatarUrl = candidate?.avatarUrl || '';
  const availability = candidate?.availability || 'actively_looking';

  const availabilityBadge = {
    actively_looking: {
      label: 'Actively Looking',
      style: 'bg-emerald-50 text-emerald-700',
    },
    open_to_offers: {
      label: 'Open to Offers',
      style: 'bg-amber-50 text-amber-700',
    },
    not_available: {
      label: 'Not Available',
      style: 'bg-slate-100 text-slate-600',
    },
  }[availability];

  const links = [
    { href: '/candidate', label: 'My Profile Overview', icon: LayoutDashboard, badgeCount: 0 },
    { href: '/candidate/profile', label: 'Edit Profile & Skills', icon: Edit3, badgeCount: 0 },
    {
      href: '/candidate/insights',
      label: 'Profile Insight',
      icon: Eye,
      badgeCount: feedbackBadgeCount,
    },
    {
      href: '/candidate#hiring-pipelines',
      label: 'Hiring Pipeline',
      icon: CalendarCheck,
      badgeCount: hiringPipelineBadgeCount,
    },
    {
      href: '/candidate/support',
      label: 'Platform Support',
      icon: LifeBuoy,
      badgeCount: supportBadgeCount,
    },
  ];

  return (
    <aside className={SIDEBAR_SCROLL_CLASSES}>
      {/* Candidate Status Card */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-center gap-3">
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt={displayName}
              className="h-12 w-12 shrink-0 rounded-full border border-slate-200 object-cover"
            />
          ) : (
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-sm font-bold text-indigo-700">
              {getInitials(displayName) || 'CN'}
            </div>
          )}

          <div className="min-w-0 flex-1">
            <h2 className="truncate text-sm font-bold text-slate-900">{displayName}</h2>
            <PublicIdTag publicId={candidate?.publicId} />
            <p className="truncate text-xs text-slate-600">{displayHeadline}</p>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${availabilityBadge.style}`}
              >
                {availabilityBadge.label}
              </span>
              <span className="inline-flex items-center gap-0.5 truncate text-[11px] text-slate-500">
                <MapPin className="h-3 w-3 shrink-0 text-slate-400" />
                {displayLocation}
              </span>
            </div>
          </div>
        </div>

        <p className="mt-3 text-xs leading-relaxed text-slate-600">
          Keep your skills and availability current so recruiters can find and invite you directly.
        </p>

        <Link
          href="/candidate/profile"
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700"
        >
          <Edit3 className="h-3.5 w-3.5" />
          Update My Profile
        </Link>
      </div>

      {/* Candidate Hub Navigation */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <h3 className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
          My Hub
        </h3>
        <nav className="mt-3 flex flex-col space-y-1.5 text-sm">
          {links.map((item) => {
            const Icon = item.icon;
            const [itemPath, itemHash] = item.href.split('#');
            const isActive = itemHash
              ? pathname === itemPath && hash === `#${itemHash}`
              : pathname === item.href &&
                !(pathname === '/candidate' && hash === '#hiring-pipelines');
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium transition ${
                  isActive
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Icon className="h-4 w-4 text-indigo-600" />
                <span className="min-w-0 flex-1">{item.label}</span>
                {item.badgeCount > 0 && (
                  <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                    {item.badgeCount}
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

export function CandidateRightSidebar({
  stats,
  latestNews = [],
}: CandidateRightSidebarProps) {
  const score = stats?.completenessScore ?? 0;
  const missingFields = stats?.missingFields ?? [];
  const actionablePipelines = stats?.actionablePipelineCount ?? 0;
  const activePipelines = stats?.activePipelineCount ?? 0;
  const topSkills = stats?.topMarketSkills ?? [];

  return (
    <aside className={SIDEBAR_SCROLL_CLASSES}>
      {/* 1. Live Profile Completeness Meter */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold tracking-wide text-slate-500 uppercase">
            Profile Strength
          </h3>
          <span
            className={`text-sm font-extrabold ${
              score >= 80
                ? 'text-emerald-600'
                : score >= 50
                ? 'text-amber-600'
                : 'text-rose-600'
            }`}
          >
            {score}%
          </span>
        </div>

        <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              score >= 80
                ? 'bg-emerald-500'
                : score >= 50
                ? 'bg-amber-500'
                : 'bg-indigo-600'
            }`}
            style={{ width: `${score}%` }}
          />
        </div>

        {missingFields.length > 0 ? (
          <div className="mt-3 space-y-1.5">
            <p className="text-[11px] font-semibold text-slate-600">
              Complete to boost recruiter ranking:
            </p>
            {missingFields.slice(0, 3).map((field) => (
              <div
                key={field}
                className="flex items-center gap-1.5 text-xs text-slate-600"
              >
                <AlertCircle className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                <span>{field}</span>
              </div>
            ))}
            <Link
              href="/candidate/profile"
              className="mt-2 inline-block text-xs font-semibold text-indigo-600 hover:underline"
            >
              Complete profile →
            </Link>
          </div>
        ) : (
          <p className="mt-3 flex items-center gap-1.5 text-xs font-medium text-emerald-700">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            All key sections published!
          </p>
        )}
      </div>

      {/* 2. Live Hiring Pipeline */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-center gap-2 text-xs font-bold tracking-wide text-slate-500 uppercase">
          <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
          <span>Hiring Pipeline</span>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2.5">
          <Link
            href="/candidate/invitations"
            className="rounded-xl border border-amber-100 bg-amber-50/70 p-3 text-center transition hover:bg-amber-50"
          >
            <p className="text-lg font-extrabold text-amber-700">
              {actionablePipelines}
            </p>
            <p className="text-[11px] font-medium text-amber-800">Action needed</p>
          </Link>

          <Link
            href="/candidate/invitations"
            className="rounded-xl border border-emerald-100 bg-emerald-50/70 p-3 text-center transition hover:bg-emerald-50"
          >
            <p className="text-lg font-extrabold text-emerald-700">
              {activePipelines}
            </p>
            <p className="text-[11px] font-medium text-emerald-800">Active</p>
          </Link>
        </div>
      </div>

      {/* 3. Live In-Demand Skills in Talent Hub */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-center gap-2 text-xs font-bold tracking-wide text-slate-500 uppercase">
          <TrendingUp className="h-3.5 w-3.5 text-indigo-600" />
          <span>Top Skills on Platform</span>
        </div>

        {topSkills.length > 0 ? (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {topSkills.map((skill) => (
              <span
                key={skill}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700"
              >
                {skill}
              </span>
            ))}
          </div>
        ) : (
          <p className="mt-2 text-xs text-slate-500">No skills indexed yet.</p>
        )}
      </div>

      <LatestNewsWidget items={latestNews} />
    </aside>
  );
}