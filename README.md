# ResQLearn

**Learn. Prepare. Respond.**

ResQLearn is a disaster preparedness and response education platform for schools and colleges. Students learn about disasters, practise emergency decision-making through interactive simulations, and institutions track and improve their preparedness.

> **Status:** Phase 2 (institution & user management) is complete. Learning content, quizzes and simulations are not built yet; see the [roadmap](#roadmap).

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
│   │   │                           # rateLimiters, notFound, errorHandler
│   │   ├── modules/
│   │   │   ├── auth/               # routes → controller → service, schemas, tokens, cookies
│   │   │   ├── users/              # User model, roles, schemas, service, GET /api/users
│   │   │   ├── institutions/       # Institution model, schemas, service, access middleware,
│   │   │   │                       # routes for institutions and their admins/teachers/students
│   │   │   └── learning/ quizzes/ simulations/ progress/   # later phases
│   │   └── utils/                  # ApiError, password, institutionScope, pagination, queryParams, transaction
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
| `CLIENT_URL` | no | `http://localhost:5173` | Frontend origin allowed by CORS |
| `MONGODB_URI` | **yes** | – | MongoDB connection string, including the database name (e.g. `/resqlearn`) |
| `JWT_SECRET` | **yes** | – | At least 32 random characters |
| `JWT_EXPIRES_IN_HOURS` | no | `24` | Session length (1–720 hours) |
| `COOKIE_SAME_SITE` | no | `lax` | `lax`, `strict` or `none` (see below) |
| `TRUST_PROXY` | no | `0` | Number of reverse proxies in front of the API (usually `1` when hosted) |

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
3. On every protected request, the `authenticate` middleware verifies the token and **loads the user from the database**. The token only contains the user ID, so role changes and deactivations take effect immediately, and the browser can never claim a role.
4. **Session restore:** when the app loads, it calls `GET /api/auth/me`. A `200` means the user is still signed in; a `401` means they are not.
5. **Log out** (`POST /api/auth/logout`) clears the cookie using exactly the same options it was set with.

If the frontend and API are ever deployed on **different sites** (e.g. `app.vercel.app` and `api.onrender.com`), set `COOKIE_SAME_SITE=none` (which forces `Secure`) and add CSRF protection. Serving both from one domain, with the API under `/api`, keeps the simpler and safer `lax` setting.

### Endpoints

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| GET | `/api/health` | – | Liveness check |
| POST | `/api/auth/register` | – | Create a student account |
| POST | `/api/auth/login` | – | Log in; sets the `resq_token` cookie |
| POST | `/api/auth/logout` | – | Clear the session cookie |
| GET | `/api/auth/me` | cookie | Current user |

**Register**

```http
POST /api/auth/register
{ "name": "Asha Rao", "email": "asha@example.com", "password": "safePass123" }
```

```json
201 { "success": true, "message": "Account created successfully. Please log in.",
      "user": { "id": "665f…", "name": "Asha Rao", "email": "asha@example.com", "role": "student",
                "institution": null, "isActive": true, "createdAt": "…", "updatedAt": "…" } }
```

Password rules: at least 8 characters, with at least one letter (in any script: English, Hindi, Telugu, …) and one number. The maximum is **72 bytes**, because bcrypt ignores everything after that. The limit is measured in UTF-8 bytes, not characters: emoji and many non-English letters use 2–4 bytes each. Longer passwords are rejected at registration, never silently truncated, and a login attempt longer than 72 bytes always fails. Emails are trimmed and lower-cased. Unknown fields such as `role`, `institution` or `isActive` are **rejected** (400).

**Login**

```http
POST /api/auth/login
{ "email": "asha@example.com", "password": "safePass123" }
```

```json
200 { "success": true, "message": "Logged in successfully", "user": { … } }
Set-Cookie: resq_token=…; Max-Age=86400; Path=/api; HttpOnly; SameSite=Lax
```

**Errors** always look like `{ "success": false, "message": "…", "details": [{ "field": "email", "message": "…" }] }`. `details` is only included for validation errors.

| Status | When |
| --- | --- |
| 400 | Invalid input (field-level `details`) or malformed JSON |
| 401 | Wrong email/password (always the same generic message), or no/expired/invalid session |
| 403 | Account deactivated, role not allowed, or no institution for an institution-only route |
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
| GET / POST | `/api/institutions/:id/teachers` | super admin, own admin | List (`?page&limit&search&status`) / add teachers |
| PATCH | `/api/institutions/:id/teachers/:userId` | super admin, own admin | Update `{ name, email, isActive }` |
| GET / POST | `/api/institutions/:id/students` | super admin, own admin | List / add students |
| PATCH | `/api/institutions/:id/students/:userId` | super admin, own admin | Update `{ name, email, isActive }` |
| GET | `/api/users` | super admin | All users: `?page&limit&search&status&role&institution` |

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
- **Temporary passwords.** Admins set a temporary password and share it with the person. There is no email invitation, forced password change or password reset yet.
- **Search.** Search text is matched literally and case-insensitively; special characters can't form patterns.

### Rate limits

- **All `/api` requests:** 100 per 15 minutes per IP.
- **Failed logins:** 10 per 15 minutes per **IP + email**. Students in one school usually share an IP address, so this stops guessing one account without locking out the whole class.
- **Registrations:** 50 per hour per IP.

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
| `npm test` | Run all backend tests |

## Testing

```bash
npm test                                  # everything (from the root)
npm run test:unit --prefix server         # fast, no database needed
npm run test:integration --prefix server  # real API + throwaway in-memory MongoDB
```

Tests never read `server/.env` and never touch your Atlas database. Integration tests start a temporary MongoDB using `mongodb-memory-server`. On its first run it downloads a MongoDB binary (around 100 MB, from `fastdl.mongodb.org`) and caches it. Institution tests use a one-node **replica set**, so transactions are tested the same way they run on Atlas. One test file deliberately uses a standalone server to test the no-transaction fallback.

## Roadmap

0. **Foundations** ✅: project structure, env validation, error handling, Tailwind, dev proxy
1. **Authentication & authorization** ✅: register / login / logout / me, roles, institution isolation helpers
2. **Institution & user management** ✅: institutions, admin provisioning, teachers and students, dashboards
3. **Learning modules**: disaster modules and lessons
4. **Quizzes**: server-side scoring and feedback
5. **Simulations**: branching emergency decision scenarios
6. **Progress & dashboards**
7. **Institution tools**: drills and preparedness checklists
8. **Quality & deployment**: frontend tests, logging, production configuration
