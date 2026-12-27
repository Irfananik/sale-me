'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  Clock3,
  ExternalLink,
  Loader2,
  MapPin,
  Send,
  X,
} from 'lucide-react';
import {
  candidateConfirmHire,
  declineCandidateOffer,
  declinePipelineInvitation,
  selectPipelineSlot,
} from '@/actions/pipelineActions';
import type { HiringPipelineItem, InterviewHistoryItem } from '@/types';
import { formatInterviewDateTime, formatProfessionalDateTime } from '@/lib/formatDateTime';
import PublicIdTag from '@/components/ui/PublicIdTag';
import { downloadInterviewCalendar } from '@/lib/downloadInterviewCalendar';
import { calculateAssessmentScore } from '@/lib/assessmentScoring';

const statusStyles: Record<string, string> = {
  invited: 'bg-amber-50 text-amber-700',
  slot_selected: 'bg-sky-50 text-sky-700',
  assessment_in_progress: 'bg-violet-50 text-violet-700',
  assessment_completed: 'bg-violet-50 text-violet-700',
  interview_slots_proposed: 'bg-amber-50 text-amber-700',
  interview_scheduled: 'bg-sky-50 text-sky-700',
  interview_completed: 'bg-indigo-50 text-indigo-700',
  offer_sent: 'bg-emerald-50 text-emerald-700',
  hired: 'bg-emerald-100 text-emerald-800',
  rejected: 'bg-rose-50 text-rose-700',
  no_show: 'bg-slate-100 text-slate-700',
};

const statusLabels: Record<string, string> = {
  invited: 'New invite received',
  slot_selected: 'Assessment time confirmed',
  assessment_in_progress: 'Assessment in progress',
  assessment_completed: 'Assessment completed',
  interview_slots_proposed: 'Interview times available',
  interview_scheduled: 'Interview scheduled',
  interview_completed: 'Interview Completed',
  offer_sent: 'Offer received',
  hired: 'Hired',
  rejected: 'Rejected',
  no_show: 'No-show',
};

function getPipelineStatusLabel(pipeline: HiringPipelineItem): string {
  const round = pipeline.currentRound ?? 1;
  if (pipeline.status === 'interview_scheduled') return `Round ${round} Scheduled`;
  if (pipeline.status === 'interview_completed') return `Round ${round} Completed`;
  return statusLabels[pipeline.status] || pipeline.status;
}

function InterviewHistorySummary({ rounds }: { rounds: InterviewHistoryItem[] }) {
  if (rounds.length === 0) return null;

  return (
    <details className="mt-3 rounded-lg border border-indigo-100 bg-white/80 px-3 py-2">
      <summary className="cursor-pointer text-xs font-semibold text-indigo-800">
        Completed interview rounds ({rounds.length})
      </summary>
      <ol className="mt-2 space-y-2">
        {rounds.map((round) => (
          <li
            key={`${round.round}-${round.completedAt}`}
            className="rounded-md bg-indigo-50/70 px-3 py-2 text-[11px] text-slate-700"
          >
            <p className="font-semibold text-indigo-900">Round {round.round} completed</p>
            {round.scheduledAt && (
              <p className="mt-0.5">
                Scheduled {formatProfessionalDateTime(round.scheduledAt)}
              </p>
            )}
            {round.platform && <p className="mt-0.5">Platform: {round.platform}</p>}
            <p className="mt-0.5">
              Completed {formatProfessionalDateTime(round.completedAt)}
            </p>
          </li>
        ))}
      </ol>
    </details>
  );
}

type PipelineFilter = 'all' | 'active' | 'history';
const terminalStatuses = new Set(['hired', 'rejected', 'no_show']);

function getSafeMeetingUrl(value: string): string {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : '';
  } catch {
    return '';
  }
}

