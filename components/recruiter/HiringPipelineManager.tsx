'use client';

import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useEffect, useMemo, useState, useTransition } from 'react';
import { CheckCircle2, Loader2, UserRoundCheck } from 'lucide-react';
import {
  markPipelineNoShow,
  markPipelineInterviewConducted,
  rejectPipelineCandidate,
  recruiterConfirmHire,
  startPipelineInterview,
  withdrawPipelineInvitation,
} from '@/actions/pipelineActions';
import { updateAssessmentManualScore } from '@/actions/assessmentActions';
import type { AssessmentBuilderItem, HiringPipelineItem } from '@/types';
import PublicIdTag from '@/components/ui/PublicIdTag';
import InviteCandidateModal from '@/components/recruiter/InviteCandidateModal';
import { ACTIVE_PIPELINE_STATUSES } from '@/lib/pipelineStatus';
import { formatProfessionalDateTime } from '@/lib/formatDateTime';
import InterviewDetailsEditor from '@/components/recruiter/InterviewDetailsEditor';
import AdvanceInterviewModal from '@/components/recruiter/AdvanceInterviewModal';

const statusLabel: Record<string, string> = {
  invited: 'Invited',
  slot_selected: 'Slot selected',
  assessment_in_progress: 'Assessment in progress',
  assessment_completed: 'Assessment completed',
  interview_slots_proposed: 'Interview times proposed',
  interview_scheduled: 'Interview scheduled',
  offer_sent: 'Offer sent',
  hired: 'Hired',
  rejected: 'Rejected',
  no_show: 'No-show',
};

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
  const [clientNow, setClientNow] = useState<number | null>(null);
  const activeCandidateIds = useMemo(
    () =>
      new Set(
        pipelines
          .filter((pipeline) => ACTIVE_PIPELINE_STATUSES.includes(pipeline.status))
          .map((pipeline) => pipeline.candidateUserId)
      ),
    [pipelines]
  );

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
      {notice && <p role="status" className="mt-3 rounded-lg bg-indigo-50 px-3 py-2 text-xs text-indigo-800">{notice}</p>}
      {pipelines.length === 0 ? (
        <p className="mt-4 text-xs text-slate-500">Candidate hiring pipelines will appear here after an invitation.</p>
      ) : (
        <div className="mt-4 space-y-3">
          {pipelines.map((pipeline) => {
            const isFinal = ['hired', 'rejected', 'no_show'].includes(pipeline.status);
            return (
              <article key={pipeline.id} className="rounded-xl border border-slate-100 bg-slate-50/60 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">{pipeline.roleTitle}</h3>
                    <p className="mt-1 text-xs text-slate-600">{pipeline.candidateName}</p>
                    <PublicIdTag publicId={pipeline.candidatePublicId} />
                  </div>
                  <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-[10px] font-semibold text-indigo-700">
                    {statusLabel[pipeline.status] || pipeline.status}
                  </span>
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  {pipeline.companyName} · {pipeline.track === 'assessment_first' ? 'Assessment first' : 'Direct interview'}
                  {pipeline.assessmentTitle ? ` · ${pipeline.assessmentTitle}` : ''}
                </p>
                {pipeline.selectedSlot && (
                  <p className="mt-2 text-xs text-slate-600">
                    Selected: {formatProfessionalDateTime(pipeline.selectedSlot.startAt)}
                  </p>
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
                  <p className="mt-3 rounded-lg bg-violet-50 px-3 py-2 text-xs font-medium text-violet-800">
                    Awaiting candidate assessment
                    {pipeline.assessmentDurationMinutes
                      ? ` · ${pipeline.assessmentDurationMinutes} minutes`
                      : ''}
                  </p>
                )}
                {pipeline.assessmentResult && (
                  <div className="mt-3 space-y-3 rounded-lg border border-violet-100 bg-violet-50/70 p-3">
                    <p className="text-xs font-semibold text-violet-900">
                      Result: {pipeline.assessmentResult.scoreEarned}/{pipeline.assessmentResult.maxScore}
                      {' '}({pipeline.assessmentResult.percentage}%) · {pipeline.assessmentResult.passed ? 'Passed' : 'Not passed'}
                    </p>
                    {pipeline.assessmentQuestions.map((question) => {
                      const answer = pipeline.assessmentResult?.answers.find((item) => item.questionId === question.questionId);
                      const key = `${pipeline.id}:${question.questionId}`;
                      const value = scoreDrafts[key] ?? answer?.pointsAwarded ?? 0;
                      const response = question.type === 'mcq'
                        ? answer?.selectedOptionIndex === undefined
                          ? 'No answer'
                          : question.options?.[answer.selectedOptionIndex] || 'Selected option unavailable'
                        : answer?.writtenAnswer || 'No written response.';
                      return (
                        <div key={question.questionId} className="rounded-lg bg-white p-3">
                          <p className="text-xs font-semibold text-slate-800">{question.prompt}</p>
                          <p className="mt-1 whitespace-pre-wrap text-xs text-slate-600">Answer: {response}</p>
                          <p className="mt-1 text-[11px] font-medium text-violet-700">
                            Awarded {answer?.pointsAwarded ?? 0} / {question.points} points
                          </p>
                          {question.type === 'short_answer' && answer && (
                            <div className="mt-2 flex items-center gap-2">
                              <label htmlFor={key} className="text-[11px] text-slate-500">Manual score / {question.points}</label>
                              <input
                                id={key}
                                type="number"
                                min={0}
                                max={question.points}
                                value={value}
                                onChange={(event) => setScoreDrafts((current) => ({ ...current, [key]: Number(event.target.value) }))}
                                className="w-20 rounded border border-slate-300 px-2 py-1 text-xs"
                              />
                              <button
                                type="button"
                                disabled={pending}
                                onClick={() => runAction(async () => {
                                  await updateAssessmentManualScore(pipeline.id, question.questionId, value);
                                })}
                                className="rounded bg-white px-2.5 py-1.5 text-[11px] font-semibold text-violet-700 ring-1 ring-violet-200 disabled:opacity-50"
                              >
                                Save score
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
                {pipeline.status === 'assessment_completed' && pipeline.track === 'assessment_first' && (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <AdvanceInterviewModal pipeline={pipeline} />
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
                {pipeline.status === 'interview_scheduled' && pipeline.selectedSlot && (
                  <>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {!pipeline.interviewStartedAt && clientNow !== null &&
                        new Date(pipeline.selectedSlot.startAt).getTime() <= clientNow &&
                        new Date(pipeline.selectedSlot.endAt).getTime() >= clientNow && (
                        <button type="button" disabled={pending} onClick={() => runAction(() => startPipelineInterview(pipeline.id))} className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">
                          <UserRoundCheck className="h-3.5 w-3.5" /> Start interview
                        </button>
                      )}
                      {pipeline.interviewStartedAt && !pipeline.interviewCompletedAt && (
                        <button type="button" disabled={pending} onClick={() => runAction(() => markPipelineInterviewConducted(pipeline.id))} className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">
                          <UserRoundCheck className="h-3.5 w-3.5" /> Mark interview completed
                        </button>
                      )}
                      {pipeline.interviewCompletedAt && (
                        <button type="button" disabled={pending} onClick={() => runAction(() => recruiterConfirmHire(pipeline.id))} className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">
                          {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                          Send Offer / Confirm Hire
                        </button>
                      )}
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
                    <InterviewDetailsEditor pipeline={pipeline} />
                  </>
                )}
                {['slot_selected', 'assessment_in_progress', 'interview_slots_proposed'].includes(pipeline.status) && (
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => runAction(() => rejectPipelineCandidate(pipeline.id))}
                    className="mt-3 rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                  >
                    Reject Candidate
                  </button>
                )}
                {pipeline.status === 'offer_sent' && (
                  <p className="mt-3 text-xs text-amber-700">Offer sent · awaiting candidate confirmation</p>
                )}
                {pipeline.status === 'hired' && pipeline.recruiterConfirmedAt && pipeline.candidateConfirmedAt && (
                  <div className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
                    <p>Hired (Confirmed by Both Sides)</p>
                    <p className="mt-1 font-normal">
                      Recruiter: {formatProfessionalDateTime(pipeline.recruiterConfirmedAt)}
                    </p>
                    <p className="mt-0.5 font-normal">
                      Candidate: {formatProfessionalDateTime(pipeline.candidateConfirmedAt)}
                    </p>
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
            );
          })}
        </div>
      )}
    </section>
  );
}
