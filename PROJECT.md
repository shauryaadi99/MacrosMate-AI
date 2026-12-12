# MacroMate AI

> **"Eat smart. Track better. Get stronger."**

MacroMate AI is a full-stack, AI-powered fitness, nutrition, and health tracking platform. It enables users to track daily calories, macronutrients, weight, hydration, and physical activities using AI-powered food image and text recognition (Google Gemini primary, Groq automatic fallback).

---

## Current Status

- **Current Chapter:** MOBILE APP COMPLETE (Phases M1–M6) — Ready for Expo Go & EAS Build Testing
- **Active Target:** `backend/` (Vercel) + `web/` (Vercel) + `mobile/` (React Native + Expo)

---

## Development Roadmap

| Chapter | Scope | Status |
| :--- | :--- | :--- |
| **CHAPTER 1** | Project foundation, architecture, MongoDB models, JWT authentication & user profile/onboarding targets | Completed |
| **CHAPTER 2** | Next.js UI foundation, dark/light theme, landing page, auth flows, onboarding & dashboard shell | Completed |
| **CHAPTER 3** | Encrypted API key management (`ApiCredentials`), Gemini & Groq adapters, AI provider orchestration | Completed |
| **CHAPTER 4** | AI Food Scanner (camera, image upload via Cloudinary, text + image analysis, meal confirmation) | Completed |
| **CHAPTER 5** | Food Diary (CRUD, meal categories, reuse/duplicate, timezone-aware daily macro calculations) | Completed |
| **CHAPTER 6** | Recharts Analytics (7d/30d/custom ranges) + Weight, Water & Activity tracking | Completed |
| **CHAPTER 7** | Conversational AI Nutrition Assistant + AI-generated weekly nutrition reports & recommendations | Completed |
| **CHAPTER 8** | Additional features (favorites, templates, reminders, CSV export), testing, optimization & Vercel prep | Completed |

### Completed Features
- Architecture & monorepo directory structure (`backend/`, `web/`, shared API contracts)
- Express server & Vercel serverless entry (`backend/api/index.js`, `backend/vercel.json`), Zod env validation, MongoDB connection caching
- All 8 Mongoose schemas (`Users`, `ApiCredentials`, `DailyGoals`, `Meals`, `WeightLogs`, `WaterLogs`, `ActivityLogs`, `SavedMeals`)
- Auth (`/api/v1/auth/*`), Onboarding & Profile/Goal targets (`/api/v1/users/*`) with Mifflin-St Jeor BMR/TDEE calculations
- AES-256-GCM API credential encryption, masked key storage, Gemini & Groq adapters, AI orchestrator (`auto`, `gemini_only`, `groq_only`), and AI Provider Settings UI
- Cloudinary signed upload service, AI food analysis endpoint (`/api/v1/ai/analyze-food`), and interactive AI Food Scanner & Meal Confirmation UI (`/scanner`)
- Meals CRUD (`/api/v1/meals`), Saved Meals / Favorites (`/api/v1/saved-meals`), timezone-aware daily macro breakdown (`/api/v1/nutrition/daily`), and full Food Diary UI (`/diary`)
- Weight, Water, Activity & Settings APIs (`/api/v1/weight`, `/water`, `/activities`, `/settings`), Analytics API (`/api/v1/analytics`), Recharts Analytics UI (`/analytics`), and Fitness Tracking UI (`/fitness`)
- Data-grounded AI Nutrition Assistant (`/api/v1/ai/assistant`), AI Weekly Nutrition Report (`/api/v1/analytics/weekly-report`), Smart Meal Recommendations (`/api/v1/ai/meal-recommendations`), CSV Export & Meal Reminders

### Pending Features
- Live device QA in Expo Go + EAS Build APK/IPA generation

### Completed Mobile App (`mobile/`)
- Expo Router (`src/app/`) with `expo-secure-store` JWT persistence, `expo-localization` timezone detection, and dark/light theme provider
- Auth & Onboarding (`/(auth)/login`, `/(auth)/register`, `/(auth)/onboarding`)
- 5-Tab Navigation & Live Dashboard (`/(tabs)/index`)
- Native Camera & Gallery AI Food Scanner + Editable Confirmation (`/(tabs)/scanner` using `expo-image-picker` & `expo-image-manipulator`)
- Food Diary, Saved Templates & History Search (`/(tabs)/diary`)
- Native SVG Analytics & AI Weekly Report (`/(tabs)/analytics`)
- Fitness Tracking (`/(tabs)/fitness`), AI Nutrition Assistant (`/(tabs)/assistant`), and Settings with `expo-notifications` meal reminders (`/(tabs)/settings`)

### Known Bugs
- None in verified unit tests or Next.js TypeScript compilation. Note: Full MongoDB integration tests (`npm run test:integration`) require network access to download the `mongodb-memory-server` binary on first run or a reachable `MONGODB_URI`.

---

## Architecture & Folder Structure

The backend is completely decoupled from frontend-specific logic so both the **Next.js web app** and the future **React Native + Expo mobile app** consume the exact same versioned REST APIs (`/api/v1/*`), JWT authentication, and business logic.

