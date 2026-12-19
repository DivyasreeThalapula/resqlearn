# Critical review of the ResQLearn paper draft

This is an internal review of `research-paper-draft.md` (version 0.1, 17 December 2026). It is written from the point of view of a sceptical peer reviewer.

---

## 1. Overall verdict

| Question | Assessment |
|---|---|
| Is the paper honest about its evidence? | **Yes.** It reports software verification only and explicitly disclaims claims about effectiveness |
| Is the contribution clear and defensible? | **Moderately.** The contributions are framed as design artefacts plus verification. Novelty is modest, because similar mechanisms exist in general LMSs [20], [21] |
| Ready for a top journal (e.g., IJDRR, *Computers & Education*)? | **No.** These journals will expect empirical evaluation with users. Submitting now would very likely be rejected for lack of user evidence |
| Ready for a work-in-progress or short conference paper? | **Nearly.** Possible after resolving the [CONFIRM] items, re-running the full test suite, adding author details, and condensing to the venue's length and template |
| Main risk | Reviewers asking *"Why not Moodle?"* and *"Where is the evaluation with users?"* |

---

## 2. Strengths

1. **Honest scope.** The paper separates verification from effectiveness, cites the literature on knowledge versus behaviour [7], [8], and avoids preparedness claims.
2. **Grounded in policy and evidence.** Requirements are traced to UNDRR, GADRRRES, UNESCO/UNICEF and NDMA sources, and to evaluation research (Table 2).
3. **Technically precise.** Access rules, the data model and attempt-integrity rules are stated exactly and match the code.
4. **Evidence linked to tests.** Each claimed property maps to named automated tests (Table 7).
5. **Prior art acknowledged.** The paper states that timed quizzes and multi-tenancy are not new.
6. **Future evaluation planned.** The staged, theory-based plan is concrete and includes ethics.
7. **References checked.** Every reference was checked, and unconfirmed details are flagged.

---

## 3. Weaknesses and likely reviewer objections

| # | Objection a reviewer is likely to raise | Severity | Suggested response |
|---|---|---|---|
| W1 | *"There is no evaluation with users. This is a system description."* | **High** | For a journal, run at least study S1 (usability, SUS [37]) and ideally S3 (pilot pre/post test) first. For a conference, target work-in-progress or design tracks and say so explicitly |
| W2 | *"Moodle (or another LMS) already does this."* | **High** | Add a short comparison table based on documentation (features, deployment model, cost, DRR-specific structure). Frame ResQLearn as a domain-specific reference design, not a replacement. Better still, run a small comparison of administrator effort |
| W3 | *"Novelty is engineering, not research."* | Medium–High | Emphasise C1 (requirements derived from the literature) and C5 (a design and protocol that make evaluation possible), and connect the paper to evaluation research [7], [19]. Consider adding scenario items before submitting, which would give a more distinctive DRR contribution |
| W4 | *"Test counts are not evidence of quality."* | Medium | Add one of: mutation testing, branch coverage figures, or a threat-model review. Present the test results as verification of the stated properties, which the paper already does |
| W5 | *"The full suite was not re-run for the paper."* | Medium | Re-run `npm test` on the final commit and update Table 5 with the date and commit |
| W6 | *"The literature review is not systematic."* | Medium | Either state the limitation (as done) or carry out a small, PRISMA-style scoping review of digital DRR-education platforms, especially from 2020 onwards |
| W7 | *"Teacher role is weak; no institution-level learning dashboard."* | Medium | Acknowledge it (as done). The proposed Phase 5–7 work addresses it |
| W8 | *"India-specific relevance is asserted but not shown."* | Medium | Add context: Indian school and college structure, languages, connectivity. If an Indian institution pilots the platform, this becomes a strength |
| W9 | *"Figures are Mermaid diagrams, not publication-quality images."* | Low | SVG exports of all six diagrams are in `figures/`, rendered from the Mermaid sources in the draft. Restyle them (fonts, greyscale) to the venue's requirements, and re-export whenever a diagram's source changes |
| W10 | *"The paper is too long for a conference."* | Low | For an 8-page IEEE format: keep Figures 1, 2 and 5 and Tables 2, 3 and 7; move the rest to an appendix or online supplement |

---

## 4. Missing evidence and information

### 4.1 Must be resolved before any submission

