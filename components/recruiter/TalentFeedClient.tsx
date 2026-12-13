'use client';

import { useState, useMemo } from 'react';
import { CandidateProfileData } from '@/types';
import { RecruiterRightSidebarStats } from '@/actions/recruiterActions';
import SearchAndFilter from '@/components/recruiter/SearchAndFilter';
import CandidateCard from '@/components/recruiter/CandidateCard';
import {
  RecruiterLeftSidebar,
  RecruiterRightSidebar,
} from '@/components/shared/RecruiterSidebars';

interface TalentFeedClientProps {
  initialCandidates: CandidateProfileData[];
  sidebarStats?: RecruiterRightSidebarStats;
}

export default function TalentFeedClient({
  initialCandidates,
  sidebarStats,
}: TalentFeedClientProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSkill, setSelectedSkill] = useState('All');
  const [minExperience, setMinExperience] = useState(0);
  const [availabilityFilter, setAvailabilityFilter] = useState('all');
  const [inviteBanner, setInviteBanner] = useState<string | null>(null);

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

      return matchesQuery && matchesSkill && matchesExp && matchesAvailability;
    });
  }, [initialCandidates, searchQuery, selectedSkill, minExperience, availabilityFilter]);

  const handleReset = () => {
    setSearchQuery('');
    setSelectedSkill('All');
    setMinExperience(0);
    setAvailabilityFilter('all');
  };

  const handleInviteClick = (candidate: CandidateProfileData) => {
    setInviteBanner(`Interview invitation drafted for ${candidate.fullName}!`);
    setTimeout(() => setInviteBanner(null), 4000);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      {/* Instant Feedback Toast */}
      {inviteBanner && (
        <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          {inviteBanner}
        </div>
      )}

      {/* 3-Column Layout */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Left SUB CONTENT (3 columns) */}
        <div className="lg:col-span-3">
          <RecruiterLeftSidebar />
        </div>

        {/* Center CONTENT (6 columns) */}
        <section className="space-y-4 lg:col-span-6 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto lg:self-start lg:pr-2">
          <SearchAndFilter
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            selectedSkill={selectedSkill}
            setSelectedSkill={setSelectedSkill}
            minExperience={minExperience}
            setMinExperience={setMinExperience}
            availabilityFilter={availabilityFilter}
            setAvailabilityFilter={setAvailabilityFilter}
            onReset={handleReset}
          />

          <div className="flex items-center justify-between px-1 text-xs font-medium text-slate-500">
            <span>Showing {filteredCandidates.length} candidate(s)</span>
            <span>Sorted by: Recently Active</span>
          </div>

          {filteredCandidates.length > 0 ? (
            <div className="space-y-3">
              {filteredCandidates.map((candidate) => (
                <CandidateCard
                  key={candidate.id}
                  candidate={candidate}
                  onInviteClick={handleInviteClick}
                />
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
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
            </div>
          )}
        </section>

        {/* Right SUB CONTENT (3 columns) */}
        <div className="lg:col-span-3">
          <RecruiterRightSidebar
            stats={sidebarStats}
            totalCandidates={initialCandidates.length}
            onSelectSkill={setSelectedSkill}
          />
        </div>
      </div>
    </div>
  );
}