```text
MacrosMate/
├── PROJECT.md
├── .gitignore
├── .env.example
├── backend/
│   ├── api/index.js                 # Vercel Serverless Function entry point
│   ├── vercel.json
│   ├── package.json
│   ├── vitest.config.js
│   ├── src/
│   │   ├── app.js                   # Express app configuration & middleware
│   │   ├── server.js                # Local HTTP server entry point
│   │   ├── config/                  # env.js (Zod) & db.js (serverless connection cache)
│   │   ├── middlewares/             # auth, validate, error handlers
│   │   ├── models/                  # 8 Mongoose schemas + shared foodItem subdocument
│   │   ├── routes/v1/               # Versioned REST endpoints
│   │   ├── controllers/             # Thin HTTP request/response handlers
│   │   ├── services/                # Pure business logic & AI adapters (ai/gemini, ai/groq, orchestrator)
│   │   ├── validators/              # Zod schemas per domain
│   │   └── utils/                   # ApiError, ApiResponse, asyncHandler, timezone helpers
│   └── tests/                       # Unit & integration tests
└── web/
    ├── next.config.mjs
    ├── tailwind.config.ts
    └── src/
        ├── app/                     # App Router pages (/, /login, /register, /onboarding, /dashboard, /scanner, /diary, /analytics, /fitness, /assistant, /settings)
        ├── components/              # Layout shell, providers, UI primitives, settings panels
        └── lib/                     # API client, TypeScript contracts, image compression utilities
```

---

## Complete API Documentation (`/api/v1`)

All endpoints return:
```json
{ "success": true, "message": "...", "data": {} }
```

### Health & Auth
- `GET /api/v1/health` — Service & DB health check
- `POST /api/v1/auth/register` — Register user, hash password, create baseline goals, return JWT
- `POST /api/v1/auth/login` — Authenticate with email/password, return JWT
- `POST /api/v1/auth/logout` — Stateless logout acknowledgment
- `GET /api/v1/auth/me` — Fetch authenticated user profile & active daily goals

### User Profile & Goals
- `PUT /api/v1/users/onboarding` — Complete onboarding, log initial weight, compute suggested targets
- `PUT /api/v1/users/profile` — Update profile/fitness goals (optionally recalculate targets)
- `GET /api/v1/users/goals` — Fetch active daily targets
- `PUT /api/v1/users/goals` — Manually customize daily calorie, macro, and water targets

### AI Providers, Food Scanner & Assistant
- `GET /api/v1/ai/providers` — List masked Gemini/Groq status & active `aiMode`
- `PUT /api/v1/ai/mode` — Set `auto`, `gemini_only`, or `groq_only`
- `PUT /api/v1/ai/providers/:provider` — Encrypt & save API key (`gemini` | `groq`)
- `DELETE /api/v1/ai/providers/:provider` — Revoke stored API key
- `POST /api/v1/ai/providers/:provider/test` — Test provider connection & update status
- `POST /api/v1/ai/analyze-food` — Analyze food image and/or text into normalized JSON items & totals
- `POST /api/v1/ai/assistant` — Conversational AI Nutrition Assistant grounded in DB records
- `POST /api/v1/ai/meal-recommendations` — Diet-aware meal ideas for remaining daily macros

### Meals, Saved Templates & Nutrition
- `POST /api/v1/meals` — Confirm & save meal (with optional Cloudinary image upload)
- `GET /api/v1/meals` — List/filter meals (`date`, `startDate`, `endDate`, `mealType`, `search`, pagination)
- `GET /api/v1/meals/:id` — Fetch single meal
- `PUT /api/v1/meals/:id` — Edit meal & recalculate totals
- `DELETE /api/v1/meals/:id` — Delete meal
- `POST /api/v1/meals/:id/duplicate` — Duplicate a meal onto today or a chosen date
- `GET /api/v1/saved-meals` — List saved favorite meals/templates
- `POST /api/v1/saved-meals` — Save a meal template
- `PATCH /api/v1/saved-meals/:id/favorite` — Toggle favorite flag
- `DELETE /api/v1/saved-meals/:id` — Delete template
- `POST /api/v1/saved-meals/:id/log` — Log saved template to food diary
- `GET /api/v1/nutrition/dashboard` — Live dashboard overview metrics
- `GET /api/v1/nutrition/daily?date=YYYY-MM-DD` — Timezone-aware daily macro breakdown & grouped meals

### Analytics, Fitness Tracking & Settings
- `GET /api/v1/analytics?range=7d|30d|custom&startDate=...&endDate=...` — Chart series, averages, macro split & comparisons
- `POST /api/v1/analytics/weekly-report` — AI-powered weekly nutrition report grounded in DB analytics
- `GET /api/v1/weight`, `POST /api/v1/weight`, `PUT /api/v1/weight/:id`, `DELETE /api/v1/weight/:id`
- `GET /api/v1/water`, `POST /api/v1/water`, `DELETE /api/v1/water/:id`
- `GET /api/v1/activities`, `POST /api/v1/activities`, `DELETE /api/v1/activities/:id`
- `GET /api/v1/settings`, `PUT /api/v1/settings`

---

## Setup & Deployment Instructions

### 1. Local Development
1. Configure root `.env` (refer to `.env.example`). Ensure `MONGODB_URI` has special password characters URL-encoded (e.g. `@` → `%40`).
2. Start backend:
   ```bash
   cd backend
   npm install
   npm run dev
   ```
3. Start web frontend:
   ```bash
   cd web
   npm install
   npm run dev
   ```
4. Run backend tests:
   ```bash
   cd backend
   npm test
   ```

### 2. Production Deployment (Vercel + MongoDB Atlas + Cloudinary)
- **Backend (`backend/`)**: Deploy to Vercel with root directory `backend` (`backend/vercel.json` routes traffic to `backend/api/index.js`). Set `NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET`, `ENCRYPTION_SECRET`, `CORS_ORIGIN` (your web Vercel domain), and `CLOUDINARY_*` env vars. Align Vercel region closely with your MongoDB Atlas cluster region for low latency.
- **Web (`web/`)**: Deploy to Vercel with root directory `web`. Set `NEXT_PUBLIC_API_URL` to `https://<your-backend-domain>/api/v1`.
