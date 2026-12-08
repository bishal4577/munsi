# Munsi — Personal Finance Management System

Munsi is a production-ready, cross-platform personal finance management system for **Web**, **Android**, and **iOS** backed by a centralized **Node.js / Express / PostgreSQL** REST API.

## Architecture & Tech Stack

- **Web (`frontend/web`)**: React 19, Vite, React Router, Axios (`HttpOnly` cookies + CSRF), Recharts, Lucide React, `decimal.js`, Vitest + React Testing Library.
- **Mobile (`frontend/mobile`)**: React Native, Expo SDK 52, React Navigation, React Native Paper, Axios (Bearer JWT + `expo-secure-store`), `decimal.js`.
- **Backend (`backend`)**: Node.js, Express, PostgreSQL (`pg` pool), `bcryptjs`, `jsonwebtoken`, `zod`, `decimal.js`, Jest + Supertest.

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Database Schema](docs/DATABASE_SCHEMA.md)
- [REST API Documentation](docs/API_DOCUMENTATION.md)
- [Development Guide](docs/DEVELOPMENT_GUIDE.md)
- [Deployment Guide](docs/DEPLOYMENT_GUIDE.md)
- [User Guide](docs/USER_GUIDE.md)
- [Stage Implementation Log](docs/STAGE_IMPLEMENTATION_LOG.md)

## Quick Commands

```bash
npm run test:backend
npm run test:web
npm run build:web
npm run lint
npm run format:check
```
