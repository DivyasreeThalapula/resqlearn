# Privacy, consent and data deletion

This document describes how ResQLearn handles personal data: the privacy notice, consent, exporting and deleting a person's data, and the retention of deactivated accounts. It covers GitHub issue #4.

> **Not legal advice, and not a compliance statement.** ResQLearn's learners are mostly school students, many under 18. India's Digital Personal Data Protection Act, 2023 sets extra conditions for children's data, including parental consent. Nothing here claims that ResQLearn meets that Act or any other law.
>
> The features below are the mechanisms the app needs. Every setting, default and piece of notice text marked *to be confirmed* must be confirmed by a qualified privacy or legal adviser (decision D6) **before any pilot with real students**. See [Decisions needing an adviser](#decisions-needing-an-adviser).

## What is stored about a person

| Data | Where | Who can see it |
| --- | --- | --- |
| Name, email, role, institution | `User` | The person; their institution's admins (students and teachers); super admins |
| Password | `User.password` (bcrypt hash only) | Nobody |
| Privacy notice version accepted, and when | `User.privacyNoticeVersion`, `privacyNoticeAcceptedAt`, plus the full history in `ConsentRecord` | The person; their admins; super admins |
| Age group (`under_18`, `18_or_over`, `unknown`) | `User.ageGroup` | Same as above |
| Parent/guardian consent status | `User.guardianConsent`, history in `ConsentRecord` | Same as above |
| Learning progress | `LearningProgress` | The person; their admins (reports); super admins |
| Quiz attempts (questions shown, answers chosen, scores, times) | `QuizAttempt` | The person; their admins; super admins |
| Simulation runs (choices made at each scene, outcome, points, times) | `SimulationRun` | The person; their admins; super admins |
| When the account was deactivated / anonymised | `User.deactivatedAt`, `anonymisedAt` | Admins; super admins |
| Whether and when the email address was confirmed | `User.emailVerificationRequired`, `emailVerifiedAt` | The person; their admins; super admins |
| Email links (verification and password reset) | `EmailToken`: only a SHA-256 hash of the link's token, its purpose and expiry; deleted automatically after it expires (at most 24 hours) | Nobody (used only to check a link) |
| Two-step sign-in (admins) | `User.mfa`: the authenticator secret encrypted with AES-256-GCM, hashes of the recovery codes and whether each was used, when it was turned on | Nobody can read the secret or the codes after setup; the person sees how many recovery codes are left |
| Language and data-saver preferences | `User.preferences` | The person |
| Saved modules and progress waiting to sync | The person's own browser (IndexedDB), per account; removed at sign-out (unsynced progress is kept until it is sent) | Anyone using that browser profile. Not stored by the server or any shared cache |
| Request logs (method, URL, status, request ID) | Hosting platform logs | Operators. No IP addresses, cookies, tokens, passwords or request bodies are logged. |

ResQLearn does **not** store dates of birth. For a minor it stores only an age group, and never a parent's name or contact details. An admin may store an optional *evidence reference* (e.g. a consent form number, at most 100 characters) that points to paperwork the school keeps.

## Privacy notice and acceptance

- **Where it is.** The notice is at `/privacy`. It is readable without signing in and is linked from the sign-up form, the footer of every signed-in page and the sign-in pages. Its text lives in `client/src/features/privacy/privacyNotice.js`.
- **Draft status.** The page shows a banner saying the notice is a **draft, not yet reviewed by a privacy adviser**, and lists the open points marked *[to be confirmed]*.
- **Versions.** The notice has a version (`PRIVACY_NOTICE_VERSION`), defined both in `server/src/modules/privacy/privacy.constants.js` and in the client file. A server unit test fails if the two differ.
- **Recording acceptance.** Every acceptance adds a `ConsentRecord` with the user, their institution, the notice version, the method and the time:
  - `registration`: accepted while signing up;
  - `in_app`: accepted after signing in.
- **Accounts created by an admin** start with no notice accepted. After signing in, and after any forced password change, the user is shown a *Before you start* screen. They must tick *I have read the privacy notice* and accept before using anything else. Accepting the same version twice adds no second record.
- **When the text changes:**
  1. Change the version in both files.
  2. Deploy.

  Everyone is then asked to accept again the next time they use the app.

> The acceptance screen is enforced by the web app. The API records acceptance but does not refuse other requests from users who have not accepted. Whether the API should enforce it too is listed under [decisions](#decisions-needing-an-adviser).

## Public sign-up and age

`PUBLIC_REGISTRATION` controls who may create their own account:

| Value | Effect |
| --- | --- |
| `adults_only` (default) | Sign-up requires ticking *I am 18 or older* (`confirmAdult: true`) and accepting the current notice (`acceptPrivacyNotice: true`, `privacyNoticeVersion`). The account is recorded with age group `18_or_over`. Younger students must be given an account by their school or college. |
| `closed` | `POST /api/auth/register` answers `403` with code `REGISTRATION_CLOSED`. Only institutions create accounts. |

If the client sends an older notice version, sign-up answers `409` with code `PRIVACY_NOTICE_CHANGED`, and nothing is created.

The age confirmation is a self-declaration. ResQLearn does not verify age.

## Students under 18: guardian consent

Students that an institution adds start with age group `unknown`, which is always treated like `under_18`, so nobody is assumed to be an adult.

On the **Students** tab, an institution admin or a super admin uses **Consent** to record:

- the age group;
- for a student who may be under 18, whether a parent or guardian has given consent, with an optional evidence reference.

This calls `PUT /api/institutions/:id/students/:userId/consent`. Each change of consent (given → withdrawn, and so on) adds a `ConsentRecord` naming the admin who recorded it. The student list shows each student's age group and consent status.

`REQUIRE_GUARDIAN_CONSENT` decides what happens until consent is recorded:

| Value | Effect |
| --- | --- |
| `false` (default) | Consent is recorded and shown to admins, but students can use the app either way. |
| `true` | An institution's student who may be under 18 and has no consent recorded can only use "who am I", log out, change password and the privacy routes. Every other API request answers `403` with code `GUARDIAN_CONSENT_REQUIRED`, and the web app shows a *Waiting for consent* screen. |

ResQLearn records that the school says consent was given. It does not collect the consent itself. How consent is obtained, and the evidence kept, are the institution's process, to be agreed with the adviser.

## Exporting one person's data

The export is a JSON file (`resqlearn-data-<id>.json`) containing:

- the account (name, email, role, institution, dates);
- privacy choices and the full consent history;
- learning progress (module, completion and dates);
- quiz attempts, with each question and the learner's chosen answer as text;
- simulation runs: the simulation, run number, status, times, each scene and the choice made there as text, and (for finished runs) the outcome and points.
- whether and when the email address was confirmed, language and data-saver preferences, and whether two-step sign-in is on (never its secret or recovery codes).

It never includes the password hash, session counters, which quiz option was correct, how simulation choices were rated, or other people's data. Responses are `Cache-Control: no-store` and download as attachments.

| Who | How |
| --- | --- |
| The person | **Profile → Download my data** (`GET /api/privacy/my-data`) |
| Institution admin | **Export data** on a teacher or student of their own institution (`GET /api/institutions/:id/{teachers,students}/:userId/export`) |
| Super admin | The same routes (including `admins`), or `GET /api/users/:id/export` for anyone, including public learners |

## Deleting a person's personal data (anonymising)

**Delete data** on the member list, or `POST …/:userId/anonymise` with `{ "confirmEmail": "<their email>" }`. The admin must retype the person's email; a mismatch changes nothing.

Anonymising, which is **irreversible**:

- replaces the name with "Deleted user" and the email with `deleted-<id>@anonymised.invalid`;
- replaces the password with a random unusable one, ends every session, and deactivates the account permanently, so it can never be reactivated, reset or exported again;
- deletes unfinished quiz attempts and unfinished simulation runs;
- deletes any email links (verification or password reset) and removes two-step sign-in data and the email-confirmation status;
- **keeps** finished quiz attempts, finished simulation runs and learning progress, linked to "Deleted user", so statistics and results keep their anonymised numbers. In quiz and simulation results the learner shows as "Deleted user";
- removes the account from member lists and user counts;
- **keeps** consent records (IDs, notice versions, dates and any evidence reference), as evidence that consent was given. Whether to keep them, and for how long, is an [adviser decision](#decisions-needing-an-adviser).

**Who may do it:**

- Institution admins: their own institution's teachers and students.
- Super admins: anyone except super admin accounts (`/api/users/:id/anonymise` covers public learners).
- Nobody can delete their own account this way.
- Teachers and students get `403`; another institution's people answer `404`.

Anonymised quiz attempts and simulation runs still contain the answers and choices made, and the institution. Combined with a small class, this could still point to a person. So the result is *de-identified*, not guaranteed to be anonymous under every legal definition. The adviser should confirm that this is enough.

## Retention of deactivated accounts

- Deactivating an account records `deactivatedAt`; reactivating clears it.
- `DEACTIVATED_ACCOUNT_RETENTION_DAYS` (default **365, a placeholder**) is how long a deactivated account is kept before its personal data is deleted.
- `npm run privacy:retention --prefix server` applies the period. It is **a dry run unless `--apply` is given**:

```bash
npm run privacy:retention --prefix server                     # list accounts past the period (IDs only)
npm run privacy:retention --prefix server -- --apply          # anonymise them
npm run privacy:retention --prefix server -- --start-undated  # accounts deactivated before this release have
                                                              # no date: start their period today
```

The script never touches super admin accounts and prints account IDs only, never names or emails.

Render's Free plan has no scheduled jobs. Until a schedule is agreed, run the script by hand, against production with `MONGODB_URI` set as in [DEPLOYMENT.md](DEPLOYMENT.md#creating-the-first-super-admin), for example once a month. Keep a note of each run. A Render Cron Job (paid) can run it automatically later.

Backups (see DEPLOYMENT.md) still contain anonymised people's data until the backups themselves expire. The adviser should confirm that the backup retention is acceptable.

## Decisions needing an adviser

These are open. The app's current behaviour is in the second column.

| # | Question | Current placeholder |
| --- | --- | --- |
| 1 | Who is the adviser, and who is ResQLearn's privacy contact? (D6) | The notice says *[to be confirmed]* |
| 2 | Final notice text: purposes, hosting providers and countries, rights, complaints, contact | Draft in `privacyNotice.js`, shown with a "draft" banner |
| 3 | Is a self-declared "18 or older" enough for public sign-up, or should public sign-up be closed? | `PUBLIC_REGISTRATION=adults_only` |
| 4 | How institutions obtain verifiable parental consent, and what evidence they keep | Admins record status plus an optional reference |
| 5 | Must students without recorded consent be blocked? | `REQUIRE_GUARDIAN_CONSENT=false` (recorded, not enforced) |
| 6 | Should the API (not only the web app) refuse users who haven't accepted the current notice? | Web app only |
| 7 | Retention period for deactivated accounts, and how often it is applied | 365 days, applied by hand |
| 8 | Is keeping consent records after deletion right, and for how long? | Kept indefinitely |
| 9 | Is de-identification (keeping answers, choices and the institution on quiz attempts and simulation runs) enough? | Kept for statistics |
| 10 | How long logs and backups may hold personal data | Hosting/Atlas defaults |
| 11 | Can a person request deletion directly, and how fast must it happen? | Through their institution or the platform admins |
| 12 | Is it acceptable that saved modules stay readable in the browser of a shared device until the person signs out? | Saved per account and removed at sign-out; a note under "Save for offline" tells learners to sign out on shared devices |

When a decision is made:

1. Change the setting or the text.
2. Bump the notice version if the text changed.
3. Update this table.
