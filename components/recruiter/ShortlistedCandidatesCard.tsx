'use client';

import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowUpDown,
  BookmarkCheck,
  CheckCircle2,
  Loader2,
  Search,
  Send,
  X,
} from 'lucide-react';
import {
  sendInterviewInvite,
  toggleSavedCandidate,
  updateShortlistNote,
} from '@/actions/recruiterActions';
import type { ShortlistedCandidateItem } from '@/types';
import VerifiedBadge from '@/components/ui/VerifiedBadge';

interface ShortlistedCandidatesCardProps {
  candidates: ShortlistedCandidateItem[];
}

type ShortlistSortOption = 'newest' | 'verified' | 'uninvited';

export default function ShortlistedCandidatesCard({
  candidates: initialCandidates,
}: ShortlistedCandidatesCardProps) {
  const router = useRouter();
  const [candidates, setCandidates] = useState(initialCandidates);
  const [notes, setNotes] = useState(
    Object.fromEntries(initialCandidates.map((candidate) => [candidate.candidateUserId, candidate.note]))
  );
  const [search, setSearch] = useState('');
  const [uninvitedOnly, setUninvitedOnly] = useState(false);
  const [sortOption, setSortOption] = useState<ShortlistSortOption>('newest');
  const [noteStatus, setNoteStatus] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [inviteCandidate, setInviteCandidate] = useState<ShortlistedCandidateItem | null>(null);
  const [jobRole, setJobRole] = useState('');
  const [inviteMessage, setInviteMessage] = useState('');
  const [isPending, startTransition] = useTransition();
  const [pendingNoteId, setPendingNoteId] = useState<string | null>(null);

  const filteredCandidates = useMemo(() => {
    const query = search.trim().toLowerCase();
    const filtered = candidates.filter((candidate) => {
      const matchesSearch =
        !query ||
        candidate.fullName.toLowerCase().includes(query) ||
        candidate.headline.toLowerCase().includes(query) ||
        candidate.skills.some((skill) => skill.toLowerCase().includes(query)) ||
        (notes[candidate.candidateUserId] || '').toLowerCase().includes(query);
      return matchesSearch && (!uninvitedOnly || !candidate.hasInvited);
    });
    const savedTime = (candidate: ShortlistedCandidateItem) =>
      new Date(candidate.savedAt).getTime() || 0;
    return [...filtered].sort((left, right) => {
      const newestFirst = savedTime(right) - savedTime(left);
      if (sortOption === 'verified') {
        return (
          Number(Boolean(right.isVerifiedByAdmin)) -
            Number(Boolean(left.isVerifiedByAdmin)) ||
          newestFirst
        );
      }
      if (sortOption === 'uninvited') {
        return Number(left.hasInvited) - Number(right.hasInvited) || newestFirst;
      }
      return newestFirst;
    });
  }, [candidates, notes, search, sortOption, uninvitedOnly]);

  const handleRemove = (candidate: ShortlistedCandidateItem) => {
    setError('');
    startTransition(async () => {
      const result = await toggleSavedCandidate(candidate.candidateUserId);
      if (result.error) {
        setError(result.error);
        return;
      }
      setCandidates((current) =>
        current.filter((item) => item.candidateUserId !== candidate.candidateUserId)
      );
      router.refresh();
    });
  };

  const handleSaveNote = (candidate: ShortlistedCandidateItem) => {
    setError('');
    setPendingNoteId(candidate.candidateUserId);
    startTransition(async () => {
      const result = await updateShortlistNote(
        candidate.candidateUserId,
        notes[candidate.candidateUserId] || ''
      );
      setPendingNoteId(null);
      if (!result.ok) {
        setError(result.error || 'Could not save private note.');
        return;
      }
      setNotes((current) => ({ ...current, [candidate.candidateUserId]: result.note || '' }));
      setNoteStatus((current) => ({ ...current, [candidate.candidateUserId]: 'Saved' }));
      window.setTimeout(() => {
        setNoteStatus((current) => ({ ...current, [candidate.candidateUserId]: '' }));
      }, 2500);
    });
  };

  const handleInvite = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!inviteCandidate || !jobRole.trim() || !inviteMessage.trim()) return;
    setError('');
    startTransition(async () => {
      try {
        const result = await sendInterviewInvite({
          candidateId: inviteCandidate.candidateId,
          recruiterName: '',
          companyName: '',
          jobRole,
          message: inviteMessage,
        });
        if (!result.success) {
          setError(result.error || 'Could not send the invitation.');
          return;
        }
        setCandidates((current) =>
          current.map((item) =>
            item.candidateUserId === inviteCandidate.candidateUserId
              ? { ...item, hasInvited: true }
              : item
          )
        );
        setInviteCandidate(null);
        setJobRole('');
        setInviteMessage('');
        router.refresh();
      } catch (inviteError) {
        setError(
          inviteError instanceof Error ? inviteError.message : 'Could not send the invitation.'
        );
      }
    });
  };

  if (candidates.length === 0) return null;

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <BookmarkCheck className="h-4 w-4 text-indigo-600" />
          <h2 className="text-sm font-bold text-slate-900">Shortlisted Candidates</h2>
          <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
            {candidates.length}
          </span>
        </div>
      </div>

      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search saved by name, skill, or note..."
            aria-label="Search shortlisted candidates"
            className="w-full rounded-lg border border-slate-300 py-2 pr-9 pl-9 text-xs focus:border-indigo-500 focus:outline-none"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear shortlist search"
              className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        <label className="relative shrink-0">
          <ArrowUpDown className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
          <select
            aria-label="Sort shortlisted candidates"
            value={sortOption}
            onChange={(event) => setSortOption(event.target.value as ShortlistSortOption)}
            className="h-full min-h-9 appearance-none rounded-lg border border-slate-300 bg-white py-2 pr-7 pl-8 text-xs text-slate-700 focus:border-indigo-500 focus:outline-none"
          >
            <option value="newest">Sort: Newest Saved</option>
            <option value="verified">Sort: Verified First</option>
            <option value="uninvited">Sort: Uninvited First</option>
          </select>
        </label>
        <button
          type="button"
          aria-pressed={uninvitedOnly}
          onClick={() => setUninvitedOnly((current) => !current)}
          className={`shrink-0 rounded-lg px-3 py-2 text-xs font-semibold transition ${
            uninvitedOnly
              ? 'bg-indigo-600 text-white'
              : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
          }`}
        >
          Uninvited Only
        </button>
      </div>

      {(search || uninvitedOnly) && (
        <p className="mt-2 text-[11px] text-slate-500">
          Showing {filteredCandidates.length} of {candidates.length}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-3 flex items-center gap-1.5 text-xs font-medium text-rose-700">
          <AlertCircle className="h-3.5 w-3.5" />
          {error}
        </p>
      )}

      {filteredCandidates.length > 0 ? (
        <div className="mt-3 divide-y divide-slate-100">
          {filteredCandidates.map((candidate) => (
            <article key={candidate.candidateUserId} className="py-4 first:pt-1">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <a
                      href={`/recruiter/candidates/${candidate.candidateId}`}
                      className="text-sm font-bold text-slate-900 hover:text-indigo-700"
                    >
                      {candidate.fullName}
                    </a>
                    {candidate.isVerifiedByAdmin && (
                      <VerifiedBadge role="candidate" variant="icon" />
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-600">{candidate.headline}</p>
                  {candidate.skills.length > 0 && (
                    <p className="mt-1 line-clamp-1 text-[11px] text-slate-500">
                      {candidate.skills.join(' • ')}
                    </p>
                  )}
                  <p className="mt-2 text-[10px] font-medium text-slate-400">
                    Private note (only visible to you)
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {candidate.hasInvited ? (
                    <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-emerald-700">
                      Invited
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setInviteCandidate(candidate);
                        setJobRole('');
                        setInviteMessage('');
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-[10px] font-semibold text-white hover:bg-indigo-700"
                    >
                      <Send className="h-3 w-3" />
                      Invite to Interview
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleRemove(candidate)}
                    disabled={isPending}
                    aria-label={`Remove ${candidate.fullName} from shortlist`}
                    title="Remove from shortlist"
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[10px] font-semibold text-slate-600 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50"
                  >
                    <BookmarkCheck className="h-3 w-3" />
                    Remove
                  </button>
                </div>
              </div>

              <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-start">
                <div className="min-w-0 flex-1">
                  <textarea
                    rows={2}
                    maxLength={200}
                    value={notes[candidate.candidateUserId] || ''}
                    onChange={(event) => {
                      setNotes((current) => ({
                        ...current,
                        [candidate.candidateUserId]: event.target.value,
                      }));
                      setNoteStatus((current) => ({
                        ...current,
                        [candidate.candidateUserId]: '',
                      }));
                    }}
                    aria-label={`Private note for ${candidate.fullName}`}
                    placeholder="Add a private note about this candidate..."
                    className="w-full resize-y rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700 focus:border-indigo-400 focus:outline-none"
                  />
                  <p className="mt-0.5 text-right text-[10px] text-slate-400">
                    {(notes[candidate.candidateUserId] || '').length}/200
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleSaveNote(candidate)}
                    disabled={isPending || (notes[candidate.candidateUserId] || '').length > 200}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-[10px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    {pendingNoteId === candidate.candidateUserId ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      'Save Note'
                    )}
                  </button>
                  {noteStatus[candidate.candidateUserId] && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-700">
                      <CheckCircle2 className="h-3 w-3" />
                      {noteStatus[candidate.candidateUserId]}
                    </span>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <p className="mt-4 rounded-lg bg-slate-50 px-3 py-4 text-center text-xs text-slate-500">
          No shortlisted candidates match your filter.
        </p>
      )}

      {inviteCandidate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4">
          <form
            onSubmit={handleInvite}
            role="dialog"
            aria-modal="true"
            aria-labelledby="shortlist-invite-title"
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 id="shortlist-invite-title" className="text-base font-bold text-slate-900">
                  Invite {inviteCandidate.fullName} to Interview
                </h3>
                <p className="mt-1 text-xs text-slate-500">Prepare an interview invitation.</p>
              </div>
              <button
                type="button"
                onClick={() => setInviteCandidate(null)}
                disabled={isPending}
                aria-label="Close invitation dialog"
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <label htmlFor="shortlist-invite-role" className="mt-4 block text-xs font-medium text-slate-600">
              Job role
            </label>
            <input
              id="shortlist-invite-role"
              required
              value={jobRole}
              onChange={(event) => setJobRole(event.target.value)}
              placeholder="e.g., Full-Stack Engineer"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <label htmlFor="shortlist-invite-message" className="mt-3 block text-xs font-medium text-slate-600">
              Message
            </label>
            <textarea
              id="shortlist-invite-message"
              required
              rows={4}
              value={inviteMessage}
              onChange={(event) => setInviteMessage(event.target.value)}
              placeholder="Share role details or why you are reaching out."
              className="mt-1 w-full resize-y rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            {error && <p role="alert" className="mt-2 text-xs text-rose-700">{error}</p>}
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setInviteCandidate(null)}
                disabled={isPending}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isPending || !jobRole.trim() || !inviteMessage.trim()}
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                Send Invitation
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
