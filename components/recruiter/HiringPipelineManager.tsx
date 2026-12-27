'use client';

import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useEffect, useMemo, useState, useTransition } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  Loader2,
  UserRoundCheck,
  X,
} from 'lucide-react';
import {
  markPipelineNoShow,
  markPipelineInterviewConducted,
  rejectPipelineCandidate,
  recruiterConfirmHire,
  startPipelineInterview,
  withdrawPipelineInvitation,
} from '@/actions/pipelineActions';
import { updateAssessmentManualScore } from '@/actions/assessmentActions';
import type {
  AssessmentBuilderItem,
  AssessmentResultItem,
  HiringPipelineItem,
} from '@/types';
import PublicIdTag from '@/components/ui/PublicIdTag';
import InviteCandidateModal from '@/components/recruiter/InviteCandidateModal';
import AssignPipelineAssessmentModal from '@/components/recruiter/AssignPipelineAssessmentModal';
import { ACTIVE_PIPELINE_STATUSES, RECRUITER_ACTIONABLE_PIPELINE_STATUSES } from '@/lib/pipelineStatus';
import { formatProfessionalDateTime } from '@/lib/formatDateTime';
import { calculateAssessmentScore } from '@/lib/assessmentScoring';
import InterviewDetailsEditor from '@/components/recruiter/InterviewDetailsEditor';
import ScheduleInterviewModal from '@/components/recruiter/ScheduleInterviewModal';
import { downloadInterviewCalendar } from '@/lib/downloadInterviewCalendar';

const statusLabel: Record<string, string> = {
  invited: 'Invited',
  slot_selected: 'Slot selected',
  assessment_in_progress: 'Assessment in progress',
  assessment_completed: 'Assessment completed',
  interview_slots_proposed: 'Interview times proposed',
  interview_scheduled: 'Interview scheduled',
  interview_completed: 'Interview Completed',
  offer_sent: 'Offer sent',
  hired: 'Hired',
  rejected: 'Rejected',
  no_show: 'No-show',
};

const finalStatuses = new Set(['hired', 'rejected', 'no_show']);
const pipelineStatusStyles: Record<string, string> = {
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

type PipelineFilter = 'needs_action' | 'all_active' | 'history';
type ScoreSaveFeedback = { kind: 'success' | 'error'; message: string };

function safeHttpUrl(value: string): string {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : '';
  } catch {
    return '';
  }
}

