'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, ExternalLink, Loader2, PencilLine, Send } from 'lucide-react';
import { shareInterviewDetails } from '@/actions/pipelineActions';
import type { HiringPipelineItem } from '@/types';

const platforms = ['Google Meet', 'Zoom', 'Microsoft Teams', 'Onsite Office'] as const;
type InterviewPlatform = (typeof platforms)[number];

function initialPlatform(value: string): InterviewPlatform {
  if (value.toLowerCase().startsWith('onsite office')) return 'Onsite Office';
  return platforms.find((platform) => platform === value) || 'Google Meet';
}

function initialLocation(value: string): string {
  return value.toLowerCase().startsWith('onsite office:')
    ? value.slice('Onsite Office:'.length).trim()
    : '';
}

function safeHttpUrl(value: string): string {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : '';
  } catch {
    return '';
  }
}

export default function InterviewDetailsEditor({
  pipeline,
}: {
  pipeline: HiringPipelineItem;
}) {
  const router = useRouter();
  const details = pipeline.interviewDetails;
  const saved = Boolean(details.sharedAt);
  const safeMeetingUrl = safeHttpUrl(details.meetingUrl);
  const [editing, setEditing] = useState(!saved);
  const [platform, setPlatform] = useState<InterviewPlatform>(
    initialPlatform(details.locationOrPlatform)
  );
  const [onsiteLocation, setOnsiteLocation] = useState(
    initialLocation(details.locationOrPlatform)
  );
  const [meetingUrl, setMeetingUrl] = useState(details.meetingUrl);
  const [formalMessage, setFormalMessage] = useState(
    details.formalMessage ||
      `Dear ${pipeline.candidateName},\n\nWe look forward to meeting with you for the ${pipeline.roleTitle} interview. Please join at the scheduled time using the details below.\n\nBest regards,\n${pipeline.companyName}`
  );
  const [error, setError] = useState('');
  const [pending, startTransition] = useTransition();

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    startTransition(async () => {
      try {
        await shareInterviewDetails(pipeline.id, {
          meetingUrl: platform === 'Onsite Office' ? '' : meetingUrl,
          locationOrPlatform:
            platform === 'Onsite Office'
              ? `Onsite Office: ${onsiteLocation.trim()}`
              : platform,
          formalMessage,
        });
        setEditing(false);
        router.refresh();
      } catch (actionError) {
        setError(
          actionError instanceof Error
            ? actionError.message
            : 'Could not share interview details.'
        );
      }
    });
  }

  if (saved && !editing) {
    return (
      <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-1 text-[10px] font-semibold text-emerald-800">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Meeting Link Shared
          </span>
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 hover:underline"
          >
            <PencilLine className="h-3.5 w-3.5" />
            Edit Details
          </button>
        </div>
        <p className="mt-2 text-xs font-semibold text-slate-700">
          {details.locationOrPlatform}
        </p>
        {safeMeetingUrl && (
          <a
            href={safeMeetingUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-1 inline-flex max-w-full items-center gap-1 break-all text-xs font-medium text-indigo-700 hover:underline"
          >
            {safeMeetingUrl}
            <ExternalLink className="h-3 w-3 shrink-0" />
          </a>
        )}
        {details.formalMessage && (
          <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-slate-600">
            {details.formalMessage}
          </p>
        )}
      </div>
    );
  }

  return (
    <form
      onSubmit={submit}
      className="mt-3 space-y-3 rounded-xl border border-indigo-200 bg-indigo-50/60 p-3"
    >
      <div>
        <p className="text-xs font-bold text-indigo-950">
          {saved ? 'Edit Meeting Link & Instructions' : 'Send Meeting Link & Instructions'}
        </p>
        <p className="mt-0.5 text-[11px] text-slate-600">
          The candidate will be notified as soon as you share these details.
        </p>
      </div>
      {error && (
        <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">
          {error}
        </p>
      )}
      <label className="block text-xs font-medium text-slate-600">
        Platform
        <select
          value={platform}
          onChange={(event) => setPlatform(event.target.value as InterviewPlatform)}
          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
        >
          {platforms.map((option) => (
            <option key={option} value={option}>{option}</option>
          ))}
        </select>
      </label>
      {platform === 'Onsite Office' ? (
        <label className="block text-xs font-medium text-slate-600">
          Office location
          <input
            required
            maxLength={62}
            value={onsiteLocation}
            onChange={(event) => setOnsiteLocation(event.target.value)}
            placeholder="Building, street address, city"
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
          />
        </label>
      ) : (
        <label className="block text-xs font-medium text-slate-600">
          Meeting URL
          <input
            required
            type="url"
            maxLength={2048}
            value={meetingUrl}
            onChange={(event) => setMeetingUrl(event.target.value)}
            placeholder="https://..."
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
          />
        </label>
      )}
      <label className="block text-xs font-medium text-slate-600">
        Formal interview message
        <textarea
          rows={5}
          maxLength={600}
          value={formalMessage}
          onChange={(event) => setFormalMessage(event.target.value)}
          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs leading-relaxed"
          placeholder="Include interview instructions and anything the candidate should prepare."
        />
        <span className="mt-1 block text-right text-[10px] text-slate-400">
          {formalMessage.length}/600
        </span>
      </label>
      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          disabled={pending}
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
        >
          {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
          {pending ? 'Sharing…' : saved ? 'Save & Notify Candidate' : 'Send Meeting Details'}
        </button>
        {saved && (
          <button
            type="button"
            disabled={pending}
            onClick={() => setEditing(false)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-600 disabled:opacity-60"
          >
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
