'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { ArrowDown, ArrowUp, Loader2, Plus, Trash2 } from 'lucide-react';
import { createAssessment } from '@/actions/assessmentActions';
import type { AssessmentBuilderItem, AssessmentQuestionDraft, AssessmentQuestionType } from '@/types';
import ScrollableCardList from '@/components/ui/ScrollableCardList';

function newQuestion(type: AssessmentQuestionType = 'mcq'): AssessmentQuestionDraft {
  return {
    localId: crypto.randomUUID(),
    type,
    prompt: '',
    points: 10,
    options: type === 'mcq' ? ['', ''] : [],
    correctOptionIndex: type === 'mcq' ? 0 : null,
    expectedKeywords: [],
  };
}

export default function AssessmentBuilder({
  savedAssessments,
}: {
  savedAssessments: AssessmentBuilderItem[];
}) {
  const router = useRouter();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [passingScorePercent, setPassingScorePercent] = useState(60);
  const [questions, setQuestions] = useState<AssessmentQuestionDraft[]>([newQuestion()]);
  const [message, setMessage] = useState('');
  const [pending, startTransition] = useTransition();

  function updateQuestion(index: number, patch: Partial<AssessmentQuestionDraft>) {
    setQuestions((current) => current.map((question, questionIndex) =>
      questionIndex === index ? { ...question, ...patch } : question
    ));
  }

  function moveQuestion(index: number, direction: -1 | 1) {
    setQuestions((current) => {
      const target = index + direction;
      if (target < 0 || target >= current.length) return current;
      const updated = [...current];
      [updated[index], updated[target]] = [updated[target], updated[index]];
      return updated;
    });
  }

  function changeType(index: number, type: AssessmentQuestionType) {
    updateQuestion(index, {
      ...newQuestion(type),
      localId: questions[index].localId,
      prompt: questions[index].prompt,
      points: questions[index].points,
    });
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage('');
    startTransition(async () => {
      try {
        const result = await createAssessment({
          title,
          description,
          durationMinutes,
          passingScorePercent,
          questions,
        });
        setMessage(`Assessment saved. ID: ${result.assessmentId}`);
        setTitle('');
        setDescription('');
        setQuestions([newQuestion()]);
        router.refresh();
      } catch (error) {
        setMessage(error instanceof Error ? error.message : 'Could not save the assessment.');
      }
    });
  }

  return (
    <div className="space-y-5">
      <form onSubmit={submit} className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <header>
          <h1 className="text-lg font-bold text-slate-900">Timed Assessment Builder</h1>
          <p className="mt-1 text-xs text-slate-500">Create reusable assessments with automatically graded answers.</p>
        </header>
        {message && <p role="status" className="rounded-lg bg-indigo-50 px-3 py-2 text-xs text-indigo-800">{message}</p>}
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-xs font-medium text-slate-600">
            Assessment title
            <input required maxLength={120} value={title} onChange={(event) => setTitle(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          </label>
          <label className="text-xs font-medium text-slate-600">
            Duration
            <select value={durationMinutes} onChange={(event) => setDurationMinutes(Number(event.target.value))} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs">
              {[15, 30, 45, 60].map((minutes) => <option key={minutes} value={minutes}>{minutes} minutes</option>)}
            </select>
          </label>
          <label className="text-xs font-medium text-slate-600 sm:col-span-2">
            Description
            <textarea maxLength={500} rows={2} value={description} onChange={(event) => setDescription(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          </label>
          <label className="text-xs font-medium text-slate-600">
            Passing score (%)
            <input required type="number" min={1} max={100} value={passingScorePercent} onChange={(event) => setPassingScorePercent(Number(event.target.value))} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          </label>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">Questions</h2>
            <button type="button" onClick={() => setQuestions((current) => [...current, newQuestion()])} className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-50">
              <Plus className="h-3.5 w-3.5" /> Add question
            </button>
          </div>
          {questions.map((question, index) => (
            <article key={question.localId} className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-bold text-slate-800">Question {index + 1}</h3>
                <div className="flex items-center gap-1">
                  <button type="button" aria-label="Move question up" disabled={index === 0} onClick={() => moveQuestion(index, -1)} className="rounded border border-slate-200 p-1.5 text-slate-600 disabled:opacity-40"><ArrowUp className="h-3.5 w-3.5" /></button>
                  <button type="button" aria-label="Move question down" disabled={index === questions.length - 1} onClick={() => moveQuestion(index, 1)} className="rounded border border-slate-200 p-1.5 text-slate-600 disabled:opacity-40"><ArrowDown className="h-3.5 w-3.5" /></button>
                  <button type="button" aria-label="Remove question" disabled={questions.length <= 1} onClick={() => setQuestions((current) => current.filter((item) => item.localId !== question.localId))} className="rounded border border-rose-200 p-1.5 text-rose-600 disabled:opacity-40"><Trash2 className="h-3.5 w-3.5" /></button>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-[1fr_8rem]">
                <label className="text-[11px] font-medium text-slate-600">
                  Question type
                  <select value={question.type} onChange={(event) => changeType(index, event.target.value as AssessmentQuestionType)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs">
                    <option value="mcq">Multiple choice</option>
                    <option value="short_answer">Short written answer</option>
                  </select>
                </label>
                <label className="text-[11px] font-medium text-slate-600">
                  Points
                  <input type="number" required min={1} max={1000} value={question.points} onChange={(event) => updateQuestion(index, { points: Number(event.target.value) })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
                </label>
              </div>
              <label className="block text-[11px] font-medium text-slate-600">
                Prompt
                <textarea required rows={2} maxLength={2000} value={question.prompt} onChange={(event) => updateQuestion(index, { prompt: event.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
              </label>
              {question.type === 'mcq' ? (
                <div className="space-y-2">
                  <p className="text-[11px] font-semibold text-slate-600">Options — select the correct answer</p>
                  {question.options.map((option, optionIndex) => (
                    <div key={optionIndex} className="flex items-center gap-2">
                      <input type="radio" name={`correct-${question.localId}`} checked={question.correctOptionIndex === optionIndex} onChange={() => updateQuestion(index, { correctOptionIndex: optionIndex })} aria-label={`Mark option ${optionIndex + 1} correct`} />
                      <input required maxLength={300} value={option} onChange={(event) => {
                        const options = [...question.options];
                        options[optionIndex] = event.target.value;
                        updateQuestion(index, { options });
                      }} className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs" placeholder={`Option ${optionIndex + 1}`} />
                      {question.options.length > 2 && <button type="button" onClick={() => {
                        const options = question.options.filter((_, itemIndex) => itemIndex !== optionIndex);
                        const correctOptionIndex = question.correctOptionIndex === optionIndex
                          ? 0
                          : question.correctOptionIndex !== null && question.correctOptionIndex > optionIndex
                            ? question.correctOptionIndex - 1
                            : question.correctOptionIndex;
                        updateQuestion(index, { options, correctOptionIndex });
                      }} className="text-xs text-rose-600">Remove</button>}
                    </div>
                  ))}
                  {question.options.length < 5 && <button type="button" onClick={() => updateQuestion(index, { options: [...question.options, ''] })} className="text-xs font-semibold text-indigo-600">Add option</button>}
                </div>
              ) : (
                <label className="block text-[11px] font-medium text-slate-600">
                  Expected keywords or phrases (comma separated)
                  <input required value={question.expectedKeywords.join(', ')} onChange={(event) => updateQuestion(index, { expectedKeywords: event.target.value.split(',').map((keyword) => keyword.trim()) })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" placeholder="e.g. component, state management" />
                </label>
              )}
            </article>
          ))}
        </div>
        <button type="submit" disabled={pending} className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60">
          {pending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          Save assessment
        </button>
      </form>
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="text-sm font-bold text-slate-900">Saved Assessments</h2>
        {savedAssessments.length ? (
          <ScrollableCardList
            itemsCount={savedAssessments.length}
            maxHeightClass="max-h-[180px]"
          >
            <div className="mt-3 divide-y divide-slate-100">
              {savedAssessments.map((assessment) => (
                <div key={assessment.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <div>
                    <p className="text-xs font-semibold text-slate-800">{assessment.title}</p>
                    <p className="mt-0.5 text-[11px] text-slate-500">{assessment.questions.length} questions · {assessment.durationMinutes} minutes · {assessment.passingScorePercent}% to pass</p>
                  </div>
                  <span className="text-[10px] text-slate-400">{new Date(assessment.createdAt).toLocaleDateString()}</span>
                </div>
              ))}
            </div>
          </ScrollableCardList>
        ) : <p className="mt-3 text-xs text-slate-500">Your reusable assessments will appear here.</p>}
      </section>
    </div>
  );
}
