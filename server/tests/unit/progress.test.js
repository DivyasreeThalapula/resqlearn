import "../helpers/testEnv.js";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { calculateProgress } from "../../src/modules/progress/progress.calc.js";
import { isCompleteOrdering, nextOrder, orderUpdates } from "../../src/modules/learning/lesson.ordering.js";

const lessons = ["l1", "l2", "l3", "l4", "l5", "l6", "l7", "l8"];

describe("progress calculation", () => {
  it("starts at 0 and reaches 100 only when every lesson is done", () => {
    assert.equal(calculateProgress([], lessons).completionPercentage, 0);
    const done = calculateProgress(lessons, lessons);
    assert.equal(done.completionPercentage, 100);
    assert.equal(done.isComplete, true);
  });

  it("rounds down, so 7 of 8 is 87% and never a premature 100%", () => {
    assert.equal(calculateProgress(lessons.slice(0, 7), lessons).completionPercentage, 87);
    assert.equal(calculateProgress(["l1"], ["l1", "l2", "l3"]).completionPercentage, 33);
    assert.equal(calculateProgress(["l1", "l2"], ["l1", "l2", "l3"]).completionPercentage, 66);
  });

  it("ignores repeated completions and lessons that no longer exist", () => {
    const result = calculateProgress(["l1", "l1", "deleted"], ["l1", "l2"]);
    assert.deepEqual(result.completedLessons, ["l1"]);
    assert.equal(result.completedCount, 1);
    assert.equal(result.completionPercentage, 50);
  });

  it("a module without lessons is 0% and not complete", () => {
    assert.deepEqual(calculateProgress(["l1"], []), {
      completedLessons: [],
      completedCount: 0,
      totalLessons: 0,
      completionPercentage: 0,
      isComplete: false,
    });
  });
});

describe("lesson ordering", () => {
  it("a reorder must list every lesson exactly once", () => {
    assert.equal(isCompleteOrdering(["a", "b", "c"], ["c", "a", "b"]), true);
    assert.equal(isCompleteOrdering(["a", "b", "c"], ["a", "b"]), false, "missing one");
    assert.equal(isCompleteOrdering(["a", "b"], ["a", "b", "x"]), false, "extra one");
    assert.equal(isCompleteOrdering(["a", "b"], ["a", "a"]), false, "repeated");
    assert.equal(isCompleteOrdering(["a", "b"], ["a", "x"]), false, "foreign lesson");
  });

  it("numbers lessons 1, 2, 3 in the given order and appends new ones at the end", () => {
    assert.deepEqual(orderUpdates(["c", "a"]), [{ id: "c", order: 1 }, { id: "a", order: 2 }]);
    assert.equal(nextOrder(undefined), 1);
    assert.equal(nextOrder(4), 5);
  });
});
