# Munsi — Development Guide

## Prerequisites

- **Node.js** 20+ (tested on Node 24)
- **Docker Desktop** (for local PostgreSQL 16)
- **Expo Go** (for testing Android/iOS mobile builds on a physical device or simulator)

## 1. Install Dependencies

```bash
npm install
npm --prefix backend install
npm --prefix frontend/web install
npm --prefix frontend/mobile install
```

## 2. Configure Environment Variables

- Copy `backend/.env.example` to `backend/.env` and set your PostgreSQL credentials, JWT secrets, and optional SMTP credentials.
- Copy `frontend/web/.env.example` to `frontend/web/.env` (`VITE_API_BASE_URL=http://localhost:5000/api/v1`).
- Copy `frontend/mobile/.env.example` to `frontend/mobile/.env` (`EXPO_PUBLIC_API_BASE_URL=http://<YOUR_LAN_IP>:5000/api/v1`).

## 3. Start PostgreSQL & Run Migrations

```bash
docker compose up -d
npm --prefix backend run migrate
# Optional development seed user (demo@munsi.local / DemoPass123!)
npm --prefix backend run seed:dev
```

## 4. Run Applications Locally

```bash
# Terminal 1: Backend API (port 5000)
npm run dev:backend

# Terminal 2: Web Frontend (port 5173)
npm run dev:web

# Terminal 3: Mobile Frontend (Expo)
npm run dev:mobile
```

## 5. Run Tests, Linting & Formatting

```bash
npm run test:backend
npm run test:web
npm run lint
npm run format:check
```