export default function HiringPipelineManager({
  pipelines,
  assessments,
}: {
  pipelines: HiringPipelineItem[];
  assessments: AssessmentBuilderItem[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [notice, setNotice] = useState('');
  const [scoreDrafts, setScoreDrafts] = useState<Record<string, number>>({});
  const [scoreSaveFeedback, setScoreSaveFeedback] = useState<
    Record<string, ScoreSaveFeedback>
  >({});
  const [assessmentResultsByPipeline, setAssessmentResultsByPipeline] = useState<
    Record<string, AssessmentResultItem>
  >({});
  const [clientNow, setClientNow] = useState<number | null>(null);
  const [statusFilter, setStatusFilter] = useState<PipelineFilter>('needs_action');
  const [selectedPipelineId, setSelectedPipelineId] = useState<string | null>(null);
  const [isBreakdownOpen, setIsBreakdownOpen] = useState(false);
  const activeCandidateIds = useMemo(
    () =>
      new Set(
        pipelines
          .filter((pipeline) => ACTIVE_PIPELINE_STATUSES.includes(pipeline.status))
          .map((pipeline) => pipeline.candidateUserId)
      ),
    [pipelines]
  );
  const filteredPipelines = pipelines.filter((pipeline) =>
    statusFilter === 'needs_action'
      ? RECRUITER_ACTIONABLE_PIPELINE_STATUSES.includes(pipeline.status)
      : statusFilter === 'all_active'
        ? !finalStatuses.has(pipeline.status)
        : finalStatuses.has(pipeline.status)
  );
  const selectedPipeline = pipelines.find((pipeline) => pipeline.id === selectedPipelineId);

  function openPipelineDetails(pipelineId: string) {
    setIsBreakdownOpen(false);
    setSelectedPipelineId(pipelineId);
  }

  function closePipelineDetails() {
    setIsBreakdownOpen(false);
    setSelectedPipelineId(null);
  }

  useEffect(() => {
    const update = () => setClientNow(Date.now());
    update();
    const timer = window.setInterval(update, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  function runAction(action: () => Promise<void>) {
    setNotice('');
    startTransition(async () => {
      try {
        await action();
        setNotice('Hiring pipeline updated.');
        router.refresh();
      } catch (error) {
        setNotice(error instanceof Error ? error.message : 'The pipeline could not be updated.');
      }
    });
  }

  function saveAssessmentScore(
    pipeline: HiringPipelineItem,
    questionId: string,
    pointsAwarded: number,
    feedbackKey: string
  ) {
    setNotice('');
    setScoreSaveFeedback((current) => {
      const next = { ...current };
      delete next[feedbackKey];
      return next;
    });
    startTransition(async () => {
      try {
        const result = await updateAssessmentManualScore(
          pipeline.id,
          questionId,
          pointsAwarded
        );
        setAssessmentResultsByPipeline((current) => ({
          ...current,
          [pipeline.id]: result,
        }));
        const savedPoints = result.answers.find(
          (answer) => answer.questionId === questionId
        )?.pointsAwarded;
        if (typeof savedPoints === 'number') {
          setScoreDrafts((current) => ({
            ...current,
            [feedbackKey]: savedPoints,
          }));
        }
        const summary = calculateAssessmentScore(result, pipeline.assessmentQuestions);
        setScoreSaveFeedback((current) => ({
          ...current,
          [feedbackKey]: {
            kind: 'success',
            message: summary
              ? `Score saved (${summary.scoreEarned}/${summary.maxScore} · ${summary.percentage}%).`
              : 'Score saved.',
          },
        }));
        router.refresh();
      } catch (error) {
        setScoreSaveFeedback((current) => ({
          ...current,
          [feedbackKey]: {
            kind: 'error',
            message:
              error instanceof Error
                ? error.message
                : 'Could not save the assessment score.',
          },
        }));
      }
    });
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-slate-900">Hiring Pipelines</h2>
          <p className="mt-1 text-xs text-slate-500">Manage invitations, assessment reviews, and hiring outcomes.</p>
        </div>
        <Link href="/recruiter/assessments" className="rounded-lg border border-indigo-200 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50">
          Assessment Builder
        </Link>
      </div>
      <div className="mt-3 flex flex-wrap gap-2" aria-label="Filter hiring pipelines">
        {(['needs_action', 'all_active', 'history'] as const).map((filter) => (
          <button
            key={filter}
            type="button"
            aria-pressed={statusFilter === filter}
            onClick={() => {
              setStatusFilter(filter);
            }}
            className={`rounded-full px-3 py-1 text-[11px] font-semibold ${
              statusFilter === filter
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            {filter === 'needs_action'
              ? 'Needs Action'
              : filter === 'all_active'
                ? 'All Active'
                : 'History'}
          </button>
        ))}
      </div>
      {notice && <p role="status" className="mt-3 rounded-lg bg-indigo-50 px-3 py-2 text-xs text-indigo-800">{notice}</p>}
      {pipelines.length === 0 ? (
        <p className="mt-4 text-xs text-slate-500">Candidate hiring pipelines will appear here after an invitation.</p>
      ) : filteredPipelines.length === 0 ? (
        <p className="mt-4 text-xs text-slate-500">
          No pipeline items match this filter.
        </p>
      ) : (
        <>
          <div className="mt-3 divide-y divide-slate-100">
            {filteredPipelines.map((pipeline) => {
            const isFinal = finalStatuses.has(pipeline.status);
            const safeMeetingUrl = safeHttpUrl(pipeline.interviewDetails.meetingUrl);
            const assessmentResult = calculateAssessmentScore(
              assessmentResultsByPipeline[pipeline.id] ?? pipeline.assessmentResult,
              pipeline.assessmentQuestions
            );
            const currentRound = pipeline.currentRound || 1;
            const pipelineLabel =
              pipeline.status === 'interview_scheduled' && currentRound > 1
                ? `Round ${currentRound} Scheduled`
                : pipeline.status === 'interview_completed'
                  ? `Round ${currentRound} Completed`
                  : statusLabel[pipeline.status] || pipeline.status;
            const interviewCompletedAt =
              pipeline.interviewDetails.completedAt || pipeline.interviewCompletedAt;
            return (
              <div key={pipeline.id} className="py-2 first:pt-0">
                <button
                  type="button"
                  onClick={() => openPipelineDetails(pipeline.id)}
                  aria-label={`View ${pipeline.candidateName} pipeline for ${pipeline.roleTitle}`}
                  className="flex w-full items-center justify-between gap-3 rounded-lg px-2 py-2 text-left hover:bg-slate-50"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-bold text-slate-900">
                      {pipeline.candidateName} · {pipeline.roleTitle}
                    </span>
                    <span className="mt-0.5 block truncate text-[11px] text-slate-500">
                      {pipeline.companyName} · {pipeline.selectedSlot
                        ? formatProfessionalDateTime(pipeline.selectedSlot.startAt)
                        : formatProfessionalDateTime(pipeline.updatedAt)}
                    </span>
                  </span>
                  <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold ${pipelineStatusStyles[pipeline.status] || 'bg-slate-100 text-slate-700'}`}>
                    {pipelineLabel}
                  </span>
                </button>
                {selectedPipelineId === pipeline.id && selectedPipeline && (
                  <div
                    className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/50 p-4"
                    role="presentation"
                    onClick={closePipelineDetails}
                  >
                    <div
                      role="dialog"
                      aria-modal="true"
                      aria-labelledby={`recruiter-pipeline-title-${pipeline.id}`}
                      className="mx-auto my-6 max-w-2xl"
                      onClick={(event) => event.stopPropagation()}
                    >
                      <div className="flex items-center justify-between rounded-t-2xl border border-slate-200 bg-white p-4">
                        <h3 id={`recruiter-pipeline-title-${pipeline.id}`} className="text-sm font-bold text-slate-900">
                          {pipeline.candidateName} · {pipeline.roleTitle}
                        </h3>
                        <button
                          type="button"
                          onClick={closePipelineDetails}
                          aria-label="Close hiring pipeline details"
                          className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                      {notice && (
                        <p role="status" className="border-x border-indigo-200 bg-indigo-50 px-4 py-2 text-xs text-indigo-800">
                          {notice}
                        </p>
                      )}
              <article className="rounded-b-2xl border border-t-0 border-slate-200 bg-white p-4 shadow-xs">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">{pipeline.roleTitle}</h3>
                    <p className="mt-1 text-xs text-slate-600">{pipeline.candidateName}</p>
                    <PublicIdTag publicId={pipeline.candidatePublicId} />
                  </div>
                  <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-[10px] font-semibold text-indigo-700">
                    {pipelineLabel}
                  </span>
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  {pipeline.companyName} · {pipeline.track === 'assessment_first' ? 'Assessment first' : 'Direct interview'}
                  {pipeline.assessmentTitle ? ` · ${pipeline.assessmentTitle}` : ''}
                </p>
                {pipeline.selectedSlot && (
                  <div
                    className={`mt-3 rounded-lg border p-3 ${
                      pipeline.status === 'slot_selected'
                        ? 'border-sky-200 bg-sky-50'
                        : 'border-indigo-100 bg-indigo-50/60'
                    }`}
                  >
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-sky-800">
                      {pipeline.status === 'slot_selected' ? 'Candidate-selected slot' : 'Scheduled slot'}
                    </p>
                    <p className="mt-1 text-xs font-bold text-slate-800">
                      {formatProfessionalDateTime(pipeline.selectedSlot.startAt)}
                      {' – '}
                      {formatProfessionalDateTime(pipeline.selectedSlot.endAt)}
                    </p>
                    {pipeline.status === 'interview_scheduled' && (
                      <button
                        type="button"
                        onClick={() => downloadInterviewCalendar(pipeline)}
                        className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-50"
                      >
                        <CalendarDays className="h-3.5 w-3.5" />
                        Add to Calendar (.ics)
                      </button>
                    )}
                  </div>
                )}
                {pipeline.status === 'invited' && (
                  <div className="mt-3 rounded-lg border border-amber-100 bg-amber-50/70 p-3">
                    <p className="text-xs font-semibold text-amber-900">Awaiting candidate slot selection</p>
                    <ul className="mt-2 space-y-1">
                      {pipeline.proposedSlots.map((slot) => (
                        <li key={slot.slotId} className="text-[11px] text-amber-800">
                          {formatProfessionalDateTime(slot.startAt)} – {formatProfessionalDateTime(slot.endAt)}
                        </li>
                      ))}
                    </ul>
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => runAction(() => withdrawPipelineInvitation(pipeline.id))}
                      className="mt-2 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-[11px] font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-50"
                    >
                      Withdraw Invite
                    </button>
                  </div>
                )}
                {pipeline.status === 'slot_selected' && pipeline.track === 'assessment_first' && (
                  <div className="mt-3 rounded-lg border border-violet-100 bg-violet-50/70 p-3">
                    <p className="text-xs font-semibold text-violet-900">
                      Assigned assessment: {pipeline.assessmentTitle || 'Timed assessment'}
                      {pipeline.assessmentDurationMinutes
                        ? ` · ${pipeline.assessmentDurationMinutes} minutes`
                        : ''}
                    </p>
                    <p className="mt-1 text-[11px] text-violet-800">
                      The candidate has not started the assessment yet.
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <AssignPipelineAssessmentModal
                        pipeline={pipeline}
                        assessments={assessments}
                      />
                      <ScheduleInterviewModal pipeline={pipeline} />
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() => runAction(() => rejectPipelineCandidate(pipeline.id))}
                        className="rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                      >
                        Reject Candidate
                      </button>
                    </div>
                  </div>
                )}
                {pipeline.status === 'assessment_in_progress' && (
                  <div className="mt-3 rounded-lg border border-violet-100 bg-violet-50/70 p-3">
                    <p className="text-xs font-semibold text-violet-900">
                      Assessment in progress
                    </p>
                    <p className="mt-1 text-[11px] text-violet-800">
                      The candidate is currently completing the assigned assessment.
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <ScheduleInterviewModal pipeline={pipeline} />
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() => runAction(() => rejectPipelineCandidate(pipeline.id))}
                        className="rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                      >
                        Reject Candidate
                      </button>
                    </div>
                  </div>
                )}
                {assessmentResult && (
                  <div className="mt-3 space-y-3 rounded-lg border border-violet-100 bg-violet-50/70 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-violet-950">
                          {pipeline.assessmentTitle || 'Assessment Result'}
                        </p>
                        <p className="mt-1 text-xs font-semibold text-violet-900">
                          Result: {assessmentResult.scoreEarned}/{assessmentResult.maxScore}
                          {' '}({assessmentResult.percentage}%) · {assessmentResult.passed ? 'Passed' : 'Failed'}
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
                          : 'Pending Manual Review'}
                      </span>
                    </div>
                    {pipeline.assessmentQuestions.length > 0 && (
                      <>
                        <button
                          type="button"
                          aria-expanded={isBreakdownOpen}
                          aria-controls={`assessment-breakdown-${pipeline.id}`}
                          onClick={() => setIsBreakdownOpen((open) => !open)}
                          className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-semibold text-violet-800 transition-colors hover:bg-violet-100 hover:text-violet-950"
                        >
                          <ChevronDown
                            className={`h-3.5 w-3.5 transition-transform ${
                              isBreakdownOpen ? '' : '-rotate-90'
                            }`}
                          />
                          {isBreakdownOpen
                            ? 'Hide Question Breakdown'
                            : 'View Question Breakdown'}
                        </button>
                        {isBreakdownOpen && (
                          <div
                            id={`assessment-breakdown-${pipeline.id}`}
                            className="space-y-3"
                          >
                            {pipeline.assessmentQuestions.map((question) => {
                              const answer = assessmentResult.answers.find(
                                (item) => item.questionId === question.questionId
                              );
                              const key = `${pipeline.id}:${question.questionId}`;
                              const value =
                                scoreDrafts[key] ?? answer?.pointsAwarded ?? 0;
                              const response =
                                question.type === 'mcq'
                                  ? answer?.selectedOptionIndex === undefined
                                    ? 'No answer'
                                    : question.options?.[answer.selectedOptionIndex] ||
                                      'Selected option unavailable'
                                  : answer?.writtenAnswer || 'No written response.';
                              return (
                                <div
                                  key={question.questionId}
                                  className="rounded-lg bg-white p-3"
                                >
                                  <p className="text-xs font-semibold text-slate-800">
                                    {question.prompt}
                                  </p>
                                  <p className="mt-1 whitespace-pre-wrap text-xs text-slate-600">
                                    Answer: {response}
                                  </p>
                                  <p className="mt-1 text-[11px] font-medium text-violet-700">
                                    Awarded {answer?.pointsAwarded ?? 0} / {question.points} points
                                  </p>
                                  {question.type === 'short_answer' && answer && (
                                    <div className="mt-2 flex items-center gap-2">
                                      <label
                                        htmlFor={key}
                                        className="text-[11px] text-slate-500"
                                      >
                                        Manual score / {question.points}
                                      </label>
                                      <input
                                        id={key}
                                        type="number"
                                        min={0}
                                        max={question.points}
                                        disabled={isFinal}
                                        value={value}
                                        onChange={(event) =>
                                          setScoreDrafts((current) => ({
                                            ...current,
                                            [key]: Number(event.target.value),
                                          }))
                                        }
                                        className="w-20 rounded border border-slate-300 px-2 py-1 text-xs"
                                      />
                                      <button
                                        type="button"
                                        disabled={isFinal}
                                        onClick={() =>
                                          saveAssessmentScore(
                                            pipeline,
                                            question.questionId,
                                            value,
                                            key
                                          )
                                        }
                                        className="rounded bg-white px-2.5 py-1.5 text-[11px] font-semibold text-violet-700 ring-1 ring-violet-200 disabled:opacity-50"
                                      >
                                        Save score
                                      </button>
                                    </div>
                                  )}
                                  {scoreSaveFeedback[key] && (
                                    <p
                                      role={
                                        scoreSaveFeedback[key].kind === 'error'
                                          ? 'alert'
                                          : 'status'
                                      }
                                      className={`mt-2 text-[11px] font-medium ${
                                        scoreSaveFeedback[key].kind === 'error'
                                          ? 'text-rose-700'
                                          : 'text-emerald-700'
                                      }`}
                                    >
                                      {scoreSaveFeedback[key].message}
                                    </p>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}
                {pipeline.status === 'assessment_completed' && (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <ScheduleInterviewModal pipeline={pipeline} />
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => runAction(() => rejectPipelineCandidate(pipeline.id))}
                      className="rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                    >
                      Reject Candidate
                    </button>
                  </div>
                )}
                {(pipeline.status === 'interview_scheduled' ||
                  pipeline.status === 'interview_completed') &&
                  pipeline.selectedSlot && (
                  <>
                    <div className="mt-3 rounded-lg border border-sky-100 bg-sky-50/60 p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-semibold text-slate-800">
                          {pipeline.status === 'interview_completed'
                            ? `Round ${currentRound} Completed`
                            : `Round ${currentRound} Scheduled`}
                        </p>
                        {pipeline.status === 'interview_completed' && (
                          <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-[10px] font-semibold text-indigo-700">
                            Round {currentRound} Completed
                            {interviewCompletedAt
                              ? ` · ${formatProfessionalDateTime(interviewCompletedAt)}`
                              : ''}
                          </span>
                        )}
                        {pipeline.interviewDetails.locationOrPlatform && (
                          <span className="rounded-full bg-white px-2.5 py-1 text-[10px] font-semibold text-sky-800 ring-1 ring-sky-100">
                            {pipeline.interviewDetails.locationOrPlatform}
                          </span>
                        )}
                      </div>
                      {pipeline.interviewDetails.formalMessage && (
                        <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-slate-700">
                          {pipeline.interviewDetails.formalMessage}
                        </p>
                      )}
                      {safeMeetingUrl && (
                        <a
                          href={safeMeetingUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                        >
                          Join Round {currentRound} Interview
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}
                    </div>
                    {pipeline.status === 'interview_scheduled' ? (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {!pipeline.interviewStartedAt && clientNow !== null &&
                        new Date(pipeline.selectedSlot.startAt).getTime() <= clientNow &&
                        new Date(pipeline.selectedSlot.endAt).getTime() >= clientNow && (
                          <button type="button" disabled={pending} onClick={() => runAction(() => startPipelineInterview(pipeline.id))} className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">
                            <UserRoundCheck className="h-3.5 w-3.5" /> Start interview
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={pending}
                          onClick={() => runAction(() => markPipelineInterviewConducted(pipeline.id))}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Interview Done
                        </button>
                        <button
                          type="button"
                          disabled={pending}
                          onClick={() => runAction(() => recruiterConfirmHire(pipeline.id))}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                          Send Offer
                        </button>
                        <button
                          type="button"
                          disabled={pending}
                          onClick={() => runAction(() => markPipelineNoShow(pipeline.id))}
                          className="rounded-lg border border-amber-200 bg-white px-3 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-50 disabled:opacity-50"
                        >
                          Mark No-Show
                        </button>
                        <button
                          type="button"
                          disabled={pending}
                          onClick={() => runAction(() => rejectPipelineCandidate(pipeline.id))}
                          className="rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                        >
                          Reject Candidate
                        </button>
                      </div>
                    ) : (
                      <div className="mt-3 flex flex-wrap gap-2">
                        <ScheduleInterviewModal pipeline={pipeline} />
                        <button
                          type="button"
                          disabled={pending}
                          onClick={() => runAction(() => recruiterConfirmHire(pipeline.id))}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
                        >
                          {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                          Send Offer
                        </button>
                        <button
                          type="button"
                          disabled={pending}
                          onClick={() => runAction(() => rejectPipelineCandidate(pipeline.id))}
                          className="rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                        >
                          Reject Candidate
                        </button>
                      </div>
                    )}
                    {pipeline.status === 'interview_scheduled' && (
                      <InterviewDetailsEditor pipeline={pipeline} />
                    )}
                  </>
                )}
                {pipeline.status === 'interview_slots_proposed' && (
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => runAction(() => rejectPipelineCandidate(pipeline.id))}
                    className="mt-3 rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                  >
                    Reject Candidate
                  </button>
                )}
                {['offer_sent', 'hired'].includes(pipeline.status) && (
                  <div className="mt-3 rounded-lg border border-emerald-100 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
                    <p className="font-semibold">
                      Recruiter Confirmed:{' '}
                      {pipeline.recruiterConfirmedAt
                        ? formatProfessionalDateTime(pipeline.recruiterConfirmedAt)
                        : 'Pending'}
                    </p>
                    <p className="mt-1 font-semibold">
                      Candidate Accepted:{' '}
                      {pipeline.candidateConfirmedAt
                        ? formatProfessionalDateTime(pipeline.candidateConfirmedAt)
                        : 'Pending'}
                    </p>
                    {pipeline.status === 'hired' && (
                      <p className="mt-2 font-bold">Hired · confirmed by both sides</p>
                    )}
                  </div>
                )}
                {isFinal && (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    {pipeline.outcomeReason && (
                      <p className="text-xs text-slate-600">{pipeline.outcomeReason}</p>
                    )}
                    {['rejected', 'no_show'].includes(pipeline.status) &&
                      !activeCandidateIds.has(pipeline.candidateUserId) && (
                        <InviteCandidateModal
                          candidate={{
                            userId: pipeline.candidateUserId,
                            fullName: pipeline.candidateName,
                            publicId: pipeline.candidatePublicId,
                            isVerifiedByAdmin: pipeline.candidateIsVerifiedByAdmin,
                          }}
                          assessments={assessments}
                          initialRoleTitle={pipeline.roleTitle}
                          reinvite
                        />
                      )}
                  </div>
                )}
              </article>
                    </div>
                  </div>
                )}
              </div>
            );
            })}
          </div>
        </>
      )}
    </section>
  );
}
