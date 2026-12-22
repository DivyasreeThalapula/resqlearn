# ResQLearn

[![CI](https://github.com/DivyasreeThalapula/resqlearn/actions/workflows/ci.yml/badge.svg)](https://github.com/DivyasreeThalapula/resqlearn/actions/workflows/ci.yml)

**Learn. Prepare. Respond.**

ResQLearn is a disaster preparedness and response education platform for schools and colleges. Students learn about disasters, practise emergency decision-making through interactive simulations, and institutions track and improve their preparedness.

> **Status:** Phase 4 (quiz management) is complete. For simulations, the backend (models, publish rules and API) is built; the editor, player and starter content follow; see the [roadmap](#roadmap).

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, Vite 8, Tailwind CSS v4, React Router, Axios |
| Backend | Node.js, Express 5 |
| Database | MongoDB Atlas with Mongoose |
| Validation | Zod |
| Auth | JWT in an HTTP-only cookie, passwords hashed with bcrypt |
| Security | helmet, CORS allow-list, rate limiting, JSON body size limit |
| Tests | Node.js built-in test runner, mongodb-memory-server |

## Project structure

```
ResQLearn/
├── client/                         # React + Vite frontend
│   └── src/
│       ├── main.jsx                # mounts AuthProvider + router
│       ├── app/router.jsx          # all routes
│       ├── layouts/                # AuthLayout (login/register), AppLayout (signed-in)
│       ├── pages/                  # Login, Register, Dashboard (per role), institution pages, NotFound
│       ├── routes/                 # ProtectedRoute, PublicOnlyRoute
│       ├── features/auth/          # auth API calls, AuthProvider, useAuth, forms, validation
│       ├── features/institutions/  # institution + people management: API calls, forms, lists
│       ├── features/learning/      # modules, lessons, progress: API calls, forms, cards, lesson viewer
│       ├── features/quizzes/       # quizzes: API calls, quiz/question forms, timer, result view
│       ├── components/ui/          # Button, TextField, Select, Modal, ConfirmDialog, Pagination, ...
│       ├── hooks/                  # useApiData (cancellable loading), useDebouncedValue, ...
│       ├── services/apiClient.js   # the one Axios instance (cookies + error handling)
│       ├── constants/
│       └── index.css               # Tailwind import + brand colour tokens
├── server/                         # Express API
│   ├── src/
│   │   ├── server.js               # entry: validate env → connect DB → listen → graceful shutdown
│   │   ├── app.js                  # Express app: middleware, routes, error handling
│   │   ├── config/                 # env.js (Zod-validated settings), db.js
│   │   ├── middleware/             # authenticate, authorize, requireInstitution, validate (body/params/query),
│   │   │                           # rejectProtectedFields, rateLimiters, notFound, errorHandler
│   │   ├── modules/
│   │   │   ├── auth/               # routes → controller → service, schemas, tokens, cookies
│   │   │   ├── users/              # User model, roles, schemas, service, GET /api/users
│   │   │   ├── institutions/       # Institution model, schemas, service, access middleware,
│   │   │   │                       # routes for institutions and their admins/teachers/students
│   │   │   ├── learning/           # LearningModule + Lesson models, access rules, services, routes
│   │   │   ├── progress/           # LearningProgress model, calculation, routes
│   │   │   ├── quizzes/            # Quiz, QuizQuestion, QuizAttempt models, grading, services, routes
│   │   │   └── simulations/        # Simulation, SimulationRun models, scenario rules, services, routes
│   │   └── utils/                  # ApiError, password, institutionScope, pagination, queryParams,
│   │                               # transaction, mediaUrls (safe image/video links), schemaHelpers
│   ├── scripts/createSuperAdmin.js # creates the first super admin (no API for this)
│   └── tests/
│       ├── unit/                   # no database needed
│       └── integration/            # real API + in-memory MongoDB
├── .nvmrc
└── package.json                    # root scripts
```

Each backend feature module follows the same layout: `*.routes.js` → `*.controller.js` → `*.service.js` → `*.model.js`, with request validation in `*.schemas.js`.

## Prerequisites

- **Node.js 22.12 or newer** (`nvm use` picks up `.nvmrc`)
- npm 10+
- A MongoDB Atlas cluster (or a local MongoDB instance)

## Getting started

```bash
# 1. Install dependencies for root, server and client
npm run install:all

# 2. Create the server environment file and fill in the values
cp server/.env.example server/.env

# 3. Create your first super admin (asks for name, email and a hidden password)
npm run create-super-admin --prefix server

# 4. Start the API (port 5001) and the frontend (port 5173) together
npm run dev
```

Open http://localhost:5173. In development the frontend calls `/api/...` on its own origin and Vite forwards those requests to the API on port 5001, so the browser treats them as one site.

## Environment variables (`server/.env`)

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `NODE_ENV` | no | `development` | `development`, `test` or `production` |
| `PORT` | no | `5001` | API port (the Vite proxy expects 5001) |
| `CLIENT_URL` | no | `http://localhost:5173` (on Render: `RENDER_EXTERNAL_URL`) | Frontend origin allowed by CORS |
| `MONGODB_URI` | **yes** | – | MongoDB connection string, including the database name (e.g. `/resqlearn`) |
| `JWT_SECRET` | **yes** | – | At least 32 random characters |
| `JWT_EXPIRES_IN_HOURS` | no | `24` | Session length (1–720 hours) |
| `COOKIE_SAME_SITE` | no | `lax` | `lax`, `strict` or `none` (see below) |
| `TRUST_PROXY` | no | `0` | Number of reverse proxies in front of the API (see [DEPLOYMENT.md](DEPLOYMENT.md#trust_proxy) before changing it in production) |
| `RATE_LIMIT_USER_PER_15MIN` | no | `300` | Requests per 15 minutes for each signed-in user |
| `RATE_LIMIT_ANON_PER_15MIN` | no | `300` | Signed-out requests per 15 minutes for each IP address |
| `RATE_LIMIT_LOGIN_FAILURES_PER_15MIN` | no | `10` | Failed logins per 15 minutes for each IP address + email |
| `RATE_LIMIT_REGISTER_PER_HOUR` | no | `50` | Sign-ups per hour for each IP address |
| `LOG_LEVEL` | no | `info` (`silent` in tests) | `fatal`, `error`, `warn`, `info`, `debug`, `trace` or `silent` |
| `PUBLIC_REGISTRATION` | no | `adults_only` | `adults_only` (sign-up requires confirming 18 or over) or `closed`; see [PRIVACY.md](PRIVACY.md) |
| `REQUIRE_GUARDIAN_CONSENT` | no | `false` | `true` blocks institution students who may be under 18 until an admin records guardian consent |
| `DEACTIVATED_ACCOUNT_RETENTION_DAYS` | no | `365` (placeholder) | Days a deactivated account is kept before `privacy:retention` anonymises it (30–3650) |
| `EMAIL_ADAPTER` | no | `mock` (development and tests), `disabled` (production) | How emails are sent: `mock` keeps them in memory (never allowed in production), `disabled` sends nothing. A real provider is a pending decision (D8); see [Email](#email-verification-and-password-reset) |
| `EMAIL_FROM` | no | `ResQLearn <no-reply@resqlearn.invalid>` | Sender shown on emails, once a provider is added |
| `MFA_ENCRYPTION_KEY` | **yes in production** | derived from `JWT_SECRET` outside production | 32 random bytes, base64-encoded. Encrypts two-step sign-in secrets (AES-256-GCM). Changing it makes every enrolled authenticator unreadable; see [DEPLOYMENT.md](DEPLOYMENT.md#two-step-sign-in-key) |

The server validates these at startup and refuses to start, listing what is wrong (names only, never values), if anything is missing or invalid.

Never commit `server/.env`. It is ignored by git; only `server/.env.example` (no real values) is tracked. Any variable prefixed with `VITE_` in the client becomes public in the browser bundle, so never put secrets there. The client optionally reads `VITE_API_BASE_URL` (defaults to `/api`).

## Authentication

### How it works

1. **Register** (`POST /api/auth/register`) creates a **student** account. The password is hashed with bcrypt (cost 12) before it is stored. Registration does not log the user in; the app sends them to the login page.
2. **Log in** (`POST /api/auth/login`) checks the password and sets a signed JWT in a cookie named `resq_token`:
   - `HttpOnly`: JavaScript cannot read it, so an XSS bug cannot steal the session.
   - `Secure` in production: only sent over HTTPS.
   - `SameSite=Lax`: not sent with cross-site form posts, which protects against CSRF.
   - `Path=/api`: only sent to the API.
   - Expires after `JWT_EXPIRES_IN_HOURS`.

   The token is never included in a response body.
3. On every protected request, the `authenticate` middleware verifies the token and **loads the user from the database**. The token only contains the user ID and a session version (`ver`), so role changes and deactivations take effect immediately, and the browser can never claim a role.
4. **Session restore:** when the app loads, it calls `GET /api/auth/me`. A `200` means the user is still signed in; a `401` means they are not.
5. **Log out** (`POST /api/auth/logout`) clears the cookie using exactly the same options it was set with.

### Passwords and sessions

- **Session versions.** Each user has a `tokenVersion`, and every login token records the version it was issued with. Changing your password, an admin reset and "sign out of all devices" raise the version, so every older token is rejected (**401**) on its next request. The browser that made the change gets a fresh cookie and stays signed in. Tokens issued before this existed have no `ver` and count as version 0, so nobody was logged out by the upgrade.
- **Change your password** (`PATCH /api/auth/password`, `{ currentPassword, newPassword }`) on the **Profile** page. The new password follows the normal rules and must differ from the current one. A wrong current password gives **400** and changes nothing. Wrong attempts are limited to 5 per 15 minutes per user (**429**).
- **Sign out of all other devices** (`POST /api/auth/sessions/revoke`), also on the Profile page.
- **Admin password reset** (`POST /api/institutions/:id/{admins|teachers|students}/:userId/reset-password`): same permissions as editing that member. The server creates a random 12-character temporary password without look-alike characters, stores only its bcrypt hash, ends the member's sessions, and returns the temporary password **once** in the response (`Cache-Control: no-store`). It is never logged.
- **Choose your own password at first login.** Accounts whose password an admin chose (new members, the first admin created with an institution, and every reset) have `mustChangePassword: true`. They can still log in, but every route except `GET /api/auth/me`, `POST /api/auth/logout` and `PATCH /api/auth/password` answers **403** with `"code": "PASSWORD_CHANGE_REQUIRED"`, and the app shows the "Choose a new password" screen. Public sign-ups and super admins choose their own password and are never flagged. Accounts created before this feature are not flagged.
- **Super admin recovery.** Super admins can't be reset through the API. Run `npm run reset-super-admin-password --prefix server` on a trusted machine: it asks for the email and a hidden new password, and ends that account's sessions.

### Email: verification and password reset

Emails go through a small provider-independent interface (`server/src/modules/email/`). Two adapters exist: `mock` (development and tests; messages are kept in memory and never leave the server) and `disabled`. **No email provider has been chosen yet (D8)**, so production runs with `disabled`: no email is sent, the app hides "Forgot password?" and the verification banner, and resending a verification link answers **503**. (Forgot password still answers its usual `202`, so the response never depends on the account or the setup.) Adding a provider means writing one adapter with a `send({ to, from, subject, text, html })` method and selecting it with `EMAIL_ADAPTER`.

- **Verification.** New public sign-ups get a link valid for 24 hours. Unverified accounts can still use the app; a banner offers to resend the link (3 per hour per user). Accounts created before this feature, and accounts created by institutions, are not asked to verify.
- **Forgot password** (`POST /api/auth/password/forgot`). The answer is always `202` with the same message, whether or not the account exists, and the email is prepared after the response is sent, so the timing reveals nothing either. 5 requests per 15 minutes per IP address + email.
- **Reset links** are valid for **1 hour** and work **once**. Requesting a new link cancels the earlier ones. A successful reset ends every session of the account (including the current one), clears any "must change password" flag, and counts as email verification.
- **Tokens.** 32 random bytes from the operating system's secure generator. Only a SHA-256 hash is stored, and MongoDB deletes expired tokens automatically (TTL index). Links carry the token after `#`, so it is never sent to the server in a page request or kept in server or proxy logs; the page removes it from the address bar straight away. Raw tokens are never logged, and emails in logs are masked (`a***@example.com`).
- **Audit log:** `EMAIL_VERIFICATION_SENT`, `EMAIL_VERIFIED`, `PASSWORD_RESET_REQUESTED` (only for real accounts), `PASSWORD_RESET_COMPLETED`.

### Two-step sign-in (admins)

Institution admins can turn on two-step sign-in with an authenticator app (TOTP: 6-digit codes that change every 30 seconds, RFC 6238). **Super admins must use it**: until they set it up, every route except their profile, sign-out and the setup itself answers **403** with `"code": "MFA_SETUP_REQUIRED"`, and the app opens the setup screen.

1. **Setup** (Profile → Two-step sign-in, or `/mfa/setup`). The app shows the key once, as text and as an `otpauth://` link (there is no QR code yet). After a correct code from the app, two-step sign-in is on and **10 recovery codes** are shown once. Turning it on ends the account's other sessions.
2. **Signing in.** After the password, the server sets only a short-lived challenge cookie (`resq_mfa`, 5 minutes, `Path=/api/auth/mfa`), not a session. `POST /api/auth/mfa/challenge` with a current code or an unused recovery code then starts the session. A challenge token is not a session token and the other way round (different audiences), and sessions of an account with two-step sign-in must carry the `mfa` claim, so no route accepts a password-only session.
3. **Recovery codes** work once each and are stored only as hashes. New codes (which replace all old ones) need a current authenticator code.
4. **Turning it off** (institution admins only) needs the current password **and** a current authenticator code. Super admins can't turn it off.
5. **Lost authenticator and recovery codes:** run `npm run reset-mfa --prefix server` on a trusted machine. It removes two-step sign-in from one account and ends its sessions; a super admin is then asked to set it up again at the next sign-in.

The authenticator secret is encrypted with AES-256-GCM (`MFA_ENCRYPTION_KEY`) and is never returned again after setup. A code can't be used twice. Wrong codes are limited to 5 per 15 minutes per account. Audit log: `MFA_ENROLLMENT_STARTED`, `MFA_ENABLED`, `MFA_VERIFIED`, `MFA_VERIFICATION_FAILED`, `MFA_RECOVERY_CODE_USED`, `MFA_RECOVERY_CODES_REGENERATED`, `MFA_DISABLED`.

If the frontend and API are ever deployed on **different sites** (e.g. `app.vercel.app` and `api.onrender.com`), set `COOKIE_SAME_SITE=none` (which forces `Secure`) and add CSRF protection. Serving both from one domain, with the API under `/api`, keeps the simpler and safer `lax` setting.

### Endpoints

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| GET | `/api/health` | – | Liveness check |
| POST | `/api/auth/register` | – | Create a student account (accepting the privacy notice and confirming 18 or over) |
| POST | `/api/auth/login` | – | Log in; sets the `resq_token` cookie |
| POST | `/api/auth/logout` | – | Clear the session cookie |
| GET | `/api/auth/me` | cookie | Current user, with `mustChangePassword` and `institutionName` |
| PATCH | `/api/auth/password` | cookie | Change your password `{ currentPassword, newPassword }`; ends other sessions |
| POST | `/api/auth/sessions/revoke` | cookie | Sign out of all other devices |
| PATCH | `/api/auth/preferences` | cookie | `{ language?, dataSaver? }` saves the interface language and data saver |
| GET | `/api/auth/capabilities` | – | `{ email: true/false }`: whether emails can be sent |
| POST | `/api/auth/password/forgot` | – | `{ email }`; always `202` with the same message |
| POST | `/api/auth/password/reset` | – | `{ token, newPassword }`; ends every session |
| POST | `/api/auth/email/verify` | – | `{ token }` |
| POST | `/api/auth/email/resend` | cookie | Send a new verification link |
| POST | `/api/auth/mfa/challenge` | `resq_mfa` cookie | `{ code }` or `{ recoveryCode }`; starts the session |
| GET | `/api/auth/mfa` | cookie | Two-step sign-in status and recovery codes left |
| POST | `/api/auth/mfa/setup` | cookie (admins) | Start setup; returns the key once |
| POST | `/api/auth/mfa/enable` | cookie (admins) | `{ code }`; returns the recovery codes once |
| POST | `/api/auth/mfa/disable` | cookie (institution admins) | `{ password, code }` |
| POST | `/api/auth/mfa/recovery-codes` | cookie (admins) | `{ code }`; replaces the recovery codes |

**Register**

```http
POST /api/auth/register
{ "name": "Asha Rao", "email": "asha@example.com", "password": "safePass123",
  "acceptPrivacyNotice": true, "privacyNoticeVersion": "2026-12-draft-1", "confirmAdult": true }
```

```json
201 { "success": true, "message": "Account created successfully. Please log in.",
      "user": { "id": "665f…", "name": "Asha Rao", "email": "asha@example.com", "role": "student",
                "institution": null, "isActive": true, "mustChangePassword": false,
                "privacy": { "noticeVersion": "2026-12-draft-1", "noticeAcceptedAt": "…", "ageGroup": "18_or_over",
                             "guardianConsent": "not_recorded", "waitingForGuardianConsent": false },
                "createdAt": "…", "updatedAt": "…" } }
```

Password rules: at least 8 characters, with at least one letter (in any script: English, Hindi, Telugu, …) and one number. The maximum is **72 bytes**, because bcrypt ignores everything after that. The limit is measured in UTF-8 bytes, not characters: emoji and many non-English letters use 2–4 bytes each. Longer passwords are rejected at registration, never silently truncated, and a login attempt longer than 72 bytes always fails. Emails are trimmed and lower-cased. Unknown fields such as `role`, `institution` or `isActive` are **rejected** (400). Sign-up also needs `acceptPrivacyNotice: true`, the current `privacyNoticeVersion` (an older one answers `409` with code `PRIVACY_NOTICE_CHANGED`) and `confirmAdult: true`; with `PUBLIC_REGISTRATION=closed` it answers `403` with code `REGISTRATION_CLOSED` (see [PRIVACY.md](PRIVACY.md)).

**Login**

```http
POST /api/auth/login
{ "email": "asha@example.com", "password": "safePass123" }
```

```json
200 { "success": true, "message": "Logged in successfully", "user": { … } }
Set-Cookie: resq_token=…; Max-Age=86400; Path=/api; HttpOnly; SameSite=Lax
```

**Errors** always look like `{ "success": false, "message": "…", "requestId": "…", "details": [{ "field": "email", "message": "…" }] }`. `details` is only included for validation errors, and `code` when there is a machine-readable reason (such as `PASSWORD_CHANGE_REQUIRED`). `requestId` matches the `X-Request-Id` header and the server logs.

| Status | When |
| --- | --- |
| 400 | Invalid input (field-level `details`) or malformed JSON |
| 401 | Wrong email/password (always the same generic message), or no/expired/invalid session |
| 403 | Account deactivated, role not allowed, no institution for an institution-only route, or `code: "PASSWORD_CHANGE_REQUIRED"` until an admin-set password is replaced |
| 404 | Unknown route, or a record outside your institution |
| 409 | Email already registered |
| 429 | Too many requests |

### Roles

| Role | How it is created |
| --- | --- |
| `student` | Public registration (no institution), or added to an institution by its admin or a super admin |
| `teacher` | Added to an institution by its admin or a super admin |
| `institution_admin` | Provisioned by a super admin, with a new institution or later |
| `super_admin` | Platform administrator, created with `npm run create-super-admin --prefix server` (no API route) |

Use the middleware on future routes:

```js
router.get("/reports", authenticate, authorize(ROLES.TEACHER, ROLES.INSTITUTION_ADMIN), handler);
```

### Institution data isolation

Every institution-owned query must be scoped with the user's **own** institution, taken from `req.user`. Never use an ID taken from the URL, query string or body for this. (Routes under `/api/institutions/:id` compare the URL's ID with the user's own institution first, in `loadAccessibleInstitution`.)

```js
const lesson = await Lesson.findOne(scopeToInstitution(req.user, { _id: req.params.id }));
if (!lesson) throw ApiError.notFound(); // other institutions' records look like they don't exist
```

`requireInstitution` blocks users who are not linked to an institution, or whose institution has been deactivated (403). `super_admin` can access all institutions.

## Institution & user management

### Permissions

| Action | Super admin | Institution admin | Teacher / Student |
| --- | --- | --- | --- |
| Create institutions, list all institutions, platform statistics | ✅ | – | – |
| View an institution and its statistics | ✅ any | ✅ own only | – |
| Edit name, code, type | ✅ | – | – |
| Edit contact details and address | ✅ | ✅ own only | – |
| Activate / deactivate an institution | ✅ | – | – |
| Add, list, edit, (de)activate institution admins | ✅ | – | – |
| Add, list, edit, (de)activate teachers and students | ✅ any | ✅ own only | – |
| List users across institutions (`GET /api/users`) | ✅ | – | – |

All of this is enforced by the API. The frontend only hides what a role can't use.

### Endpoints

| Method | Path | Who | Description |
| --- | --- | --- | --- |
| GET | `/api/institutions/stats` | super admin | Totals: institutions and users (by role and status) |
| GET | `/api/institutions` | super admin | List: `?page&limit&search&type=school\|college&status=active\|inactive\|all` |
| POST | `/api/institutions` | super admin | Create; optional `admin: { name, email, password }` creates its first admin in the same transaction |
| GET | `/api/institutions/:id` | super admin, own admin | Details |
| PATCH | `/api/institutions/:id` | super admin, own admin | Update (institution admins: contact details and address only) |
| PATCH | `/api/institutions/:id/status` | super admin | `{ "isActive": false }` to deactivate, `true` to reactivate |
| GET | `/api/institutions/:id/stats` | super admin, own admin | Admins, teachers and students: total, active, inactive |
| GET / POST | `/api/institutions/:id/admins` | super admin | List / add institution admins |
| PATCH | `/api/institutions/:id/admins/:userId` | super admin | Update `{ name, email, isActive }` |
| POST | `/api/institutions/:id/{admins\|teachers\|students}/:userId/reset-password` | same as updating that member | Reset to a temporary password, returned once |
| GET / POST | `/api/institutions/:id/teachers` | super admin, own admin | List (`?page&limit&search&status`) / add teachers |
| PATCH | `/api/institutions/:id/teachers/:userId` | super admin, own admin | Update `{ name, email, isActive }` |
| GET / POST | `/api/institutions/:id/students` | super admin, own admin | List / add students |
| PATCH | `/api/institutions/:id/students/:userId` | super admin, own admin | Update `{ name, email, isActive }` |
| GET | `/api/users` | super admin | All users: `?page&limit&search&status&role&institution` |
| GET | `/api/institutions/:id/{admins\|teachers\|students}/:userId/export` | same as updating that member | Download that person's data as JSON |
| POST | `/api/institutions/:id/{admins\|teachers\|students}/:userId/anonymise` | same as updating that member | Delete their personal data `{ confirmEmail }`; irreversible |
| PUT | `/api/institutions/:id/students/:userId/consent` | super admin, own admin | `{ ageGroup, guardianConsent, reference? }` |
| GET / POST | `/api/users/:id/export`, `/api/users/:id/anonymise` | super admin | The same for any account, including public learners (super admins can't be anonymised) |

Lists return `{ success, institutions | users, pagination: { page, limit, total, totalPages } }`. Single records return `{ success, institution }` or `{ success, user }`.

**Create an institution with its first administrator**

```http
POST /api/institutions
{
  "name": "Government High School", "code": "ghs-hyd-01", "institutionType": "school",
  "email": "office@ghs.edu.in", "phone": "+91 40 2345 6789", "website": "https://ghs.edu.in",
  "address": { "city": "Hyderabad", "state": "Telangana", "country": "India" },
  "admin": { "name": "Ravi Kumar", "email": "ravi@ghs.edu.in", "password": "TempPass123" }
}
```

```json
201 { "success": true, "message": "Institution and administrator created",
      "institution": { "id": "…", "name": "Government High School", "code": "GHS-HYD-01", "isActive": true, … },
      "admin": { "id": "…", "role": "institution_admin", "institution": "<institution id>", … } }
```

**Adding people:** `POST /api/institutions/:id/teachers` (or `/students`, `/admins`) takes `{ name, email, password }`.

### Rules and safeguards

- **Server-assigned roles and institutions.** The role comes from the URL (`/teachers` creates teachers), and the institution comes from the checked URL ID, never from the request body. `role`, `institution`, `isActive` and other unknown fields are rejected (400).
- **Isolation.** An institution admin who changes the ID in a URL gets **404**, so other institutions are neither readable nor revealed. Changing a `userId` to someone from another institution, or with another role, also gives 404. Super admin accounts can never be changed through these routes.
- **Protected institution fields.** If an institution admin sends `name`, `code`, `institutionType`, `isActive` or `createdBy`, the request is refused with **403**.
- **Deactivated institution.** Its admins, teachers and students get **403** on every institution route. Nobody, including super admins, can add people to it until it is reactivated (**409**). Super admins can still view, edit and reactivate it. Users can still log in, but they can't reach institution features.
- **Deactivated user.** Their session stops working immediately (**401**), because every request re-checks the account.
- **Codes and emails.** Institution codes are stored in upper case and must be unique (**409**). Emails must be unique across the whole platform (**409**).
- **Atomic provisioning.** An institution and its first admin are saved in one MongoDB transaction: both or neither. MongoDB Atlas supports transactions. On a standalone local MongoDB without transactions, the server falls back to deleting the new institution if the admin can't be created.
- **Temporary passwords.** Admins set a starting password and share it with the person, who must choose their own at first login. Admins can also reset a member's password; the app shows the new temporary password once. There is no email invitation or self-service "forgot password" yet.
- **Search.** Search text is matched literally and case-insensitively; special characters can't form patterns.

### Rate limits

Students in one school usually share a single public IP address, so limits are counted **per signed-in user** wherever possible. The first four numbers below can be changed with the environment variables listed above; the others are fixed.

| Limit | Default | Counted per |
| --- | --- | --- |
| All `/api` requests, signed in | 300 per 15 minutes | user |
| All `/api` requests, signed out | 300 per 15 minutes | IP address |
| Failed logins | 10 per 15 minutes | IP address + email |
| Registrations | 50 per hour | IP address |
| Wrong current password when changing your password | 5 per 15 minutes | user |
| Forgot password | 5 per 15 minutes | IP address + email |
| Wrong or used reset and verification links | 20 per 15 minutes | IP address |
| Resending the verification email | 3 per hour | user |
| Wrong two-step codes (sign-in, enabling, disabling, new recovery codes) | 5 per 15 minutes | account |

- A request counts as signed in only if its login cookie carries a correctly signed token. Only the signature is checked, with no database lookup, so a forged or expired cookie counts as signed out.
- `/api/health` is never limited.
- A blocked request gets **429** with the usual error body, including its `requestId`.
- **One server only.** Counters are kept in the server's memory: they reset when it restarts and aren't shared between servers. Before running more than one API server, give every limiter a shared store (for example Redis with `rate-limit-redis`, or MongoDB with `rate-limit-mongo`).

### Logging and request IDs

- The API logs with [pino](https://getpino.io): one JSON line per entry in production (searchable on most hosting platforms) and readable text in development. Set the level with `LOG_LEVEL`.
- **Every request gets an ID.** It is returned in the `X-Request-Id` header and as `requestId` in every error response, so a user can quote it and an administrator can find the matching log lines. An `X-Request-Id` sent by a proxy is reused if it is at most 64 letters, digits, `.`, `_` or `-`; otherwise a new one is created. The web app shows it as "Reference: …" on server errors.
- **Each request is logged** with only its ID, method, URL, status and duration: `info` for success, `warn` for 4xx and `error` for 5xx. `/api/health` is not logged.
- **Never logged:** request or response bodies, headers (so no cookies or tokens), IP addresses, passwords, temporary passwords or password hashes. Cookie, authorization and password fields are also redacted if they ever reach the logger. Tests check this.
- **Server errors** (5xx) are logged with the full error and stack trace; the client only gets "Internal server error" and the request ID.
- **Error tracking** (for example Sentry) is not set up yet. That decision is open and depends on the hosting choice.

### Errors in the web app

- If a page crashes, the app shows "Something went wrong" with **Reload** and **Go to home** buttons instead of a blank page. Error details appear only in development, and stack traces never appear.
- If a page's code fails to load because a new version was deployed while the tab was open, the app reloads once to get it. If that doesn't help, it shows "A new version of ResQLearn is available" with a Reload button.
- Opening a page your role can't use shows "You don't have access to this page" instead of silently sending you to the dashboard.

## Learning modules

### Global and institution modules

Every module has an owner, stored as `scope` plus `institution`:

| `scope` | `institution` | Managed by | Seen by (once published) |
| --- | --- | --- | --- |
| `global` | always `null` | super admins | everyone |
| `institution` | always set | that institution's admins and super admins | that institution's users only |

The database model enforces this pairing: a global module can't hold an institution, and an institution module can't be missing one. Modules start as **drafts**. Only the people who manage a module can see its drafts. Publishing needs at least one lesson.

A module has a title, description, **category**, **difficulty** (`beginner`, `intermediate`, `advanced`), estimated duration in minutes, an optional https thumbnail, and up to 10 learning objectives. Titles must be unique per audience: globally, or within one institution. Titles are compared case-insensitively and ignoring extra spaces.

**Disaster categories:** `earthquake`, `flood`, `cyclone`, `fire`, `landslide`, `tsunami`, `drought`, `heatwave`, `lightning`, `industrial_accident`, `biological_hazard`, `other`. Input such as "Industrial accident" is normalised. To add a category, append it in `server/src/modules/learning/learning.constants.js` and `client/src/features/learning/constants.js`.

### Lessons

Each lesson belongs to one module and has a title, an optional short description, a content type, an order (1, 2, 3, …, set by the server) and an estimated duration.

| Content type | Needs |
| --- | --- |
| `text` | lesson text (plain text, up to 20,000 characters) |
| `image` | an image URL (text optional, e.g. a caption) |
| `video` | a video URL (text optional) |
| `mixed` | lesson text and an image and/or a video |

**Media safety:**
- Links must be `https://` on a public domain name; IP addresses, `localhost`, `javascript:` and `data:` are rejected.
- Videos must be YouTube or Vimeo links, or direct `.mp4`, `.webm` or `.ogg` files.
- The app never embeds a raw URL. It builds the player address from the parsed video ID, using `youtube-nocookie.com` or `player.vimeo.com`.
- Lesson text is shown as plain text and never interpreted as HTML.

### Permissions

| Action | Super admin | Institution admin | Teacher / Student |
| --- | --- | --- | --- |
| View published global modules and lessons | ✅ | ✅ | ✅ |
| View own institution's published modules | ✅ all | ✅ (and drafts) | ✅ |
| Create global modules | ✅ | – | – |
| Create institution modules | ✅ any institution | ✅ own only | – |
| Edit, publish/unpublish, delete modules; add, edit, delete, reorder lessons | ✅ all | ✅ own institution's only | – |
| Track own progress | – | – | ✅ |

- Hidden modules (drafts, other institutions' modules, deleted modules) answer **404**, so changing an ID reveals nothing.
- Modules you can see but not manage answer **403** to change attempts, for example an institution admin editing a global module.
- `scope`, `institution`, `status`, `createdBy` and `updatedBy` can't be sent in an edit (**403**). Institution admins can't send `scope` or `institution` at all.
- Users of a deactivated institution get **403** on all learning routes. Users without an institution (public sign-ups) see published global modules only.

### Endpoints

| Method | Path | Who | Description |
| --- | --- | --- | --- |
| GET | `/api/modules` | anyone logged in | Modules you may see: `?page&limit&search&category&difficulty&scope&status&institution` (filters only narrow results) |
| POST | `/api/modules` | super admin, institution admin | Create (as a draft). Super admins send `scope` (and `institution` when `scope` is `institution`) |
| GET | `/api/modules/:id` | anyone who can see it | Details, with `lessonCount` and `canManage` |
| PATCH | `/api/modules/:id` | managers | Update title, description, category, difficulty, duration, thumbnail, objectives |
| DELETE | `/api/modules/:id` | managers | Delete the module, its lessons and all progress in it. Refused (409) while the module has quizzes or simulations |
| PATCH | `/api/modules/:id/status` | managers | `{ "status": "published" }` or `{ "status": "draft" }` |
| GET | `/api/modules/:id/lessons` | anyone who can see it | Lesson summaries in order |
| POST | `/api/modules/:id/lessons` | managers | Add a lesson at the end |
| PUT | `/api/modules/:id/lessons/order` | managers | `{ "lessonIds": [...] }`: every lesson exactly once, in the new order |
| GET | `/api/modules/:id/lessons/:lessonId` | anyone who can see it | Full lesson |
| PATCH | `/api/modules/:id/lessons/:lessonId` | managers | Update (content rules are re-checked) |
| DELETE | `/api/modules/:id/lessons/:lessonId` | managers | Delete and renumber. The last lesson of a published module can't be deleted (409) |
| GET | `/api/modules/:id/progress` | students, teachers | Your progress in this module |
| POST / DELETE | `/api/modules/:id/progress/lessons/:lessonId` | students, teachers | Mark a lesson completed / not completed |
| PUT | `/api/modules/:id/progress/last-lesson` | students, teachers | `{ "lessonId" }`: where to continue next time |
| GET | `/api/progress` | students, teachers | Your progress in all modules you can still see |

### Learning progress

There is one record per user and module, enforced by a unique index. It stores the completed lessons, the last lesson opened, the completion percentage, and the start, last-access and completion dates.

- **Only your own.** Progress always belongs to the logged-in account. No route takes a user ID, so nobody can read or change someone else's progress.
- **Only visible modules.** You can only record progress in modules you can see, and only for lessons that belong to that module. Otherwise the answer is 404.
- **Percentage.** It's calculated from the module's current lessons and rounded down, so it only reaches 100% when every lesson is done. Completing a lesson twice counts once.
- **Recalculation.** When lessons are added or removed, everyone's stored progress for that module is recalculated in one database update. Deleting a module deletes its progress.

## Quizzes

Quizzes check what learners have understood. Every quiz belongs to one learning module, and every question is a single-answer multiple-choice question with **exactly four options** and **one correct answer**.

### Models

| Model | Key fields |
| --- | --- |
| `Quiz` | `title`, `description`, `learningModule`, `scope`, `institution`, `status` (`draft`/`published`), `timeLimitMinutes` (null = none), `passingScore` (%, default 60), `maxAttempts` (default 3), `totalMarks`, `questionCount`, `createdBy`, `updatedBy`. Titles are unique within a module |
| `QuizQuestion` | `quiz`, `text`, `options` (4, each with its own ID), `correctOption` (hidden from queries unless explicitly selected), `explanation`, `marks` (whole number ≥ 1), `order` |
| `QuizAttempt` | `quiz`, `user`, `institution` (the learner's, at start), `attemptNumber`, `status` (`in_progress`, `submitted`, `expired`), a frozen copy of the questions, `answers`, `scoreObtained`, `totalMarks`, `percentage`, `passed`, `startedAt`, `expiresAt`, `submittedAt` |

**Ownership comes from the module.** When a quiz is created, the server copies `scope` and `institution` from its learning module. A quiz can't be global inside an institution module, and it can't point at another institution's module. Learners see a quiz only when both the quiz **and** its module are published and visible to them.

`totalMarks` and `questionCount` are recalculated by the server whenever questions change.

### Permissions

| Action | Super admin | Institution admin | Teacher / Student |
| --- | --- | --- | --- |
| View published quizzes | ✅ all | ✅ global + own institution's (plus own drafts) | ✅ global + own institution's |
| Create quizzes | ✅ in any module | ✅ in own institution's modules only | – |
| Edit, publish/unpublish, delete; manage questions (with answer keys) | ✅ all | ✅ own institution's only | – |
| Take quizzes, see own results and history | – | – | ✅ |
| See results of others | ✅ all | ✅ learners of own institution (on any quiz) | – |

These answers keep other records private:
- **404:** hidden quizzes and attempts, including other learners' attempts with a guessed ID.
- **403:** visible but not yours to change.
- **403:** sending `scope`, `institution`, `status`, `totalMarks`, `questionCount`, `createdBy`, `updatedBy` (or `learningModule` in an edit).
- Deactivated institutions (403) and accounts (401) follow the existing rules.

### Lifecycle and the "locked once attempted" policy

1. New quizzes start as **drafts**. Publishing needs at least one question.
2. While nobody has attempted the quiz, managers can add, edit, delete and reorder questions and change the time limit, passing score and attempts.
3. **Once any attempt exists, questions and scoring settings are locked** (409). Only the title and description can change. To change the questions, create a new quiz.
4. **Results are never silently invalidated:**
   - Each attempt also keeps a frozen copy of the questions it was given. Marking and results use that copy.
   - Quizzes with attempts **can't be deleted** (409); unpublish them instead. Drafts without attempts are deleted with their questions.
   - A learning module that has quizzes can't be deleted.
   - Learners can always view their own finished results, even after a quiz is unpublished.

### Taking a quiz

1. **Start:** `POST /api/quizzes/:id/attempts`. If an attempt is already in progress, it is returned instead of starting a new one.
2. **Answer:** `PUT /api/quiz-attempts/:attemptId/answers` with `{ questionId, optionId }`, or `optionId: null` to clear. Each choice is saved straight away, so a page refresh loses nothing.
3. **Submit:** `POST /api/quiz-attempts/:attemptId/submit` with no body.

**Attempt rules:**
- At most `maxAttempts` attempts per learner and quiz; started, submitted and expired attempts all count.
- Only one attempt can be in progress at a time. Unique database indexes enforce this, and the attempt-number sequence.
- **Time limits use the server's clock.** The browser's countdown is only a display. After `expiresAt`, saving is refused (409) and the attempt is closed as `expired`. The answers saved before the deadline are marked. This happens on the next request for that attempt, even if the learner just closed the tab.
- Saving and submitting need the quiz to still be published and visible to the learner.

### Scoring

- A question earns its full marks if the chosen option is the correct one, otherwise 0. There is no negative marking.
- `percentage` = score ÷ total marks, rounded to 2 decimals.
- **Pass/fail** is decided with whole numbers: score × 100 ≥ passing score × total marks. Rounding can never turn a fail into a pass.
- Marks are **always calculated on the server** from the frozen questions and the saved answers. The API never accepts a score, a percentage, a pass flag or correctness from the client.

### Security

- **Answer keys stay private.** Learners never receive correct answers or explanations before submitting. Question lists with answer keys are for managers only, and an attempt in progress is serialised field by field without them.
- **Every input is checked:** the attempt must belong to the logged-in learner, be in progress and not expired; the question must belong to the attempt; the option must belong to that question.
- **Atomic writes:**
  - Saving uses a single conditional update that only matches an open attempt before its deadline.
  - Submitting uses a single conditional update that only matches an attempt still in progress, with unchanged answers. Two simultaneous submissions mark the attempt **once**, and the second gets 409.
  - Two simultaneous "start" clicks create one attempt.

### Endpoints

| Method | Path | Who | Description |
| --- | --- | --- | --- |
| GET | `/api/quizzes` | anyone logged in | Visible quizzes: `?page&limit&search&module&scope&status`. Learners also get `myAttempts` (used, remaining, best %, attempt in progress) |
| POST | `/api/quizzes` | super admin, institution admin | `{ learningModule, title, description?, timeLimitMinutes?, passingScore?, maxAttempts? }` (draft) |
| GET | `/api/quizzes/:id` | anyone who can see it | Details (`canManage`, and `isLocked` for managers) |
| PATCH | `/api/quizzes/:id` | managers | Title, description; settings only while unlocked |
| DELETE | `/api/quizzes/:id` | managers | Only without attempts |
| PATCH | `/api/quizzes/:id/status` | managers | `{ "status": "published" \| "draft" }` |
| GET / POST | `/api/quizzes/:id/questions` | managers | List with answer keys / add `{ text, options[4], correctOptionIndex, explanation, marks }` |
| PATCH / DELETE | `/api/quizzes/:id/questions/:questionId` | managers | Edit (new `options` need `correctOptionIndex`) / delete |
| PUT | `/api/quizzes/:id/questions/order` | managers | `{ "questionIds": [...] }`: every question exactly once |
| POST | `/api/quizzes/:id/attempts` | students, teachers | Start or continue an attempt |
| GET | `/api/quizzes/:id/attempts` | students, teachers | Your attempts at this quiz |
| GET | `/api/quizzes/:id/results` | super admin, institution admin | Attempts you may see, with learner name and email |
| GET | `/api/quiz-attempts` | students, teachers | Your attempt history: `?page&limit&quiz` |
| GET | `/api/quiz-attempts/:attemptId` | owner, their institution's admin, super admin | In progress: questions without answers. Finished: full result |
| PUT | `/api/quiz-attempts/:attemptId/answers` | owner | Save one answer |
| POST | `/api/quiz-attempts/:attemptId/submit` | owner | Submit and get the result |

## Simulations

A simulation is a branching emergency scenario attached to a learning module. Learners read a scene, pick an action, get feedback and reach an ending that is **safe**, **partial** or **unsafe**. It follows the quiz design: ownership copied from the module, draft and publish, a frozen copy per run, and every step decided on the server.

### Models

| Model | Key fields |
| --- | --- |
| `Simulation` | `title`, `description`, `learningModule`, `scope`, `institution`, `status` (`draft`/`published`), `maxRuns` (default 3), `startScene`, `scenes`, `sceneCount`, `createdBy`, `updatedBy`. Titles are unique within a module |
| Scene (inside `Simulation`) | `key` (e.g. `"start"`), `type` (`decision` or `ending`), `title`, `text`. **Decision:** `choices`, each with an ID, `text`, `nextScene` (a scene key), `feedback`, `safetyRating` (`safe`/`partial`/`unsafe`) and `points` (whole number, 0–100). **Ending:** `outcome` (`safe`/`partial`/`unsafe`) and `debrief` |
| `SimulationRun` | `simulation`, `user`, `institution` (the learner's, at start), `runNumber`, `status` (`in_progress`, `completed`), a frozen copy of the scenes, `currentScene`, `steps`, `revision`, `pointsEarned`, `maxPoints`, `outcome`, `startedAt`, `completedAt` |

**Ownership comes from the module**, exactly as for quizzes: the server copies `scope` and `institution` from the learning module, and learners see a simulation only when both it **and** its module are published and visible to them. Managers are the people who may manage the module (`canManageModule`).

### Decisions

- **D1: forward only.** Scenarios can't loop. A choice may never lead back to a scene already on its path.
- **D2: outcome and points, no pass or fail.** A run ends with an outcome (set by the ending reached), the points earned and the best possible points for that scenario (`maxPoints`).

### Authoring and publishing

The scenario is saved as one piece with `PUT /api/simulations/:id/scenes` (draft only). A draft may be unfinished. What `GET …/scenes` returns can be sent back as is: a choice that includes the `id` it was given keeps that ID, so it keeps one identity across edits. A choice without an `id`, or with an ID that isn't one of this simulation's choices, gets a new ID, and the same ID on two choices is refused (400). A learning module that has simulations can't be deleted (409), so simulations and their runs are never left without a module. **Publishing is refused (409)** unless:

- there is a start scene that is a decision, and at least one ending;
- every decision has **2–4 choices**, and each choice leads to a scene that exists;
- every ending has an outcome and a debrief, and no choices;
- there are **no loops**;
- every scene **can be reached** from the start (so every path ends in an ending).

The 409 lists every problem in `details`, and each message names its scene, for example `Scene "The stairwell": needs 2–4 choices (it has 1)`. A published scenario can't be edited: move it back to draft first. Runs already started keep their own frozen copy, so editing a scenario never changes a run in progress or a finished one. While a simulation is a draft, learners can't continue a run; they continue once it is published again.

### Running a simulation

1. **Start:** `POST /api/simulations/:id/runs`. A learner has **one unfinished run** per simulation: starting again continues it. Once `maxRuns` runs are used, starting is refused (409).
2. **Read:** a run in progress shows **only the current scene** (title, text, the text of each choice) and the **steps already taken** (scene, choice, feedback). Unvisited scenes, links between scenes, safety ratings and points stay hidden until the run is finished.
3. **Choose:** `POST /api/simulation-runs/:runId/choices` with `{ "choiceId": "…", "revision": 0 }` and nothing else. The server looks the choice up in the run's frozen copy and moves on.
4. **Finish:** reaching an ending completes the run. The result shows the ending, the debrief, the outcome, the points, and each choice's safety rating.

### Security

- **Only a choice ID and a revision are accepted.** Points, ratings, the next scene and the outcome are never taken from the client; extra fields are refused (400).
- **Rejected steps:** a choice that isn't in the current scene (400); a step after the end (409); an old or invented revision, which includes double submissions (409).
- **Atomic writes:** the step is saved with one conditional update that only matches the run while it is in progress, on the same revision and on the same scene. Two identical requests at the same moment apply **once**, and the second gets 409. Two simultaneous "start" clicks create one run.
- **Ratings stay private:** the scenario (with ratings and links) is available only to managers. Runs are private: learners see their own, institution admins those of their institution's learners, super admins all.

### Endpoints

| Method | Path | Who | Description |
| --- | --- | --- | --- |
| GET | `/api/simulations` | anyone logged in | Visible simulations: `?page&limit&search&module&scope&status`. Learners also get `myRuns` (used, remaining, run in progress) |
| POST | `/api/simulations` | super admin, institution admin | `{ learningModule, title, description?, maxRuns? }` (draft) |
| GET | `/api/simulations/:id` | anyone who can see it | Details (`canManage`, and `hasRuns` for managers). Never includes scenes |
| PATCH | `/api/simulations/:id` | managers | Title, description, `maxRuns` |
| DELETE | `/api/simulations/:id` | managers | Only without runs |
| PATCH | `/api/simulations/:id/status` | managers | `{ "status": "published" \| "draft" }`. Publishing runs the checks above |
| GET / PUT | `/api/simulations/:id/scenes` | managers | Read / replace the scenario: `{ startScene, scenes: [...] }` (PUT only while draft). Choices may include the `id` from GET to keep it |
| POST | `/api/simulations/:id/runs` | students, teachers | Start or continue a run |
| GET | `/api/simulations/:id/runs` | students, teachers | Your runs of this simulation |
| GET | `/api/simulations/:id/results` | super admin, institution admin | Runs you may see, with learner name and email |
| GET | `/api/simulation-runs` | students, teachers | Your run history: `?page&limit&simulation` |
| GET | `/api/simulation-runs/:runId` | owner, their institution's admin, super admin | In progress: the current scene and past steps. Finished: full result |
| POST | `/api/simulation-runs/:runId/choices` | owner | `{ choiceId, revision }`: take one step |

## Languages

The interface text lives in translation files (`client/src/i18n/locales/<code>.json`), and missing words fall back to English. Each person's language is saved on their account (`preferences.language`) and, before signing in, in the browser. Modules and quizzes have a `language` (default `en`; content created before this counts as English), and the module and quiz lists can be filtered by it (`?language=en`).

**Only English is available.** Which Indian languages to add, and who translates and reviews them, is a pending decision (D9). Adding one takes:

1. its code in `server/src/config/languages.js` and `client/src/i18n/languages.js` (the language switcher appears once there are two);
2. a translated `client/src/i18n/locales/<code>.json`;
3. translated content, created with that language.

Translation coverage today: the app's frame (navigation, header, footer), sign-in and the new account pages (password reset, verification, two-step sign-in, preferences) and the offline screens. The other pages still have their English text in the components and need to be moved to the translation files before a second language is added.

## Offline use and installing the app

ResQLearn can be installed on a phone or computer (web app manifest and icons) and opened without a connection.

- **Saved modules.** Learners can save a published module ("Save for offline") and read it later under **Saved for offline** (`/offline`), even when the server can't be reached. Copies are kept in the browser's IndexedDB, separately for each account, and are removed when the person signs out.
- **Progress made offline** is queued with the time it happened and sent to `POST /api/progress/sync` when the connection returns (also retried every minute and on demand). The server applies each change at most once and keeps the **latest change for each lesson**, so resending, duplicates and changes arriving out of order are safe; changes for modules the learner can no longer see are rejected. A banner shows when the app is offline and how many changes are waiting.
- **Quizzes and simulations need a connection.** They are scored and checked by the server, so the app disables their buttons while offline.
- **Data saver** (Profile → Preferences): images and videos in lessons load only when tapped.
- **What is cached.** The service worker (`client/public/sw.js`, production builds only) keeps only the app's own files. It never stores API responses, and every `/api` response says `Cache-Control: no-store`, so no browser or shared cache keeps learner data or sign-in responses.

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| GET | `/api/modules/:id/offline` | cookie (learners) | The module, its lessons and your progress, for saving |
| POST | `/api/progress/sync` | cookie (learners) | `{ changes: [{ id, moduleId, lessonId, action: "complete" \| "uncomplete", occurredAt }] }` (1–200); answers each change with `applied`, `duplicate`, `stale` or `rejected` |

## Privacy, consent and data deletion

> The notice and the privacy settings are **drafts awaiting review by a privacy adviser**; nothing here is a claim of legal compliance. See [PRIVACY.md](PRIVACY.md) for the details and the list of open decisions.

- **Privacy notice.** At `/privacy`, linked from sign-up and every page footer. Each acceptance records the user, notice version and time (`ConsentRecord`). Users who haven't accepted the current version see it before anything else.
- **Age and consent.** Public sign-up requires confirming you are 18 or over (or is closed). Students added by an institution start with an unknown age. Admins record their age group and parent/guardian consent; with `REQUIRE_GUARDIAN_CONSENT=true`, students without it can't use the app.
- **Export and delete.** People download their own data from their profile. Admins export or delete (anonymise) a member's data; anonymised quiz results remain only as statistics.
- **Retention.** Deactivated accounts are anonymised after `DEACTIVATED_ACCOUNT_RETENTION_DAYS` by `npm run privacy:retention --prefix server -- --apply` (a dry run without `--apply`).

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| GET | `/api/privacy/notice` | – | Current notice version and status, and the public registration mode |
| POST | `/api/privacy/notice/accept` | cookie | `{ "version": "…" }` records acceptance of the current notice |
| GET | `/api/privacy/my-data` | cookie | Download your own data as JSON |

## Scripts

Run from the project root:

| Command | What it does |
| --- | --- |
| `npm run install:all` | Install dependencies in root, `server/` and `client/` |
| `npm run dev` | Run API and frontend together (stopping one stops both) |
| `npm run dev:server` | Run only the API (restarts on file changes) |
| `npm run dev:client` | Run only the frontend |
| `npm run build` | Production build of the frontend into `client/dist` |
| `npm start` | Start the API without auto-restart |
| `npm run lint` | Lint the frontend |
| `npm test` | Run all backend and frontend tests |
| `npm run create-super-admin --prefix server` | Create a super admin (asks for the password without showing it) |
| `npm run reset-super-admin-password --prefix server` | Reset a super admin's password and end its sessions |
| `npm run reset-mfa --prefix server` | Remove two-step sign-in from one account (lost authenticator) and end its sessions |
| `npm run db:indexes --prefix server` | Create any missing database indexes (never drops any); runs on every deploy |
| `npm run privacy:retention --prefix server` | List deactivated accounts past the retention period; `-- --apply` anonymises them |

## Testing

```bash
npm test                                  # everything (from the root): backend, then frontend
npm run test:unit --prefix server         # fast, no database needed
npm run test:integration --prefix server  # real API + throwaway in-memory MongoDB
npm test --prefix client                  # frontend components (Vitest + React Testing Library)
```

Tests never read `server/.env` and never touch your Atlas database. Integration tests start a temporary MongoDB using `mongodb-memory-server`. On its first run it downloads a MongoDB binary (around 100 MB, from `fastdl.mongodb.org`) and caches it. Institution tests use a one-node **replica set**, so transactions are tested the same way they run on Atlas. One test file deliberately uses a standalone server to test the no-transaction fallback.

Frontend tests render components in a simulated browser (jsdom) and need no server. Name test files `*.test.jsx` next to the code they test.

## Deployment

ResQLearn is deployed on Render as one web service that serves the built web app and the API (`/api`) from one HTTPS domain, with a separate staging service. Everything is described in [`render.yaml`](render.yaml). The step-by-step guide, [DEPLOYMENT.md](DEPLOYMENT.md), covers:

- MongoDB Atlas setup;
- every environment variable, including `TRUST_PROXY` and `CLIENT_URL`;
- the first super admin;
- index builds;
- backups and a restore test;
- staging;
- CI.

In production (`NODE_ENV=production`) the server also serves `client/dist`: hashed assets are cached for a year, `index.html` never, and app pages fall back to `index.html`.

| Endpoint | Meaning |
| --- | --- |
| `GET /api/health` | The server is running (Render's health check) |
| `GET /api/ready` | The database answers right now: `200` ready, `503` unavailable |

### Continuous integration

GitHub Actions ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) runs on every push and pull request. It uses no secrets.

- **Checks:** lint, build, all server tests (in-memory MongoDB) and client tests.
- **Audit:** `npm audit --omit=dev --audit-level=high` for the root, server and client.

Render deploys a commit only after these checks pass. Whether `main` requires a passing run before merging is a team decision (see [DEPLOYMENT.md](DEPLOYMENT.md#requiring-ci-before-merging-team-decision)).

## Roadmap

0. **Foundations** ✅: project structure, env validation, error handling, Tailwind, dev proxy
1. **Authentication & authorization** ✅: register / login / logout / me, roles, institution isolation helpers
2. **Institution & user management** ✅: institutions, admin provisioning, teachers and students, dashboards
3. **Learning modules** ✅: global and institution modules, lessons, learner experience, progress tracking
4. **Quizzes** ✅: global and institution quizzes, timed attempts, server-side scoring, results and history
5. **Simulations** (backend ✅, editor, player and starter content next): branching emergency decision scenarios
6. **Progress & dashboards**
7. **Institution tools**: drills and preparedness checklists
8. **Quality & deployment**: frontend tests, logging, production configuration
