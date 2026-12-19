# ResQLearn: Design, Implementation and Engineering Verification of an Institution-Aware Platform for Structured Disaster Preparedness Education with Integrity-Preserving Formative Assessment

> **Draft status (remove before submission)**
> - Working draft, version 0.1, 17 December 2026. It reflects repository commit `76cca2f` (development Phase 4).
> - Author details below were supplied by the team and are shown as placeholders in square brackets. **Author order is provisional and must be confirmed by the team.** City, country, corresponding author, funding and ethics statements are **[TO BE CONFIRMED BY THE TEAM]**; none have been invented.
> - The educational effectiveness of ResQLearn has **not** been evaluated. This paper reports design and software verification only.
> - Items marked **[CONFIRM]** need checking before submission (see `references.md` and `research-paper-review.md`).

**Authors** (student authors; order provisional — **[AUTHOR ORDER TO BE CONFIRMED BY THE TEAM]**):

1. **Author 1** – [Divyasree Thalapula], [CSE], [CMR College of Engineering and Technology], [divyasree.sva@gmail.com]
2. **Author 2** – [Mohammad Saniya Naaz], [CSE], [CMR College of Engineering and Technology], [saniyanaazmohammad@gmail.com]
3. **Author 3** – [Ningamolla Abhiram], [CSE], [CMR College of Engineering and Technology], [ningamollaabhiram2209@gmail.com]

Institution city and country: **[TO BE CONFIRMED]**
Corresponding author: **[TO BE CONFIRMED]**

---

## Abstract

**Background.** Disaster risk reduction (DRR) education is a recognised pillar of school safety in global and Indian policy. Evaluations of DRR education show two persistent problems:
- knowledge gains do not reliably translate into preparedness;
- programmes are difficult to implement, sustain and evaluate at scale.

Digital approaches reported in the literature are mostly stand-alone interventions such as serious games, virtual reality, web-GIS lessons and mobile apps. They seldom address how schools and colleges would govern shared and local content, protect learner data, or produce assessment records that can be trusted.

**Objective.** We set out to design and implement a web platform that delivers structured disaster preparedness content, records learner progress and provides formative assessment under institution-aware governance. A second objective was to make the platform's integrity and isolation rules explicit and to verify them.

**Method.** Following design science research methodology, we derived platform requirements from policy guidance and from findings in the evaluation literature. We implemented ResQLearn with React, Node.js/Express and MongoDB.

**Design.** The platform combines:
- four roles;
- a two-scope content model (global or institution-specific);
- server-derived institution scoping;
- disaster learning modules with ordered text, image and video lessons, and progress tracking;
- single-answer multiple-choice quizzes with explanations.

Attempt integrity rests on six rules:
- a frozen snapshot of the questions for each attempt;
- locking quiz content once it has been attempted;
- grading on the server only;
- time limits on the server's clock;
- exactly-once finalisation under concurrent requests;
- keeping answer keys hidden until an attempt is submitted.

**Results.** The platform is a working prototype. An automated suite of 341 tests in 66 suites passed at the Phase 4 milestone. It covers authentication, the role and institution authorization matrix, data isolation, content lifecycle rules, progress calculation, and assessment integrity, including concurrent and expired attempts. Static analysis and production builds succeeded.

**Limitations.** These results are software verification only. No learners have used the platform. No claims are made about learning, awareness or preparedness, and no performance, security-audit or usability evaluation has been carried out.

**Contribution.** We contribute:
- an explicit requirements-to-design mapping for institutional DRR-education platforms;
- a verified governance and assessment-integrity design;
- a theory-based protocol for future empirical evaluation.

**Keywords:** disaster risk reduction education; school safety; educational technology; learning management systems; formative assessment; role-based access control; multi-tenancy; design science research.

---

## 1. Introduction

### 1.1 Disaster education is now expected of schools

Disasters disrupt education and endanger children and young people. International frameworks therefore place education at the centre of disaster risk reduction [1].
- The **Sendai Framework 2015–2030** [2] makes understanding disaster risk the first of its four priorities for action.
- The **Comprehensive School Safety Framework (CSSF) 2022–2030** [3] makes risk reduction and resilience education one of the pillars of school safety.
- **UNESCO and UNICEF** guidance describes how DRR should enter school curricula, including learning outcomes, assessment and monitoring [4], [5].
- In **India**, the National Disaster Management Authority (NDMA) issued *School Safety Policy* guidelines in 2016. These set out responsibilities from national to school level [6].

Schools and colleges are therefore expected both to deliver disaster education and to show that they are doing so.

### 1.2 The evidence base is weaker than the policy push

Research on DRR education is extensive, but its evidence base has known weaknesses.
- **Knowledge is not preparedness.** A methodological review of 35 evaluation studies found that effectiveness was mostly judged from knowledge questionnaires. It also found that knowledge gains did not necessarily lead to preparedness actions [7].
- **Awareness is not preparedness.** A later systematic review of 61 studies reached a similar conclusion: school programmes raise awareness, but this may not become preparedness. It also listed recurring barriers, including limited resources, policy gaps and teachers' knowledge [8].
- **Implementation is weak.** Reviews of child-centred DRR identify both effectiveness and patchy implementation as open problems [9], [10].

### 1.3 Digital approaches so far

Digital technologies are often proposed as a response. Most of the work reviewed is of one of two kinds:
- **engagement-oriented interventions**, such as serious games and immersive simulations [11]–[13];
- **single-site evaluations** of particular web or mobile resources [14]–[17].

A review of disaster-management apps reported low adoption and a high rate of apps falling out of use [17]. India-specific work already treats online education as one of the main strategies for school DRR [18].

### 1.4 What is missing

Less attention has gone to the infrastructure an institution needs in order to deliver DRR education digitally over time. Such infrastructure would need to:
- combine curated shared content with locally relevant content;
- keep each institution's learners and records separate;
- produce assessment records that can be trusted and compared across time and settings — which future evaluations would require [7], [19].

General-purpose learning management systems (LMSs) provide many of the necessary mechanisms [20], [21]. However, the DRR-education literature reviewed rarely states requirements of this kind or the design decisions that meet them.

### 1.5 This paper

This paper reports the design, implementation and engineering verification of **ResQLearn**, a web platform for structured disaster preparedness education in schools and colleges. We frame the work as design science research [22].

We make three deliberate restrictions:
1. We present a **design and its software verification**, not an evaluation of learning outcomes. ResQLearn is under development and has not been used by learners.
2. We do **not** claim novelty for generic mechanisms that general LMSs already provide.
3. We contribute:
   - an explicit link from DRR-education requirements to platform design;
   - an institution-aware governance model and an integrity-preserving assessment design, both verified by automated tests;
   - a protocol for the empirical evaluation that would be needed before any claim about preparedness could be made.

### 1.6 Structure of the paper

- §2 sets out the background and problem statement.
- §3 reviews related work.
- §4 states the research gap.
- §5 presents objectives and contributions.
- §6 describes the methodology.
- §7 presents the architecture and implementation.
- §8 reports the functional and technical evaluation.
- §9–§12 discuss the work, its limitations, future work and conclusions.

