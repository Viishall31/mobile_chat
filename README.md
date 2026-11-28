# Mobile Chat — React Native + Socket.IO 💬

A mobile messaging prototype combining an **Expo / React Native frontend** with a **Node.js, Express, Socket.IO, and MongoDB backend**. It demonstrates chat events, account registration/login, and message persistence in a learning project.

> **Development prototype, not production-ready.** Review the authentication and guest-session implementation before exposing the server publicly.

## Quick start

You need Node.js/npm, a running MongoDB instance, and an Android emulator, iOS simulator, or Expo Go-compatible development environment.

### 1. Start MongoDB and the API server

```bash
git clone https://github.com/Viishall31/mobile_chat.git
cd mobile_chat/backend
npm install
npm start
```

The backend defaults to **port 3000** and uses `mongodb://localhost:27017/chat-app` when no `MONGODB_URI` is set.

### 2. Configure environment variables (backend)

Create `backend/.env` for local development:

```dotenv
MONGODB_URI=mongodb://localhost:27017/chat-app
JWT_SECRET=replace-with-a-long-random-secret
PORT=3000
```

Do **not** commit your real `.env` or reuse the example secret. The server refuses to start without a `JWT_SECRET` of at least 32 bytes. Configure `CORS_ORIGINS` as a comma-separated list of permitted browser origins in production.

### 3. Start the mobile frontend

Open another terminal from the repository root:

```bash
cd frontend
npm install
npm start
```

The frontend actually uses **Expo SDK 52 and Expo Router**, not a plain React Native CLI project. Use `npm run android` or `npm run ios` from `frontend/` for platform-specific startup.

**Network note:** On an emulator or physical phone, `localhost` usually points to the device rather than your development PC. Make sure the app's configured API/Socket.IO base URL is reachable from the device. Frontend configuration must be verified before chat connectivity can be considered tested.

## Features visible in the backend

- Username/password signup and login routes.
- bcrypt password hashing and JWT-based authentication.
- Socket.IO message broadcasting.
- MongoDB-backed user and message models.
- Up to 50 prior messages requested on socket connection.
- Guest mode is temporarily disabled because client-chosen guest identities were unsafe. Sign in to chat.

## Architecture

```mermaid
flowchart LR
  APP[Expo / React Native app] -->|HTTP signup/login| API[Express API]
  APP <-->|Socket.IO messages| SOCKET[Socket.IO server]
  API --> DB[(MongoDB)]
  SOCKET --> DB
```

## API and sockets

| Interface | Path/event | Purpose |
| --- | --- | --- |
| POST | `/api/signup` | Create an account |
| POST | `/api/login` | Authenticate user |
| Socket.IO | `previousMessages` | Load previous chat history |
| Socket.IO | `message` | Send or receive a chat message |

## Project structure

```text
mobile_chat/
├── backend/
│   ├── server.js
│   ├── middleware/
│   ├── models/
│   └── package.json
└── frontend/
    ├── app/
    ├── components/
    ├── assets/
    └── package.json
```

## Development commands

| Directory | Command | Purpose |
| --- | --- | --- |
| `backend/` | `npm start` | Start the API server |
| `backend/` | `npm run dev` | Start with nodemon |
| `frontend/` | `npm start` | Start Expo |
| `frontend/` | `npm run lint` | Run Expo lint |
| `frontend/` | `npm test -- --watchAll=false` | Run Jest without watch mode |

These commands come from current package files, but they have not been executed as part of this documentation-only change.

## Security and repository hygiene

- **Do not deploy as-is.** JWT secret validation, origin restrictions, and authenticated sockets have been introduced. Further security review, end-to-end testing, dependency audit, and rate limiting are still needed.
- The local empty `backend/.env` and identified tracked Expo metadata were removed in this branch. Large historically tracked dependency trees (including `node_modules/`) may still require separate Git tree cleanup and history review; `.gitignore` does not untrack existing files.
- Do not put production credentials into the mobile application or commit them to Git.
- The backend test script is a placeholder rather than a passing automated test suite.
- Message persistence and guest identity behavior need end-to-end tests.

## Author

[Vishal Singh](https://github.com/Viishall31) — educational full-stack / mobile messaging project.

## Phase 2 security review notes

- **Breaking change:** anonymous chat is disabled. Sign up or log in to send messages.
- Configure `backend/.env` from `backend/.env.example`, with a strong independent secret. Previously issued tokens using the old development fallback will no longer be accepted.
- HTTP authentication routes require valid username/password types; registration requires 3–32-character alphanumeric/underscore usernames and 8–128-character passwords.
- Socket.IO ignores client-provided user IDs; JWT-verified user identity is used for persistence and broadcasts. Messages are limited to 2,000 characters.
- Remaining work before public hosting: login/signup rate limiting, tests, verified mobile network API URL, dependency updates, and review of legacy Git history for secrets and generated dependencies.
