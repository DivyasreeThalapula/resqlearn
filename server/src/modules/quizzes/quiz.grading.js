export const QUESTION_TYPES = {
  SINGLE_CHOICE: "single_choice",
  TRUE_FALSE: "true_false",
  MULTI_SELECT: "multi_select",
};

export const MULTI_SELECT_RULES = {
  ALL_OR_NOTHING: "all_or_nothing",
  PARTIAL_CREDIT: "partial_credit",
};

const toFiniteNumber = (value, fallback = 0) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
};

export const gradeAttempt = (attempt) => {
  const answersMap =
    attempt?.answers instanceof Map
      ? attempt.answers
      : new Map(Object.entries(attempt?.answers ?? {}));

  const results = (attempt?.questions ?? []).map((q) => {
    const qId = String(q.question ?? q._id ?? "");
    const marks = Math.max(0, toFiniteNumber(q.marks, 0));
    const rawAnswer = qId ? answersMap.get(qId) : undefined;
    const qType = q.type ?? QUESTION_TYPES.SINGLE_CHOICE;

    if (qType === QUESTION_TYPES.MULTI_SELECT) {
      const expected = new Set((q.correctOptions ?? []).map(String));
      const chosenArr = Array.isArray(rawAnswer)
        ? rawAnswer.map(String)
        : rawAnswer
          ? [String(rawAnswer)]
          : [];
      const chosen = new Set(chosenArr);
      const rule = q.multiSelectRule ?? MULTI_SELECT_RULES.ALL_OR_NOTHING;
      let marksAwarded = 0;

      if (expected.size > 0 && marks > 0) {
        if (rule === MULTI_SELECT_RULES.ALL_OR_NOTHING) {
          const exact = chosen.size === expected.size && [...expected].every((id) => chosen.has(id));
          marksAwarded = exact ? marks : 0;
        } else {
          let hits = 0;
          let wrong = 0;
          for (const id of chosen) {
            if (expected.has(id)) hits += 1;
            else wrong += 1;
          }
          const ratio = Math.max(0, (hits - wrong) / expected.size);
          marksAwarded = Number((marks * ratio).toFixed(2));
        }
      }

      const isCorrect = marks > 0 && marksAwarded === marks;
      return {
        question: qId,
        selectedOption: chosenArr.length ? chosenArr : null,
        correctOption: (q.correctOptions ?? []).map(String),
        marks,
        marksAwarded,
        isCorrect,
      };
    }

    const selectedOption = rawAnswer ? String(rawAnswer) : null;
    const correctOption = q.correctOption ? String(q.correctOption) : null;
    const isCorrect = Boolean(correctOption && selectedOption && selectedOption === correctOption);
    return {
      question: qId,
      selectedOption,
      correctOption,
      marks,
      marksAwarded: isCorrect ? marks : 0,
      isCorrect,
    };
  });

  const totalMarks = results.reduce((sum, r) => sum + r.marks, 0);
  const scoreObtained = Number(results.reduce((sum, r) => sum + r.marksAwarded, 0).toFixed(2));
  const rawPct = totalMarks > 0 ? (scoreObtained / totalMarks) * 100 : 0;
  const percentage = Number.isInteger(rawPct) ? rawPct : Number(rawPct.toFixed(2));
  const passingScore = toFiniteNumber(attempt?.passingScore, 0);
  const passed = totalMarks > 0 ? percentage >= passingScore : false;

  return { scoreObtained, totalMarks, percentage, passed, results };
};

export const isExpired = (attempt, now = new Date()) =>
  Boolean(attempt?.expiresAt) && new Date(attempt.expiresAt).getTime() <= new Date(now).getTime();