---

## 2. Background and problem statement

### 2.1 DRR education as an institutional responsibility

Policy places DRR education inside *institutional* structures: national and state authorities, district bodies and individual schools [3], [6].

Curriculum studies across thirty countries found three patterns [5]:
- DRR content is typically confined to a narrow band of subjects;
- it is rarely connected across subjects;
- it is rarely connected across grade levels.

The UNESCO/UNICEF technical guidance [4] responds with a staged process for developing DRR curricula. That process covers learning outcomes, teaching approaches, and assessment, monitoring and evaluation tools.

Two features of this landscape matter for platform design:
1. **Content exists at two levels.** Content is produced at *more than one level*: generic hazard knowledge that applies everywhere, and local material such as a school's own evacuation routes or regional hazards.
2. **Monitoring is part of delivery.** Assessment and monitoring are expected parts of delivering DRR education, not optional extras.

### 2.2 What evaluations of DRR education show

Evaluation research gives a mixed picture.

**Positive findings.**
- Quasi-experimental work associated hazards education with greater knowledge and more household hazard adjustments, without increasing fear [23].

**Critical findings.**
- **Measurement is narrow.** Most evaluations measure knowledge with questionnaires [7].
- **Knowledge does not reliably become action.** Lecture-based school programmes raised risk perception but not pre-disaster action [24].
- **Drills teach only what they practise.** After drills, children knew the practised protective actions but often chose wrong or uncertain actions in unpractised scenarios [25].
- **Theory is often missing.** Theory-based evaluation that links programme activities to household and community outcomes has been proposed but is rarely applied [19].
- **Research fields are separate.** Studies of DRR education and of children's participation in DRR remain largely separate fields [26].

### 2.3 Problem statement

From §2.1–§2.2 and the related work in §3, we derive the problem this work addresses:

> Schools and colleges lack a clearly specified, verifiable digital infrastructure for structured DRR education that (a) supports both shared and institution-specific content under explicit governance, (b) isolates each institution's learners and records, and (c) produces trustworthy, comparable assessment records that future evaluations could use — while not presenting knowledge-assessment scores as evidence of preparedness.

### 2.4 Research questions

- **RQ1.** What requirements for a platform can be derived from DRR policy guidance and the evaluation literature?
- **RQ2.** How can content ownership and visibility be modelled so that global content is shared while institutional content and learner data stay isolated?
- **RQ3.** How can formative multiple-choice assessment be implemented so that scores are computed only on the server, resist tampering and concurrent requests, and remain valid when content changes?
- **RQ4.** How far do automated tests verify these properties, and what remains for empirical evaluation?

---

## 3. Related work and literature review

The full comparison table is in the companion document `literature-review.md`. The review is a structured narrative review, not a systematic one.

### 3.1 DRR education and its evaluation

Reviews generally support the value of disaster education [27]. Critical reviews, however, document three methodological weaknesses [7]–[9]:
- reliance on knowledge measures;
- self-reported preparedness;
- few long-term or behavioural outcomes.

Three further findings shape our design choices:
- **Active learning matters.** Studies recommend active learning and community involvement over lectures [24].
- **Scenarios matter.** Drill evaluations show the value of practising varied scenarios [25].
- **Programme theory matters.** Evaluation frameworks call for explicit programme theory [19].

In India, a systematic review of 67 studies identified four main themes for school-based DRR [18]:
- curriculum integration;
- online education;
- effects on disadvantaged students;
- safe infrastructure.

### 3.2 Digital, game-based and immersive approaches

**Serious games.** Serious games for disaster risk management can create collaborative, engaging experiences. A review of 45 such games found uneven evidence of their effectiveness [11].

**Video games in classrooms.** A study in four New Zealand schools found that classroom use of disaster video games needs careful attention to how teachers and students work with them [12].

**Virtual reality.** Immersive VR serious games for evacuation training are reviewed in [13]. That review proposes a framework linking:
- learning and behavioural outcomes;
- the game environment;
- the participant's experience.

### 3.3 Web, GIS, e-learning and mobile approaches

**Web-GIS materials.** Song et al. [14] used web-GIS DRR materials with embedded quizzes in eight high-school classes in China and Japan (526 students). Scores improved from pre-test to post-test, and the gains differed between delivery formats.

**Digital learning platform.** Sugiyanto et al. [15] used design-based research to build a digital learning platform on disaster mitigation. At one school (72 students), it gave a modest advantage over a control class.

**Mobile apps.** Reviews of mobile apps reach two conclusions:
- an adequate learning framework is lacking [16];
- adoption and engagement are limited, and many apps fall out of use [17].

**What these studies leave out.** These studies show that digital resources can support DRR learning in particular settings. In the work reviewed, however, they rarely describe:
- how many institutions would share, govern and maintain content;
- how learner data are kept separate between institutions;
- how far assessment records can be trusted.

### 3.4 General-purpose learning management systems

General LMSs already implement most of the generic mechanisms used here.
- **Quizzes.** Moodle documents quiz time limits, automatic submission when time expires, limits on attempts, passing grades and configurable review of attempts [20].
- **Multi-tenancy.** Moodle Workplace adds multi-tenancy: each tenant has its own users and learning content, and courses can be shared across tenants [21].

We therefore do not claim these mechanisms as new.

The difference we examine is of another kind. It lies in a lightweight design *specific to DRR education* — a hazard taxonomy, global and institutional content, and school and college roles — whose integrity and isolation rules are stated and verified openly.

A comparison of usability, cost and administrative effort with general LMSs remains future work (§11).

### 3.5 Assessment and feedback

**Testing effect.** Retrieval practice improves long-term retention compared with restudying [28].

**Feedback after multiple choice.** Feedback after multiple-choice tests strengthens their benefits and reduces the false knowledge that wrong options (distractors) can create [29].

**Feedback type and timing.** The effect of feedback depends on its type and timing [30].

**Item writing.** Guidelines for writing multiple-choice items are well established [31].

These findings justify two design choices in ResQLearn:
- giving explanations after submission;
- using multiple-choice questions for formative checks.

They also show what remains unaddressed:
- item quality;
- spaced retrieval;
- scenario-based items.

### 3.6 Access control, multi-tenancy and web security

**Role-based access control (RBAC)** structures permissions around roles [32].

**Multi-tenancy.** Multi-tenant SaaS gains maintenance advantages, but must apply isolation consistently across software layers [33].

**Broken access control.** Broken access control, including insecure direct object references, is the top web application risk category in the OWASP Top 10:2021 [34].

**Building blocks used.** The platform uses two standard building blocks:
- JSON Web Tokens (RFC 7519) [35];
- bcrypt adaptive password hashing [36].

---

## 4. Research gap

The gaps below are stated relative to the literature reviewed.

**G1 – Institutional delivery infrastructure.**
- *Known:* Policy prescribes structured DRR education with assessment and monitoring at institution level [3], [4], [6]. Reviews report persistent implementation barriers [8], [9].
- *Gap:* The digital work reviewed focuses on single interventions [11]–[17]. It seldom specifies a reusable design for governing shared and local DRR content across institutions.

