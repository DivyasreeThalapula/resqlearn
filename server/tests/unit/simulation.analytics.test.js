import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { summarizeRunsAnalytics } from "../../src/modules/simulations/simulationRun.service.js";

describe("summarizeRunsAnalytics", () => {
  it("counts outcomes across completed and in-progress runs", () => {
    const analytics = summarizeRunsAnalytics([
      { status: "completed", outcome: "safe", scenes: [], steps: [] },
      { status: "completed", outcome: "partial", scenes: [], steps: [] },
      { status: "completed", outcome: "unsafe", scenes: [], steps: [] },
      { status: "completed", outcome: "unsafe", scenes: [], steps: [] },
      { status: "in_progress", scenes: [], steps: [] },
    ]);

    assert.deepEqual(analytics.outcomeCounts, {
      total: 5,
      safe: 1,
      partial: 1,
      unsafe: 2,
      inProgress: 1,
    });
    assert.deepEqual(analytics.commonUnsafeChoices, []);
  });

  it("aggregates most common unsafe choice per scene from each run's frozen snapshot", () => {
    const runs = [
      {
        status: "completed",
        outcome: "unsafe",
        scenes: [
          {
            key: "start",
            title: "Smoke in Hallway",
            choices: [
              { _id: "c1", text: "Use the elevator", safetyRating: "unsafe" },
              { _id: "c2", text: "Crawl low", safetyRating: "safe" },
            ],
          },
        ],
        steps: [{ scene: "start", choice: "c1" }],
      },
      {
        status: "completed",
        outcome: "unsafe",
        scenes: [
          {
            key: "start",
            title: "Smoke in Hallway",
            choices: [
              { _id: "c1", text: "Use the elevator", safetyRating: "unsafe" },
              { _id: "c3", text: "Open hot door", safetyRating: "unsafe" },
            ],
          },
        ],
        steps: [{ scene: "start", choice: "c1" }],
      },
      {
        status: "completed",
        outcome: "unsafe",
        scenes: [
          {
            key: "start",
            title: "Smoke in Hallway",
            choices: [
              { _id: "c3", text: "Open hot door", safetyRating: "unsafe" },
            ],
          },
        ],
        steps: [{ scene: "start", choice: "c3" }],
      },
    ];

    const analytics = summarizeRunsAnalytics(runs);
    assert.deepEqual(analytics.commonUnsafeChoices, [
      {
        sceneKey: "start",
        sceneTitle: "Smoke in Hallway",
        choiceText: "Use the elevator",
        count: 2,
      },
    ]);
  });
});
