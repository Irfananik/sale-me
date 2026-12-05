'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  Eye,
  MessageSquare,
  CalendarCheck,
  Edit3,
  CheckCircle2,
  XCircle,
  Building2,
} from 'lucide-react';
import {
  MOCK_CANDIDATES,
  MOCK_PROFILE_VIEWS,
  MOCK_FEEDBACK_NOTES,
  MOCK_INTERVIEW_INVITES,
  InterviewInviteItem,
} from '@/lib/mockData';
import { LeftSubContent, RightSubContent } from '@/components/shared/Sidebars';

export default function CandidateDashboardPage() {
  const candidate = MOCK_CANDIDATES[0];
  const [invites, setInvites] = useState<InterviewInviteItem[]>(MOCK_INTERVIEW_INVITES);

  const handleInviteResponse = (id: string, decision: 'accepted' | 'declined') => {
    setInvites((prev) =>
      prev.map((inv) => (inv.id === id ? { ...inv, status: decision } : inv))
    );
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Left Sticky Sidebar */}
        <div className="lg:col-span-3">
          <LeftSubContent />
        </div>

        {/* Center Main Content */}
        <section className="space-y-5 lg:col-span-6">
          {/* Header Banner */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <div>
              <span className="text-xs font-semibold tracking-wider text-indigo-600 uppercase">
                Candidate Workspace
              </span>
              <h1 className="mt-1 text-xl font-bold text-slate-900">{candidate.fullName}</h1>
              <p className="text-xs text-slate-500">{candidate.headline}</p>
            </div>
            <Link
              href="/candidate/profile"
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700"
            >
              <Edit3 className="h-3.5 w-3.5" />
              Edit Profile
            </Link>
          </div>

          {/* Metrics Grid */}
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                <Eye className="h-4 w-4 text-indigo-600" />
                <span>Profile Views</span>
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900">{candidate.profileViewsCount}</p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                <MessageSquare className="h-4 w-4 text-indigo-600" />
                <span>Recruiter Notes</span>
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900">{MOCK_FEEDBACK_NOTES.length}</p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                <CalendarCheck className="h-4 w-4 text-indigo-600" />
                <span>Invitations</span>
              </div>
              <p className="mt-2 text-2xl font-bold text-indigo-600">{invites.length}</p>
            </div>
          </div>

          {/* Direct Interview Invitations */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="text-sm font-bold text-slate-900">Direct Interview Invitations</h2>
            <p className="text-xs text-slate-500">
              Employers who shortlisted your profile for an interview
            </p>

            <div className="mt-4 space-y-3">
              {invites.map((invite) => (
                <div
                  key={invite.id}
                  className="rounded-lg border border-slate-200 bg-slate-50/60 p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-slate-900">{invite.jobRole}</p>
                      <p className="flex items-center gap-1 text-xs font-medium text-slate-600">
                        <Building2 className="h-3.5 w-3.5 text-slate-400" />
                        {invite.companyName} • {invite.recruiterName}
                      </p>
                    </div>
                    <span className="text-xs text-slate-400">{invite.sentAt}</span>
                  </div>

                  <p className="mt-2 text-xs leading-relaxed text-slate-600">{invite.message}</p>

                  <div className="mt-3 flex items-center justify-end gap-2">
                    {invite.status === 'pending' ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleInviteResponse(invite.id, 'declined')}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          <XCircle className="h-3.5 w-3.5 text-rose-500" />
                          Decline
                        </button>
                        <button
                          type="button"
                          onClick={() => handleInviteResponse(invite.id, 'accepted')}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Accept Interview
                        </button>
                      </>
                    ) : (
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                          invite.status === 'accepted'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {invite.status}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Recruiter Feedback & Screening Notes */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="text-sm font-bold text-slate-900">Recruiter Feedback &amp; Notes</h2>
            <div className="mt-3 space-y-3">
              {MOCK_FEEDBACK_NOTES.map((fb) => (
                <div key={fb.id} className="rounded-lg border border-slate-100 bg-slate-50 p-3.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800">
                      {fb.recruiterName} ({fb.companyName})
                    </span>
                    <span className="text-slate-400">{fb.createdAt}</span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{fb.comment}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Recent Profile Views */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="text-sm font-bold text-slate-900">Who Viewed Your Profile</h2>
            <ul className="mt-3 divide-y divide-slate-100">
              {MOCK_PROFILE_VIEWS.map((view) => (
                <li key={view.id} className="flex items-center justify-between py-2.5 text-xs">
                  <div>
                    <p className="font-semibold text-slate-800">{view.recruiterName}</p>
                    <p className="text-slate-500">
                      {view.roleTitle} at <span className="font-medium">{view.companyName}</span>
                    </p>
                  </div>
                  <span className="text-slate-400">{view.viewedAt}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Right Sticky Sidebar */}
        <div className="lg:col-span-3">
          <RightSubContent totalCandidates={MOCK_CANDIDATES.length} />
        </div>
      </div>
    </div>
  );
}