**G2 – Trustworthy assessment records.**
- *Known:* Evaluations need better and more comparable outcome data [7], [19].
- *Gap:* The DRR-technology work reviewed does not examine whether platform-generated assessment records can be trusted. Specifically, it does not examine:
  - who computes scores;
  - whether answers can be seen before submission;
  - whether results stay valid when content is edited;
  - how duplicate or late submissions are handled.

**G3 – Transparent security and governance reporting.**
- *Known:* Platforms that hold data about minors are exposed to the most common class of web vulnerability [34].
- *Gap:* The DRR-technology studies reviewed seldom report their access-control and isolation design or how it was verified.

**Not a gap.** Generic timed quizzes and multi-tenancy are not research gaps [20], [21]. The educational effectiveness of digital DRR platforms is an *open question*; this work does not answer it.

---

## 5. Research objectives and contributions

### 5.1 Objectives

- **O1.** Derive explicit platform requirements from policy guidance and the evaluation literature (RQ1).
- **O2.** Design and implement an institution-aware governance model for DRR content and learner data (RQ2).
- **O3.** Design and implement formative assessment whose records can be trusted (RQ3).
- **O4.** Verify O2–O3 with automated tests, and specify the empirical evaluation still required (RQ4).

### 5.2 Contributions

- **C1 – Requirements traceability.** A table linking platform requirements to policy and evaluation sources, and linking each requirement to its implementation (§6.3).
- **C2 – Governance model.** Two content scopes, four roles, visibility derived on the server from the user record, records hidden with 404, protected fields, and access blocking when an institution is deactivated (§7.4–§7.5).
- **C3 – Assessment-integrity design.** Six integrity rules (§7.8–§7.9): a snapshot of questions per attempt; locking once attempted; grading only on the server with an integer pass rule; time limits on the server's clock; exactly-once finalisation; answer keys hidden until submission.
- **C4 – Verification evidence.** 341 automated tests linked to the properties they verify (§8).
- **C5 – Evaluation protocol.** A theory-based protocol for future empirical evaluation that separates software verification from educational effectiveness (§11 and the companion document `future-work-and-evaluation.md`).

---

## 6. Proposed system and methodology

### 6.1 Research approach

We follow the Design Science Research Methodology (DSRM) of Peffers et al. [22]. DSRM has six activities. Table 1 shows how each was carried out in this study.

**Table 1. DSRM activities in this study**

| DSRM activity [22] | This study |
|---|---|
| 1. Identify problem and motivate | Policy and evaluation literature (§2–§4) |
| 2. Define objectives of a solution | O1–O4; requirements R1–R12 (Table 2) |
| 3. Design and development | Five iterations (Phases 0–4), described in §6.4 |
| 4. Demonstration | A working prototype covering all requirements R1–R12 (§7) |
| 5. Evaluation | **Done:** software verification (automated tests, static analysis, build). **Not done:** educational and usability evaluation, which is planned (§11) |
| 6. Communication | This paper |

### 6.2 Verification versus effectiveness

We separate two kinds of evaluation:
- **Software verification** asks: *does the system behave as specified?* Tests answer it.
- **Educational effectiveness** asks: *does using the system change knowledge, retention, preparedness or behaviour?* Only studies with learners can answer it.

This paper reports only the first. The literature shows that even the second must be handled carefully, because knowledge measures are not preparedness measures [7].

### 6.3 Requirements analysis

Table 2 lists the requirements, their sources and where they are implemented. Requirements R1–R12 were derived from the sources shown, combined with the project brief.

**Table 2. Requirements, sources and implementation**

| ID | Requirement | Source(s) | Implementation (server module) |
|---|---|---|---|
| R1 | Organise DRR content by hazard, with learning objectives and levels of difficulty | [4], [5] | `learning` – 12 hazard categories, 3 difficulty levels, up to 10 objectives per module |
| R2 | Support shared (national/global) content as well as institution-specific content | [3], [6] | Module `scope` ∈ {global, institution} |
| R3 | Let institutions administer their own teachers and students | [6]; implementation barriers [8] | `institutions` – member management by institution admins |
| R4 | Keep each institution's content and learner data separate | [33], [34] | `institutionScope`, `learning.access`, `quiz.access` |
| R5 | Deliver ordered lessons in several media formats | [4] | `lesson` – text, image, video and mixed; ordering |
| R6 | Record each learner's progress | [4] (monitoring) | `progress` – completed lessons and percentage |
| R7 | Provide formative assessment with explanatory feedback | [28]–[30] | `quizzes` – MCQs with explanations shown after submission |
| R8 | Make assessment records trustworthy and comparable | [7], [19] | Snapshot, lock, server-side grading (§7.8–§7.9) |
| R9 | Show assessment results to institution administrators | [4] (monitoring) | Results endpoint scoped by institution |
| R10 | Protect accounts and sessions | [35], [36] | HTTP-only JWT cookie, bcrypt, rate limits |
| R11 | Deny by default; do not reveal records the user may not see | [34] | 404 hiding; role checks; protected fields |
| R12 | Do not present knowledge scores as preparedness | [7], [8] | Wording in the interface and in this paper; no "preparedness score" exists |

### 6.4 Development method and technology

The system was built in five incremental phases:
- **Phase 0:** foundation;
- **Phase 1:** authentication and authorization;
- **Phase 2:** institutions and users;
- **Phase 3:** learning modules, lessons and progress;
- **Phase 4:** quizzes.

Each phase ended with four checks:
- automated tests;
- linting;
- a production build;
- a review of the changes before the phase was committed.

**Technology.**
- **Frontend:** React 19, React Router 7, Tailwind CSS v4 and Vite.
- **Backend:** Node.js (≥ 22.12) and Express 5.
- **Database:** MongoDB, accessed through Mongoose 9. Request validation uses Zod 4.
- **Security libraries:** jsonwebtoken, bcrypt, helmet and express-rate-limit.
- **Tests:** the Node.js built-in test runner with `mongodb-memory-server`, which provides an in-memory MongoDB, including a replica-set mode for transaction tests.

At commit `76cca2f` the repository contains:
- 73 backend source files (≈ 4,060 lines);
- 90 frontend source files (≈ 5,400 lines);
- 27 test files (≈ 3,400 lines).

These are descriptive counts, not quality measures.

---

## 7. System architecture and implementation

### 7.1 Architecture overview

ResQLearn is a three-tier web application (Fig. 1).
- **Client.** The React single-page application talks to a JSON REST API at `/api`.
- **Server.** The Express server is organised by feature. Each feature (auth, users, institutions, learning, progress, quizzes) has its own model, schemas, service, controller and routes. Building the app is kept separate from starting the server, so tests can build the app without a network listener.
- **Request pipeline.** Every request passes through, in order:
  1. security headers;
  2. CORS restricted to the configured client origin, with credentials;
  3. a 1 MB limit on JSON bodies;
  4. cookie parsing;
  5. a general rate limiter;
  6. the feature routers;
  7. a not-found handler and a central JSON error handler.
