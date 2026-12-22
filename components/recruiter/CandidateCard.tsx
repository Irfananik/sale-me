'use client';

import Link from 'next/link';
import Image from 'next/image';
import {
  Bookmark,
  BookmarkCheck,
  MapPin,
  Briefcase,
  MessageSquarePlus,
} from 'lucide-react';
import type {
  AssessmentBuilderItem,
  CandidateProfileData,
  HiringPipelineStatus,
} from '@/types';
import VerifiedBadge from '@/components/ui/VerifiedBadge';
import ExternalLinkBadge from '@/components/shared/ExternalLinkBadge';
import EducationHistoryCard from '@/components/candidate/EducationHistoryCard';
import PublicIdTag from '@/components/ui/PublicIdTag';
import InviteCandidateModal from '@/components/recruiter/InviteCandidateModal';

interface CandidateCardProps {
  candidate: CandidateProfileData;
  viewerRole: 'recruiter' | null;
  assessments: AssessmentBuilderItem[];
  activePipelineStatus?: HiringPipelineStatus;
  isSaved: boolean;
  isSavePending: boolean;
  onToggleSave: (candidateUserId: string) => void;
}

export default function CandidateCard({
  candidate,
  viewerRole,
  assessments,
  activePipelineStatus,
  isSaved,
  isSavePending,
  onToggleSave,
}: CandidateCardProps) {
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
                  href={`/candidates/${candidate.id}`}
                  className="text-base font-bold text-slate-900 hover:text-indigo-600"
                >
                  {candidate.fullName}
                </Link>
                {candidate.isVerifiedByAdmin && (
                  <VerifiedBadge role="candidate" variant="icon" />
                )}
              </div>
              <PublicIdTag publicId={candidate.publicId} />
              <p className="text-sm font-medium text-slate-600">{candidate.headline}</p>
            </div>

            <div className="flex items-center gap-2">
              <span
                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${availabilityBadge.style}`}
              >
                {availabilityBadge.label}
              </span>
              {viewerRole === 'recruiter' && candidate.userId && (
                <button
                  type="button"
                  aria-label={isSaved ? 'Remove from shortlist' : 'Save candidate'}
                  aria-pressed={isSaved}
                  title={isSaved ? 'Remove from shortlist' : 'Save candidate'}
                  disabled={isSavePending}
                  onClick={() => onToggleSave(candidate.userId || '')}
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition disabled:cursor-not-allowed disabled:opacity-50 ${
                    isSaved
                      ? 'border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
                      : 'border-slate-200 bg-white text-slate-500 hover:border-indigo-200 hover:text-indigo-600'
                  }`}
                >
                  {isSaved ? (
                    <BookmarkCheck className="h-4 w-4" />
                  ) : (
                    <Bookmark className="h-4 w-4" />
                  )}
                </button>
              )}
            </div>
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

          {(candidate.education.length > 0 || candidate.practicalLearningSummary) && (
            <div className="mt-3">
              <EducationHistoryCard
                education={candidate.education}
                educationType={candidate.educationType}
                practicalLearningSummary={candidate.practicalLearningSummary}
                compact
              />
            </div>
          )}

          {(candidate.portfolioUrl || candidate.resumeUrl) && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {candidate.portfolioUrl && (
                <ExternalLinkBadge url={candidate.portfolioUrl} fallbackKind="portfolio" />
              )}
              {candidate.resumeUrl && (
                <ExternalLinkBadge url={candidate.resumeUrl} fallbackKind="resume" />
              )}
            </div>
          )}

          {(candidate.featuredProject?.title ||
            candidate.featuredProject?.description ||
            candidate.featuredProject?.imageUrl ||
            candidate.featuredProject?.githubUrl) && (
            <div className="mt-3 flex gap-3 rounded-lg border border-indigo-100 bg-indigo-50/50 p-2.5">
              {candidate.featuredProject.imageUrl && (
                <Image
                  src={candidate.featuredProject.imageUrl}
                  alt={
                    candidate.featuredProject.title
                      ? `${candidate.featuredProject.title} preview`
                      : 'Featured project preview'
                  }
                  width={320}
                  height={256}
                  unoptimized
                  className="h-16 w-20 shrink-0 rounded-md border border-slate-200 object-cover"
                />
              )}
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-slate-900">
                  {candidate.featuredProject.title || 'Featured project'}
                </p>
                {candidate.featuredProject.description && (
                  <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-slate-600">
                    {candidate.featuredProject.description}
                  </p>
                )}
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  {candidate.featuredProject.githubUrl && (
                    <ExternalLinkBadge
                      url={candidate.featuredProject.githubUrl}
                      fallbackKind="github"
                    />
                  )}
                  <Link
                    href={`/candidates/${candidate.id}`}
                    className="text-[11px] font-semibold text-indigo-700 hover:underline"
                  >
                    View full showcase
                  </Link>
                </div>
              </div>
            </div>
          )}

          {/* Action Footer */}
          <div className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-3">
            <Link
              href={`/candidates/${candidate.id}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <MessageSquarePlus className="h-3.5 w-3.5" />
              View &amp; Comment
            </Link>
            {viewerRole === 'recruiter' && candidate.userId && (
              <InviteCandidateModal
                candidate={{
                  userId: candidate.userId,
                  fullName: candidate.fullName,
                  publicId: candidate.publicId,
                  isVerifiedByAdmin: candidate.isVerifiedByAdmin === true,
                }}
                assessments={assessments}
                activePipelineStatus={activePipelineStatus}
              />
            )}
          </div>
        </div>
      </div>
    </article>
  );
}