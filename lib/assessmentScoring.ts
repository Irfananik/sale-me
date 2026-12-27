import type { AssessmentResultItem, PipelineAssessmentQuestion } from '@/types';

export function calculateAssessmentScore(
  result: AssessmentResultItem | null,
  questions: PipelineAssessmentQuestion[]
): AssessmentResultItem | null {
  if (!result) return null;

  const answersById = new Map(result.answers.map((answer) => [answer.questionId, answer]));
  const scoreEarned = result.answers.length
    ? result.answers.reduce((total, answer) => total + answer.pointsAwarded, 0)
    : result.scoreEarned;
  const maxScore = questions.length
    ? questions.reduce((total, question) => total + question.points, 0)
    : result.maxScore;
  const percentage =
    maxScore > 0 ? Math.round((scoreEarned / maxScore) * 100) : 0;
  const allQuestionsGraded = questions.length
    ? questions.every((question) => {
        const answer = answersById.get(question.questionId);
        return Boolean(
          answer &&
            (answer.isGraded === true ||
              (answer.isGraded === undefined &&
                typeof answer.pointsAwarded === 'number'))
        );
      })
    : result.gradingStatus === 'graded';

  return {
    ...result,
    scoreEarned,
    maxScore,
    percentage,
    passed:
      result.passingScorePercent === undefined
        ? result.passed
        : percentage >= result.passingScorePercent,
    gradingStatus: allQuestionsGraded ? 'graded' : 'pending_review',
  };
}
