'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Building2,
  CalendarCheck,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import {
  MOCK_CANDIDATES,
  MOCK_INTERVIEW_INVITES,
  InterviewInviteItem,
} from '@/lib/mockData';
import {
  CandidateLeftSidebar,
  CandidateRightSidebar,
} from '@/components/shared/CandidateSidebars';

export default function CandidateInvitationsPage() {
  const [invites, setInvites] =
    useState<InterviewInviteItem[]>(MOCK_INTERVIEW_INVITES);

  const handleResponse = (id: string, decision: 'accepted' | 'declined') => {
    setInvites((prev) =>
      prev.map((inv) => (inv.id === id ? { ...inv, status: decision } : inv))
    );
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div className="lg:col-span-3">
          <CandidateLeftSidebar />
        </div>

        <section className="space-y-5 lg:col-span-6">
          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <div>
              <h1 className="text-base font-bold text-slate-900">
                Interview Invitations
              </h1>
              <p className="text-xs text-slate-500">
                Respond to direct interview requests from employers
              </p>
            </div>
            <Link
              href="/candidate"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Hub
            </Link>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <CalendarCheck className="h-4 w-4 text-indigo-600" />
              <span>Received Invitations ({invites.length})</span>
            </div>

            <div className="mt-4 space-y-3">
              {invites.map((invite) => (
                <div
                  key={invite.id}
                  className="rounded-lg border border-slate-200 bg-slate-50/60 p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-slate-900">
                        {invite.jobRole}
                      </p>
                      <p className="flex items-center gap-1 text-xs font-medium text-slate-600">
                        <Building2 className="h-3.5 w-3.5 text-slate-400" />
                        {invite.companyName} • {invite.recruiterName}
                      </p>
                    </div>
                    <span className="text-xs text-slate-400">{invite.sentAt}</span>
                  </div>

                  <p className="mt-2 text-xs leading-relaxed text-slate-600">
                    {invite.message}
                  </p>

                  <div className="mt-3 flex items-center justify-end gap-2">
                    {invite.status === 'pending' ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleResponse(invite.id, 'declined')}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          <XCircle className="h-3.5 w-3.5 text-rose-500" />
                          Decline
                        </button>
                        <button
                          type="button"
                          onClick={() => handleResponse(invite.id, 'accepted')}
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
        </section>

        <div className="lg:col-span-3">
          <CandidateRightSidebar />
        </div>
      </div>
    </div>
  );
}