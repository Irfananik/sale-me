import Link from 'next/link';
import { UserPlus, Eye, MessageSquare, CalendarCheck, TrendingUp, Users } from 'lucide-react';

const STICKY_SIDEBAR_CLASSES =
  'space-y-4 lg:sticky lg:top-20 lg:self-start';

export function LeftSubContent() {
  return (
    <aside className={STICKY_SIDEBAR_CLASSES}>
      {/* Role Quick Card */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-indigo-600 font-bold text-white">
            SM
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">Welcome to sale-me</h2>
            <p className="text-xs text-slate-500">Supply-Driven Talent Hub</p>
          </div>
        </div>

        <p className="mt-3 text-xs leading-relaxed text-slate-600">
          Are you looking for your next role? Publish your skills and let verified employers reach out to you.
        </p>

        <Link
          href="/candidate/profile"
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700"
        >
          <UserPlus className="h-3.5 w-3.5" />
          Post My Candidate Profile
        </Link>
      </div>

      {/* Quick Role Navigation */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <h3 className="text-xs font-semibold tracking-wider text-slate-400 uppercase">Workspace Shortcuts</h3>
        <nav className="mt-3 flex flex-col space-y-1.5 text-sm">
          <Link
            href="/candidate"
            className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            <Eye className="h-4 w-4 text-indigo-600" />
            Profile Views &amp; Insights
          </Link>
          <Link
            href="/candidate/insights"
            className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            <MessageSquare className="h-4 w-4 text-indigo-600" />
            Recruiter Feedback Notes
          </Link>
          <Link
            href="/candidate/invitations"
            className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            <CalendarCheck className="h-4 w-4 text-indigo-600" />
            Interview Invitations
          </Link>
        </nav>
      </div>
    </aside>
  );
}

export function RightSubContent({ totalCandidates }: { totalCandidates: number }) {
  return (
    <aside className={STICKY_SIDEBAR_CLASSES}>
      {/* Live Feed Stats */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-slate-400 uppercase">
          <Users className="h-4 w-4 text-indigo-600" />
          <span>Marketplace Pulse</span>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2.5">
          <div className="rounded-lg bg-slate-50 p-3">
            <p className="text-xl font-bold text-slate-900">{totalCandidates}</p>
            <p className="text-xs text-slate-500">Active Talent</p>
          </div>
          <div className="rounded-lg bg-slate-50 p-3">
            <p className="text-xl font-bold text-indigo-600">11</p>
            <p className="text-xs text-slate-500">Invites Sent</p>
          </div>
        </div>
      </div>

      {/* Trending Skills */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-slate-400 uppercase">
          <TrendingUp className="h-4 w-4 text-indigo-600" />
          <span>In-Demand Skills</span>
        </div>

        <ul className="mt-3 space-y-2 text-xs">
          <li className="flex items-center justify-between text-slate-700">
            <span className="font-medium">Next.js / React</span>
            <span className="rounded bg-indigo-50 px-2 py-0.5 font-semibold text-indigo-700">High</span>
          </li>
          <li className="flex items-center justify-between text-slate-700">
            <span className="font-medium">TypeScript</span>
            <span className="rounded bg-indigo-50 px-2 py-0.5 font-semibold text-indigo-700">High</span>
          </li>
          <li className="flex items-center justify-between text-slate-700">
            <span className="font-medium">MongoDB &amp; Node.js</span>
            <span className="rounded bg-slate-100 px-2 py-0.5 font-medium text-slate-600">Active</span>
          </li>
        </ul>
      </div>
    </aside>
  );
}