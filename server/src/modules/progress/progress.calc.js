/**
 * Works out progress from the lessons a user completed and the lessons the
 * module has now. Completions of lessons that no longer exist are dropped.
 *
 * The percentage is rounded DOWN, so it only shows 100% when every lesson is
 * done (7 of 8 lessons is 87%, never a rounded-up 88% or a premature 100%).
 * The database recalculation uses the same rule ($floor).
 */
export const calculateProgress = (completedLessonIds, moduleLessonIds) => {
  const lessons = new Set(moduleLessonIds.map(String));
  const completed = [...new Set(completedLessonIds.map(String))].filter((id) => lessons.has(id));
  const total = lessons.size;

  return {
    completedLessons: completed,
    completedCount: completed.length,
    totalLessons: total,
    completionPercentage: total === 0 ? 0 : Math.floor((completed.length * 100) / total),
    isComplete: total > 0 && completed.length === total,
  };
};
