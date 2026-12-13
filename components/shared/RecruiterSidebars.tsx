'use client';

import Link from 'next/link';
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
} from 'lucide-react';
import { RecruiterRightSidebarStats } from '@/actions/recruiterActions';

const STICKY_SIDEBAR_CLASSES =
  'space-y-4 lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto lg:self-start lg:pr-1';

interface RecruiterRightSidebarProps {
  stats?: RecruiterRightSidebarStats;
  totalCandidates?: number;
  onSelectSkill?: (skill: string) => void;
}

export function RecruiterLeftSidebar() {
  const pathname = usePathname();

  return (
    <aside className={STICKY_SIDEBAR_CLASSES}>
      {/* Recruiter Context Card */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-indigo-600 font-bold text-white">
            RC
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">Recruiter Workspace</h2>
            <p className="text-xs text-slate-500">Kyoto Cloud Labs • Hiring</p>
          </div>
        </div>

        <p className="mt-3 text-xs leading-relaxed text-slate-600">
          Browse candidate profiles directly, add screening feedback notes, and send interview invitations.
        </p>

        <Link
          href="/register"
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700"
        >
          <Building2 className="h-3.5 w-3.5" />
          Recruiter Account Setup
        </Link>
      </div>

      {/* Recruiter Shortcuts */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <h3 className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
          Recruiter Shortcuts
        </h3>
        <nav className="mt-3 flex flex-col space-y-1.5 text-sm">
          <Link
            href="/"
            className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium transition ${
              pathname === '/'
                ? 'bg-indigo-50 text-indigo-700'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Search className="h-4 w-4 text-indigo-600" />
            Talent Discovery Feed
          </Link>
          <Link
            href="/recruiter/candidates/cand-1"
            className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium transition ${
              pathname?.startsWith('/recruiter/candidates')
                ? 'bg-indigo-50 text-indigo-700'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <MessageSquarePlus className="h-4 w-4 text-indigo-600" />
            Candidate Review &amp; Notes
          </Link>
          <Link
            href="/admin"
            className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium transition ${
              pathname?.startsWith('/admin')
                ? 'bg-indigo-50 text-indigo-700'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Send className="h-4 w-4 text-indigo-600" />
            Governance &amp; Moderation
          </Link>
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
    <aside className={STICKY_SIDEBAR_CLASSES}>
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