- **Configuration.** Configuration is validated when the server starts. If it is invalid, the process stops, and only variable names are reported, never their values.

**Figure 1. Overall architecture (as implemented).**

```mermaid
flowchart LR
  subgraph Client["Browser – React SPA (Vite build)"]
    UI["Pages: dashboards, Learn, Module/Lesson, Quizzes,<br/>Quiz attempt, Manage modules/quizzes, Institutions"]
    AC["AuthContext (session state)"]
    AX["API client (axios, withCredentials)"]
    UI --> AC --> AX
  end
  subgraph Server["Node.js / Express 5 API"]
    MW["helmet → CORS (client origin) → JSON ≤1 MB<br/>→ cookie-parser → rate limiter"]
    subgraph F["Feature modules (routes → middleware → controller → service)"]
      AU["auth"]
      IN["institutions & members"]
      US["users"]
      LE["learning modules & lessons"]
      PR["progress"]
      QZ["quizzes & attempts"]
    end
    ODM["Mongoose 9 models<br/>(validation, indexes)"]
    EH["notFound → errorHandler (JSON)"]
    MW --> F
    F --> ODM
    F -. "errors" .-> EH
  end
  DB[("MongoDB<br/>(Atlas in deployment;<br/>in-memory in tests)")]
  AX -- "HTTPS JSON /api<br/>HTTP-only cookie resq_token" --> MW
  ODM --> DB
```

### 7.2 Data model

Fig. 2 shows the persistent entities and their relationships. Five design decisions in the data model matter most.

1. **Ownership is stored on every record that carries content.** Each learning module and quiz stores a `scope` and, for institution scope, an `institution`. Model-level validation enforces that this pair is consistent: a global record has no institution, and an institution record must have one.
2. **Attempts carry their own copy of the questions.** Each quiz attempt embeds a *snapshot* of its questions (text, options, correct option, explanation, marks, order). Grading and results rely only on that copy.
3. **Records also note the learner's institution.** Progress and attempt records store the learner's institution at the time, to allow reporting by institution.
4. **Uniqueness is enforced by the database:**
   - email per user;
   - code per institution;
   - title per institution (or among global modules) for modules;
   - title per module for quizzes;
   - one progress record per user and module;
   - one attempt per (quiz, user, attempt number);
   - a partial unique index allowing at most **one in-progress attempt** per (quiz, user).
5. **Sensitive fields are hidden by default.** Password hashes and correct options are excluded from queries unless explicitly requested, and both are removed again when records are serialised.

**Figure 2. Entity–relationship diagram (Mongoose models).**

```mermaid
erDiagram
  INSTITUTION ||--o{ USER : "has members"
  USER ||--o{ INSTITUTION : "createdBy"
  INSTITUTION ||--o{ LEARNING_MODULE : "owns (scope=institution)"
  LEARNING_MODULE ||--o{ LESSON : "contains (ordered)"
  LEARNING_MODULE ||--o{ QUIZ : "has"
  QUIZ ||--o{ QUIZ_QUESTION : "contains (ordered)"
  USER ||--o{ LEARNING_PROGRESS : "tracks"
  LEARNING_MODULE ||--o{ LEARNING_PROGRESS : "for"
  USER ||--o{ QUIZ_ATTEMPT : "makes"
  QUIZ ||--o{ QUIZ_ATTEMPT : "for"

  USER {
    string name
    string email "unique, lowercase"
    string password "bcrypt hash, select:false"
    enum role "super_admin | institution_admin | teacher | student"
    ObjectId institution "nullable"
    bool isActive
  }
  INSTITUTION {
    string name
    string code "unique, uppercase"
    enum institutionType "school | college"
    bool isActive
  }
  LEARNING_MODULE {
    string title "unique per institution / among globals"
    enum category "12 hazard categories"
    enum difficulty "beginner | intermediate | advanced"
    int estimatedDuration
    string_array learningObjectives "max 10"
    enum scope "global | institution"
    ObjectId institution "null iff global"
    enum status "draft | published"
  }
  LESSON {
    ObjectId module
    enum contentType "text | image | video | mixed"
    string content "plain text"
    string imageUrl "https only"
    string videoUrl "YouTube, Vimeo or file"
    int order
  }
  LEARNING_PROGRESS {
    ObjectId user "unique with module"
    ObjectId module
    ObjectId institution "learner's, at start"
    ObjectId_array completedLessons
    int completionPercentage "floor"
    date completedAt
  }
  QUIZ {
    ObjectId learningModule
    enum scope "copied from module"
    ObjectId institution "copied from module"
    enum status "draft | published"
    int timeLimitMinutes "nullable"
    int passingScore "default 60"
    int maxAttempts "default 3"
    int totalMarks "server-maintained"
    int questionCount "server-maintained"
  }
  QUIZ_QUESTION {
    ObjectId quiz
    string text
    object_array options "exactly 4, distinct"
    ObjectId correctOption "select:false"
    string explanation
    int marks
    int order
  }
  QUIZ_ATTEMPT {
    ObjectId quiz
    ObjectId user
    ObjectId institution "learner's"
    int attemptNumber "unique per quiz+user"
    enum status "in_progress | submitted | expired"
    object_array questions "frozen snapshot"
    map answers "questionId to optionId"
    int revision "optimistic concurrency"
    int scoreObtained
    float percentage "2 d.p."
    bool passed
    date startedAt
    date expiresAt
    date submittedAt
  }
```

### 7.3 Authentication

The authentication flow (Fig. 3) has five steps.

1. **Login.** The server validates the credentials.
   - Passwords are hashed with bcrypt at cost 12 [36].
   - Passwords longer than 72 bytes (counted in UTF-8 bytes) are rejected rather than silently truncated.
   - A placeholder hash is compared when no account matches, so failed logins take similar time whether or not the email exists.
2. **Token.** On success, the server signs an HS256 JWT [35] with a fixed issuer and audience. The token carries **only the user ID** (`sub`).
3. **Cookie.** The JWT is set as a cookie with these properties:
   - HTTP-only, so page scripts cannot read it;
   - `SameSite=Lax` by default;
   - `Secure` in production;
   - limited to the path `/api`.
4. **Every request.** The `authenticate` middleware verifies the token's algorithm, issuer, audience and expiry. It then **reloads the user from the database**. Role, institution and account status are therefore never taken from the token or the client, and changes apply immediately.
5. **Brute-force limits.** Failed logins are rate-limited per (IP address, email) pair, so one person cannot lock out a whole classroom that shares an IP. Registration is rate-limited per IP.

Public registration always creates a **student** with no institution. Every other role is granted through an authorised administrative workflow.

**Figure 3. Authentication and authorization sequence.**

