# Literature review: ResQLearn

This review supports the research paper (`research-paper-draft.md`). Reference numbers match `references.md`.

## 1. Scope and method

### 1.1 What kind of review this is

This is a **structured narrative review**. It is **not** a systematic review or a meta-analysis, and the paper must not describe it as one.

Searches were run in December 2026 with general and scholarly web search. They covered nine topics:
- DRR education in schools and colleges, and how it is evaluated;
- child-centred DRR;
- school safety policy (global and Indian);
- serious games and VR for disaster education;
- web, GIS, e-learning and mobile tools for DRR;
- general learning management systems;
- testing and feedback in learning;
- role-based access control and multi-tenancy;
- design science methodology.

### 1.2 Inclusion and checking rules

Sources were included if they were one of the following, and if their bibliographic details could be checked:
- peer-reviewed journal articles or established conference papers;
- official policy and guidance documents (UNDRR, UNESCO/UNICEF, GADRRRES, NDMA);
- authoritative technical standards or documentation (IETF, OWASP, Moodle Docs).

Each source was checked against its publisher page or an official record (see `references.md`).

### 1.3 Limitations of the review

- **Not exhaustive.** Searches were in English only. Databases such as Scopus or Web of Science were not queried directly. Relevant studies may therefore be missing, especially regional and non-English work.
- **Summaries from records, not full texts.** For several papers, the summaries below rest on abstracts, publisher records or repository records rather than full texts. These rows are marked † in the table. Read the full papers before submission.
- **Gap claims are limited.** Because of these limits, any gap claim is worded as *"in the literature reviewed here"*, never as *"no study has…"*.

## 2. Thematic synthesis

### 2.1 Policy context: education as a pillar of disaster risk reduction

The **Sendai Framework 2015–2030** [2] is the main global agreement on disaster risk reduction (DRR).
- It sets four priorities for action. The first is *understanding disaster risk*, which includes building knowledge through education and training.

The **Comprehensive School Safety Framework (CSSF) 2022–2030** [3], coordinated by GADRRRES, organises school safety into pillars.
- One pillar is risk reduction and resilience education.
- It presents an all-hazards, all-risks approach aligned with Sendai and the SDGs.

**UNESCO and UNICEF** [4], [5] address how DRR enters the school curriculum.
- The case studies from thirty countries [5] found that DRR usually sits within a narrow band of subjects, typically the sciences.
- Linkages across subjects and progression across grade levels were uncommon [5].
- The companion technical guidance [4] gives a four-stage curriculum-development process. It also covers learning outcomes, teaching approaches, and planning, assessment and monitoring tools.

**In India**, the NDMA's *School Safety Policy* guidelines (2016) [6] set out duties for national, state, district and school bodies. The Ministry of Education later described these guidelines to states as statutory.

**Reviews of disaster education** argue its importance across vulnerable groups [1], [27]. A 2025 systematic review of school-based DRR in India [18] covered 67 studies from 2000 to early 2024 and grouped them into four themes:
- DRR in the curriculum (the largest share);
- online education as a DRR strategy;
- effects on disadvantaged students;
- safe school infrastructure.

**Relevance to ResQLearn.** These documents establish *why* schools and colleges should provide structured DRR education. Two features are directly relevant:
- They name **assessment and monitoring** as part of curriculum work [4].
- They expect activity at **both national and school level** [3], [6].

ResQLearn's design reflects this by separating platform-wide ("global") content from institution-specific content. However, the documents do not specify how digital platforms should support these goals. That gap is where this work sits.

### 2.2 Evidence on DRR education and how it is evaluated

A large body of work evaluates disaster education for children and young people.

**Early quasi-experimental studies** (Ronan and Johnston [23]) associated hazards education with:
- more hazard-related knowledge;
- more household adjustments;
- without increasing fear.

**Critical reviews show the evidence is weaker than it looks.**
- **Johnson et al.'s methodological review** [7] of 35 studies (38 papers) found three things:
  - Most evidence comes from quantitative questionnaire studies of **knowledge**.
  - Programmes were often called effective because survey answers became more correct.
  - Few studies observed protective *behaviour*. Where knowledge and preparedness actions were both measured, knowledge gains did not necessarily lead to action.
