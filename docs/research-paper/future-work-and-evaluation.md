# Future work and empirical evaluation plan

Everything in this document is **proposed**. None of it is implemented or carried out. Reference numbers match `references.md`. Paper sections are referred to as "paper §n".

---

## Part A – Proposed platform enhancements

### A.1 How the candidates were assessed

Each candidate was scored on four criteria:
- **Research significance (S):** does it address a gap or open question in the literature?
- **Feasibility (F):** can it be built on the existing code and data model?
- **Alignment (A):** does it fit ResQLearn's purpose and the needs of schools and colleges?
- **Risk (R):** ethical, privacy or safety concerns.

Scores are High, Medium or Low (H/M/L). For risk, **H means higher risk.**

### A.2 Candidate assessment

| # | Enhancement | S | F | A | R | Rationale and evidence |
|---|---|---|---|---|---|---|
| 1 | **Scenario-based decision exercises.** Short hazard situations ("You are in the canteen when shaking starts…") with one best action and an explanation | H | H | H | L | Drill evaluations found that learners erred in unpractised scenarios [25]. The literature separates knowing from applying [7], [24]. Can reuse the question model (stem with scenario context), snapshot, lock and grading. Needs a scenario-text field and optional media, plus a tag that separates *knowledge* items from *application* items |
| 2 | **Institutional learning and preparedness dashboard.** Completion and quiz results by module, hazard category, role and time; CSV export with no personal identifiers | H | H | H | M | Curriculum guidance stresses monitoring and evaluation [4]. Progress and attempt records already store the institution. Risk: aggregate figures from small groups can reveal individuals, so suppress cells below a minimum size |
| 3 | **Learning-outcome analytics (item analysis).** Facility (proportion correct), discrimination (point-biserial), distractor frequencies, linking of first and later attempts | H | H | H | L | Needed before any score can be used as a research measure (G2). Item-writing guidelines [31] can be checked empirically. Data available from attempt snapshots |
| 4 | **Preparedness checklists.** Module-linked checklists (e.g., household emergency kit, family meeting point) that learners tick off, with optional parental confirmation | H | M | H | M | Gives a *behaviour-related* (self-reported) outcome, which evaluations lack [7], [9]. Self-report bias; involving households needs consent design |
| 5 | **Teacher features.** Classes or sections; assigning modules and quizzes; viewing class progress and results | M | M | H | M | Classroom adoption depends on teacher workflow [12]. Needs a class model and an extended access matrix (teacher ⊂ institution) |
| 6 | **Disaster-specific learning pathways.** Ordered sequences of modules with prerequisites, e.g., "Earthquake: basics → school drill → household plan" | M | M | H | L | Responds to the weak progression across grades in curricula [5]. Category and difficulty fields already exist |
| 7 | **Interactive emergency drill support.** Drill scheduling, attendance, timings, observer checklists, debrief quiz | H | M | M | M | Drills are central to school safety [3], [6], [25]. Most data is collected offline, so the platform mainly records it |
| 8 | **Personalised recommendations.** Suggest the next module or a review based on missed items and hazard profile | M | M | M | M | Needs item analysis (#3) first. Risk of opaque logic; prefer transparent rules over machine learning at first |
| 9 | **Emergency response scenario simulations.** Branching narratives or game-like simulations | H | L | M | M | Games and VR literature [11]–[13]. A large build effort, with evidence of benefit that is still uneven [11]. Better as a later phase, or by linking to existing tools |
| 10 | **Quiz versioning, question banks and randomisation** | M | M | H | L | Allows corrections without losing comparable results (paper §9.3). Randomisation reduces answer sharing between learners |
| 11 | **Accessibility (WCAG 2.x), Indian languages, low-bandwidth or offline mode** | M | M | H | L | Needed for equitable use in Indian schools and colleges. The India review identifies disadvantaged students as a theme [18] |

### A.3 Recommended order

1. **Phase 5 – Item analysis (#3) and the institutional dashboard (#2).** Both use data that already exists. Together they turn the C5 design into working evaluation tooling, which is a precondition for the studies in Part B.
2. **Phase 6 – Scenario-based items (#1) and preparedness checklists (#4).** These add measures of applied knowledge and of behaviour, which address the literature's main criticism [7].
3. **Phase 7 – Teacher features (#5) and accessibility and language support (#11).** These are needed before a multi-school pilot.
4. **Later:** pathways (#6), drill support (#7), versioning (#10), recommendations (#8), simulations (#9).

**What not to do yet.** Do not add AI-generated questions or adaptive recommendations before item analysis exists. Without it, content quality and fairness cannot be assessed.

---

## Part B – Future empirical evaluation methodology

### B.1 Principles

1. **Keep the two kinds of evaluation separate.**
   - *Software verification* asks whether the system works as specified. It has been done (paper §8).
   - *Educational evaluation* asks whether using the system is associated with learning or preparedness. It has not been done.
2. **Make the programme theory explicit** [19]. State in advance how platform use is expected to lead to outcomes, and measure each link.
3. **Measure more than knowledge** [7], [8]. Include applied knowledge (scenarios), self-reported preparedness actions and, where feasible, observed behaviour in drills.
4. **Plan for retention.** Include delayed measures; benefits of testing appear after delays [28].
5. **Treat implementation as an outcome**: adoption, fidelity and administrator effort [8], [9].

### B.2 Programme theory (logic model)

```mermaid
flowchart LR
  IN["Inputs<br/>platform, curated global modules,<br/>institution content, admin time"] --> ACT["Activities<br/>lessons completed, quizzes taken,<br/>explanations reviewed, (future) scenarios, checklists"]
  ACT --> OUT1["Short-term outcomes<br/>hazard knowledge ↑<br/>applied scenario judgement ↑"]
  OUT1 --> OUT2["Intermediate outcomes<br/>retention after 6–8 weeks<br/>self-reported preparedness actions ↑<br/>drill performance (observed)"]
  OUT2 --> IMP["Longer-term (not measurable here)<br/>household / institutional preparedness"]
  CTX["Context & moderators<br/>institution type, prior hazard experience,<br/>teacher involvement, device access, language"] -.-> ACT
  CTX -.-> OUT1
```

**Caveat.** Every arrow is a *hypothesis*. The longer-term impact is outside what this programme can measure.

### B.3 Staged study plan

| Stage | Design | Participants (to be decided; no numbers assumed) | Measures | Main questions |
|---|---|---|---|---|
| **S1. Usability and acceptability** | Formative usability study: task-based sessions, think-aloud, questionnaire | Small purposive sample of students, teachers and institution admins in 1–2 institutions | SUS [37]; task success and time; error counts; qualitative themes; accessibility issues | Can each role complete core tasks? What blocks them? |
| **S2. Instrument development** | Expert review of content and items; pilot item analysis | Subject experts (DRR, education); pilot learners | Content-validity ratings; item facility and discrimination; internal consistency | Do quiz items measure intended knowledge fairly? |
| **S3. Pilot effectiveness** | Single-group pre-test / post-test / delayed post-test | Learners in a few institutions | Knowledge test (validated in S2); scenario items; self-reported preparedness actions; engagement logs | Is platform use associated with knowledge gains and retention? Is the design feasible? |
| **S4. Comparative effectiveness** | Quasi-experimental (e.g., matched classes) or cluster-randomised where feasible: platform vs. usual DRR instruction | Classes or institutions as clusters | As S3, plus observed drill performance where possible; cluster-adjusted analysis | Does platform-supported instruction differ from usual instruction? |
| **S5. Implementation and sustainability** | Mixed methods over a full academic term or year | Administrators, teachers | Adoption (active institutions and users); fidelity (modules completed as intended); admin time; interviews | Is it adopted and maintained? What helps or hinders? |

### B.4 Data the platform already captures

These are verified in the code:
- Each attempt's frozen questions, answers, score, percentage, pass/fail, attempt number, and start, deadline and submission times.
- Each learner's completed lessons, last lesson opened, completion percentage, start date and completion date for each module.
- The institution of the learner on progress and attempt records.

### B.5 Data that would need to be added for research

- A research-consent flag for each user, with consent and assent records kept outside the platform or in a separate store.
- Pseudonymous research IDs and an export pipeline that removes personal identifiers.
- Item metadata: learning objective, hazard, knowledge or application, Bloom level.
- Event timestamps for lesson views. Today only the last access is stored.

### B.6 Analysis outline (indicative)

- **Knowledge change:** paired comparisons (pre-test versus post-test, post-test versus delayed post-test). Report effect sizes with confidence intervals, not only p-values.
- **Comparative designs:** models with random effects for class and institution.
- **Items:** facility, discrimination and reliability, reported before outcome analyses.
- **Qualitative data:** thematic analysis of usability and implementation interviews.
- **Pre-registration:** register hypotheses and analysis plans (for example on OSF) before S3 and S4.

### B.7 Ethics and data protection

These must be completed **before** any study:
- **Approval** from an institutional ethics committee.
- **Consent:** written informed consent from adults; parental consent and child assent for minors.
- **Data protection:**
  - collect only the data needed;
  - use pseudonymised exports;
  - secure storage and a retention schedule;
  - compliance with applicable law, e.g., India's Digital Personal Data Protection Act 2023 **[CONFIRM current rules and obligations with the institution]**.
- **Psychological safety:** disaster content can upset learners with prior disaster experience. Provide opt-outs and support contacts, with no penalty for withdrawing.
- **No high-stakes use:** quiz scores collected for research must not be used to grade students without separate approval.

### B.8 Engineering evaluation to add

| Evaluation | Method | Output |
|---|---|---|
| Performance | Load tests simulating class-sized concurrency (e.g., a whole class starting and submitting a timed quiz together), on infrastructure like production | Latency percentiles and error rates, reported with the hardware and data volume used |
| Security | Independent review or penetration test against OWASP categories [34], including authorization tests by a second tester | Findings and fixes |
| Accessibility | WCAG 2.x audit (automated tools plus manual screen-reader checks) | Conformance report |
| Full end-to-end UI | Browser walkthrough against the real backend and a staging database | Pass/fail log (replaces the mock-API walkthrough) |

---

## Part C – Wording rules for future results

To keep claims honest when evaluation data arrives:

| If you measured… | You may say… | You may NOT say… |
|---|---|---|
| Pre/post knowledge scores, single group | "Knowledge scores were higher after use (effect size …)" | "ResQLearn improves preparedness" or "causes learning" |
| Delayed post-test | "Scores were retained / declined after N weeks" | "Long-term retention is improved" (without a comparison group) |
| Self-reported checklist actions | "Participants reported completing X actions" | "Households became more prepared" |
| SUS scores | "Mean SUS = … (interpretation per [37])" | "Users found it easy" (as a general claim) |
| Comparative design | "Compared with usual instruction, …" (with limits on design) | Generalisation beyond the institutions sampled |
