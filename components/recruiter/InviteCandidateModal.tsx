'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { CheckCircle2, Loader2, Plus, RotateCcw, Send, X } from 'lucide-react';
import { createHiringInvite } from '@/actions/pipelineActions';
import PublicIdTag from '@/components/ui/PublicIdTag';
import VerifiedBadge from '@/components/ui/VerifiedBadge';
import type {
  AssessmentBuilderItem,
  HiringPipelineStatus,
} from '@/types';

export interface InviteCandidateTarget {
  userId: string;
  fullName: string;
  publicId?: string;
  isVerifiedByAdmin: boolean;
}

interface LocalSlot {
  startAt: string;
  endAt: string;
}

const platformOptions = ['Google Meet', 'Zoom', 'Microsoft Teams', 'Onsite Office'];

function localDateTime(offsetHours: number): string {
  const date = new Date(Date.now() + offsetHours * 60 * 60 * 1000);
  date.setMinutes(Math.ceil(date.getMinutes() / 15) * 15, 0, 0);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16);
}

function initialSlot(offsetHours = 24): LocalSlot {
  const startAt = localDateTime(offsetHours);
  const endDate = new Date(startAt);
  endDate.setMinutes(endDate.getMinutes() + 45);
  return {
    startAt,
    endAt: new Date(endDate.getTime() - endDate.getTimezoneOffset() * 60_000)
      .toISOString()
      .slice(0, 16),
  };
}

function activeLabel(status: HiringPipelineStatus): string {
  return status === 'invited' ? 'Invited' : 'In Pipeline';
}