- **Ronan et al.** [9], [10] describe growing and mostly positive evidence, but with remaining problems of:
  - methodological rigour;
  - long-term effectiveness;
  - implementation.
- **Seddighi et al.'s systematic review** [8] (61 studies) concluded that school-based disaster education can raise awareness but does not necessarily translate into preparedness. It named recurring barriers:
  - equipment;
  - funding;
  - policy gaps;
  - teachers' knowledge.
- **Amri et al.** [26] reviewed 48 studies across DRR-education and child-centred DRR research. They argued that the two fields should be brought closer together.

**Studies of particular programmes add detail.**
- In **Nepal**, lecture-based school disaster education raised risk perception but not pre-disaster action. The authors recommended active learning and community involvement [24].
- An evaluation of **ShakeOut drills** in Washington State [25] found something important about drills:
  - Children knew the drilled protective actions well.
  - Many chose wrong or uncertain actions in scenarios that drills rarely practised.
  - This argues for scenario-based practice beyond the routine drill.
- Johnson et al. [19] proposed **theory-based evaluation** (logic models, programme theory matrices) to connect programme outputs to household and community outcomes.

**Implications for ResQLearn.**
1. A platform that delivers lessons and multiple-choice quizzes is, at best, a tool for **knowledge acquisition and checking knowledge**. The literature warns explicitly against treating knowledge scores as evidence of preparedness [7], [8]. ResQLearn's paper must not make that inference.
2. The same literature identifies **implementation and evaluation infrastructure** as weak points [8], [9], [19]. A platform that records structured learning and assessment data could help future evaluations — but only if they are designed for it.
3. Drill-related findings [25] suggest that **scenario-based assessment** would be a valuable future addition. It is not implemented now.

### 2.3 Digital, game-based and immersive disaster education

**Serious games and VR** are the most studied digital approaches.
- **Solinska-Nowak et al.** [11] reviewed 45 non-commercial digital and analogue DRM games.
  - Games can create shared, collaborative experiences and raise awareness.
  - The evidence that they work is mixed, and evaluation methods are often weak.
- **Feng et al.** [13] reviewed immersive VR serious games for building evacuation training. They proposed a framework linking:
  - teaching and behaviour outcomes;
  - the game environment;
  - the participant's experience.
- **Gampell et al.** [12] studied serious disaster video games in four New Zealand schools. Using games well in classrooms requires further attention to how teachers and students actually teach and learn with them.

**Web- and platform-based tools** are reported less often, and usually as single interventions.
- **Song et al.** [14] used web-GIS DRR materials with embedded quizzes:
  - eight high-school classes in China and Japan, 526 students;
  - pre-test/post-test design;
  - scores rose overall, with differences between delivery formats.
- **Sugiyanto et al.** [15] built a digital learning platform for disaster-mitigation empathy:
  - design-based research method;
  - 72 students at one school;
  - a modest advantage over a control class.

**Mobile apps** have been reviewed as well.
- **Liu et al.** [16] found no learning framework adequate for disaster-health apps.
- **Aisyah et al.** [17] reviewed 26 studies covering 77 disaster-management apps. They reported three problems:
  - low adoption;
  - scarce data on user engagement;
  - a high inactivity rate among the apps.

**Implications for ResQLearn.** Digital disaster-education research concentrates on **engaging single interventions** (games, VR, GIS lessons, apps), usually tested at one or a few sites. In the literature reviewed, these studies rarely discuss three things:
- how institutions would manage, distribute or maintain content over time;
- how learner records are separated between institutions;
- whether online assessment results can be trusted.

The app review [17], with its high inactivity rate, also suggests that **sustainability and maintainability** are real concerns for DRR technology.

### 2.4 General-purpose learning management systems

General LMSs already provide most of the generic mechanisms ResQLearn uses. Moodle, for example, documents:
- quiz time limits;
- automatic submission of open attempts when time expires;
- limits on the number of attempts;
- a passing grade;
- configurable review options [20].

Moodle Workplace, a product available through Moodle partners, provides **multi-tenancy**. Each tenant has its own users and learning content, and courses can be shared across tenants [21].

**Implications for ResQLearn.** The paper **cannot** claim novelty for timed quizzes, attempt limits or multi-tenancy as such. A defensible position rests on four points:
1. ResQLearn is a lightweight, domain-specific design for DRR education in schools and colleges, with a hazard taxonomy and both shared and institution-specific content.
2. Its integrity and isolation rules are made explicit, justified and verified by tests.
3. The paper reports these rules openly, which supports replication.
4. The design aims to make DRR education evaluable.

