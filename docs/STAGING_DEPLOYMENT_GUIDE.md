# Munsi — Staging Deployment Guide

## Architecture

- **Web Frontend**: Vercel (`frontend/web`, Preview/Staging branch `staging`)
- **Backend API**: Render (`munsi-staging-api`, `backend/`, branch `staging`)
- **Database**: Supabase Staging PostgreSQL (Session Pooler on port `5432`, SSL enabled)
- **Mobile Preview**: Expo EAS (`frontend/mobile`, `preview` profile → Android APK / iOS internal build)

## 1. Git Branch Strategy

- `main` → Production (protected; requires passing CI)
- `staging` → Staging (triggers Render & Vercel staging deployments)
- `feature/*` → Feature branches (runs CI checks only; never deploys to production)

```bash
git checkout -b staging
git push -u origin staging
```

## 2. Render Staging Backend (`munsi-staging-api`)

1. Connect your GitHub repo in Render (or apply [render.yaml](file:///d:/Munsi/render.yaml)).
2. Settings: **Branch:** `staging`, **Root Directory:** `backend`, **Build Command:** `npm install`, **Start Command:** `npm run migrate && npm start`, **Health Check Path:** `/api/v1/health`.
3. Add all required secret env vars listed in [STAGING_ENVIRONMENT_VARIABLES.md](file:///d:/Munsi/docs/STAGING_ENVIRONMENT_VARIABLES.md).
4. _(Optional)_ Copy the Render **Deploy Hook URL** into GitHub repo secret `RENDER_STAGING_DEPLOY_HOOK`.

## 3. Vercel Staging Frontend

1. Import the repo in Vercel with **Root Directory:** `frontend/web`, **Framework:** `Vite`, **Build Command:** `npm run build`, **Output Directory:** `dist`.
2. In **Environment Variables**, set `VITE_API_BASE_URL=https://<your-render-staging-url>/api/v1` scoped to **Preview** (and branch `staging`).
3. Keep `VITE_API_BASE_URL` for **Production** (`main`) separate.
4. Update Render's `CORS_ORIGINS` and `WEB_APP_URL` to match your exact Vercel staging URL.

## 4. Expo EAS Preview Builds

```bash
cd frontend/mobile
npx eas-cli login
npx eas-cli init          # Links Expo project ID in app.json (one-time)
# Update EXPO_PUBLIC_API_BASE_URL in eas.json -> build.preview.env to your Render staging URL
npx eas-cli build --platform android --profile preview
npx eas-cli build --platform ios --profile preview
```