- [ ] **Authors, affiliations and the corresponding author.** Not provided. Do not invent them.
- [ ] **Full test suite re-run** (`npm test`) on the final commit. Record the date, commit, Node version and OS.
- [ ] **Walkthrough of the real application** for Phase 4. It is pending. Optional for the paper, but run it before any demonstration.
- [ ] **Reference [CONFIRM] items:**
  - [18] article number;
  - [8] DOI;
  - [24] volume, issue, pages and author list;
  - [26] volume and issue;
  - [23] DOI.
- [ ] **Full-text reading** of every summarised source (marked † in `literature-review.md`).
- [ ] **`npm audit` re-run**, with the date stated.
- [ ] **AI-use disclosure** wording, following the target venue's policy.
- [ ] **Data and code availability statement.** Decide whether the repository will be public. It must not contain `.env` secrets; the repository already excludes them.
- [ ] **Legal reference** for India's Digital Personal Data Protection Act, if it is kept in the text.

### 4.2 Would substantially strengthen the paper

- [ ] Usability study S1 (SUS [37], task success).
- [ ] Expert review of a sample DRR module and quiz for content validity.
- [ ] Code-coverage report (e.g., using Node's built-in `--experimental-test-coverage`), reported as supporting information only.
- [ ] A small load test of a class-sized concurrent quiz session.
- [ ] A comparison table with one general LMS, based on its documentation.

---

## 5. Accuracy audit of the draft against the code

Every technical statement in the draft was checked against commit `76cca2f`. Points to watch:

| Statement in draft | Status |
|---|---|
| 12 hazard categories; 3 difficulty levels; at most 10 objectives | ✔ `learning.constants.js` |
| Token carries only the user ID; HS256, issuer and audience checked | ✔ `auth.tokens.js` |
| Cookie is HTTP-only, SameSite Lax by default, Secure in production, path `/api` | ✔ `auth.cookies.js`, `config/env.js` |
| bcrypt cost 12; 72-byte limit; dummy hash | ✔ `utils/password.js` |
| Rate limits: 100 per 15 min (API); 10 failed logins per 15 min per IP + email; 50 registrations per hour per IP | ✔ `rateLimiters.js` (defaults; tests use other values) |
| Public sign-up creates a student with no institution | ✔ `auth.service.js` |
| Visibility matrix (Table 3) | ✔ `learning.access.js`, `quiz.service.js`, `quiz.access.js` |
| Quiz defaults: pass 60, attempts 3; limits: time ≤ 300 min, attempts ≤ 20 | ✔ `quiz.constants.js` |
| Exactly-once finalisation with `revision`; up to 3 retries | ✔ `quizAttempt.service.js` |
| Answers saved only before the deadline; `revision` incremented | ✔ `quizAttempt.service.js` (conditional `updateOne`) |
| Test counts 183 unit / 158 integration / 66 suites | ✔ counted per file by running the test runner on 17 Dec 2026 |
| "341 passed" | ⚠ Recorded at the Phase 4 milestone on the development machine. Unit tests re-run here; integration tests not re-run here |
| Lines of code (≈ 4,060 / 5,400 / 3,400) | ✔ measured with `wc -l`; descriptive only |

---

## 6. Publication venues

All details below were checked on 17 December 2026 from official or official-affiliated pages. **Re-check them before choosing a venue.** No venue guarantees acceptance.

### 6.1 Conferences

**ISCRAM 2027 – International Conference on Information Systems for Crisis Response and Management** (best fit for the current state)

- **Scope.** ISCRAM describes itself as a global forum on information systems for crisis management. Past calls for papers included tracks such as "IT solutions for crisis management" and "Usability and universal design of ICT for emergency management".
- **Dates and place.** 6–9 June 2027, Murdoch University, Perth, Western Australia. This was revised from an earlier announcement of 30 May – 2 June 2027.
- **Theme.** "Supporting First Nations and remote communities".
- **Deadlines** (from the ISCRAM association's 2027 timeline):
  - Completed Research (CoRe): **1 December 2026 — already passed**;
  - Work in Progress (WiP) and Practitioner Insights & Perspectives (PiP): **1 February 2027**.
- **Formats** (from the **2026** call; the 2027 limits are **[CONFIRM]**):
  - CoRe: 4,000–8,000 words;
  - WiP: 3,000–6,000 words;
  - PiP: 500–1,000 words.
- **Fit.** A **WiP paper** matches a design-and-verification contribution with planned evaluation.
- **Citation style.** Use the ISCRAM template **[CONFIRM style]**.
- **Fees.** Registration fees not checked.
- Sources: https://iscram.org/category/announcements/ ; https://easychair.org/cfp/iscram2026

**IEEE Global Humanitarian Technology Conference (GHTC)** (good fit; IEEE style)

- **2026 edition:** 7–10 October 2026, University of Colorado Boulder. Paper deadline extended to 13 May 2026. **The 2027 call had not been found at the time of checking** **[CONFIRM]**.
- **Formats (2026):**
  - full papers of 4–8 pages, published and indexed in IEEE Xplore;
  - oral-only abstracts of up to 2 pages, published but not indexed.
- **Relevant thematic areas (2026):**
  - "Education, Communication, and Connectivity";
  - "Disaster Mitigation, Climate Resilience, Preparedness, Response, and Recovery".
- **Citation style.** IEEE, which matches this draft.
- Sources: https://ieee-region6.org/?p=58397 ; https://ieee-region6.org/?p=58544

### 6.2 Journals (after empirical evaluation)

**International Journal of Disaster Risk Science (IJDRS)** — SpringerOpen with Beijing Normal University

- **Scope.** An interdisciplinary, open access journal publishing problem-driven, solution-oriented disaster risk science.
- **Fees — conflicting information:**
  - Springer's page says publication costs are fully sponsored, with no APC for authors;
  - the DOAJ record lists APCs of up to €1,240.
  - **[CONFIRM on the official journal site before submitting.]**
- **Fit.** Best after study S3, with empirical data.
- Sources: https://www.springer.com/13753/ ; https://link.springer.com/journal/13753/aims-and-scope ; https://doaj.org/toc/2192-6395

**International Journal of Disaster Risk Reduction (IJDRR)** — Elsevier

- **Scope.** Includes the development of effective warning and **educational** systems for disaster risk.
- **Fees — conflicting information.** Third-party sources disagree on the publishing model and APC: optional open access at USD 1,920 (2022); USD 3,200; and a June 2026 university listing describes it as fully open access. The official guide for authors could not be retrieved in this session. **[CONFIRM on the official Elsevier page.]**
- **Fit.** Strong, but only with empirical evaluation.
- Sources: https://shop.elsevier.com/journals/international-journal-of-disaster-risk-reduction/2212-4209 ; https://jope.unimelb.edu.au/journal/117935/?q=disaster

**Education and Information Technologies (EAIT)** — Springer; official journal of the IFIP Technical Committee on Education

- **Scope.** The intersection of IT and education at every level, from pre-school to tertiary.
- **Model.** Hybrid open access; open access is optional and the APC is not checked.
- **Fit.** Best after studies S1 and S3, with an educational evaluation.
- Sources: https://link.springer.com/journal/10639/aims-and-scope ; https://oapublishing.mpdl.mpg.de/journals/Record/Springer-10639

### 6.3 Recommended path

1. **Now to 1 Feb 2027:** prepare an **ISCRAM 2027 WiP** submission from this draft. Condense it, keep the integrity and governance design as the core, and present the evaluation plan as future work.
2. **Spring 2027:** if the GHTC 2027 call opens with a similar timeline, a 4–8 page IEEE version is an alternative or follow-up. Check the overlap and dual-submission policies.
3. **After studies S1 and S3:** submit a full journal paper with empirical results to IJDRS, IJDRR or EAIT, depending on whether the results emphasise disaster risk or education technology.

### 6.4 Avoiding predatory venues

- Do not respond to unsolicited "call for papers" emails promising fast publication.
- Check any journal's indexing claims against DOAJ, Scopus or Web of Science records directly, not the journal's own website.
- Check that the publisher is a member of COPE.
- Be wary of acceptance within days, of APCs requested before peer review, and of a scope that covers unrelated fields.
- Consult the team's institutional library or research office.

---

## 7. Questions for the team

1. **Authors and affiliations.** Who are the authors? What are the affiliations, author order and corresponding author?
2. **Target venue and deadline.** Is ISCRAM 2027 WiP (deadline 1 Feb 2027) acceptable, or does the team have another venue or deadline (for example a university requirement)?
3. **Indian context.** Should the paper be framed specifically for Indian schools and colleges (NDMA guidelines), or internationally?
4. **Pilot access.** Is there a realistic prospect of an institution agreeing to a usability pilot (S1) before submission? If so, which institution, and what is its ethics process?
5. **Re-running the suite.** Can the team re-run `npm test` on the final commit and share the summary lines (tests, suites, pass, fail)?
6. **Code availability.** Will the repository be made public (for example on GitHub, with a licence) for the paper's availability statement?
7. **Reference style.** Should the paper keep IEEE style, or switch to the target venue's style now?