A head-to-head comparison with Moodle (setup effort, cost, usability) has **not** been done. It is listed as future work.

### 2.5 Assessment and feedback

Retrieval practice and feedback are well-established learning mechanisms.
- **Testing effect.** Roediger and Karpicke [28] showed that taking tests improved delayed retention more than restudying.
- **Feedback with multiple choice.** Butler and Roediger [29] showed that feedback after multiple-choice tests strengthened their benefits and reduced the false knowledge that distractors can create.
- **Type of feedback.** Hattie and Timperley [30] synthesised evidence that feedback is powerful, but that its effect depends on its type and timing.
- **Writing good items.** Haladyna, Downing and Rodriguez [31] consolidated guidelines for writing multiple-choice items.

**Implications for ResQLearn.**
- These findings justify the design choice to show the correct answer and an explanation after each submitted attempt.
- They also show the limits of the current design:
  - ResQLearn does not analyse item quality (difficulty, discrimination, distractor performance).
  - It does not use spaced retrieval or scenario items.
  - None of these benefits has been measured in ResQLearn.

### 2.6 Access control, multi-tenancy and web security

**Role-based access control.** RBAC [32] grants permissions through roles rather than to individual users. ResQLearn's four roles follow this model, with an added institution dimension.

**Multi-tenancy.**
- Bezemer and Zaidman [33] discuss the maintenance benefits and risks of multi-tenant SaaS. Isolation between tenants must be enforced consistently across the layers of the software.
- **OWASP** [34] ranks *Broken Access Control* first in its Top 10 (2021). Its examples include insecure direct object references and deny-by-default as a remedy.

**Authentication building blocks.**
- JSON Web Tokens are standardised in RFC 7519 [35].
- bcrypt was introduced as a password hash with an adjustable cost [36].

**Implications for ResQLearn.** These sources anchor the security design (paper §7.3–§7.5 and §7.10). They also make clear that **design and tests are not a security evaluation**. No penetration test or independent security review has been done.

## 3. Literature comparison table

† = summary based on the abstract, publisher record or repository record. Read the full text before submission.

