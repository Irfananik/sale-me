'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Loader2, X } from 'lucide-react';
import { assignPipelineAssessment } from '@/actions/pipelineActions';
import type { AssessmentBuilderItem, HiringPipelineItem } from '@/types';

export default function AssignPipelineAssessmentModal({
  pipeline,
  assessments,
}: {
  pipeline: HiringPipelineItem;
  assessments: AssessmentBuilderItem[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [assessmentId, setAssessmentId] = useState(
    pipeline.assessmentId || assessments[0]?.id || ''
  );
  const [error, setError] = useState('');
  const [pending, startTransition] = useTransition();

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    if (!assessmentId) {
      setError('Create an assessment before assigning it to this candidate.');
      return;
    }
    startTransition(async () => {
      try {
        await assignPipelineAssessment(pipeline.id, assessmentId);
        setOpen(false);
        router.refresh();
      } catch (submitError) {
        setError(
          submitError instanceof Error
            ? submitError.message
            : 'Could not assign the assessment.'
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
        className="rounded-lg border border-violet-200 bg-white px-3 py-2 text-xs font-semibold text-violet-800 hover:bg-violet-50"
      >
        Assign Assessment
      </button>
      {open && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4">
          <form
            onSubmit={submit}
            role="dialog"
            aria-modal="true"
            aria-labelledby={`assign-assessment-${pipeline.id}`}
            className="my-auto w-full max-w-lg space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xl"
          >
            <header className="flex items-start justify-between gap-4">
              <div>
                <h2
                  id={`assign-assessment-${pipeline.id}`}
                  className="text-base font-bold text-slate-900"
                >
                  Assign Assessment
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  {pipeline.candidateName} · {pipeline.roleTitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                disabled={pending}
                aria-label="Close assessment assignment"
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-50"
              >
                <X className="h-4 w-4" />
              </button>
            </header>

            {assessments.length > 0 ? (
              <label className="block text-xs font-medium text-slate-600">
                Assessment
                <select
                  required
                  value={assessmentId}
                  onChange={(event) => setAssessmentId(event.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  {assessments.map((assessment) => (
                    <option key={assessment.id} value={assessment.id}>
                      {assessment.title}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
                Create an assessment before assigning it to this candidate.{' '}
                <Link
                  href="/recruiter/assessments"
                  className="font-semibold text-indigo-700 hover:underline"
                  onClick={() => setOpen(false)}
                >
                  Open Assessment Builder
                </Link>
              </p>
            )}

            {error && (
              <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {error}
              </p>
            )}
            <footer className="flex justify-end gap-2 border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => setOpen(false)}
                disabled={pending}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={pending || assessments.length === 0 || !assessmentId}
                className="inline-flex items-center gap-2 rounded-lg bg-violet-700 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-800 disabled:opacity-50"
              >
                {pending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Save Assessment
              </button>
            </footer>
          </form>
        </div>
      )}
    </>
  );
}