```mermaid
sequenceDiagram
  autonumber
  participant B as Browser (SPA)
  participant A as Express API
  participant DB as MongoDB
  B->>A: POST /api/auth/login {email, password}
  A->>A: rate limit (failed attempts per IP+email)
  A->>DB: find user by email (+password hash)
  A->>A: bcrypt compare (dummy hash if no user)
  alt valid and active
    A-->>B: 200 + Set-Cookie resq_token (HttpOnly, SameSite, Path=/api)
  else invalid
    A-->>B: 401 "Invalid email or password"
  end
  B->>A: GET /api/modules (cookie sent automatically)
  A->>A: verify JWT (HS256, iss, aud, exp)
  A->>DB: load user by sub (must be active)
  A->>DB: check user's institution is active (if any)
  A->>A: authorize(role) and build visibility filter from DB user
  A->>DB: query with visibility filter
  A-->>B: 200 visible modules only
```

### 7.4 Roles and access rules

There are four roles: super admin, institution admin, teacher and student.
- **Route-level checks.** An `authorize(...roles)` middleware checks the role for each route. It is a programming error, caught when routes are defined, to call it with no roles or an unknown role.
- **Record-level checks.** Checks on individual records (which module, quiz or attempt a user may see) are made by *filter functions* computed from the user record loaded from the database. Table 3 summarises them.

**Table 3. Visibility and management rules (as implemented)**

| Role | Global modules and quizzes | Own institution's modules and quizzes | Other institutions' | Manage (edit, publish, delete) | Take quizzes / track progress | See attempt results |
|---|---|---|---|---|---|---|
| Super admin | all (including drafts) | all | all | everything | – | all |
| Institution admin | published | all, including drafts | hidden (404) | own institution's content only | – | learners of own institution (on any quiz) |
| Teacher | published | published | hidden (404) | – | yes | own only |
| Student | published | published | hidden (404) | – | yes | own only |
| Student with no institution (public sign-up) | published | – | hidden (404) | – | yes | own only |

A quiz is visible only if two conditions both hold:
- the quiz passes the visibility filter;
- for anyone other than a super admin, its module is also visible.

So unpublishing a module also hides its quizzes from learners.

### 7.5 Institution-level data isolation

Isolation rests on four rules, applied consistently across features (cf. [33]):

1. **The institution comes from the server.** The institution a user may access is always taken from their own account record. Institution IDs supplied in query strings or request bodies are ignored for scoping, and this is tested.
2. **Unauthorised records look non-existent.** Records the user may not see return **404**, not 403. Changing an ID in a URL therefore reveals nothing about whether the record exists (cf. insecure direct object references [34]). A 403 is returned only for records that are visible but not manageable.
3. **Ownership is derived, never chosen.**
   - When a quiz is created, its scope and institution are copied from its module.
   - Clients that send fields only the server may set (`scope`, `institution`, `status`, totals, authorship) receive **403**.
4. **Deactivation cascades.** When an institution is deactivated, every user of that institution is refused (403) on institution and learning routes, while super admins are unaffected. Deactivated accounts are refused at authentication (401).

### 7.6 Learning modules and lessons

**Module lifecycle (Fig. 4).**
- Modules are created as **drafts**.
- Publishing requires at least one lesson.
- A published module cannot lose its last lesson.
- A module that has quizzes cannot be deleted. Quizzes that learners have attempted cannot be deleted, so such a module must be unpublished instead.

**Module scope and authorship.**
- Super admins create global modules or modules for any active institution.
- Institution admins create modules only for their own institution.

**Lessons.**
- Lessons are ordered from 1 to n. Reordering must list every lesson exactly once.
- A lesson's content type sets what it must contain:
  - text and mixed lessons require text;
  - image and video lessons require their media;
  - mixed lessons also require an image or a video.

**Safe content.**
- Text is stored and shown as plain text, never as HTML.
- Media URLs must be `https` and point to a domain name.
- Video players are built from parsed YouTube or Vimeo IDs, or from direct video files. The raw URLs are never embedded.

**Figure 4. Learning module and lesson lifecycle.**

```mermaid
stateDiagram-v2
  [*] --> Draft: create (super admin / institution admin)
  Draft --> Draft: edit module, add/edit/reorder/delete lessons
  Draft --> Published: publish [≥ 1 lesson]
  Published --> Published: edit, add/reorder lessons, delete lesson [≥ 1 remains]
  Published --> Draft: unpublish (hidden from learners, with its quizzes)
  Draft --> [*]: delete [no quizzes] (lessons and progress removed)
  Published --> [*]: delete [no quizzes]
```

### 7.7 Learner progress

Progress is recorded for learners (students and teachers), one record per learner and module. Learners mark lessons complete or incomplete, and the last lesson opened is recorded.

The completion percentage is calculated as:

  *completion* = ⌊ 100 · |completed ∩ current lessons| / |current lessons| ⌋

This formula has two properties by design:
- **It is rounded down.** The percentage reaches 100 only when every current lesson is complete.
- **It only counts lessons that still exist.** Completions of deleted lessons are ignored.

When lessons are added or removed, every learner's stored percentage for that module is recalculated in one database update, using the same rounding-down rule.

### 7.8 Quiz lifecycle and question management

**Question format.** Quizzes contain single-answer multiple-choice questions. Each question has:
- exactly four options, which must all differ (ignoring letter case);
- exactly one correct option, chosen by index when the question is created;
- an explanation;
- a whole-number mark.

**Quiz settings.**
- Optional time limit (≤ 300 minutes).
- Passing score: 1–100 %, default 60.
- Maximum attempts: 1–20, default 3.

**Lifecycle (Fig. 5).**
- Quizzes start as drafts. Publishing requires at least one question.
- `totalMarks` and `questionCount` are recalculated by the server after every change to the questions.

**Locking.** Once any attempt exists, the questions and the scoring settings (time limit, passing score, maximum attempts) are **locked** (409). Only the title and description can change, and the quiz cannot be deleted.

Together with per-attempt snapshots, locking guarantees two things:
- every recorded result was graded under the rules the learner actually saw;
- all attempts at a quiz are comparable.

The trade-off is that a corrected or improved quiz must be published as a new quiz. Versioning is discussed in §9.

### 7.9 Attempt handling and server-side grading

Fig. 5 shows the attempt workflow.

**Starting an attempt.**
- Expired attempts are closed first.
- If an attempt is already in progress, it is resumed.
- Otherwise the server checks the attempt limit and creates a new attempt, embedding a snapshot of the current questions.
- If two "start" requests arrive at once, the partial unique index lets only one attempt be created. The second request receives the attempt the first one created.

**Learner view.** The in-progress view is built field by field from the snapshot. It never includes correct options, explanations or scores, and it includes the server's current time so the browser can show a countdown.

**Saving answers.**
- Each answer is saved separately.
- The server checks three things:
  - the attempt belongs to the requester (404 otherwise);
  - the question belongs to the attempt;
  - the option belongs to that question.
- The write is a single conditional update. It matches only an in-progress attempt whose deadline has not passed, and it increments a `revision` counter.

**Submitting.**
- The request body must be empty. A body carrying scores or answers is rejected (400).
- The server grades the snapshot against the saved answers using a pure function:
  - each question earns its full marks if the chosen option is correct, otherwise 0 (no negative marking);
  - the percentage is rounded to two decimals;
  - **pass/fail is decided with whole numbers** (*score* × 100 ≥ *passingScore* × *total*), so rounding can never turn a fail into a pass.
