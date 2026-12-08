# Munsi — Personal Finance Management System

Munsi is a cross-platform personal finance management system enabling users to track income, expenses, lending, borrowing, repayments, and their overall financial position across **Web**, **Android**, and **iOS** backed by a centralized **Node.js / Express / PostgreSQL** API.

## Project Structure

- `backend/` — Modular monolithic REST API (Node.js, Express, PostgreSQL, Zod, Jest/Supertest)
- `frontend/web/` — Web application (React, Vite, React Router, Axios, Recharts, Lucide React)
- `frontend/mobile/` — Native mobile application for Android & iOS (React Native, Expo, React Navigation, React Native Paper)
- `docs/` — Architecture, Database Schema, API, Development, Deployment, and User documentation
- `.github/workflows/` — CI/CD workflows

## Quick Start (Stage 1 Foundation)

```bash
# Install root dev tools (Prettier)
npm install

# Install workspace packages
npm --prefix backend install
npm --prefix frontend/web install
npm --prefix frontend/mobile install

# Run checks
npm run lint
npm run format:check
```

See [docs/DEVELOPMENT_GUIDE.md](docs/DEVELOPMENT_GUIDE.md) for detailed setup instructions (added in upcoming stages).
