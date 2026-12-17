/**
 * Marks an attempt from the frozen questions and the saved answers.
 * Pure function: no database, no client input other than chosen option IDs.
 *
 * - Each question earns its full marks if the chosen option is the correct
 *   one, otherwise 0 (no negative marking).
 * - Pass/fail compares whole numbers (score × 100 ≥ passingScore × total),
 *   so rounding can never turn a fail into a pass.
 * - The percentage shown is rounded to 2 decimals.
 */
export const gradeAttempt = ({ questions, answers, passingScore }) => {
  const chosen = (questionId) => {
    const value = answers instanceof Map ? answers.get(String(questionId)) : answers?.[String(questionId)];
    return value ? String(value) : null;
  };

  const results = questions.map((question) => {
    const selectedOption = chosen(question.question);
    const correctOption = String(question.correctOption);
    const isCorrect = selectedOption === correctOption;
    return {
      question: String(question.question),
      selectedOption,
      correctOption,
      isCorrect,
      marks: question.marks,
      marksAwarded: isCorrect ? question.marks : 0,
    };
  });

  const totalMarks = results.reduce((sum, r) => sum + r.marks, 0);
  const scoreObtained = results.reduce((sum, r) => sum + r.marksAwarded, 0);

  return {
    results,
    scoreObtained,
    totalMarks,
    percentage: totalMarks === 0 ? 0 : Math.round((scoreObtained * 10000) / totalMarks) / 100,
    passed: totalMarks > 0 && scoreObtained * 100 >= passingScore * totalMarks,
  };
};

/** Server time decides expiry; the browser's timer is only a display. */
export const isExpired = (attempt, now = new Date()) =>
  attempt.expiresAt != null && now.getTime() >= new Date(attempt.expiresAt).getTime();
