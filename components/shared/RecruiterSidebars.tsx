'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Search,
  Send,
  MessageSquarePlus,
  Building2,
  Users,
  TrendingUp,
} from 'lucide-react';

const STICKY_SIDEBAR_CLASSES =
  'space-y-4 lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto lg:self-start lg:pr-1';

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

export function RecruiterRightSidebar({ totalCandidates }: { totalCandidates: number }) {
  return (
    <aside className={STICKY_SIDEBAR_CLASSES}>
      {/* Talent Pool Pulse */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-slate-400 uppercase">
          <Users className="h-4 w-4 text-indigo-600" />
          <span>Talent Pool Pulse</span>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2.5">
          <div className="rounded-lg bg-slate-50 p-3">
            <p className="text-xl font-bold text-slate-900">{totalCandidates}</p>
            <p className="text-xs text-slate-500">Available Talent</p>
          </div>
          <div className="rounded-lg bg-slate-50 p-3">
            <p className="text-xl font-bold text-indigo-600">11</p>
            <p className="text-xs text-slate-500">Invites Sent</p>
          </div>
        </div>
      </div>

      {/* Top Candidate Skills */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-slate-400 uppercase">
          <TrendingUp className="h-4 w-4 text-indigo-600" />
          <span>Top Candidate Skills</span>
        </div>

        <ul className="mt-3 space-y-2 text-xs">
          <li className="flex items-center justify-between text-slate-700">
            <span className="font-medium">Next.js / React</span>
            <span className="rounded bg-indigo-50 px-2 py-0.5 font-semibold text-indigo-700">
              High Supply
            </span>
          </li>
          <li className="flex items-center justify-between text-slate-700">
            <span className="font-medium">TypeScript</span>
            <span className="rounded bg-indigo-50 px-2 py-0.5 font-semibold text-indigo-700">
              High Supply
            </span>
          </li>
          <li className="flex items-center justify-between text-slate-700">
            <span className="font-medium">MongoDB &amp; Node.js</span>
            <span className="rounded bg-slate-100 px-2 py-0.5 font-medium text-slate-600">
              Active
            </span>
          </li>
        </ul>
      </div>
    </aside>
  );
}