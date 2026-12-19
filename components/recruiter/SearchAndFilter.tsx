'use client';

import { Search, SlidersHorizontal, RotateCcw } from 'lucide-react';

interface SearchAndFilterProps {
  searchQuery: string;
  setSearchQuery: (val: string) => void;
  selectedSkill: string;
  setSelectedSkill: (val: string) => void;
  minExperience: number;
  setMinExperience: (val: number) => void;
  availabilityFilter: string;
  setAvailabilityFilter: (val: string) => void;
  hasPortfolioOrProject: boolean;
  setHasPortfolioOrProject: (val: boolean) => void;
  verifiedOnly: boolean;
  setVerifiedOnly: (val: boolean) => void;
  viewerRole: 'recruiter' | null;
  shortlistedOnly: boolean;
  setShortlistedOnly: (val: boolean) => void;
  savedCount: number;
  onReset: () => void;
}

const POPULAR_SKILLS = ['All', 'Next.js', 'React', 'TypeScript', 'Node.js', 'MongoDB', 'Tailwind CSS'];

export default function SearchAndFilter({
  searchQuery,
  setSearchQuery,
  selectedSkill,
  setSelectedSkill,
  minExperience,
  setMinExperience,
  availabilityFilter,
  setAvailabilityFilter,
  hasPortfolioOrProject,
  setHasPortfolioOrProject,
  verifiedOnly,
  setVerifiedOnly,
  viewerRole,
  shortlistedOnly,
  setShortlistedOnly,
  savedCount,
  onReset,
}: SearchAndFilterProps) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
      <div className="flex items-center justify-between gap-2 pb-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
          <SlidersHorizontal className="h-4 w-4 text-indigo-600" />
          <span>Search &amp; Filter Candidates</span>
        </div>
        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-indigo-600"
        >
          <RotateCcw className="h-3 w-3" />
          Reset
        </button>
      </div>

      {/* Main Search Input */}
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search by name, headline, skill, or location..."
          className="w-full rounded-lg border border-slate-300 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
        />
      </div>

      {/* Secondary Filter Row */}
      <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <select
          value={availabilityFilter}
          onChange={(e) => setAvailabilityFilter(e.target.value)}
          aria-label="Filter by availability"
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
        >
          <option value="all">Availability: All Statuses</option>
          <option value="actively_looking">Actively Looking</option>
          <option value="open_to_offers">Open to Offers</option>
        </select>

        <select
          value={minExperience}
          onChange={(e) => setMinExperience(Number(e.target.value))}
          aria-label="Filter by minimum experience"
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
        >
          <option value={0}>Experience: Any (0+ yrs)</option>
          <option value={1}>1+ Years Experience</option>
          <option value={2}>2+ Years Experience</option>
          <option value={3}>3+ Years Experience</option>
          <option value={5}>5+ Years Experience</option>
        </select>
      </div>

      {/* Quick Skill Pills */}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {POPULAR_SKILLS.map((skill) => {
          const active = selectedSkill === skill;
          return (
            <button
              key={skill}
              type="button"
              onClick={() => setSelectedSkill(skill)}
              className={`rounded-full px-2.5 py-1 text-xs font-medium transition ${
                active
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {skill}
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        <button
          type="button"
          aria-pressed={hasPortfolioOrProject}
          onClick={() => setHasPortfolioOrProject(!hasPortfolioOrProject)}
          className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
            hasPortfolioOrProject
              ? 'bg-indigo-600 text-white'
              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
          }`}
        >
          Has Portfolio / Project
        </button>
        <button
          type="button"
          aria-pressed={verifiedOnly}
          onClick={() => setVerifiedOnly(!verifiedOnly)}
          className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
            verifiedOnly
              ? 'bg-indigo-600 text-white'
              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
          }`}
        >
          Verified Only
        </button>
        {viewerRole === 'recruiter' && (
          <button
            type="button"
            aria-pressed={shortlistedOnly}
            onClick={() => setShortlistedOnly(!shortlistedOnly)}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
              shortlistedOnly
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Shortlisted Only ({savedCount})
          </button>
        )}
      </div>
    </div>
  );
}