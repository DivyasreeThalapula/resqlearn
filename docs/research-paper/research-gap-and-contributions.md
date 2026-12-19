# Research problem, gap and defensible contributions

Reference numbers match `references.md`. All implementation statements were checked against the repository at commit `76cca2f` (Phase 4, committed 17 December 2026).

---

## 1. Research problem

### 1.1 Context

International and national frameworks make DRR education a core part of school safety:
- the Sendai Framework [2];
- the CSSF 2022–2030 [3];
- UNESCO/UNICEF curriculum guidance [4], [5];
- NDMA's *School Safety Policy* guidelines [6].

These frameworks expect two things at once:
- shared guidance at national or global level;
- action and planning at the level of each school.

### 1.2 What the evidence says

Three findings shape this work:

1. **Knowledge and action are different outcomes.** Evaluations mostly measure knowledge through questionnaires, and gains in knowledge do not reliably become preparedness behaviour [7], [8], [24].
2. **Implementation and scaling are persistent weaknesses** [8]–[10]. Seddighi et al. [8] list equipment, funding, policy gaps and teacher knowledge among the recurring barriers.
3. **Digital approaches are mostly single, stand-alone interventions** — serious games, VR, web-GIS lessons, e-learning platforms and mobile apps [11]–[17]. These are usually evaluated at one or a few sites. A review of disaster-management apps reported low adoption and a high inactivity rate [17].

### 1.3 Problem statement

A school or college wanting to deliver DRR education digitally faces a practical problem: it needs an environment that does three things at once.
- **(a) Content.** It combines curated, shared content with its own local content.
- **(b) Isolation.** It keeps its learners' data private from other institutions.
- **(c) Records.** It produces learning and assessment records that can be trusted and compared over time.

These are preconditions for the rigorous, longer-term evaluation that the DRR-education literature calls for [7], [19].

General LMSs provide many generic building blocks [20], [21]. However, in the DRR-education literature reviewed, the requirements for such an environment are not made explicit, and neither is how a design would meet them and be verified.

### 1.4 Central research question

> **How can a web platform for schools and colleges be designed so that structured disaster preparedness content, learner progress and formative assessment are delivered under institution-aware governance, and so that the resulting assessment records are trustworthy, while staying honest about what such a platform can and cannot show about preparedness?**

### 1.5 Sub-questions

| ID | Sub-question | Answered in the paper by |
|---|---|---|
| RQ1 | What requirements for a DRR-education platform can be derived from policy guidance and the evaluation literature? | Requirements analysis (paper §6.3), with a traceability table |
| RQ2 | How can content ownership and visibility be modelled so that global content is shared while each institution's content and learner data stay isolated? | Access model (paper §7.4–§7.5); authorization and isolation tests |
| RQ3 | How can formative MCQ assessment be implemented so that scores are decided on the server, resist tampering and race conditions, and stay valid when content changes? | Quiz design (paper §7.8–§7.9); attempt-integrity tests |
| RQ4 | How far do automated tests verify these properties, and what still needs empirical study? | Evaluation (paper §8); limitations (§10); future work (§11) |

---

## 2. Research gap

These gaps are *supported by* the literature, not proven by it. The review was a structured narrative review, not a systematic one (see `literature-review.md`, §1).

### G1. Infrastructure for delivering DRR education at institution level

**What exists**
- Policy guidance on what DRR education should contain and how curricula should be developed [3], [4], [6].
- Studies of particular programmes and of single digital interventions [11]–[15], [23].

**What is missing (in the literature reviewed)**
- A description of a reusable platform design that serves both shared and institution-specific DRR content.
- Explicit governance of that content: who may author, publish and see what.
- Studies that treat implementation as an infrastructure problem as well as a teaching problem.

**Why it matters**
- Implementation and scaling barriers recur [8], [9].
- Stand-alone tools often fall out of use [17].
- Schools have limited resources and need tools that their administrators can run.