| # | Study | Year | Research focus | Methodology | Key findings (paraphrased) | Limitations / relevance to ResQLearn |
|---|---|---|---|---|---|---|
| [1] | Ru Gwee, Shaw & Takeuchi | 2011 | Disaster education policy | Policy review (book chapter) | International agendas put education at the centre of DRR | Background only |
| [2] | UNDRR – Sendai Framework | 2015 | Global DRR policy | Intergovernmental agreement | Seven targets, four priorities; understanding risk includes education and training | Policy reason for DRR education; says nothing about digital platforms |
| [3] | GADRRRES – CSSF 2022–2030 | 2022 | School safety | Framework built through global consultation | All-hazards approach; risk reduction and resilience education is one pillar | Supports the global plus institution content model; gives no platform guidance |
| [4] | UNESCO & UNICEF – Technical guidance | 2014 | Bringing DRR into curricula | Technical guidance based on 30-country case studies | Four-stage curriculum development; learning outcomes; assessment and monitoring tools | Supports structured modules with objectives, and assessment; describes no digital tools |
| [5] | Selby & Kagawa | 2012 | DRR in school curricula worldwide | Meta-research and document case studies (30 countries) | DRR sits in a narrow band of subjects; little linking across subjects or grades | Shows a need for organised, cross-hazard content; ResQLearn has categories but no grade progression |
| [6] | NDMA – School Safety Policy | 2016 | School safety in India | National policy guidelines | Duties at national, state, district and school level; DRR in the syllabus; capacity building | Indian context; matches institution-level administration; compliance not assessed |
| [7] | Johnson, Ronan, Johnston & Peace | 2014 | How children's disaster education is evaluated | Methodological review of 35 studies | Mostly knowledge questionnaires; little evidence on behaviour; knowledge did not equal action | **Central warning**: quiz scores ≠ preparedness. Shapes ResQLearn's claims and future evaluation |
| [8] | Seddighi et al.† | 2022 | School programmes for natural hazards | Systematic review, 61 studies | Raises awareness, not necessarily preparedness; barriers: equipment, funding, policy, teacher knowledge | Motivates low-overhead institutional tooling; effectiveness gap remains |
| [9] | Ronan et al.† | 2015 | Preparedness of children and families | Critical review | Growing, mostly positive evidence; problems of rigour, long-term effect and implementation | Supports focusing on implementation infrastructure; no effect claimed |
| [10] | Ronan et al.† | 2016 | Child-centred DRR programmes | Review / position paper | Research gaps in effectiveness and patchy implementation | Same implications as [9] |
| [11] | Solinska-Nowak et al. | 2018 | Serious games for DRM | Review of 45 games | Can raise awareness and engagement; evidence of effectiveness is uneven | Different approach (engagement-first); no institutional management |
| [12] | Gampell et al.† | 2020 | Disaster video games in schools | Qualitative, four NZ schools | Classroom use needs attention to teacher and student processes | Teacher workflow matters; ResQLearn's teacher features are minimal |
| [13] | Feng et al. | 2018 | VR serious games for evacuation | Systematic literature review | Framework: teaching/behaviour outcomes, game environment, participant experience | High-fidelity skill training; outside ResQLearn's scope |
| [14] | Song et al. | 2023 | Web-GIS materials for DRR education | Pre/post-test, 8 classes, 526 students (China and Japan) | Scores improved overall; effects differed by delivery format | Closest web-based comparator; a single intervention without multi-institution management |
| [15] | Sugiyanto et al.† | 2024 | Digital platform for disaster-mitigation empathy | Design-based research; quasi-experiment, 72 students | Modest advantage over control (medium effect) | Shows a design-based evaluation pathway; one school, one outcome |
| [16] | Liu et al.† | 2017 | Mobile apps for disaster-health learning | Systematic review, 17 articles | No adequate learning framework for apps | Learning design needs a theory basis |
| [17] | Aisyah et al.† | 2026 | Mobile tech in disaster management | Systematic review, 26 studies, 77 apps | Low adoption; scarce engagement data; many inactive apps | Sustainability and maintainability matter; supports a maintainable architecture |
| [18] | Goswami & Ahmad† | 2025 | School DRR strategies in India | Systematic review (PRISMA), 67 studies | Themes: curriculum, online education, disadvantaged students, infrastructure | Online education is already a theme in India; ResQLearn must show what it adds |
| [19] | Johnson et al. | 2016 | Theory-based evaluation | Methodological article with examples | Proposes logic models and programme theory for evaluation | Frames ResQLearn's future evaluation design |
| [20] | Moodle Docs – Quiz settings | — | General LMS quiz features | Product documentation | Time limits, auto-submission, attempt limits, passing grade, review options | **Prior art**: ResQLearn's quiz mechanisms are not new in themselves |
| [21] | Moodle Docs – Multi-tenancy | — | LMS multi-tenancy | Product documentation | Tenants with separate users and learning content; courses shared across tenants | **Prior art** for tenant isolation and shared content |
| [22] | Peffers et al. | 2007 | Design science methodology | Methodology paper | Six-activity process | Used as the paper's research method |
| [23] | Ronan & Johnston† | 2003 | Hazards education for youth | Quasi-experimental | Education linked to more knowledge and household adjustments, without more fear | Example of an evaluation design ResQLearn could adapt |
| [24] | Shiwaku et al.† | 2007 | School disaster education in Nepal | Surveys in schools | Lectures raise risk perception but not action; recommends active learning and community involvement | ResQLearn's lessons and quizzes are not active learning; scenarios are needed |
| [25] | Johnson et al. (ShakeOut)† | 2014 | Learning from drills | Matched pre/post questionnaires | Good knowledge of drilled actions; many errors in unpractised scenarios | Supports future scenario-based items and drill support |
| [26] | Amri et al.† | 2018 | DRR education vs child-centred DRR | Critical review, 48 studies | The two fields differ; opportunities to combine them | Learners are passive recipients in ResQLearn now; participation is future work |
| [27] | Torani et al.† | 2019 | Importance of disaster education | Literature review | Education described as effective for preparing vulnerable groups | Supportive but non-systematic; methods vary |
| [28] | Roediger & Karpicke | 2006 | Testing effect | Laboratory experiments | Testing improved delayed retention more than restudying | Reason to include quizzes; benefit not measured in ResQLearn |
| [29] | Butler & Roediger | 2008 | Feedback with multiple choice | Experiment | Feedback strengthened benefits and reduced false knowledge from distractors | Reason for showing correct answers and explanations after submission |
| [30] | Hattie & Timperley | 2007 | Feedback | Synthesis of meta-analyses | Feedback is powerful; effect depends on type and timing | Current feedback is task-level only; room to improve |
| [31] | Haladyna, Downing & Rodriguez | 2002 | Writing multiple-choice items | Taxonomy check against textbooks and research | 31 item-writing guidelines | Platform enforces structure only; item quality depends on authors |
| [32] | Sandhu et al. | 1996 | RBAC models | Formal models | Family of RBAC reference models | Basis for the role model |
| [33] | Bezemer & Zaidman | 2010 | Multi-tenant SaaS maintenance | Position / experience paper | Multi-tenancy cuts across layers; isolation must be applied consistently | Supports centralised, server-derived scoping |
| [34] | OWASP Top 10:2021 A01 | 2021 | Web access control risks | Data-driven industry ranking | Broken access control ranked first; includes insecure direct object references | Threat model for 404 hiding and deny-by-default |
| [35] | RFC 7519 | 2015 | JWT | IETF standard | Compact, URL-safe claims format | Session token format |
| [36] | Provos & Mazières | 1999 | Adaptive password hashing | Algorithm design | bcrypt with adjustable cost | Password storage |
| [37] | Bangor, Kortum & Miller | 2008 | System Usability Scale (SUS) | Ten years of SUS data | Guidance for interpreting SUS scores | Planned usability instrument (future work) |

