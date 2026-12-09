'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Edit3,
  MessageSquare,
  CalendarCheck,
  Building2,
  Sparkles,
} from 'lucide-react';
import { MOCK_PROFILE_VIEWS, MOCK_INTERVIEW_INVITES } from '@/lib/mockData';

const STICKY_SIDEBAR_CLASSES =
  'space-y-4 lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto lg:self-start lg:pr-1';

export function CandidateLeftSidebar() {
  const pathname = usePathname();

  const links = [
    { href: '/candidate', label: 'Candidate Overview', icon: LayoutDashboard },
    { href: '/candidate/profile', label: 'Edit Profile & Skills', icon: Edit3 },
    { href: '/candidate/insights', label: 'Recruiter Feedback Notes', icon: MessageSquare },
    { href: '/candidate/invitations', label: 'Interview Invitations', icon: CalendarCheck },
  ];

  return (
    <aside className={STICKY_SIDEBAR_CLASSES}>
      {/* Candidate Status Card */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-indigo-600 font-bold text-white">
            KT
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">Candidate Hub</h2>
            <span className="inline-flex rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
              Actively Looking
            </span>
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
            const isActive = pathname === item.href;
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
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </aside>
  );
}

export function CandidateRightSidebar() {
  const recentEmployers = MOCK_INTERVIEW_INVITES.slice(0, 2);
  const recentViewers = MOCK_PROFILE_VIEWS.slice(0, 2);

  return (
    <aside className={STICKY_SIDEBAR_CLASSES}>
      {/* Active Employers / Recruiters */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-slate-400 uppercase">
          <Building2 className="h-4 w-4 text-indigo-600" />
          <span>Recruiters Engaging You</span>
        </div>

        <ul className="mt-3 space-y-3 text-xs">
          {recentEmployers.map((inv) => (
            <li
              key={inv.id}
              className="rounded-lg border border-slate-100 bg-slate-50 p-2.5"
            >
              <p className="font-bold text-slate-800">{inv.companyName}</p>
              <p className="text-slate-500">
                {inv.recruiterName} • <span className="text-indigo-600">{inv.jobRole}</span>
              </p>
            </li>
          ))}
        </ul>
      </div>

      {/* Recent Recruiter Profile Views */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-slate-400 uppercase">
          <Sparkles className="h-4 w-4 text-indigo-600" />
          <span>Recent Recruiter Views</span>
        </div>

        <ul className="mt-3 divide-y divide-slate-100 text-xs">
          {recentViewers.map((view) => (
            <li key={view.id} className="py-2 first:pt-0 last:pb-0">
              <p className="font-semibold text-slate-800">{view.companyName}</p>
              <p className="text-slate-500">
                {view.recruiterName} • {view.viewedAt}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}