**How ResQLearn responds**
- A two-scope content model (global or institution).
- Four roles.
- Server-derived institution scoping.
- Institution-admin self-management of teachers and students.

**What remains unproven**
- Whether institutions actually adopt the platform or find it manageable.
- Whether it reduces administrative effort compared with existing tools.

### G2. Trustworthy, comparable assessment records for DRR education

**What exists**
- Questionnaire-based knowledge measurement, used mainly as a research instrument [7], [14].
- Generic LMS quiz features [20].
- Learning-science evidence for testing and feedback [28]–[30].

**What is missing (in the literature reviewed)**
- Attention, in DRR-education technology, to whether recorded results can be trusted. Specifically:
  - who computes scores;
  - whether answers can be seen early;
  - whether results stay valid after content edits;
  - whether duplicate or late submissions are handled.

**Why it matters**
- If future studies use platform data, the data must be reliable and comparable across time and institutions.
- The literature already cautions against weak outcome measurement [7], [19].

**How ResQLearn responds**
- Grading is done on the server against a frozen copy of the questions taken when the attempt starts.
- Questions and scoring settings are locked once anyone has attempted a quiz.
- Time limits run on the server's clock.
- Finalisation is atomic and happens exactly once.
- Answer keys stay hidden until the attempt is submitted.
- An integer pass/fail rule removes rounding effects.

**What remains unproven**
- That platform scores are valid or reliable measures of DRR knowledge. This needs item analysis and psychometric validation.
- That scores relate to preparedness behaviour. The literature suggests caution here [7].

### G3. Transparent reporting of governance and security design

**What exists**
- Generic security guidance [32]–[36].
- Commercial multi-tenant LMS products [21].

**What is missing (in the literature reviewed)**
- DRR-education technology papers that report how access control, isolation and data protection were designed and tested, even though these platforms hold data about minors.

**Why it matters**
- Broken access control is the most common web application risk category [34].
- School data concerns children.

**How ResQLearn responds**
- Explicit visibility and management rules.
- 404 for records the user may not see.
- Protected fields that clients cannot set.
- HTTP-only cookie sessions whose role and institution are reloaded from the database on every request.
- Rate limiting.
- Tests that map to each property.

**What remains unproven**
- Resistance to real attacks. No penetration test or independent review has been done.
- Compliance with data-protection law. India's DPDP Act and similar laws have not been assessed.

### What is *not* claimed as a gap

- **Timed quizzes, attempt limits, passing scores, review of attempts and multi-tenancy** all exist in general LMSs [20], [21]. ResQLearn does not introduce new mechanisms here.
- **"No digital platform exists for disaster education"** would be false: see [14], [15], [17], [18].
- **That digital platforms improve preparedness** is the very question the literature flags as under-evidenced. It is not this paper's finding.

---

## 3. Contributions

### 3.1 Contributions that can be defended now

| # | Contribution | Type | Evidence in the repository | How to phrase it in the paper |
|---|---|---|---|---|
| C1 | **Requirements derived from policy and evaluation literature.** A table linking requirements for a school DRR platform to policy sources ([3], [4], [6]) and to findings from evaluation research ([7], [8], [25]) | Conceptual / requirements | The paper's requirements table (§6.3, Table 2), linked to code modules | "We derive and make explicit…" |
| C2 | **An institution-aware content and data governance model.** Two content scopes; four roles; visibility rules derived from the user record on the server; 404 hiding; protected fields; institution deactivation that cascades to its users' access | Design artefact | `learning.access.js`, `institutionScope.js`, `quiz.access.js`, `requireInstitution.js`, `rejectProtectedFields.js`; isolation and authorization integration tests | "We present and verify…", not "novel multi-tenancy" |
| C3 | **An integrity-preserving design for formative MCQ assessment.** Question snapshot per attempt; lock once attempted; server-side pure grading with an integer pass rule; server-clock expiry; atomic exactly-once finalisation using a revision counter; database rules that allow one in-progress attempt per learner and quiz; answer-key confidentiality | Design artefact | `quiz.grading.js`, `quizAttempt.service.js`, `quizAttempt.model.js`, `quiz.serializer.js`; 32 quiz integration test cases, including concurrency and expiry | "We describe a set of integrity rules and their implementation…" |
| C4 | **Engineering verification evidence.** 341 automated tests in 66 suites (unit and integration, run against an in-memory MongoDB) were recorded as passing at the Phase 4 milestone. The unit suite (183 tests in 35 suites) was re-run for this paper. Each verified property is traced to its tests | Evaluation (software verification) | `server/tests/**` | "Functional and security-relevant behaviour is verified by…", never "the system is secure" |
| C5 | **A design that keeps evaluation possible, and an evaluation protocol.** The platform keeps the data needed for a future pre/post, retention and implementation study. A theory-based evaluation plan is proposed, separating software verification from educational effectiveness | Methodological | `QuizAttempt` snapshots, attempt numbers and timestamps; `LearningProgress` timestamps; `future-work-and-evaluation.md` | "We propose…", clearly labelled future work |