export default function CandidatePipelineList({
  pipelines,
}: {
  pipelines: HiringPipelineItem[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState('');
  const [selectedSlots, setSelectedSlots] = useState<Record<string, string>>({});
  const [statusFilter, setStatusFilter] = useState<PipelineFilter>('all');
  const [showAll, setShowAll] = useState(false);
  const [selectedPipelineId, setSelectedPipelineId] = useState<string | null>(null);

  function confirmSlot(pipelineId: string) {
    const slotId = selectedSlots[pipelineId];
    if (!slotId) {
      setError('Choose a date and time before confirming.');
      return;
    }
    setError('');
    startTransition(async () => {
      try {
        await selectPipelineSlot(pipelineId, slotId);
        router.refresh();
      } catch (actionError) {
        setError(actionError instanceof Error ? actionError.message : 'Could not book that time.');
      }
    });
  }

  function declineInvitation(pipelineId: string) {
    setError('');
    startTransition(async () => {
      try {
        await declinePipelineInvitation(pipelineId);
        router.refresh();
      } catch (actionError) {
        setError(actionError instanceof Error ? actionError.message : 'Could not decline the invitation.');
      }
    });
  }

  function respondToOffer(pipelineId: string, accept: boolean) {
    setError('');
    startTransition(async () => {
      try {
        if (accept) await candidateConfirmHire(pipelineId);
        else await declineCandidateOffer(pipelineId);
        router.refresh();
      } catch (actionError) {
        setError(actionError instanceof Error ? actionError.message : 'Could not update the offer.');
      }
    });
  }

  const activePipelines = pipelines.filter((pipeline) => !terminalStatuses.has(pipeline.status));
  const pastPipelines = pipelines.filter((pipeline) => terminalStatuses.has(pipeline.status));
  const orderedPipelines = [...activePipelines, ...pastPipelines];
  const filteredPipelines = orderedPipelines.filter((pipeline) =>
    statusFilter === 'all' ||
    (statusFilter === 'active'
      ? !terminalStatuses.has(pipeline.status)
      : terminalStatuses.has(pipeline.status))
  );
  const visiblePipelines = showAll ? filteredPipelines : filteredPipelines.slice(0, 3);
  const selectedPipeline = pipelines.find((pipeline) => pipeline.id === selectedPipelineId);

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900">Hiring Pipeline</h2>
          <p className="mt-1 text-xs text-slate-500">Invitations, assessments, interviews, and offers.</p>
        </div>
        <Send className="h-4 w-4 text-indigo-600" />
      </div>
      <div className="mt-3 flex flex-wrap gap-2" aria-label="Filter hiring pipelines">
        {(['all', 'active', 'history'] as const).map((filter) => (
          <button
            key={filter}
            type="button"
            aria-pressed={statusFilter === filter}
            onClick={() => {
              setStatusFilter(filter);
              setShowAll(false);
            }}
            className={`rounded-full px-3 py-1 text-[11px] font-semibold capitalize ${
              statusFilter === filter
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            {filter === 'all' ? 'All' : filter === 'active' ? 'Active' : 'History'}
          </button>
        ))}
      </div>
      {error && <p role="alert" className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</p>}
      {pipelines.length === 0 ? (
        <p className="mt-4 text-xs text-slate-500">New hiring invitations will appear here.</p>
      ) : filteredPipelines.length === 0 ? (
        <p className="mt-4 text-xs text-slate-500">No {statusFilter} pipeline items.</p>
      ) : (
        <>
          <div className="mt-3 divide-y divide-slate-100">
            {visiblePipelines.map((pipeline) => {
            const choosingInterviewSlot = pipeline.status === 'interview_slots_proposed';
            const canChooseSlot = pipeline.status === 'invited' || choosingInterviewSlot;
            const availableSlots = pipeline.proposedSlots.filter((slot) => !slot.isBooked);
            const assessmentResult = calculateAssessmentScore(
              pipeline.assessmentResult,
              pipeline.assessmentQuestions
            );
            const round = pipeline.currentRound ?? 1;
            const safeMeetingUrl = getSafeMeetingUrl(pipeline.interviewDetails.meetingUrl);
            const interviewCompletedAt =
              pipeline.interviewDetails.completedAt || pipeline.interviewCompletedAt;
            const earlierInterviewRounds = (pipeline.interviewHistory || []).filter(
              (completedRound) => completedRound.round < round
            );
            return (
              <div key={pipeline.id} className="py-2 first:pt-0">
                <button
                  type="button"
                  onClick={() => setSelectedPipelineId(pipeline.id)}
                  aria-label={`View ${pipeline.roleTitle} at ${pipeline.companyName}`}
                  className="flex w-full items-center justify-between gap-3 rounded-lg px-2 py-2 text-left hover:bg-slate-50"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-bold text-slate-900">
                      {pipeline.companyName} · {pipeline.roleTitle}
                    </span>
                    <span className="mt-0.5 block truncate text-[11px] text-slate-500">
                      {pipeline.selectedSlot
                        ? formatProfessionalDateTime(pipeline.selectedSlot.startAt)
                        : formatProfessionalDateTime(pipeline.updatedAt)}
                    </span>
                    {assessmentResult && (
                      <span className="mt-1 inline-flex rounded-full bg-violet-50 px-2 py-0.5 text-[10px] font-semibold text-violet-700">
                        Score: {assessmentResult.scoreEarned} / {assessmentResult.maxScore} pts
                        {' '}({assessmentResult.percentage}%)
                      </span>
                    )}
                  </span>
                  <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold ${statusStyles[pipeline.status] || 'bg-slate-100 text-slate-700'}`}>
                    {getPipelineStatusLabel(pipeline)}
                  </span>
                </button>
                {selectedPipelineId === pipeline.id && selectedPipeline && (
                  <div
                    className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/50 p-4"
                    role="presentation"
                    onClick={() => setSelectedPipelineId(null)}
                  >
                    <div
                      role="dialog"
                      aria-modal="true"
                      aria-labelledby={`pipeline-title-${pipeline.id}`}
                      className="mx-auto my-6 max-w-2xl"
                      onClick={(event) => event.stopPropagation()}
                    >
                      <div className="flex items-center justify-between rounded-t-2xl border border-slate-200 bg-white p-4">
                        <h3 id={`pipeline-title-${pipeline.id}`} className="text-sm font-bold text-slate-900">
                          {pipeline.companyName} · {pipeline.roleTitle}
                        </h3>
                        <button
                          type="button"
                          onClick={() => setSelectedPipelineId(null)}
                          aria-label="Close hiring pipeline details"
                          className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                      {error && (
                        <p role="alert" className="border-x border-rose-200 bg-rose-50 px-4 py-2 text-xs text-rose-700">
                          {error}
                        </p>
                      )}
              <article className="rounded-xl border border-slate-100 bg-slate-50/60 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">{pipeline.roleTitle}</h3>
                    <p className="mt-0.5 text-xs font-medium text-indigo-700">{pipeline.companyName}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      {pipeline.track === 'assessment_first' ? 'Assessment + Interview Track' : 'Direct Interview'}
                    </p>
                  </div>
                  <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${statusStyles[pipeline.status] || 'bg-slate-100 text-slate-700'}`}>
                    {getPipelineStatusLabel(pipeline)}
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className="text-xs text-slate-600">Recruiter: {pipeline.recruiterName}</span>
                  <PublicIdTag publicId={pipeline.recruiterPublicId} />
                </div>
                {pipeline.selectedSlot && (
                  <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-slate-600">
                    <Clock3 className="h-3.5 w-3.5" />
                    Selected: {formatProfessionalDateTime(pipeline.selectedSlot.startAt)}
                  </p>
                )}

                {assessmentResult && (
                  <section className="mt-3 rounded-xl border border-violet-200 bg-violet-50/70 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h4 className="text-sm font-bold text-violet-950">Assessment Result</h4>
                        <p className="mt-0.5 text-xs font-medium text-violet-800">
                          {pipeline.assessmentTitle || 'Assessment'}
                        </p>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${
                          assessmentResult.gradingStatus === 'graded'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {assessmentResult.gradingStatus === 'graded'
                          ? 'Graded'
                          : 'Submitted · Pending Review'}
                      </span>
                    </div>
                    <p className="mt-2 text-xs font-semibold text-violet-950">
                      Score: {assessmentResult.scoreEarned} / {assessmentResult.maxScore} pts
                      {' '}({assessmentResult.percentage}%)
                    </p>
                    <time
                      dateTime={assessmentResult.submittedAt}
                      className="mt-1 block text-[11px] text-violet-700"
                    >
                      Submitted {formatProfessionalDateTime(assessmentResult.submittedAt)}
                    </time>
                    {pipeline.assessmentQuestions.length > 0 && (
                      <details className="mt-3 rounded-lg border border-violet-100 bg-white/80 px-3 py-2">
                        <summary className="cursor-pointer text-xs font-semibold text-violet-900">
                          View Question Breakdown
                        </summary>
                        <ol className="mt-2 space-y-2">
                          {pipeline.assessmentQuestions.map((question) => {
                            const answer = assessmentResult.answers.find(
                              (item) => item.questionId === question.questionId
                            );
                            const response =
                              question.type === 'mcq'
                                ? typeof answer?.selectedOptionIndex === 'number'
                                  ? question.options?.[answer.selectedOptionIndex] ||
                                    'Selected option unavailable'
                                  : 'No answer'
                                : answer?.writtenAnswer || 'No written response.';
                            return (
                              <li
                                key={question.questionId}
                                className="rounded-lg bg-violet-50/70 p-3"
                              >
                                <p className="text-xs font-semibold text-slate-800">
                                  {question.prompt}
                                </p>
                                <p className="mt-1 whitespace-pre-wrap break-words text-xs text-slate-600">
                                  Answer: {response}
                                </p>
                                <p className="mt-1 text-[11px] font-medium text-violet-800">
                                  Awarded {answer?.pointsAwarded ?? 0} / {question.points} points
                                </p>
                              </li>
                            );
                          })}
                        </ol>
                      </details>
                    )}
                  </section>
                )}

                {canChooseSlot && (
                  <div className="mt-3 space-y-2">
                    <p className="text-xs font-semibold text-slate-700">
                      {choosingInterviewSlot ? 'Choose an interview time' : 'Choose a proposed time'}
                    </p>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {availableSlots.map((slot) => (
                        <label
                          key={slot.slotId}
                          className={`flex cursor-pointer items-center gap-2 rounded-lg border bg-white px-3 py-2 text-xs ${
                            selectedSlots[pipeline.id] === slot.slotId
                              ? 'border-indigo-500 ring-1 ring-indigo-200'
                              : 'border-slate-200'
                          }`}
                        >
                          <input
                            type="radio"
                            name={`slot-${pipeline.id}`}
                            value={slot.slotId}
                            checked={selectedSlots[pipeline.id] === slot.slotId}
                            onChange={() => setSelectedSlots((current) => ({
                              ...current,
                              [pipeline.id]: slot.slotId,
                            }))}
                            className="accent-indigo-600"
                          />
                          <span className="font-medium text-slate-700">
                            {formatProfessionalDateTime(slot.startAt)}
                          </span>
                        </label>
                      ))}
                    </div>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        disabled={pending || !selectedSlots[pipeline.id]}
                        onClick={() => confirmSlot(pipeline.id)}
                        className="rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                      >
                        Confirm Slot &amp; Accept
                      </button>
                      {pipeline.status === 'invited' && (
                        <button
                          type="button"
                          disabled={pending}
                          onClick={() => declineInvitation(pipeline.id)}
                          className="rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                        >
                          Decline Invitation
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {pipeline.status === 'slot_selected' && pipeline.track === 'assessment_first' && (
                  <div className="mt-3 rounded-lg border border-violet-100 bg-violet-50/60 p-3">
                    <p className="text-xs font-semibold text-violet-900">
                      {pipeline.assessmentTitle || 'Timed assessment'}
                      {pipeline.assessmentDurationMinutes
                        ? ` · ${pipeline.assessmentDurationMinutes} minutes`
                        : ''}
                    </p>
                    <Link
                      href={`/candidate/assessments/${pipeline.id}`}
                      className="mt-2 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                    >
                      Start Timed Assessment
                    </Link>
                  </div>
                )}
                {pipeline.status === 'assessment_in_progress' && (
                  <Link
                    href={`/candidate/assessments/${pipeline.id}`}
                    className="mt-3 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                  >
                    Resume Timed Assessment
                  </Link>
                )}
                {pipeline.status === 'assessment_completed' && (
                  <p className="mt-3 rounded-lg bg-violet-50 px-3 py-2 text-xs text-violet-800">
                    Awaiting recruiter interview decision.
                  </p>
                )}

                {pipeline.status === 'interview_scheduled' && pipeline.selectedSlot && (
                  <div className="mt-3 rounded-xl border border-indigo-200 bg-indigo-50/60 p-4">
                    <h4 className="text-sm font-bold text-slate-900">
                      Round {round} interview scheduled
                    </h4>
                    <p className="mt-1 text-xs font-semibold text-indigo-800">
                      {formatInterviewDateTime(pipeline.selectedSlot.startAt)}
                    </p>
                    {pipeline.interviewDetails.sharedAt ? (
                      <>
                        {pipeline.interviewDetails.locationOrPlatform && (
                          <span className="mt-2 inline-flex items-center rounded-full bg-white px-2.5 py-1 text-[10px] font-semibold text-indigo-700 ring-1 ring-indigo-100">
                            {pipeline.interviewDetails.locationOrPlatform}
                          </span>
                        )}
                        {pipeline.interviewDetails.formalMessage && (
                          <p className="mt-3 whitespace-pre-wrap text-xs leading-relaxed text-slate-700">
                            {pipeline.interviewDetails.formalMessage}
                          </p>
                        )}
                        {pipeline.interviewDetails.locationOrPlatform.toLowerCase().startsWith('onsite') && (
                          <p className="mt-3 flex items-start gap-1.5 text-xs text-slate-700">
                            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-600" />
                            {pipeline.interviewDetails.locationOrPlatform}
                          </p>
                        )}
                        <div className="mt-3 flex flex-wrap gap-2">
                          {safeMeetingUrl && (
                            <a
                              href={safeMeetingUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                            >
                              Join Round {round} Interview
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => downloadInterviewCalendar(pipeline)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-white px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50"
                          >
                            <CalendarDays className="h-3.5 w-3.5" />
                            Add to Calendar (.ics)
                          </button>
                        </div>
                      </>
                    ) : (
                      <p className="mt-3 rounded-lg bg-white px-3 py-2 text-xs font-medium text-slate-600">
                        Awaiting meeting link from recruiter
                      </p>
                    )}
                    <InterviewHistorySummary rounds={earlierInterviewRounds} />
                  </div>
                )}

                {pipeline.status === 'interview_completed' && (
                  <div className="mt-3 rounded-xl border border-indigo-200 bg-indigo-50/70 p-4">
                    <h4 className="text-sm font-bold text-indigo-900">
                      Round {round} completed
                    </h4>
                    <p className="mt-1 text-xs leading-relaxed text-indigo-800">
                      Round {round} interview completed, waiting for interviewer decision.
                    </p>
                    {interviewCompletedAt && (
                      <p className="mt-2 text-[11px] font-medium text-indigo-700">
                        Completed {formatProfessionalDateTime(interviewCompletedAt)}
                      </p>
                    )}
                    <InterviewHistorySummary rounds={earlierInterviewRounds} />
                  </div>
                )}

                {pipeline.status === 'offer_sent' && (
                  <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                    <p className="text-sm font-bold text-emerald-900">Congratulations! You received an offer.</p>
                    <p className="mt-1 text-xs text-emerald-800">Confirm your decision below.</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() => respondToOffer(pipeline.id, true)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                      >
                        {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                        Accept &amp; Confirm Hire
                      </button>
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() => respondToOffer(pipeline.id, false)}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                      >
                        Decline Offer
                      </button>
                    </div>
                  </div>
                )}

                {pipeline.status === 'hired' && (
                  <p className="mt-3 rounded-lg bg-emerald-100 px-3 py-2 text-xs font-semibold text-emerald-800">
                    Hired · confirmed by both sides
                  </p>
                )}
                {pipeline.outcomeReason && ['rejected', 'no_show', 'hired'].includes(pipeline.status) && (
                  <p className="mt-2 text-xs text-slate-600">{pipeline.outcomeReason}</p>
                )}
              </article>
                    </div>
                  </div>
                )}
              </div>
            );
            })}
          </div>
        {filteredPipelines.length > 3 && (
          <button
            type="button"
            onClick={() => setShowAll((current) => !current)}
            aria-expanded={showAll}
            className="mt-2 text-xs font-semibold text-indigo-600 hover:underline"
          >
            {showAll ? 'Show less' : `View all ${filteredPipelines.length}`}
          </button>
        )}
        </>
      )}
    </section>
  );
}
