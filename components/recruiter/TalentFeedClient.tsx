'use client';

import { useMemo, useState, useTransition } from 'react';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import {
  toggleSavedCandidate,
  type RecruiterRightSidebarStats,
} from '@/actions/recruiterActions';
import type {
  AssessmentBuilderItem,
  CandidateProfileData,
  HiringPipelineStatus,
} from '@/types';
import type { RecruiterProfileData } from '@/types';
import SearchAndFilter from '@/components/recruiter/SearchAndFilter';
import CandidateCard from '@/components/recruiter/CandidateCard';
import {
  RecruiterLeftSidebar,
  RecruiterRightSidebar,
} from '@/components/shared/RecruiterSidebars';

interface TalentFeedClientProps {
  initialCandidates: CandidateProfileData[];
  sidebarStats?: RecruiterRightSidebarStats;
  recruiterProfile?: RecruiterProfileData | null;
  viewerRole: 'recruiter' | null;
  initialSavedCandidateIds: string[];
  assessments: AssessmentBuilderItem[];
  activePipelineStatuses: Record<string, HiringPipelineStatus>;
}

interface InviteNotice {
  type: 'success' | 'error';
  message: string;
}

export default function TalentFeedClient({
  initialCandidates,
  sidebarStats,
  recruiterProfile,
  viewerRole,
  initialSavedCandidateIds,
  assessments,
  activePipelineStatuses,
}: TalentFeedClientProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSkill, setSelectedSkill] = useState('All');
  const [minExperience, setMinExperience] = useState(0);
  const [availabilityFilter, setAvailabilityFilter] = useState('all');
  const [hasPortfolioOrProject, setHasPortfolioOrProject] = useState(false);
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [shortlistedOnly, setShortlistedOnly] = useState(false);
  const [savedCandidateIds, setSavedCandidateIds] = useState(initialSavedCandidateIds);
  const [inviteNotice, setInviteNotice] = useState<InviteNotice | null>(null);
  const [isSavePending, startSaveTransition] = useTransition();

  const filteredCandidates = useMemo(() => {
    return initialCandidates.filter((cand) => {
      const q = searchQuery.toLowerCase().trim();
      const matchesQuery =
        !q ||
        cand.fullName.toLowerCase().includes(q) ||
        cand.headline.toLowerCase().includes(q) ||
        cand.location.toLowerCase().includes(q) ||
        cand.skills.some((s) => s.toLowerCase().includes(q));

      const matchesSkill =
        selectedSkill === 'All' ||
        cand.skills.some((s) => s.toLowerCase() === selectedSkill.toLowerCase());

      const matchesExp = cand.experienceYears >= minExperience;

      const matchesAvailability =
        availabilityFilter === 'all' || cand.availability === availabilityFilter;
      const matchesProofOfWork =
        !hasPortfolioOrProject ||
        Boolean(
          cand.portfolioUrl ||
            cand.resumeUrl ||
            cand.featuredProject?.title ||
            cand.featuredProject?.githubUrl
        );
      const matchesVerified = !verifiedOnly || cand.isVerifiedByAdmin === true;
      const matchesShortlisted =
        !shortlistedOnly || Boolean(cand.userId && savedCandidateIds.includes(cand.userId));

      return (
        matchesQuery &&
        matchesSkill &&
        matchesExp &&
        matchesAvailability &&
        matchesProofOfWork &&
        matchesVerified &&
        matchesShortlisted
      );
    });
  }, [
    initialCandidates,
    searchQuery,
    selectedSkill,
    minExperience,
    availabilityFilter,
    hasPortfolioOrProject,
    verifiedOnly,
    shortlistedOnly,
    savedCandidateIds,
  ]);

  const handleReset = () => {
    setSearchQuery('');
    setSelectedSkill('All');
    setMinExperience(0);
    setAvailabilityFilter('all');
    setHasPortfolioOrProject(false);
    setVerifiedOnly(false);
    setShortlistedOnly(false);
  };
  const hasActiveFilters = Boolean(
    searchQuery.trim() ||
      selectedSkill !== 'All' ||
      minExperience > 0 ||
      availabilityFilter !== 'all' ||
      hasPortfolioOrProject ||
      verifiedOnly ||
      shortlistedOnly
  );

  const handleToggleSave = (candidateUserId: string) => {
    const wasSaved = savedCandidateIds.includes(candidateUserId);
    setSavedCandidateIds((current) =>
      wasSaved
        ? current.filter((id) => id !== candidateUserId)
        : [...current, candidateUserId]
    );
    startSaveTransition(async () => {
      try {
        const result = await toggleSavedCandidate(candidateUserId);
        if (result.error) {
          setSavedCandidateIds((current) =>
            wasSaved
              ? [...new Set([...current, candidateUserId])]
              : current.filter((id) => id !== candidateUserId)
          );
          setInviteNotice({ type: 'error', message: result.error });
          return;
        }
        setSavedCandidateIds(result.savedIds);
      } catch (error) {
        setSavedCandidateIds((current) =>
          wasSaved
            ? [...new Set([...current, candidateUserId])]
            : current.filter((id) => id !== candidateUserId)
        );
        setInviteNotice({
          type: 'error',
          message: error instanceof Error ? error.message : 'Could not update shortlist.',
        });
      }
    });
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      {inviteNotice && (
        <div
          role={inviteNotice.type === 'error' ? 'alert' : 'status'}
          className={`mb-4 flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium ${
            inviteNotice.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          {inviteNotice.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          {inviteNotice.message}
        </div>
      )}

      {/* 3-Column Layout */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Left SUB CONTENT (3 columns) */}
        <div className="lg:col-span-3">
          <RecruiterLeftSidebar recruiterProfile={recruiterProfile} />
        </div>

        {/* Center CONTENT (6 columns) */}
        <section
          id="active-pipeline"
          className="space-y-4 lg:col-span-6 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto lg:self-start lg:pr-2"
        >
          <SearchAndFilter
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            selectedSkill={selectedSkill}
            setSelectedSkill={setSelectedSkill}
            minExperience={minExperience}
            setMinExperience={setMinExperience}
            availabilityFilter={availabilityFilter}
            setAvailabilityFilter={setAvailabilityFilter}
            hasPortfolioOrProject={hasPortfolioOrProject}
            setHasPortfolioOrProject={setHasPortfolioOrProject}
            verifiedOnly={verifiedOnly}
            setVerifiedOnly={setVerifiedOnly}
            viewerRole={viewerRole}
            shortlistedOnly={shortlistedOnly}
            setShortlistedOnly={setShortlistedOnly}
            savedCount={savedCandidateIds.length}
            onReset={handleReset}
          />

          <div className="flex items-center justify-between px-1 text-xs font-medium text-slate-500">
            <span>
              Showing {filteredCandidates.length} of {initialCandidates.length} candidates
            </span>
            <div className="flex items-center gap-3">
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleReset}
                  className="font-semibold text-indigo-600 hover:text-indigo-700"
                >
                  Clear filters
                </button>
              )}
              <span className="hidden sm:inline">Sorted by: Recently Active</span>
            </div>
          </div>

          {filteredCandidates.length > 0 ? (
            <div className="space-y-3">
              {filteredCandidates.map((candidate) => (
                <CandidateCard
                  key={candidate.id}
                  candidate={candidate}
                  viewerRole={viewerRole}
                  assessments={assessments}
                  activePipelineStatus={
                    candidate.userId ? activePipelineStatuses[candidate.userId] : undefined
                  }
                  isSaved={Boolean(candidate.userId && savedCandidateIds.includes(candidate.userId))}
                  isSavePending={isSavePending}
                  onToggleSave={handleToggleSave}
                />
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
              {initialCandidates.length === 0 ? (
                <p className="text-sm font-semibold text-slate-700">
                  No published candidates yet. Check back soon.
                </p>
              ) : (
                <>
                  <p className="text-sm font-semibold text-slate-700">No matching candidates found</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Try adjusting your search keywords or skill filters.
                  </p>
                  <button
                    type="button"
                    onClick={handleReset}
                    className="mt-4 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                  >
                    Clear Filters
                  </button>
                </>
              )}
            </div>
          )}
        </section>

        {/* Right SUB CONTENT (3 columns) */}
        <div className="lg:col-span-3">
          <RecruiterRightSidebar
            stats={sidebarStats}
            totalCandidates={initialCandidates.length}
            onSelectSkill={(skill) =>
              setSelectedSkill((prev) => (prev === skill ? 'All' : skill))
            }
          />
        </div>
      </div>
    </div>
  );
}