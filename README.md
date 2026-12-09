# CampusTrace AI — Real-World Multimodal Multi-Agent Lost & Found

CampusTrace AI is an autonomous, zero-leak campus Lost & Found platform built with a **4-Agent Google Gemini pipeline**, real-time photo & webcam intake, and a 3-stage anti-fraud ownership handoff workflow.

---

## Problem Solved

1. **Semantic & Visual Disconnect:** Traditional lost-and-found boards fail when one student reports *"laptop power brick"* and a finder logs *"Dell USB-C adapter"*. CampusTrace AI matches items directly by image pixels and semantic meaning.
2. **Claim Fraud & PII Exposure:** Publicly posting unredacted ID cards or distinctive traits invites false claims. CampusTrace AI masks sensitive identifiers automatically, blurs Found photos until verified, and keeps hidden security markers strictly server-side.
3. **Zero Spatial-Temporal Verification:** Static feeds ignore college zone proximity (`Block A`, `Block B`, `Block C`, `Canteen`, `Play Ground`, `Parking`) and chronological causality (`Found >= Lost`).

---

## 4-Agent Multimodal Architecture

Powered by `@google/genai` (`gemini-2.5-flash` primary with resilient fallback) using strict structured JSON schemas (`responseMimeType: "application/json"`, `responseSchema`) in [`server/agents.js`](server/agents.js):

1. **`VisionIntakeAgent` (`runVisionIntakeAgent`)**
   - Inspects uploaded or webcam-captured photos (`inlineData`) and text metadata.
   - Automatically detects and redacts PII (ID card numbers, phone numbers, emails) into masked identifiers (`***`).
   - Extracts public visual features alongside private `hiddenSecurityMarkers` (stickers, scratches, lockscreens) that are never leaked to client endpoints.
2. **`SpatialTemporalMatcherAgent` (`runSpatialTemporalMatcherAgent`)**
   - Compares new reports against open opposite-type candidates using both uploaded photos, semantic similarity, campus zone proximity, and deterministic strict temporal causality (`Found >= Lost`).
3. **`OwnershipVerificationAgent` (`generateVerificationQuestions` & `evaluateVerificationAnswers`)**
   - Dynamically generates 2–3 specific security questions from hidden visual markers without exposing `expectedHint`, and grades claimant answers semantically (rejecting vague guesses).
4. **`RecoveryCoordinatorAgent` (`runRecoveryCoordinatorAgent`)**
   - Issues a single-use `CT-XXXX` release PIN and pickup desk instructions upon passing verification, then completes item closure (`RECOVERED`) when retrieval is confirmed.

---

## Security & Accessibility Highlights

- **Input Validation & XSS Hardening ([`server/security.js`](server/security.js)):** Enforces `type` in `LOST | FOUND`, non-empty `title`/`location`, valid ISO `timestamp`, strict `image/jpeg | image/png | image/webp` MIME whitelist, `2 MB` max file size, and HTML/script sanitization.
- **Zero-Leak Serialization:** `GET /api/state`, `POST /api/analyze-preview`, `POST /api/reports`, and `POST /api/matches/:matchId/questions` strip `hiddenSecurityMarkers`, `privateNote`, and `expectedHint`.
- **3-Strike Anti-Fraud Lockout:** Three failed verification attempts transition the match to `LOCKED` (`HTTP 423`), blocking further automated claims.
- **Accessibility & Multi-User Sync:** Semantic `<header>`, `<nav>`, `<main>`, `<section>`, `<article>`, `role="dialog"` / `aria-modal="true"` drawer, `aria-live="polite"` status/error regions, high-contrast WCAG AA palette, and automatic background state sync across users.

---

## Tech Stack & API Routes

- **Frontend (`client/`):** React 19, Vite 8, Tailwind CSS v4, Framer Motion, Lucide React
  - **Live Recovery Feed:** Real-time counts, 4-agent pipeline status bar, filters, real photo grid, and collapsible **AI Agent Reasoning Drawer**.
  - **Report Lost / Found:** Dual **Upload Image** + inline **Take Live Photo** (`getUserMedia` + compressed `<500 KB` JPEG canvas snapshot), live **Auto-Analyze Photo with Vision AI** preview, and private security detail input for Found items.
  - **Verification & Pickup Center:** Pending/Unlocked selector, 3-stage blurred challenge → strike guard → unblurred **Digital Recovery Pass** (`CT-XXXX` PIN + QR badge + **Confirm Item Retrieved**).
- **Backend (`server/`):** Node.js ESM, Express 4, Multer (2 MB memory filter → `server/uploads/`), `@google/genai`, persistent `server/data.json`.
  - `GET /api/health` · `GET /api/state` · `POST /api/analyze-preview` · `POST /api/reports` · `POST /api/matches/:matchId/questions` · `POST /api/matches/:matchId/verify` · `POST /api/matches/:matchId/complete`

---

## Local Setup & Running Tests

### 1. Configure Environment
Copy `.env.example` to `.env` at the repository root and add your key:
```env
GEMINI_API_KEY=your_api_key_here
PORT=5000
```

### 2. Backend (`server/`)
```bash
cd server
npm install
npm test   # Runs built-in node:test unit & integration suite
npm start  # Starts Express API on http://localhost:5000
```

### 3. Frontend (`client/`)
```bash
cd client
npm install
npm run lint
npm run build
npm run dev  # Starts Vite UI on http://localhost:5173
```

---

## Cloud Run Single-Container Deployment

The root `Dockerfile` builds `client/dist` in stage 1 (`node:20-slim`), installs `server/` production dependencies in stage 2, and serves both the API and SPA on port `8080` (`process.env.PORT || 8080`):

```bash
docker build -t campustrace-ai .
docker run -p 8080:8080 -e GEMINI_API_KEY=your_api_key_here campustrace-ai
```
