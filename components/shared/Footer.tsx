'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Briefcase, UserCheck, ShieldCheck, Globe, ArrowUpRight } from 'lucide-react';

export default function Footer() {
  const [currentYear, setCurrentYear] = useState<number | null>(null);
  const [logoError, setLogoError] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setCurrentYear(new Date().getFullYear());
    }, 0);

    return () => window.clearTimeout(timer);
  }, []);

  return (
    <footer className="mt-12 border-t border-slate-200 bg-white text-slate-600">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-12">
          {/* Brand & Mission Column (5 cols) */}
          <div className="space-y-4 lg:col-span-5">
            <Link href="/" className="inline-flex items-center gap-3">
              {!logoError ? (
                <img
                  src="/sale-me_logo.jpeg"
                  alt="sale-me logo"
                  onError={() => setLogoError(true)}
                  className="h-11 w-11 rounded-xl border border-slate-200 bg-slate-50 object-cover shadow-xs"
                />
              ) : (
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-600 font-bold text-white shadow-xs">
                  S
                </div>
              )}
              <span className="text-xl font-bold tracking-tight text-slate-900">
                sale<span className="text-indigo-600">-me</span>
              </span>
            </Link>

            <p className="max-w-sm text-xs leading-relaxed text-slate-500">
              A supply-driven reverse-recruitment platform where verified candidates showcase
              structured skill profiles and employers discover, evaluate, and invite matched
              talent directly.
            </p>

            <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-medium text-slate-600">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              <span>All Platform Services Operational</span>
            </div>
          </div>

          {/* For Candidates (2 cols) */}
          <div className="space-y-3 lg:col-span-2">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-slate-900 uppercase">
              <UserCheck className="h-3.5 w-3.5 text-indigo-600" />
              <span>Candidates</span>
            </h3>
            <ul className="space-y-2 text-xs">
              <li>
                <Link href="/candidate" className="transition hover:text-indigo-600">
                  Candidate Hub
                </Link>
              </li>
              <li>
                <Link href="/candidate/profile" className="transition hover:text-indigo-600">
                  Create / Edit Profile
                </Link>
              </li>
              <li>
                <Link href="/candidate/insights" className="transition hover:text-indigo-600">
                  Recruiter Feedback
                </Link>
              </li>
              <li>
                <Link href="/candidate/invitations" className="transition hover:text-indigo-600">
                  Interview Invitations
                </Link>
              </li>
            </ul>
          </div>

          {/* For Recruiters (2 cols) */}
          <div className="space-y-3 lg:col-span-2">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-slate-900 uppercase">
              <Briefcase className="h-3.5 w-3.5 text-indigo-600" />
              <span>Recruiters</span>
            </h3>
            <ul className="space-y-2 text-xs">
              <li>
                <Link href="/" className="transition hover:text-indigo-600">
                  Talent Discovery Feed
                </Link>
              </li>
              <li>
                <Link href="/register" className="transition hover:text-indigo-600">
                  Employer Onboarding
                </Link>
              </li>
              <li>
                <Link href="/login" className="transition hover:text-indigo-600">
                  Recruiter Sign In
                </Link>
              </li>
            </ul>
          </div>

          {/* Platform & Governance (3 cols) */}
          <div className="space-y-3 lg:col-span-3">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-slate-900 uppercase">
              <ShieldCheck className="h-3.5 w-3.5 text-indigo-600" />
              <span>Platform &amp; Governance</span>
            </h3>
            <ul className="space-y-2 text-xs">
              <li>
                <Link href="/admin" className="transition hover:text-indigo-600">
                  Admin Moderation Console
                </Link>
              </li>
              <li>
                <Link href="/register" className="transition hover:text-indigo-600">
                  Create Account
                </Link>
              </li>
              <li>
                <a
                  href="https://github.com"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 transition hover:text-indigo-600"
                >
                  <span>Project Documentation</span>
                  <ArrowUpRight className="h-3 w-3" />
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Legal & Academic Attribution Bar */}
        <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-slate-100 pt-6 text-xs text-slate-500 sm:flex-row">
          <p>
            &copy;{currentYear ? ` ${currentYear}` : ''} sale-me Platform. All rights reserved.
          </p>

          <div className="flex flex-wrap items-center gap-5">
            <span className="inline-flex items-center gap-1 text-slate-500">
              <Globe className="h-3.5 w-3.5 text-slate-400" />
              Kyoto, Japan • Master&apos;s Project (MP-2)
            </span>
            <Link href="/login" className="transition hover:text-slate-900">
              Privacy
            </Link>
            <Link href="/login" className="transition hover:text-slate-900">
              Terms
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}