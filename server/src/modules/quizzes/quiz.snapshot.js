import crypto from "node:crypto";

const shuffleArray = (items) => {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = crypto.randomInt(0, i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

/**
 * Builds the frozen question snapshot for a QuizAttempt, optionally drawing a
 * random pool subset and shuffling question/option order.
 */
export const buildAttemptSnapshot = (quiz, questions) => {
  const orderedQuestions = quiz.shuffleQuestions ? shuffleArray(questions) : [...questions];
  const poolSize =
    quiz.questionPoolSize && quiz.questionPoolSize > 0
      ? Math.min(quiz.questionPoolSize, orderedQuestions.length)
      : orderedQuestions.length;

  const selected = orderedQuestions.slice(0, poolSize);

  return selected.map((q, index) => {
    const baseOptions = (q.options ?? []).map((o) => ({ _id: o._id, text: o.text }));
    const options = quiz.shuffleOptions ? shuffleArray(baseOptions) : baseOptions;

    return {
      question: q._id,
      type: q.type ?? "single_choice",
      multiSelectRule: q.multiSelectRule ?? "all_or_nothing",
      text: q.text,
      options,
      correctOption: q.correctOption ?? null,
      correctOptions: q.correctOptions ?? [],
      explanation: q.explanation ?? "",
      marks: q.marks,
      order: index + 1,
    };
  });
};