## 4. Similarities and differences between existing work and ResQLearn

| Dimension | Existing work (reviewed) | ResQLearn (verified in the code) |
|---|---|---|
| Purpose | Mostly single interventions to build knowledge or engagement (games, VR, GIS lessons, apps) [11]–[17] | Infrastructure for delivering, tracking and assessing structured DRR content across many institutions |
| Content governance | Rarely discussed in the DRR literature reviewed. General LMSs offer courses and tenants [21] | Two scopes (global and institution). Ownership is derived on the server; publish and draft lifecycle |
| Isolation between institutions | Not discussed in the DRR literature reviewed. Supported in commercial LMS products [21] | Visibility filters on every query; hidden records return 404; deactivating an institution blocks its users |
| Assessment | Paper or online questionnaires used for *research* [7], [14]; LMS quizzes [20] | Single-answer, four-option MCQs with explanations; time limits; attempt limits |
| Trustworthy assessment | Not discussed in the DRR literature reviewed | Server-side grading; question snapshot; lock once attempted; atomic finalisation; server-clock expiry |
| Engagement and experience | Games and VR emphasise experience and simulation [11], [13] | Text, image and video lessons; no simulation or game elements (simulation is a placeholder for a later phase) |
| Evaluation of learning | Pre/post tests, quasi-experiments, design-based research [14], [15], [23] | **None yet**; a future plan exists |
| Evidence of effectiveness | Mixed; knowledge ≠ behaviour [7], [8] | **Not claimed** |

## 5. Gaps that the reviewed literature supports

These gaps are stated cautiously and are developed in `research-gap-and-contributions.md`.

1. **A gap in delivery infrastructure.** Policy frameworks call for structured DRR education with assessment and monitoring [3], [4], [6]. Reviews report barriers to implementation and scaling [8]–[10]. The digital studies reviewed focus on single interventions rather than institution-level infrastructure [11]–[17].
2. **A gap in evaluation readiness.** Evaluations rely mostly on one-off knowledge questionnaires and seldom on behaviour or long-term outcomes [7], [8], [19]. Platforms that keep consistent, comparable assessment records could support stronger designs. In the literature reviewed, assessment integrity and comparability (for example, results staying valid when content changes) are not discussed for DRR tools.
3. **A gap in reporting.** The DRR-technology studies reviewed rarely report governance, isolation or security design, although broken access control is the most common web application risk [34].

**What is not a gap.** Timed quizzes, attempt limits and multi-tenancy each exist in general LMS products [20], [21]. ResQLearn's contribution must therefore be framed as a **domain-specific integration with explicit, verified design rules**, not as new mechanisms.