### 3.2 Contributions that must NOT be claimed

| Claim to avoid | Why |
|---|---|
| "ResQLearn improves students' preparedness, awareness or retention" | No user study has been done. The literature shows that knowledge ≠ preparedness [7] |
| "Novel multi-tenant architecture" or "novel timed assessment" | Prior art exists in general LMSs [20], [21] |
| "Secure", "scalable", "high-performance" | No security audit, load test or benchmark has been done |
| "Validated assessment instrument" | No item analysis or reliability study has been done |
| "Teachers can monitor their students" | Teachers are currently learners only; no teacher dashboard exists (see §4) |
| "Institution dashboards of learning progress" | Institution statistics count users only. Institution admins see quiz results, but not module progress |

---

## 4. Feature status (checked against the code)

### 4.1 Implemented

| Feature | Where (server) | Notes |
|---|---|---|
| Registration, login, logout, current-user lookup | `modules/auth/*` | Public sign-up always creates a **student** with no institution |
| JWT in an HTTP-only cookie | `auth.tokens.js`, `auth.cookies.js` | HS256; fixed issuer and audience; the token carries only the user ID; cookie limited to `/api` |
| bcrypt password hashing (cost 12) and the 72-byte limit | `utils/password.js` | Dummy hash for unknown emails, so failed logins take similar time |
| Rate limiting | `middleware/rateLimiters.js` | API: 100 requests per 15 min per IP. Failed logins: 10 per 15 min per IP + email. Registration: 50 per hour per IP |
| Four roles; role check on routes | `users/user.roles.js`, `middleware/authorize.js` | super_admin, institution_admin, teacher, student |
| Institutions (create with first admin, edit, activate or deactivate, statistics) | `modules/institutions/*` | Uses a MongoDB transaction where the database supports it, with a fallback otherwise |
| Member management | `institution.routes.js` | Super admins manage institution admins. Super admins and institution admins manage teachers and students |
| Institution isolation helpers | `utils/institutionScope.js` | Institution always taken from the database user; 404 for other institutions' records |
| Learning modules (global or institution; 12 hazard categories; 3 difficulty levels; learning objectives; thumbnail; draft or published) | `modules/learning/*` | Publishing needs at least one lesson. Titles are unique per collection |
| Lessons (text, image, video, mixed; ordering; create, edit, delete) | `lesson.model.js`, `lesson.service.js`, `lesson.ordering.js` | Text is plain text (never HTML). Media must be https; videos restricted to YouTube, Vimeo or direct files |
| Learner progress | `modules/progress/*` | Complete or un-complete a lesson; last lesson opened; percentage rounded down; recalculated when lessons change |
| Quizzes (global or institution, taken from their module) | `modules/quizzes/*` | Draft or published; publishing needs at least one question |
| Single-answer MCQs (exactly 4 options, 1 correct, explanation, marks) | `quizQuestion.model.js` | The correct answer is hidden from queries by default |
| Timed attempts, attempt limits, server-side grading, results with explanations, history | `quizAttempt.*`, `quiz.grading.js` | See C3 |
| Quiz results for institution admins (own institution) and super admins (all) | `listQuizResults`, `attemptAccessFilter` | Includes learner name and email |
| Frontend pages for everything above | `client/src/pages/*`, `client/src/features/*` | React 19, React Router 7, Tailwind v4 |

