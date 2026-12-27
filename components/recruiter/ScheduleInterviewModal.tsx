'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Plus, X } from 'lucide-react';
import { advanceToInterview } from '@/actions/pipelineActions';
import type { HiringPipelineItem } from '@/types';

interface LocalSlot {
  startAt: string;
  endAt: string;
}

function createSlot(offsetHours: number): LocalSlot {
  const startDate = new Date(Date.now() + offsetHours * 60 * 60_000);
  startDate.setMinutes(Math.ceil(startDate.getMinutes() / 15) * 15, 0, 0);
  const endDate = new Date(startDate.getTime() + 45 * 60_000);
  const asLocalInput = (date: Date) =>
    new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
  return { startAt: asLocalInput(startDate), endAt: asLocalInput(endDate) };
}

export default function ScheduleInterviewModal({
  pipeline,
}: {
  pipeline: HiringPipelineItem;
}) {
  const isNextRound = pipeline.status === 'interview_completed';
  const targetRound = isNextRound
    ? (pipeline.currentRound || 1) + 1
    : pipeline.currentRound || 1;
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [slots, setSlots] = useState<LocalSlot[]>([createSlot(48)]);
  const [locationOrPlatform, setLocationOrPlatform] = useState('Google Meet');
  const [meetingUrl, setMeetingUrl] = useState('');
  const [onsiteLocation, setOnsiteLocation] = useState('');
  const [formalMessage, setFormalMessage] = useState(
    isNextRound
      ? `Hello ${pipeline.candidateName},\n\nWe would like to invite you to Round ${targetRound} interview for ${pipeline.roleTitle}.`
      : `Hello ${pipeline.candidateName},\n\nWe would like to invite you to an interview for ${pipeline.roleTitle}. Please choose one of the proposed times.`
  );
  const [error, setError] = useState('');
  const [pending, startTransition] = useTransition();

  function updateSlot(index: number, key: keyof LocalSlot, value: string) {
    setSlots((current) =>
      current.map((slot, slotIndex) => {
        if (slotIndex !== index) return slot;
        if (key === 'startAt' && value) {
          const endDate = new Date(new Date(value).getTime() + 45 * 60_000);
          return {
            ...slot,
            startAt: value,
            endAt: new Date(endDate.getTime() - endDate.getTimezoneOffset() * 60_000)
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
    startTransition(async () => {
      try {
        const slotsToSubmit = isNextRound ? slots.slice(0, 1) : slots;
        const proposedSlots = slotsToSubmit.map((slot) => {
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
        await advanceToInterview(pipeline.id, {
          proposedSlots,
          targetRound,
          meetingUrl,
          locationOrPlatform:
            locationOrPlatform === 'Onsite Office'
              ? `Onsite Office: ${onsiteLocation.trim()}`
              : locationOrPlatform,
          formalMessage,
        });
        setOpen(false);
        router.refresh();
      } catch (submitError) {
        setError(
          submitError instanceof Error
            ? submitError.message
            : 'Could not propose interview times.'
        );
      }
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setError('');
          setOpen(true);
        }}
        className="rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
      >
        {isNextRound ? 'Schedule Next Interview' : 'Schedule Interview'}
      </button>
      {open && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4">
          <form
            onSubmit={submit}
            role="dialog"
            aria-modal="true"
            aria-labelledby={`schedule-interview-${pipeline.id}`}
            className="my-auto max-h-[calc(100vh-2rem)] w-full max-w-2xl space-y-4 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-xl"
          >
            <header className="flex items-start justify-between gap-4">
              <div>
                <h3 id={`schedule-interview-${pipeline.id}`} className="text-base font-bold text-slate-900">
                  {targetRound > 1
                    ? `Schedule Round ${targetRound} Interview`
                    : 'Schedule Interview'}
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  {pipeline.candidateName} · {pipeline.roleTitle}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close interview proposal"
                disabled={pending}
                onClick={() => setOpen(false)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-50"
              >
                <X className="h-4 w-4" />
              </button>
            </header>

            {(pipeline.status === 'slot_selected' ||
              pipeline.status === 'assessment_in_progress') && (
              <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                Scheduling now moves this candidate to the interview track and bypasses the
                assigned assessment. An in-progress assessment will no longer accept submissions.
              </p>
            )}

            <fieldset className="space-y-2">
              <legend className="text-xs font-semibold text-slate-700">
                {isNextRound ? 'Interview date & time' : 'Date & time slots'}
              </legend>
              {slots.map((slot, index) => (
                <div key={index} className="grid gap-2 rounded-lg border border-slate-200 p-3 sm:grid-cols-2">
                  <label className="text-[11px] font-medium text-slate-600">
                    Start
                    <input
                      type="datetime-local"
                      required
                      value={slot.startAt}
                      onChange={(event) => updateSlot(index, 'startAt', event.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-2 text-xs"
                    />
                  </label>
                  <label className="text-[11px] font-medium text-slate-600">
                    End
                    <input
                      type="datetime-local"
                      required
                      value={slot.endAt}
                      onChange={(event) => updateSlot(index, 'endAt', event.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-2 text-xs"
                    />
                  </label>
                </div>
              ))}
              {!isNextRound && slots.length < 5 && (
                <button
                  type="button"
                  onClick={() => setSlots((current) => [...current, createSlot(48 + current.length * 24)])}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-700"
                >
                  <Plus className="h-3.5 w-3.5" /> Add slot
                </button>
              )}
            </fieldset>

            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
              <p className="text-xs font-semibold text-slate-700">Meeting details</p>
              <label className="block text-xs text-slate-600">
                Platform
                <select
                  required
                  value={locationOrPlatform}
                  onChange={(event) => setLocationOrPlatform(event.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  <option>Google Meet</option>
                  <option>Zoom</option>
                  <option>Microsoft Teams</option>
                  <option>Onsite Office</option>
                </select>
              </label>
              {locationOrPlatform === 'Onsite Office' ? (
                <label className="block text-xs text-slate-600">
                  Onsite location
                  <input
                    required
                    maxLength={65}
                    value={onsiteLocation}
                    onChange={(event) => setOnsiteLocation(event.target.value)}
                    placeholder="Office address"
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                </label>
              ) : (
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
                  rows={4}
                  maxLength={600}
                  value={formalMessage}
                  onChange={(event) => setFormalMessage(event.target.value)}
                  className="mt-1 w-full resize-y rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                />
              </label>
            </div>

            {error && <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</p>}
            <footer className="flex justify-end gap-2 border-t border-slate-100 pt-3">
              <button
                type="button"
                disabled={pending}
                onClick={() => setOpen(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={pending}
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
              >
                {pending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {targetRound > 1
                  ? `Schedule Round ${targetRound} Interview`
                  : 'Propose Interview Times'}
              </button>
            </footer>
          </form>
        </div>
      )}
    </>
  );
}
