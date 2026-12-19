/**
 * A small valid scenario, in the shape the API accepts (choices have no IDs yet).
 *
 *   start ─ "Crawl low…"  → stairs ─ "Go down…"        → safe-end    (10 + 10 = 20, the best path)
 *         │                        └ "Go back for bag" → partial-end (10 + 4)
 *         └ "Use the lift" → lift ── "Press the alarm"  → partial-end (0 + 5)
 *                                  └ "Force the doors"   → unsafe-end  (0 + 0)
 */
export const fireScenario = () => ({
  startScene: "start",
  scenes: [
    {
      key: "start",
      type: "decision",
      title: "Smoke in the corridor",
      text: "The fire alarm rings and smoke drifts along the corridor outside your classroom.",
      choices: [
        { text: "Crawl low and head for the stairs", nextScene: "stairs", feedback: "Smoke rises, so staying low helps you breathe.", safetyRating: "safe", points: 10 },
        { text: "Take the lift", nextScene: "lift", feedback: "Lifts can stop and fill with smoke in a fire.", safetyRating: "unsafe", points: 0 },
      ],
    },
    {
      key: "stairs",
      type: "decision",
      title: "The stairwell",
      text: "The stairwell is clear, but you left your bag in the classroom.",
      choices: [
        { text: "Go down and meet at the assembly point", nextScene: "safe-end", feedback: "Your things can be replaced; you can't.", safetyRating: "safe", points: 10 },
        { text: "Go back for your bag", nextScene: "partial-end", feedback: "Going back puts you and others at risk.", safetyRating: "partial", points: 4 },
      ],
    },
    {
      key: "lift",
      type: "decision",
      title: "The lift stops",
      text: "The lift jolts and stops between two floors. The lights flicker.",
      choices: [
        { text: "Press the alarm and call for help", nextScene: "partial-end", feedback: "Calling for help is right, but you should not have been here.", safetyRating: "partial", points: 5 },
        { text: "Force the doors open", nextScene: "unsafe-end", feedback: "Forcing the doors can cause a fall or injury.", safetyRating: "unsafe", points: 0 },
      ],
    },
    {
      key: "safe-end",
      type: "ending",
      title: "Everyone is safe",
      text: "You reach the assembly point and the teacher ticks your name off.",
      outcome: "safe",
      debrief: "You stayed low, used the stairs and did not go back. This is the safest path.",
    },
    {
      key: "partial-end",
      type: "ending",
      title: "A close call",
      text: "You get out, but a firefighter has to guide you.",
      outcome: "partial",
      debrief: "You reached safety, but one decision added risk. Review the choices that cost points.",
    },
    {
      key: "unsafe-end",
      type: "ending",
      title: "Trapped",
      text: "Rescuers reach you after a long wait.",
      outcome: "unsafe",
      debrief: "Using a lift and forcing doors are the opposite of what the drill teaches.",
    },
  ],
});