- The result is written with a conditional update that matches only while the attempt is still in progress **and** its `revision` is unchanged. Consequently:
  - of two simultaneous submissions, exactly one succeeds; the other receives 409;
  - an answer saved while grading was under way triggers re-grading, up to three times.

**Expiry.**
- Time limits run on the server's clock. The browser's timer is only a display.
- Once an attempt's deadline has passed, saving is refused, and the attempt is closed as *expired* the next time any request touches it. Its answers saved before the deadline are graded, and the deadline is recorded as the submission time.

**Who can work on attempts.**
- Saving and submitting also require the quiz to still be published and visible. Unpublishing a quiz therefore stops work on open attempts.
- Learners can always view their own finished results.

**Results.** After submission the learner sees, for each question:
- the correct option;
- their own choice, or a note that they did not answer;
- the explanation;
- the marks awarded.

This follows the evidence that feedback after multiple-choice tests strengthens learning and corrects errors [29]. Whether it does so for ResQLearn users has **not** been measured.

**Figure 5. Quiz attempt and grading workflow.**

```mermaid
sequenceDiagram
  autonumber
  participant L as Learner (student/teacher)
  participant A as API
  participant DB as MongoDB
  L->>A: POST /api/quizzes/:id/attempts
  A->>DB: quiz visible & published? (else 404)
  A->>DB: close own expired attempts
  alt attempt in progress
    A-->>L: 200 resume (no answers/explanations)
  else attempts used up
    A-->>L: 409
  else
    A->>DB: insert attempt {snapshot of questions, expiresAt}<br/>(unique: one in_progress per quiz+user)
    A-->>L: 201 attempt view + serverNow
  end
  loop each answer
    L->>A: PUT /api/quiz-attempts/:aid/answers {questionId, optionId}
    A->>A: own attempt? question in snapshot? option in question?
    A->>DB: updateOne {status:in_progress, expiresAt>now} $set answer, $inc revision
    A-->>L: 200 (or 409 time is up)
  end
  L->>A: POST /api/quiz-attempts/:aid/submit (empty body)
  A->>A: gradeAttempt(snapshot, answers, passingScore)
  A->>DB: findOneAndUpdate {status:in_progress, revision:r} → submitted + score
  alt matched
    A-->>L: 200 result (correct answers + explanations)
  else already finalised by another request
    A-->>L: 409
  end
```

### 7.10 Security summary

Table 4 maps the threats considered to the controls implemented and the tests that check them. It records *design intent and test coverage*. It is **not** a security evaluation.

**Table 4. Threats, controls and verification**

| Threat (cf. [34]) | Control implemented | Verified by (test area) |
|---|---|---|
| Session theft through script injection | HTTP-only cookie; lesson text shown as plain text; media embedded only from parsed provider IDs | Unit: auth cookies, media URLs |
| Cross-site request forgery | `SameSite` cookie (Lax by default); CORS limited to the client origin | Unit: Secure-flag rule (partial) |
| Privilege escalation through the token or the client | Token carries only the user ID; role and institution reloaded every request; protected fields rejected (403) | Integration: authorization (role change applies immediately), protected fields |
| Insecure direct object reference across institutions | Visibility filters from the database user; 404 hiding | Integration: institution isolation, quiz privacy |
| Leakage of answer keys | Correct options hidden from queries by default and stripped when serialised; in-progress view built field by field | Unit: serializers; integration: attempt start |
| Forged scores | Empty submit body required; pure grading on the server | Integration: "refuses a submission carrying scores" |
| Race conditions (double submit or double start) | Conditional updates with `revision`; partial unique index | Integration: concurrent submit and start |
| Extending the time limit on the client | Server-clock expiry; conditional save | Integration: expiry tests |
| Password guessing | bcrypt cost 12; 72-byte limit; dummy hash for unknown emails; login rate limit | Unit: password; integration: login rate limit |
| Leaking secrets through configuration | Environment validated at start-up; only variable names reported | Not tested automatically |

---

## 8. Functional and technical evaluation

### 8.1 Scope

This section reports **software verification only**. It answers RQ4: how far the specified behaviour, including the properties behind C2 and C3, is confirmed by automated tests. It makes no claim about learning, usability or performance.

### 8.2 Test environment

**How the tests run.**
- Tests use the Node.js built-in test runner.
- **Unit tests** need no database. They cover schemas, access functions, grading, serialisation, tokens, cookies and passwords.
- **Integration tests** start the complete Express application against an in-memory MongoDB, which is created fresh for each test file and never touches a real database. Tests of the institution-provisioning transaction use an in-memory replica set and a standalone server, so that both the transactional path and the fallback path are exercised.

**What was re-run for this paper.**
- The unit suite was re-run on 17 December 2026 at commit `76cca2f`.
- The integration suite could not be executed in the documentation environment, because the MongoDB binary download was blocked there. Its test count was confirmed by test discovery.
- The full-suite result reported below is the one **recorded on the development machine at the Phase 4 milestone**. **[CONFIRM: re-run `npm test` on the final commit before submission and update Table 5.]**

### 8.3 Results

**Table 5. Automated test suite at commit `76cca2f`**

| Suite | Files | Suites | Tests | Result |
|---|---|---|---|---|
| Unit | 16 | 35 | 183 | 183 passed, 0 failed (re-run 17 Dec 2026) |
| Integration | 7 | 31 | 158 | Passed as part of the Phase 4 full run (recorded); not re-run in this environment |
| **Total** | **23** | **66** | **341** | **341 passed (Phase 4 milestone record)** |

The 23 test files exclude 4 helper files.

**History across milestones.** The suite grew with each phase. The recorded full-suite totals are:
- Phase 1: 101 tests;
- Phase 2: 183;
- Phase 3: 266;
- Phase 4: 341.

These are cumulative totals of the whole suite, not separate counts for each phase.

**Table 6. Integration tests by area**

| File | Tests | Areas covered |
|---|---|---|
| auth | 29 | Register, login, current user, logout; security-review additions; login rate limiting |
| authorization | 11 | 401/403 by role; role changes apply immediately; institution isolation; query-string institution IDs ignored; deactivated or missing institutions |
| institutions | 26 | Create (with first admin), list, read, update, status, statistics |
| members | 22 | Teachers and students: adding, updating, activating and deactivating; isolation between institutions; super-admin rights |
| provisioning-fallback | 3 | Creating an institution and its admin without transaction support |
| learning | 35 | Module creation and visibility, management, lessons, progress, existing access restrictions |
| quizzes | 32 | Creation and ownership, visibility, management and locking, attempts, privacy and results |

### 8.4 Properties traced to tests

Table 7 links each property claimed in §7 to the tests that check it. All are integration tests in `quizzes.test.js` or `authorization.test.js` unless marked otherwise.

**Table 7. Properties and the tests that verify them**

