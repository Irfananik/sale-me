'use client';

import Link from 'next/link';
import { MapPin, Briefcase, MessageSquarePlus, Send } from 'lucide-react';
import { CandidateProfileData } from '@/types';
import VerifiedBadge from '@/components/ui/VerifiedBadge';

interface CandidateCardProps {
  candidate: CandidateProfileData;
  onInviteClick: (candidate: CandidateProfileData) => void;
}

export default function CandidateCard({ candidate, onInviteClick }: CandidateCardProps) {
  const availabilityBadge = {
    actively_looking: {
      label: 'Actively Looking',
      style: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
    },
    open_to_offers: {
      label: 'Open to Offers',
      style: 'bg-amber-50 text-amber-700 ring-amber-600/20',
    },
    not_available: {
      label: 'Not Available',
      style: 'bg-slate-100 text-slate-600 ring-slate-500/20',
    },
  }[candidate.availability];

  const initials = candidate.fullName
    .split(' ')
    .filter(Boolean)
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-indigo-300 hover:shadow-sm">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        {/* Candidate Avatar */}
        {candidate.avatarUrl ? (
          <img
            src={candidate.avatarUrl}
            alt={candidate.fullName}
            className="h-16 w-16 shrink-0 rounded-full border border-slate-200 object-cover"
          />
        ) : (
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-base font-bold text-indigo-700 ring-1 ring-indigo-200">
            {initials || 'CN'}
          </div>
        )}

        {/* Right Details Section */}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5">
                <Link
                  href={`/recruiter/candidates/${candidate.id}`}
                  className="text-base font-bold text-slate-900 hover:text-indigo-600"
                >
                  {candidate.fullName}
                </Link>
                {candidate.isVerifiedByAdmin && (
                  <VerifiedBadge role="candidate" variant="icon" />
                )}
              </div>
              <p className="text-sm font-medium text-slate-600">{candidate.headline}</p>
            </div>

            <span
              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${availabilityBadge.style}`}
            >
              {availabilityBadge.label}
            </span>
          </div>

          {/* Meta Row */}
          <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5 text-slate-400" />
              {candidate.location}
            </span>
            <span className="inline-flex items-center gap-1">
              <Briefcase className="h-3.5 w-3.5 text-slate-400" />
              {candidate.experienceYears} {candidate.experienceYears === 1 ? 'year' : 'years'} exp
            </span>
          </div>

          {/* Bio Snippet */}
          <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-slate-600">{candidate.bio}</p>

          {/* Skills Tags */}
          <div className="mt-3 flex flex-wrap gap-1.5">
            {candidate.skills.map((skill) => (
              <span
                key={skill}
                className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700"
              >
                {skill}
              </span>
            ))}
          </div>

          {/* Action Footer */}
          <div className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-3">
            <Link
              href={`/recruiter/candidates/${candidate.id}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <MessageSquarePlus className="h-3.5 w-3.5" />
              View &amp; Comment
            </Link>
            <button
              type="button"
              onClick={() => onInviteClick(candidate)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-700"
            >
              <Send className="h-3.5 w-3.5" />
              Invite to Interview
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}