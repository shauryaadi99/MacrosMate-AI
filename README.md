# MacroMate AI

> **"Eat smart. Track better. Get stronger."**

MacroMate AI is a full-stack, AI-powered fitness, nutrition, and health tracking platform built with **Next.js**, **Express.js**, **MongoDB Atlas**, and dual-provider AI orchestration (**Google Gemini** primary with automatic **Groq** fallback).

For detailed roadmap status, database schemas, and complete REST API documentation, see [`PROJECT.md`](./PROJECT.md).

---

## Download Android App (APK)

- **Direct APK Download**: [Download `macromate-ai.apk` (Latest Release)](https://github.com/shauryaadi99/MacrosMate-AI/releases/latest/download/macromate-ai.apk)
- **All Releases**: [GitHub Releases](https://github.com/shauryaadi99/MacrosMate-AI/releases)

*(Built automatically via GitHub Actions on [`build-android-apk.yml`](./.github/workflows/build-android-apk.yml).)*

---

## Features

- **AI Food Scanner (`/scanner`)**: Capture photos with your camera, upload food images (via Cloudinary), enter meal descriptions, or combine both. Supports multi-item recognition (including Indian thalis and home-cooked meals), clarification questions, approximate-estimate disclaimers, and an editable meal confirmation screen before saving.
- **Encrypted AI Provider Management (`/settings`)**: Bring-your-own API keys for Google Gemini and Groq, encrypted at rest with AES-256-GCM, masked in the UI, with connection testing and selectable routing modes (`Automatic`, `Gemini Only`, `Groq Only`).
- **Personalized Onboarding & Macro Targets (`/onboarding`, `/settings`)**: Calculates suggested BMR, TDEE, calories, macros, fibre, sugar limits, and water goals via Mifflin-St Jeor, with full manual target customization.
- **Dashboard & Food Diary (`/dashboard`, `/diary`)**: Live calorie ring, macro progress bars, tracking streak, meal categorization (`Breakfast`, `Lunch`, `Evening Snacks`, `Dinner`, `Custom`), meal CRUD, duplication, saved templates, history search, and timezone-safe `localDateKey` aggregation.
- **Analytics & AI Weekly Reports (`/analytics`)**: Interactive Recharts visualizations for calories, protein/carbs/fat trends, macro distribution, weight progression, 7d/30d/custom date ranges, CSV export, and AI-generated weekly nutrition summaries grounded in database metrics.
- **Weight, Water & Activity Tracking (`/fitness`)**: Daily weigh-ins, hydration progress, and workout logging with opt-in exercise calorie adjustment.
- **AI Nutrition Assistant (`/assistant`)**: Conversational coaching grounded in your real database records, dietary profile, and remaining daily macros.

---

## Tech Stack

- **Frontend (`web/`)**: Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, Recharts, Lucide Icons
- **Mobile (`mobile/`)**: React Native + Expo SDK 58, Expo Router, TypeScript, `expo-secure-store`, `expo-image-picker`, `expo-image-manipulator`, `expo-notifications`, `react-native-svg`
- **Backend (`backend/`)**: Node.js, Express.js, Mongoose ODM, Zod, JWT (`jsonwebtoken`), `bcryptjs`, AES-256-GCM (`node:crypto`), Vitest
- **Integrations**: Google Gemini API, Groq API, Cloudinary, MongoDB Atlas
- **Deployment Target**: Vercel (Frontend + Serverless Functions)

---

## Repository Structure

```text
MacrosMate/
├── README.md
├── PROJECT.md              # Architecture, schemas, roadmap & full API docs
├── .env.example            # Environment variable template
├── backend/                # Standalone REST API (shared across web & future mobile app)
│   ├── api/index.js        # Vercel Serverless Function entry point
│   ├── vercel.json
│   ├── src/
│   │   ├── config/         # Zod env validation & cached MongoDB connection
│   │   ├── models/         # 8 Mongoose collections
│   │   ├── routes/v1/      # Versioned /api/v1/* routes
│   │   ├── controllers/
│   │   ├── services/       # Business logic + Gemini/Groq adapters & orchestrator
│   │   ├── validators/
│   │   └── utils/
│   └── tests/              # Unit & integration tests
└── web/                    # Next.js web application
    └── src/
        ├── app/            # App Router pages
        ├── components/     # Layout shell, UI primitives, providers, AI settings
        └── lib/            # API client, TypeScript contracts, image compression
```

---

## Getting Started Locally

### 1. Configure Environment Variables
Copy `.env.example` to `.env` at the repository root (and `web/.env.local` for the frontend) and fill in your credentials:

```bash
cp .env.example .env
```

Required backend variables:
- `MONGODB_URI` (URL-encode special characters in password, e.g. `@` → `%40`)
- `JWT_SECRET`
- `ENCRYPTION_SECRET` (minimum 32 characters; 64 hex chars recommended)
- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`

Frontend (`web/.env.local`):
- `NEXT_PUBLIC_API_URL=http://localhost:5000/api/v1`

### 2. Run Backend API
```bash
cd backend
npm install
npm run dev
```
The API listens on `http://localhost:5000` (`GET /api/v1/health`).

### 3. Run Web Application
```bash
cd web
npm install
npm run dev
```
Open `http://localhost:3000`.

### 4. Run Mobile App (Expo Go)
```bash
cd mobile
npm install
npx expo start
```
Scan the QR code with **Expo Go** on Android or iOS (uses `EXPO_PUBLIC_API_URL` from `mobile/.env`).

### 5. Run Tests & Checks
```bash
# Backend unit tests
cd backend && npm test

# Web TypeScript check & production build
cd web && npx tsc --noEmit && npm run build

# Mobile TypeScript check
cd mobile && npx tsc --noEmit
```

---

## Deployment (Vercel)

Deploy as two Vercel projects from this repository:
1. **Backend**: Root Directory `backend` — configure production environment variables (`NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET`, `ENCRYPTION_SECRET`, `CLOUDINARY_*`, and `CORS_ORIGIN` pointing to your web Vercel URL).
2. **Web**: Root Directory `web` — configure `NEXT_PUBLIC_API_URL=https://<your-backend-domain>/api/v1`.
