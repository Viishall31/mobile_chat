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

Copy `backend/.env.example` to `backend/.env` for local development and fill in a new high-entropy secret (32+ characters):

```dotenv
MONGODB_URI=mongodb://localhost:27017/chat-app
JWT_SECRET=generate-a-unique-random-secret-at-least-32-characters
PORT=3000
CORS_ORIGIN=http://localhost:8081
```

Do **not** commit your real `.env` or reuse the example secret. The server now **refuses to start** when `JWT_SECRET` is missing or too short; never deploy without HTTPS, secure origin configuration, rate limiting, and further review.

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
- Guest sessions issued by `POST /api/guest-session` with server-signed, short-lived tokens.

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
| POST | `/api/guest-session` | Issue short-lived signed guest credentials |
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

The mobile client uses `EXPO_PUBLIC_API_URL` (default `http://localhost:3000`) for its API and Socket.IO server. Set this to the development machine's reachable URL when using a device. Guest mode requires a successful API request before connecting the socket.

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

- **Do not deploy as-is.** The token fallback and client-controlled guest identity are removed in the proposed security change, but deployment still needs TLS, rate limiting, production CORS configuration, and integration tests.
- The repository has historically tracked `node_modules/`, generated Expo files, and an empty `backend/.env`. Adding `.gitignore` does **not** remove already-tracked files; remove those from Git only after reviewing the diff.
- Do not put production credentials into the mobile application or commit them to Git.
- The backend test script is a placeholder rather than a passing automated test suite.
- Message persistence and guest identity behavior need end-to-end tests.

## Author

[Vishal Singh](https://github.com/Viishall31) — educational full-stack / mobile messaging project.
