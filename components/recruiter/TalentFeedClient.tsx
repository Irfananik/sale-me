'use client';

import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, CheckCircle2, Loader2, Send, X } from 'lucide-react';
import {
  sendInterviewInvite,
  toggleSavedCandidate,
  type RecruiterRightSidebarStats,
} from '@/actions/recruiterActions';
import { CandidateProfileData } from '@/types';
import type { RecruiterProfileData } from '@/types';
import SearchAndFilter from '@/components/recruiter/SearchAndFilter';
import CandidateCard from '@/components/recruiter/CandidateCard';
import {
  RecruiterLeftSidebar,
  RecruiterRightSidebar,
} from '@/components/shared/RecruiterSidebars';
import ConfirmActionModal from '@/components/shared/ConfirmActionModal';

interface TalentFeedClientProps {
  initialCandidates: CandidateProfileData[];
  sidebarStats?: RecruiterRightSidebarStats;
  recruiterProfile?: RecruiterProfileData | null;
  viewerRole: 'recruiter' | null;
  initialSavedCandidateIds: string[];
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
}: TalentFeedClientProps) {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSkill, setSelectedSkill] = useState('All');
  const [minExperience, setMinExperience] = useState(0);
  const [availabilityFilter, setAvailabilityFilter] = useState('all');
  const [hasPortfolioOrProject, setHasPortfolioOrProject] = useState(false);
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [shortlistedOnly, setShortlistedOnly] = useState(false);
  const [savedCandidateIds, setSavedCandidateIds] = useState(initialSavedCandidateIds);
  const [inviteCandidate, setInviteCandidate] = useState<CandidateProfileData | null>(null);
  const [jobRole, setJobRole] = useState('');
  const [inviteMessage, setInviteMessage] = useState('');
  const [inviteNotice, setInviteNotice] = useState<InviteNotice | null>(null);
  const [showInviteConfirmation, setShowInviteConfirmation] = useState(false);
  const [isInvitePending, startInviteTransition] = useTransition();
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

  const handleInviteClick = (candidate: CandidateProfileData) => {
    setInviteNotice(null);
    setJobRole('');
    setInviteMessage('');
    setInviteCandidate(candidate);
  };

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

  const handleInviteSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!inviteCandidate || !jobRole.trim() || !inviteMessage.trim()) return;
    setShowInviteConfirmation(true);
  };

  const handleConfirmInvite = () => {
    if (!inviteCandidate) return;
    startInviteTransition(async () => {
      try {
        const result = await sendInterviewInvite({
          candidateId: inviteCandidate.id,
          recruiterName: '',
          companyName: '',
          jobRole,
          message: inviteMessage,
        });

        setShowInviteConfirmation(false);
        setInviteCandidate(null);
        if (!result.success) {
          setInviteNotice({
            type: 'error',
            message: result.error || 'Could not send the invitation.',
          });
          return;
        }

        setInviteNotice({
          type: 'success',
          message: `Interview invitation sent to ${inviteCandidate.fullName}.`,
        });
        setJobRole('');
        setInviteMessage('');
        router.refresh();
      } catch (error) {
        setShowInviteConfirmation(false);
        setInviteCandidate(null);
        setInviteNotice({
          type: 'error',
          message: error instanceof Error ? error.message : 'Could not send the invitation.',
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

      {inviteCandidate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="invite-modal-title"
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="invite-modal-title" className="text-base font-bold text-slate-900">
                  Send Interview Invitation
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Invite {inviteCandidate.fullName} to discuss an open role.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close invitation dialog"
                onClick={() => setInviteCandidate(null)}
                disabled={isInvitePending}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleInviteSubmit} className="mt-4 space-y-3">
              <div>
                <label htmlFor="quick-invite-role" className="block text-xs font-medium text-slate-600">
                  Job role
                </label>
                <input
                  id="quick-invite-role"
                  type="text"
                  required
                  value={jobRole}
                  onChange={(event) => setJobRole(event.target.value)}
                  placeholder="e.g., Full-Stack Engineer"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="quick-invite-message" className="block text-xs font-medium text-slate-600">
                  Message
                </label>
                <textarea
                  id="quick-invite-message"
                  rows={4}
                  required
                  value={inviteMessage}
                  onChange={(event) => setInviteMessage(event.target.value)}
                  placeholder="Share role details or why you are reaching out."
                  className="mt-1 w-full resize-y rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setInviteCandidate(null)}
                  disabled={isInvitePending}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isInvitePending || !jobRole.trim() || !inviteMessage.trim()}
                  className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  {isInvitePending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                  {isInvitePending ? 'Sending...' : 'Review Invitation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <ConfirmActionModal
        isOpen={showInviteConfirmation}
        title="Send interview invitation?"
        description={
          inviteCandidate
            ? `Send the ${jobRole.trim()} invitation to ${inviteCandidate.fullName} on behalf of ${
                recruiterProfile?.companyName || 'Hiring Partner'
              }?`
            : 'Confirm sending this interview invitation.'
        }
        confirmLabel="Send Invitation"
        variant="primary"
        isLoading={isInvitePending}
        onConfirm={handleConfirmInvite}
        onCancel={() => setShowInviteConfirmation(false)}
      />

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
                  onInviteClick={handleInviteClick}
                  viewerRole={viewerRole}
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