export default function InviteCandidateModal({
  candidate,
  assessments,
  activePipelineStatus,
  initialOpen = false,
  initialRoleTitle = '',
  reinvite = false,
}: {
  candidate: InviteCandidateTarget;
  assessments: AssessmentBuilderItem[];
  activePipelineStatus?: HiringPipelineStatus;
  initialOpen?: boolean;
  initialRoleTitle?: string;
  reinvite?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(initialOpen);
  const [track, setTrack] = useState<'assessment_first' | 'direct_interview'>(
    assessments.length > 0 ? 'assessment_first' : 'direct_interview'
  );
  const [assessmentId, setAssessmentId] = useState(assessments[0]?.id || '');
  const [roleTitle, setRoleTitle] = useState(initialRoleTitle);
  const [slots, setSlots] = useState<LocalSlot[]>([initialSlot()]);
  const [locationOrPlatform, setLocationOrPlatform] = useState('');
  const [onsiteLocation, setOnsiteLocation] = useState('');
  const [meetingUrl, setMeetingUrl] = useState('');
  const [formalMessage, setFormalMessage] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [pending, startTransition] = useTransition();

  function updateSlot(index: number, key: keyof LocalSlot, value: string) {
    setSlots((current) =>
      current.map((slot, slotIndex) => {
        if (slotIndex !== index) return slot;
        if (key === 'startAt') {
          const start = new Date(value);
          if (!value || !Number.isFinite(start.getTime())) {
            return { ...slot, startAt: value };
          }
          const end = new Date(start.getTime() + 45 * 60_000);
          return {
            ...slot,
            startAt: value,
            endAt: new Date(end.getTime() - end.getTimezoneOffset() * 60_000)
              .toISOString()
              .slice(0, 16),
          };
        }
        return { ...slot, [key]: value };
      })
    );
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSuccess(false);
    startTransition(async () => {
      try {
        const parsedSlots = slots.map((slot) => {
          const startAt = new Date(slot.startAt);
          const endAt = new Date(slot.endAt);
          if (
            !Number.isFinite(startAt.getTime()) ||
            !Number.isFinite(endAt.getTime()) ||
            startAt.getTime() <= Date.now() ||
            endAt.getTime() <= startAt.getTime()
          ) {
            throw new Error('Each slot must be in the future and end after it starts.');
          }
          return { startAt: startAt.toISOString(), endAt: endAt.toISOString() };
        });
        await createHiringInvite({
          candidateUserId: candidate.userId,
          roleTitle,
          track,
          ...(track === 'assessment_first' ? { assessmentId } : {}),
          slots: parsedSlots,
          ...(track === 'direct_interview'
            ? {
                interviewDetails: {
                  meetingUrl,
                  locationOrPlatform:
                    locationOrPlatform === 'Onsite Office'
                      ? `Onsite Office: ${onsiteLocation.trim()}`
                      : locationOrPlatform,
                  formalMessage,
                },
              }
            : {}),
        });
        setSuccess(true);
        router.refresh();
      } catch (submitError) {
        setError(
          submitError instanceof Error
            ? submitError.message
            : 'Could not create the hiring invitation.'
        );
      }
    });
  }

  return (
    <>
      {activePipelineStatus ? (
        <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-emerald-700">
          {activeLabel(activePipelineStatus)}
        </span>
      ) : (
        <button
          type="button"
          onClick={() => {
            setError('');
            setSuccess(false);
            setOpen(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-700"
        >
          {reinvite ? (
            <RotateCcw className="h-3.5 w-3.5" />
          ) : (
            <Send className="h-3.5 w-3.5" />
          )}
          {reinvite ? 'Re-Invite' : 'Invite'}
        </button>
      )}
      {open && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="invite-candidate-title"
            className="my-auto max-h-[calc(100vh-2rem)] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-xl"
          >
            <header className="flex items-start justify-between gap-4">
              <div>
                <h2 id="invite-candidate-title" className="text-base font-bold text-slate-900">
                  Invite candidate
                </h2>
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-medium text-slate-600">{candidate.fullName}</span>
                  {candidate.isVerifiedByAdmin && (
                    <VerifiedBadge role="candidate" variant="icon" />
                  )}
                  <PublicIdTag publicId={candidate.publicId} />
                </div>
              </div>
              <button
                type="button"
                aria-label="Close invite dialog"
                disabled={pending}
                onClick={() => setOpen(false)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-50"
              >
                <X className="h-4 w-4" />
              </button>
            </header>

            {success ? (
              <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                <p role="status" className="flex items-center gap-2 text-sm font-semibold text-emerald-800">
                  <CheckCircle2 className="h-4 w-4" />
                  Invitation sent to {candidate.fullName}.
                </p>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="mt-3 rounded-lg bg-white px-3 py-2 text-xs font-semibold text-emerald-800 ring-1 ring-emerald-200"
                >
                  Close
                </button>
              </div>
            ) : (
              <form onSubmit={submit} className="mt-4 space-y-4">
                <label className="block text-xs font-semibold text-slate-700">
                  Role title
                  <input
                    required
                    maxLength={120}
                    value={roleTitle}
                    onChange={(event) => setRoleTitle(event.target.value)}
                    placeholder="e.g., Frontend Engineer"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal"
                  />
                </label>

                <fieldset>
                  <legend className="text-xs font-semibold text-slate-700">Hiring track</legend>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    <button
                      type="button"
                      aria-pressed={track === 'assessment_first'}
                      onClick={() => setTrack('assessment_first')}
                      className={`rounded-xl border p-3 text-left ${
                        track === 'assessment_first'
                          ? 'border-indigo-500 bg-indigo-50 ring-1 ring-indigo-200'
                          : 'border-slate-200 bg-white'
                      }`}
                    >
                      <span className="block text-xs font-bold text-slate-900">Assessment First</span>
                      <span className="mt-1 block text-[11px] text-slate-500">
                        Candidate completes an assessment before interview scheduling.
                      </span>
                    </button>
                    <button
                      type="button"
                      aria-pressed={track === 'direct_interview'}
                      onClick={() => setTrack('direct_interview')}
                      className={`rounded-xl border p-3 text-left ${
                        track === 'direct_interview'
                          ? 'border-indigo-500 bg-indigo-50 ring-1 ring-indigo-200'
                          : 'border-slate-200 bg-white'
                      }`}
                    >
                      <span className="block text-xs font-bold text-slate-900">Direct Interview</span>
                      <span className="mt-1 block text-[11px] text-slate-500">
                        Skip assessment and schedule an interview directly.
                      </span>
                    </button>
                  </div>
                </fieldset>

                {track === 'assessment_first' ? (
                  assessments.length > 0 ? (
                    <label className="block text-xs font-semibold text-slate-700">
                      Saved assessment
                      <select
                        required
                        value={assessmentId}
                        onChange={(event) => setAssessmentId(event.target.value)}
                        className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal"
                      >
                        {assessments.map((assessment) => (
                          <option key={assessment.id} value={assessment.id}>
                            {assessment.title} · {assessment.durationMinutes} min · {assessment.questions.length} questions
                          </option>
                        ))}
                      </select>
                    </label>
                  ) : (
                    <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800">
                      Save an assessment before inviting on this track.{' '}
                      <Link href="/recruiter/assessments" className="font-semibold underline">
                        Open Assessment Builder
                      </Link>
                    </p>
                  )
                ) : (
                  <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                    <p className="text-xs font-semibold text-slate-700">
                      Optional meeting details
                    </p>
                    <label className="block text-xs text-slate-600">
                      Meeting platform
                      <select
                        value={locationOrPlatform}
                        onChange={(event) => setLocationOrPlatform(event.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                      >
                        <option value="">Choose later (optional)</option>
                        {platformOptions.map((platform) => (
                          <option key={platform} value={platform}>{platform}</option>
                        ))}
                      </select>
                    </label>
                    {locationOrPlatform === 'Onsite Office' && (
                      <label className="block text-xs text-slate-600">
                        Onsite location
                        <input
                          value={onsiteLocation}
                          onChange={(event) => setOnsiteLocation(event.target.value)}
                          maxLength={65}
                          placeholder="Office address"
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                        />
                      </label>
                    )}
                    {locationOrPlatform && locationOrPlatform !== 'Onsite Office' && (
                      <label className="block text-xs text-slate-600">
                        Meeting URL
                        <input
                          type="url"
                          value={meetingUrl}
                          onChange={(event) => setMeetingUrl(event.target.value)}
                          placeholder="https://..."
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                        />
                      </label>
                    )}
                    <label className="block text-xs text-slate-600">
                      Formal message
                      <textarea
                        rows={3}
                        maxLength={600}
                        value={formalMessage}
                        onChange={(event) => setFormalMessage(event.target.value)}
                        placeholder="Share any useful interview instructions."
                        className="mt-1 w-full resize-y rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                      />
                    </label>
                  </div>
                )}

                <fieldset className="space-y-2">
                  <legend className="text-xs font-semibold text-slate-700">
                    Proposed date &amp; time slots
                  </legend>
                  {slots.map((slot, index) => (
                    <div key={index} className="grid gap-2 rounded-lg border border-slate-200 p-3 sm:grid-cols-[1fr_1fr_auto]">
                      <label className="text-[11px] font-medium text-slate-600">
                        Start
                        <input
                          required
                          type="datetime-local"
                          value={slot.startAt}
                          onChange={(event) => updateSlot(index, 'startAt', event.target.value)}
                          className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-2 text-xs"
                        />
                      </label>
                      <label className="text-[11px] font-medium text-slate-600">
                        End
                        <input
                          required
                          type="datetime-local"
                          value={slot.endAt}
                          onChange={(event) => updateSlot(index, 'endAt', event.target.value)}
                          className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-2 text-xs"
                        />
                      </label>
                      {slots.length > 1 && (
                        <button
                          type="button"
                          aria-label={`Remove slot ${index + 1}`}
                          onClick={() => setSlots((current) => current.filter((_, slotIndex) => slotIndex !== index))}
                          className="self-end rounded-lg p-2 text-slate-500 hover:bg-rose-50 hover:text-rose-700"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  ))}
                  {slots.length < 5 && (
                    <button
                      type="button"
                      onClick={() => setSlots((current) => [...current, initialSlot(24 + 24 * current.length)])}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 hover:underline"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add another slot
                    </button>
                  )}
                </fieldset>

                {error && <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</p>}
                <footer className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => setOpen(false)}
                    className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={pending || !roleTitle.trim() || (track === 'assessment_first' && !assessmentId)}
                    className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                  >
                    {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                    Send Invite
                  </button>
                </footer>
              </form>
            )}
          </section>
        </div>
      )}
    </>
  );
}