| Property | Verifying test(s) |
|---|---|
| Ownership cannot be chosen by the client | "ownership can't be chosen by the client (403)" |
| Institution admins manage only their own institution's content | "institution admin: only in their own institution's modules"; "institution admins can't manage global or other institutions' quizzes" |
| Hidden records answer 404 | "hidden quizzes answer 404 by ID"; "returns 404 when a user changes the ID to another institution's record" |
| Scoping ignores client-supplied institution IDs | "ignores an institution ID supplied in the query string" |
| Role changes take effect immediately | "applies role changes immediately, even for an existing session" |
| Deactivation cascades | "blocks every user of a deactivated institution (403), but not super admins" |
| Answer keys hidden during attempts | "start: questions without answers…" |
| Server-side grading; integer pass rule | "scores correct, incorrect and partial answers by marks, and decides pass/fail on the server"; unit: quiz grading |
| Client cannot submit scores | "refuses a submission carrying scores" |
| Attempt limit | "enforces the maximum number of attempts" |
| Exactly-once finalisation | "counts a duplicate or simultaneous submission only once" |
| Single in-progress attempt | "starting twice at once creates only one attempt" |
| Server-clock expiry | "enforces the time limit on the server…"; "an expired attempt in progress is closed the next time it is looked at"; unit: "expiry uses server time" |
| Lock once attempted | "locks questions and scoring settings once anyone has attempted the quiz" |
| Results survive unpublishing | "results stay intact after the quiz is unpublished" |
| Attempt privacy | "other learners can't read, answer or submit someone else's attempt (404)"; "history shows only your own attempts" |
| Results scoped to the institution | "institution admins see only their institution's results, even on global quizzes; super admins see all" |

### 8.5 Static analysis and build

At the Phase 4 milestone:
- ESLint reported no errors on the frontend;
- the production build of the frontend succeeded;
- every backend source and test file passed a Node.js syntax check;
- `git diff --check` reported no whitespace errors;
- `npm audit` reported 0 known vulnerabilities in the root, client and server packages at the time it was run.

Audit results change over time. **[CONFIRM: re-run before submission.]**

### 8.6 User-interface checks

During Phase 4 development, a scripted browser walkthrough of the quiz workflows was run against a **mock API**, and all 22 of its checks passed. It exercised the user interface only, not the real server or database.

Because of this, we do **not** report it as evidence. A walkthrough of the complete running application is still pending.

### 8.7 What was not evaluated

The following were **not** carried out, and no results are reported for them:
- performance or response-time measurement;
- load or scalability testing;
- penetration testing or independent security review;
- accessibility (WCAG) audit;
- usability study;
- any study with students, teachers or institutions;
- measurement of knowledge, retention, awareness or preparedness;
- validation of the quiz items (difficulty, discrimination, reliability).

---

## 9. Discussion

### 9.1 What the work shows

ResQLearn shows that four DRR-specific requirements can be met in a single, relatively small codebase:
- content at two levels (R2);
- institutional self-administration (R3);
- isolation (R4);
- trustworthy formative assessment (R7–R8).

Its rules are explicit enough to be checked by automated tests.

The governance and integrity rules (C2, C3) are not new mechanisms. Their contribution is that they are:
- **selected** for the setting of DRR education in schools and colleges;
- **stated** precisely;
- **verified**.

We hope this precision helps other teams compare designs and replicate this one.

### 9.2 Relation to the literature

**Data for future evaluation.** The DRR-education literature asks for better evaluation [7], [19]. A platform cannot supply that by itself. It can, however, supply better *data* for it:
- attempts that are graded against frozen questions;
- consistent attempt numbering and timestamps;
- records scoped by institution.

These make pre/post and retention designs feasible without re-keying paper questionnaires.

**Scores measure only knowledge.** ResQLearn's quiz scores measure only the knowledge that the items capture, and the literature is clear that this is not preparedness [7], [8], [24]. We therefore avoid "preparedness score" terminology entirely (R12).

**Different approaches, different goals.** Compared with serious games and VR [11]–[13], ResQLearn trades immersion and practice of behaviour for manageability and coverage. These approaches are better seen as complementary than as competing. A natural extension is to embed scenario items or links to simulations within the same governance and assessment framework (§11).

**Relation to general LMSs.** General LMSs provide similar quiz and tenancy features [20], [21]. ResQLearn's narrower scope — fixed hazard taxonomy, two-scope content, school roles — may lower setup effort for schools. This is a hypothesis, not a finding. It needs a comparative study of administrative effort and usability.

### 9.3 Design trade-offs

**Lock versus versioning.**
- *Benefit:* locking a quiz once it has been attempted keeps all results comparable, and the rule is simple to explain.
- *Cost:* fixing a typo in a question means creating a new quiz.
- *Alternative:* explicit versioning, where results are linked to a quiz version, would keep comparability and allow corrections, at the cost of more complexity.

**404 versus 403.**
- *Benefit:* hiding records the user may not see prevents probing, in line with OWASP guidance [34].
- *Cost:* errors can be harder to diagnose for legitimate users.

**Lazy expiry.**
- *Benefit:* closing expired attempts when they are next touched avoids background jobs.
- *Cost:* an abandoned attempt keeps the status "in progress" until someone accesses it again. Attempt-based reporting must therefore treat "in progress past the deadline" as expired.

**Four options and a single correct answer.**
- *Benefit:* a fixed format simplifies authoring, validation and grading.
- *Cost:* it limits the item types available. The item-writing literature [31] supports careful distractor design, which the platform can encourage but cannot enforce.

**Teachers as learners.**
- *Current state:* treating teachers as learners matches the brief for Phases 3–4.
- *Cost:* it leaves out the teacher workflows (assigning content, viewing class results) that classroom adoption is likely to depend on [12].

---

## 10. Limitations

1. **No empirical evaluation with learners or institutions.** No claims are made about learning, awareness, retention, preparedness, behaviour or usability.
2. **Verification has limits.** It is based on automated tests against an in-memory database. There has been no load, performance, security-penetration or accessibility testing. The full integration suite was last run on the development machine and must be re-run on the final commit.
3. **Assessment validity is unestablished.** Quiz items have no psychometric validation. The quality of the questions depends entirely on their authors.
4. **Some reporting is missing.** Institution-level reporting covers quiz results only. Module progress is not aggregated for administrators, and teachers have no supervisory features.
5. **Content scope is limited.** Lessons are plain text, images or links to videos (no rich text or uploads). The interface is in English only. Offline and low-bandwidth use are not supported.
6. **Versioning is coarse.** Quizzes that have been attempted cannot be corrected.
7. **The literature review has limits.** It was a structured narrative review, not a systematic review. Some sources were summarised from abstracts or publisher records (see `literature-review.md`).
8. **No legal or ethical review yet.** Compliance with data-protection law, such as India's Digital Personal Data Protection Act 2023 **[CONFIRM legal citation]**, and ethics review for studies involving minors are not yet addressed.

---

## 11. Future work

The companion document `future-work-and-evaluation.md` gives the full plan. In summary, future work has three strands.

### 11.1 Platform extensions (ranked)

