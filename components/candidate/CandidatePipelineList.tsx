'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Fragment, useState, useTransition } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  Clock3,
  ExternalLink,
  Loader2,
  MapPin,
  Send,
} from 'lucide-react';
import {
  candidateConfirmHire,
  declineCandidateOffer,
  declinePipelineInvitation,
  selectPipelineSlot,
} from '@/actions/pipelineActions';
import type { HiringPipelineItem } from '@/types';
import { formatInterviewDateTime, formatProfessionalDateTime } from '@/lib/formatDateTime';
import PublicIdTag from '@/components/ui/PublicIdTag';

const statusStyles: Record<string, string> = {
  invited: 'bg-amber-50 text-amber-700',
  slot_selected: 'bg-sky-50 text-sky-700',
  assessment_in_progress: 'bg-violet-50 text-violet-700',
  assessment_completed: 'bg-violet-50 text-violet-700',
  interview_slots_proposed: 'bg-amber-50 text-amber-700',
  interview_scheduled: 'bg-sky-50 text-sky-700',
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
  offer_sent: 'Offer received',
  hired: 'Hired',
  rejected: 'Rejected',
  no_show: 'No-show',
};

function getSafeMeetingUrl(value: string): string {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : '';
  } catch {
    return '';
  }
}

function escapeIcsText(value: string): string {
  return value
    .replaceAll('\\', '\\\\')
    .replaceAll(';', '\\;')
    .replaceAll(',', '\\,')
    .replace(/\r?\n/g, '\\n');
}

function downloadInterviewCalendar(pipeline: HiringPipelineItem): void {
  if (!pipeline.selectedSlot) return;
  const startAt = new Date(pipeline.selectedSlot.startAt).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const endAt = new Date(pipeline.selectedSlot.endAt).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const meetingUrl = getSafeMeetingUrl(pipeline.interviewDetails.meetingUrl);
  const details = pipeline.interviewDetails;
  const description = [
    details.formalMessage,
    meetingUrl ? `Join: ${meetingUrl}` : '',
  ].filter(Boolean).join('\n\n');
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Sale-Me//Interview//EN',
    'BEGIN:VEVENT',
    `UID:${pipeline.id}@sale-me`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')}`,
    `DTSTART:${startAt}`,
    `DTEND:${endAt}`,
    `SUMMARY:${escapeIcsText(`${pipeline.companyName} - ${pipeline.roleTitle}`)}`,
    `LOCATION:${escapeIcsText(details.locationOrPlatform || (meetingUrl ? 'Online interview' : ''))}`,
    `DESCRIPTION:${escapeIcsText(description)}`,
    ...(meetingUrl ? [`URL:${meetingUrl}`] : []),
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  const blob = new Blob([`${lines.join('\r\n')}\r\n`], { type: 'text/calendar;charset=utf-8' });
  const downloadUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = downloadUrl;
  link.download = `${pipeline.roleTitle.replace(/[^a-z0-9]+/gi, '-').toLowerCase() || 'interview'}.ics`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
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

  const terminalStatuses = new Set(['hired', 'rejected', 'no_show']);
  const activePipelines = pipelines.filter((pipeline) => !terminalStatuses.has(pipeline.status));
  const pastPipelines = pipelines.filter((pipeline) => terminalStatuses.has(pipeline.status));
  const orderedPipelines = [...activePipelines, ...pastPipelines];

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900">Hiring Pipeline</h2>
          <p className="mt-1 text-xs text-slate-500">Invitations, assessments, interviews, and offers.</p>
        </div>
        <Send className="h-4 w-4 text-indigo-600" />
      </div>
      {error && <p role="alert" className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</p>}
      {pipelines.length === 0 ? (
        <p className="mt-4 text-xs text-slate-500">New hiring invitations will appear here.</p>
      ) : (
        <div className="mt-4 space-y-3">
          {orderedPipelines.map((pipeline, index) => {
            const choosingInterviewSlot = pipeline.status === 'interview_slots_proposed';
            const canChooseSlot = pipeline.status === 'invited' || choosingInterviewSlot;
            const availableSlots = pipeline.proposedSlots.filter((slot) => !slot.isBooked);
            const safeMeetingUrl = getSafeMeetingUrl(pipeline.interviewDetails.meetingUrl);
            return (
              <Fragment key={pipeline.id}>
              {index === 0 && activePipelines.length > 0 && (
                <h3 className="pt-2 text-xs font-bold uppercase tracking-wide text-slate-500">
                  Active opportunities
                </h3>
              )}
              {index === activePipelines.length && pastPipelines.length > 0 && (
                <h3 className="pt-3 text-xs font-bold uppercase tracking-wide text-slate-500">
                  Completed / past outcomes
                </h3>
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
                    {statusLabels[pipeline.status] || pipeline.status}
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
                {pipeline.status === 'assessment_completed' && pipeline.assessmentResult && (
                  <div className="mt-3 rounded-lg border border-violet-100 bg-violet-50 p-3 text-xs text-violet-900">
                    <strong>
                      {pipeline.assessmentResult.scoreEarned}/{pipeline.assessmentResult.maxScore}
                    </strong>
                    {' '}({pipeline.assessmentResult.percentage}%)
                    <span className={`ml-2 rounded-full px-2 py-0.5 font-semibold ${
                      pipeline.assessmentResult.passed
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-rose-100 text-rose-800'
                    }`}>
                      {pipeline.assessmentResult.passed ? 'Passed' : 'Did Not Pass'}
                    </span>
                    <p className="mt-2 text-violet-800">Awaiting recruiter interview decision.</p>
                  </div>
                )}

                {pipeline.status === 'interview_scheduled' && pipeline.selectedSlot && (
                  <div className="mt-3 rounded-xl border border-indigo-200 bg-indigo-50/60 p-4">
                    <h4 className="text-sm font-bold text-slate-900">Interview scheduled</h4>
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
                              Join Interview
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
              </Fragment>
            );
          })}
        </div>
      )}
    </section>
  );
}
