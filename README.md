# ResQLearn

ResQLearn is a disaster preparedness and response education platform for schools and colleges. Students learn about disasters, practise emergency decision-making through interactive simulations, and institutions track and improve their preparedness.

> **Status:** Phase 0 (foundations) is complete. Application features are not built yet; see the [roadmap](#roadmap).

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, Vite 8, Tailwind CSS v4, React Router |
| Backend | Node.js, Express 5 |
| Database | MongoDB Atlas with Mongoose |
| Validation | Zod |
| Auth (planned) | JWT in HTTP-only cookies, passwords hashed with bcrypt |
| Security | helmet, CORS allow-list, rate limiting, JSON body size limit |

## Project structure

```
ResQLearn/
├── client/                    # React + Vite frontend
│   ├── public/
│   ├── src/
│   │   ├── App.jsx            # placeholder page (replaced by router later)
│   │   ├── main.jsx
│   │   └── index.css          # Tailwind import + design tokens
│   └── vite.config.js         # React + Tailwind plugins, /api dev proxy
├── server/                    # Express API
│   ├── src/
│   │   ├── server.js          # entry: validate env → connect DB → listen → graceful shutdown
│   │   ├── app.js             # Express app: middleware, routes, error handling
│   │   ├── config/
│   │   │   ├── env.js         # loads + validates environment variables (Zod)
│   │   │   └── db.js          # MongoDB connect / disconnect
│   │   ├── middleware/
│   │   │   ├── notFound.js    # 404 for unknown routes
│   │   │   └── errorHandler.js# converts every error into a JSON response
│   │   ├── modules/           # one folder per feature (filled in later phases)
│   │   │   ├── auth/ users/ institutions/ learning/
│   │   │   └── quizzes/ simulations/ progress/
│   │   └── utils/
│   │       └── ApiError.js    # error class carrying an HTTP status code
│   └── .env.example           # template for server/.env
├── .nvmrc                     # Node version for nvm users
└── package.json               # root scripts (runs client + server together)
```

Each backend feature module will follow the same layout:
`*.routes.js` → `*.controller.js` → `*.service.js` → `*.model.js`, with request validation in `*.schemas.js`.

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

# 3. Start the API (port 5000) and the frontend (port 5173) together
npm run dev
```

Open http://localhost:5173. The API health check is available at http://localhost:5173/api/health (through the Vite proxy) or http://localhost:5000/api/health (directly).

## Environment variables (`server/.env`)

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `NODE_ENV` | no | `development` | `development`, `test` or `production` |
| `PORT` | no | `5000` | API port |
| `CLIENT_URL` | no | `http://localhost:5173` | Frontend origin allowed by CORS |
| `MONGODB_URI` | **yes** | – | MongoDB connection string, including the database name (e.g. `/resqlearn`) |
| `JWT_SECRET` | **yes** | – | At least 32 random characters |
| `TRUST_PROXY` | no | `0` | Number of reverse proxies in front of the API (usually `1` when hosted) |

The server validates these at startup and refuses to start, listing what is wrong (names only, never values), if anything is missing or invalid.

Never commit `server/.env`. It is ignored by git; only `server/.env.example` (no real values) is tracked. Any variable prefixed with `VITE_` in the client becomes public in the browser bundle, so never put secrets there.

## Scripts

Run from the project root:

| Command | What it does |
| --- | --- |
| `npm run install:all` | Install dependencies in root, `server/` and `client/` |
| `npm run dev` | Run API and frontend together (stopping one stops both) |
| `npm run dev:server` | Run only the API with auto-restart |
| `npm run dev:client` | Run only the frontend |
| `npm run build` | Production build of the frontend into `client/dist` |
| `npm start` | Start the API without auto-restart |
| `npm run lint` | Lint the frontend |

## API conventions

- All endpoints live under `/api`.
- Successful responses: `{ "success": true, ... }`
- Errors: `{ "success": false, "message": "...", "details": [ ... ] }` (`details` only when useful, e.g. validation errors)
- Unknown routes return `404` JSON; unexpected errors return a generic `500` message. Stack traces are included only outside production.

| Method | Path | Description |
| --- | --- | --- |
| GET | `/api/health` | Liveness check |

## Roadmap

0. **Foundations** ✅: project structure, env validation, error handling, Tailwind, dev proxy
1. **Auth API**: user model, register / login / logout / current user, HTTP-only cookie JWT
2. **Auth UI**: login and register pages, auth context, protected routes, layouts
3. **Roles & institutions**: Student, Teacher, Institution Admin, Super Admin
4. **Learning modules**: disaster modules and lessons
5. **Quizzes**: server-side scoring and feedback
6. **Simulations**: branching emergency decision scenarios
7. **Progress & dashboards**
8. **Institution tools**: drills and preparedness checklists
9. **Quality & deployment**: tests, logging, production configuration
