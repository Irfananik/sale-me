'use client';

import { useCallback, useEffect, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, Clock3, Loader2, Send } from 'lucide-react';
import { submitAssessmentAttempt } from '@/actions/assessmentActions';
import type { AssessmentAnswerDraft, AssessmentAttemptItem, AssessmentResultItem } from '@/types';

export default function TimedAssessment({
  attempt,
}: {
  attempt: AssessmentAttemptItem;
}) {
  const router = useRouter();
  const [answers, setAnswers] = useState<Record<string, AssessmentAnswerDraft>>({});
  const [remainingMs, setRemainingMs] = useState<number | null>(null);
  const [result, setResult] = useState<AssessmentResultItem | null>(attempt.result);
  const [error, setError] = useState('');
  const [pending, startTransition] = useTransition();
  const autoSubmittedRef = useRef(false);

  useEffect(() => {
    if (result) return;
    const updateCountdown = () => {
      setRemainingMs(Math.max(0, new Date(attempt.expiresAt).getTime() - Date.now()));
    };
    updateCountdown();
    const timer = window.setInterval(updateCountdown, 500);
    return () => window.clearInterval(timer);
  }, [attempt.expiresAt, result]);

  const submit = useCallback((isAutomatic: boolean) => {
    if (pending || result) return;
    setError('');
    startTransition(async () => {
      try {
        const graded = await submitAssessmentAttempt(attempt.pipelineId, Object.values(answers), isAutomatic);
        setResult(graded);
        router.refresh();
      } catch (actionError) {
        setError(actionError instanceof Error ? actionError.message : 'Could not submit your answers.');
      }
    });
  }, [answers, attempt.pipelineId, pending, result, router]);

  useEffect(() => {
    if (remainingMs === 0 && !result && !autoSubmittedRef.current) {
      autoSubmittedRef.current = true;
      submit(true);
    }
  }, [remainingMs, result, submit]);

  function updateAnswer(questionId: string, update: Partial<AssessmentAnswerDraft>) {
    setAnswers((current) => ({
      ...current,
      [questionId]: { ...current[questionId], questionId, ...update },
    }));
  }

  const totalSeconds = Math.ceil((remainingMs ?? 0) / 1000);
  const minutes = Math.floor(totalSeconds / 60).toString().padStart(2, '0');
  const seconds = (totalSeconds % 60).toString().padStart(2, '0');
  const timerStyle = (remainingMs ?? Number.POSITIVE_INFINITY) < 30_000
    ? 'border-rose-200 bg-rose-50 text-rose-700'
    : (remainingMs ?? Number.POSITIVE_INFINITY) < 120_000
      ? 'border-amber-200 bg-amber-50 text-amber-700'
      : 'border-slate-200 bg-white text-slate-700';

  return (
    <div className="space-y-5">
      <header className="sticky top-2 z-10 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white/95 p-4 shadow-sm backdrop-blur">
        <div>
          <h1 className="text-base font-bold text-slate-900">{attempt.title}</h1>
          <p className="mt-1 text-xs text-slate-500">{attempt.description || 'Complete all questions before time runs out.'}</p>
        </div>
        {!result && (
          <div aria-live="polite" className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 font-mono text-sm font-bold ${timerStyle}`}>
            <Clock3 className="h-4 w-4" />
            {remainingMs === null ? '--:--' : `${minutes}:${seconds}`}
          </div>
        )}
      </header>

      {error && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</p>}
      {result ? (
        <section className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-xs">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
            <h2 className="text-sm font-bold text-slate-900">Assessment submitted</h2>
          </div>
          <p className="mt-2 text-sm text-slate-700">
            Score <strong>{result.scoreEarned}/{result.maxScore}</strong> ({result.percentage}%) ·{' '}
            <strong className={result.passed ? 'text-emerald-700' : 'text-rose-700'}>
              {result.passed ? 'Passed' : 'Not passed'}
            </strong>
          </p>
          {result.autoSubmitted && <p className="mt-1 text-xs text-slate-500">Your answers were submitted when time expired.</p>}
          <div className="mt-4 space-y-2">
            {attempt.questions.map((question) => {
              const answer = result.answers.find((item) => item.questionId === question.questionId);
              return (
                <div key={question.questionId} className="flex items-start justify-between gap-3 rounded-lg bg-slate-50 p-3 text-xs">
                  <span className="text-slate-700">{question.prompt}</span>
                  <span className="shrink-0 font-semibold text-slate-800">{answer?.pointsAwarded || 0}/{question.points}</span>
                </div>
              );
            })}
          </div>
        </section>
      ) : (
        <>
          <div className="space-y-3">
            {attempt.questions.map((question, index) => (
              <section key={question.questionId} className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="text-sm font-semibold text-slate-900">
                    <span className="mr-2 text-xs text-slate-400">{index + 1}.</span>{question.prompt}
                  </h2>
                  <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">{question.points} pts</span>
                </div>
                {question.type === 'mcq' ? (
                  <div className="mt-3 space-y-2">
                    {question.options.map((option, optionIndex) => (
                      <label key={optionIndex} className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-100 p-2.5 text-xs text-slate-700 hover:bg-slate-50">
                        <input
                          type="radio"
                          name={question.questionId}
                          checked={answers[question.questionId]?.selectedOptionIndex === optionIndex}
                          onChange={() => updateAnswer(question.questionId, { selectedOptionIndex: optionIndex })}
                        />
                        {option}
                      </label>
                    ))}
                  </div>
                ) : (
                  <textarea
                    rows={4}
                    maxLength={5000}
                    value={answers[question.questionId]?.writtenAnswer || ''}
                    onChange={(event) => updateAnswer(question.questionId, { writtenAnswer: event.target.value })}
                    className="mt-3 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                    placeholder="Write your answer..."
                  />
                )}
              </section>
            ))}
          </div>
          <button
            type="button"
            disabled={pending}
            onClick={() => submit(false)}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
            Submit assessment
          </button>
        </>
      )}
    </div>
  );
}