1. **Scenario-based decision items**, reusing the snapshot and grading engine. These respond to the finding that learners fail in unpractised scenarios [25].
2. **An institution dashboard of learning and assessment**, with data exports that contain no personal identifiers.
3. **Item analysis and data export for research.**
4. **Preparedness checklists** linked to modules.
5. **Teacher features:** classes, assigning content, viewing results.
6. **Quiz versioning, question banks and randomisation.**
7. **Accessibility, Indian languages and low-bandwidth support.**

### 11.2 Empirical evaluation

A staged, theory-based evaluation [19] is planned:
1. **Usability** with teachers and students, using the System Usability Scale [37] and think-aloud sessions.
2. A **pilot** in a few institutions, with pre-test, post-test and delayed post-test knowledge measures, and with item analysis.
3. A **quasi-experimental comparison** with usual instruction, adding scenario-based application measures and self-reported household preparedness actions.
4. An **implementation evaluation:** adoption, fidelity and administrator effort.

Each stage requires ethics approval and parental consent where minors take part.

### 11.3 Engineering evaluation

- Load and response-time testing under realistic class-sized concurrency.
- Independent security review.
- WCAG audit.

---

## 12. Conclusion

We have presented ResQLearn, a web platform for structured disaster preparedness education in schools and colleges, developed using design science methodology. Starting from policy guidance and the DRR-education evaluation literature, we derived explicit platform requirements. We implemented them in two designs:
- an institution-aware governance model;
- an assessment design that keeps records trustworthy.

An automated suite of 341 tests verifies these designs at the Phase 4 milestone.

The work's value is not new mechanisms, which general LMSs already provide. It is three things:
- an explicit, verified link between what DRR education asks of institutions and how a platform can provide it;
- a design that would make future evaluation easier;
- an honest separation between what has been verified and what still needs empirical study.

Whether using ResQLearn improves knowledge, retention or preparedness remains an open question, to be answered by the evaluation programme we propose.

---

## Declarations [TO BE COMPLETED BY THE TEAM]

- **Author contributions (e.g., CRediT):** [TO BE CONFIRMED]
- **Funding:** [TO BE CONFIRMED — state "none" if there was none]
- **Conflicts of interest:** [TO BE CONFIRMED]
- **Ethics:** No human participants were involved in the work reported here. Future studies will require ethics approval. [CONFIRM institutional process]
- **Data and code availability:** [TO BE DECIDED — e.g., repository link or availability on request]
- **Use of AI tools:** An AI assistant was used during software development and in drafting this manuscript. [CONFIRM the exact wording required by the target venue; most publishers require disclosure and do not allow AI tools to be listed as authors.]

---

## References

IEEE style, numbered in order of first citation. Full entries with DOIs and verification notes are in `references.md`.

[1] Q. Ru Gwee, R. Shaw, and Y. Takeuchi, "Disaster education policy: Current and future," in *Disaster Education*, Emerald, 2011, pp. 23–44.

[2] UNDRR, *Sendai Framework for Disaster Risk Reduction 2015–2030*, 2015.

[3] GADRRRES, *Comprehensive School Safety Framework 2022–2030*, 2022.

[4] UNESCO and UNICEF, *Towards a Learning Culture of Safety and Resilience*, 2014.

[5] D. Selby and F. Kagawa, *Disaster Risk Reduction in School Curricula: Case Studies from Thirty Countries*, UNICEF/UNESCO, 2012.

[6] NDMA, *National Disaster Management Guidelines – School Safety Policy*, 2016.

[7] V. A. Johnson et al., *Int. J. Disaster Risk Reduct.*, vol. 9, pp. 107–123, 2014.

[8] H. Seddighi et al., *Disaster Med. Public Health Prep.*, vol. 16, no. 3, pp. 1229–1241, 2022.

[9] K. R. Ronan et al., *Curr. Psychiatry Rep.*, vol. 17, no. 7, 58, 2015.

[10] K. R. Ronan et al., *Aust. J. Emerg. Manag.*, vol. 31, no. 3, pp. 49–58, 2016.

[11] A. Solinska-Nowak et al., *Int. J. Disaster Risk Reduct.*, vol. 31, pp. 1013–1029, 2018.

[12] A. Gampell et al., *J. Geography*, vol. 119, no. 5, pp. 159–170, 2020.

[13] Z. Feng et al., *Comput. Educ.*, vol. 127, pp. 252–266, 2018.

[14] J. Song et al., *Nat. Hazards Earth Syst. Sci.*, vol. 23, pp. 3617–3634, 2023.

[15] Sugiyanto et al., *Contemp. Educ. Technol.*, vol. 16, no. 3, ep521, 2024.

[16] A. G. Liu et al., *Disaster Med. Public Health Prep.*, vol. 11, no. 4, pp. 487–495, 2017.

[17] D. N. Aisyah et al., *Disaster Med. Public Health Prep.*, vol. 20, e15, 2026.

[18] T. Goswami and A. Ahmad, *Eval. Program Plann.*, vol. 112, 2025.

[19] V. A. Johnson et al., *Risk Anal.*, vol. 36, no. 11, pp. 2120–2135, 2016.

[20] Moodle, "Quiz settings," MoodleDocs.

[21] Moodle, "Multi-tenancy," MoodleDocs.

[22] K. Peffers et al., *J. Manag. Inf. Syst.*, vol. 24, no. 3, pp. 45–77, 2007.

[23] K. R. Ronan and D. M. Johnston, *Risk Anal.*, vol. 23, no. 5, pp. 1009–1020, 2003.

[24] K. Shiwaku et al., *Disaster Prev. Manag.*, 2007.

[25] V. A. Johnson et al., *J. Homel. Secur. Emerg. Manag.*, vol. 11, no. 3, pp. 347–373, 2014.

[26] A. Amri et al., *Children's Geographies*, vol. 16, no. 3, pp. 239–251, 2018.

[27] S. Torani et al., *J. Educ. Health Promot.*, vol. 8, p. 85, 2019.

[28] H. L. Roediger III and J. D. Karpicke, *Psychol. Sci.*, vol. 17, no. 3, pp. 249–255, 2006.

[29] A. C. Butler and H. L. Roediger III, *Mem. Cogn.*, vol. 36, no. 3, pp. 604–616, 2008.

[30] J. Hattie and H. Timperley, *Rev. Educ. Res.*, vol. 77, no. 1, pp. 81–112, 2007.

[31] T. M. Haladyna, S. M. Downing, and M. C. Rodriguez, *Appl. Meas. Educ.*, vol. 15, no. 3, pp. 309–333, 2002.

[32] R. S. Sandhu et al., *Computer*, vol. 29, no. 2, pp. 38–47, 1996.

[33] C.-P. Bezemer and A. Zaidman, in *Proc. IWPSE-EVOL*, 2010, pp. 88–92.

[34] OWASP, "A01:2021 – Broken Access Control," 2021.

[35] M. Jones, J. Bradley, and N. Sakimura, RFC 7519, 2015.

[36] N. Provos and D. Mazières, in *Proc. USENIX ATC*, 1999, pp. 81–92.

[37] A. Bangor, P. T. Kortum, and J. T. Miller, *Int. J. Hum.–Comput. Interact.*, vol. 24, no. 6, pp. 574–594, 2008.