### 4.2 Partially implemented

| Feature | What exists | What is missing |
|---|---|---|
| Institution-level visibility of *learning* | `LearningProgress` stores the learner's institution, "for future institution reports" | No endpoint or dashboard aggregates progress by institution. Institution statistics count users only |
| Teacher role | Teachers sign in and learn (progress and quizzes) like students | No authoring, no class or group management, no view of students' results |
| Disaster-specific pathways | Modules have hazard categories and difficulty levels; lessons are ordered within a module | No sequence across modules, prerequisites or recommendations |
| Simulations | Placeholder folder `server/src/modules/simulations/` | No code |

### 4.3 Proposed for future development (not implemented)

Scenario-based decision exercises; emergency drill support; preparedness checklists; institutional preparedness dashboards; learning-outcome analytics (item analysis); personalised recommendations; emergency response simulations; question banks and randomisation; versioned quizzes; accessibility and multilingual support; offline or low-bandwidth mode.

The analysis and priorities are in `future-work-and-evaluation.md`.

### 4.4 Differences from the milestone description in the brief

1. **"MongoDB Atlas integration" (Phase 0).** The code accepts any `mongodb://` or `mongodb+srv://` URI. Atlas is the intended deployment, but nothing in the code is specific to Atlas. Tests use an in-memory server.
2. **"Institution-level and Super Admin result visibility" (Phase 4).** This is accurate for *quiz results*. It does **not** extend to learning-module progress (see §4.2).
3. **"Role-based access" for teachers.** Teachers have exactly the same permissions as students in Phases 3–4.
4. **Public registration.** It creates students with *no* institution. They see global content only, unless an administrator links them to an institution.
5. **Phase 4 browser testing.** The milestone notes say the real browser walkthrough is pending, and this is correct.
   - During development, a scripted browser walkthrough was run against a **mock API**: 22 checks passed. It exercised the user interface only, not the real server or database.
   - It is not reported as evaluation evidence.
6. **Test counts by milestone.** The milestone figures (101 → 183 → 266 → 341) are cumulative totals of the whole test suite at each milestone. They are not separate counts per phase.
   - The current suite is 183 unit and 158 integration tests: 341 tests in 66 suites (35 unit and 31 integration).
   - This matches the Phase 4 figure recorded on the development machine.

---

## 5. Recommended additions with the most research value

Ranked by research significance, feasibility and fit with the project. Full analysis is in `future-work-and-evaluation.md`.

1. **Scenario-based decision items**, extending the quiz engine with short hazard scenarios that have one best action.
   - Responds directly to the drill finding that learners fail in unpractised scenarios [25], and to the knowledge-versus-action gap [7].
   - Highly feasible: it reuses the snapshot, lock and grading machinery.
2. **An institution preparedness and learning dashboard** (progress and results by module, hazard and cohort; exportable data with no personal identifiers).
   - Completes G1 and supports the monitoring called for in curriculum guidance [4].
   - Highly feasible: the data already exists.
3. **Item analysis and data export for research** (difficulty, discrimination, distractor choice; linked pre/post attempts).
   - Turns C5 into usable research infrastructure and addresses whether scores are valid (G2).
4. **Preparedness checklists tied to modules**, where learners or households record completed actions.
   - Gives a behaviour-related outcome beyond knowledge [7], [9], but self-reported.
5. **Teacher features** (classes, assigning modules and quizzes, viewing results).
   - Adoption in classrooms depends on teacher workflow [12].
