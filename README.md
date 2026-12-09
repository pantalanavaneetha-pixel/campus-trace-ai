# CampusTrace AI — Real-World Multimodal Multi-Agent Lost & Found

CampusTrace AI is an autonomous, zero-leak Lost & Found platform built for university campuses. Instead of relying on static keyword feeds or exposing identifying details that anyone could falsely claim, CampusTrace AI dispatches **4 specialized Gemini 2.5 Flash agents** to inspect uploaded photos pixel-by-pixel, cross-match Lost and Found reports across campus zones and timestamps, verify ownership via hidden physical markers, and issue a secure **Digital Recovery Pass**.

---

## Problem Solved

Traditional campus lost-and-found boards suffer from three major failures:
1. **Keyword Mismatch:** Students report a *"laptop power brick"* while finders log a *"Dell USB-C adapter"*—simple text search misses valid matches.
2. **Claim Fraud & Privacy Leaks:** Posting unredacted photos or specific item details publicly lets anyone claim someone else's device or ID card.
3. **Zero Spatial-Temporal Reasoning:** Static feeds ignore campus walking paths and chronological plausibility (`Found >= Lost`).

CampusTrace AI solves all three with end-to-end multimodal reasoning, persistent local storage, and strict server-side sanitization.

---

## 4-Agent Multimodal Architecture (`gemini-2.5-flash`)

Implemented in [`server/agents.js`](server/agents.js) and orchestrated in [`server/index.js`](server/index.js):

1. **Vision & Intake Agent (`runVisionIntakeAgent`)**
   - Inspects uploaded photos (`inlineData`) pixel-by-pixel to extract `category`, `brand`, `material`, `primaryColor`, `maskedIdentifiers` (serial/ID text masked with `***`), `visibleFeatures`, and **at least 3 non-obvious `hiddenSecurityMarkers`** (e.g., sticker placement, cable fray, case scratches, lockscreen wallpaper).
   - Auto-generates `generatedTitle` and `generatedDescription` directly from the image when a user submits a photo without typing text.
2. **Spatial-Temporal Matcher (`runSpatialTemporalMatcherAgent`)**
   - Performs cross-modal comparison between newly submitted items and open opposite-type candidates—attaching **both** uploaded photos (`server/uploads/`) when available—alongside campus zone proximity (`Main Library`, `Cafeteria`, `Academic Block A`, `Auditorium`, `Sports Complex`) and chronological order (`Found >= Lost`).
   - Returns granular sub-scores (`confidence`, `visualScore`, `semanticScore`, `spatialScore`, `temporalScore`) and a clear match explanation.
3. **Ownership Verifier (`generateVerificationQuestions` & `evaluateVerificationAnswers`)**
   - Dynamically generates 3 zero-leak security questions from the Found item's private `hiddenSecurityMarkers`, `privateNote`, and photo—never exposing `expectedHint` or `hiddenSecurityMarkers` to public endpoints (`GET /api/state`, `POST /api/reports`, `POST /api/matches/:matchId/questions`).
   - Grades claimant responses strictly on factual accuracy against the hidden visual markers, rejecting vague or generic guesses.
4. **Recovery Coordinator (`runRecoveryCoordinatorAgent`)**
   - Upon passing verification, transitions both Lost & Found items to `RECOVERED`, unlocks campus pickup desk instructions, and generates a single-use `CT-XXXX` release PIN rendered in the UI as a **Digital Recovery Pass**.

---

## Tech Stack

- **Frontend (`client/`):** React 19, Vite 8, Tailwind CSS v4 (`@tailwindcss/vite`), Framer Motion, Lucide React
  - **Live Recovery Feed:** Real-time summary strip, 4-agent pipeline status bar, search & zone filters, real uploaded photo cards, and a collapsible **AI Agent Reasoning Drawer**.
  - **Report Lost / Found:** Guided 2-step flow with drag-and-drop photo upload, Vision AI auto-analysis, and a **Private Security Detail (Hidden from Public)** input for Found items.
  - **Verification & Pickup Center:** Blurred Found photo until verified, dynamic Gemini security questions, real-time grading feedback, and a **Digital Recovery Pass** with SVG QR badge & `CT-XXXX` PIN.
- **Backend (`server/`):** Node.js (ESM), Express 4, Multer (5 MB in-memory buffer persisted to `server/uploads/`), `@google/genai` (`gemini-2.5-flash`), `dotenv`, `cors`
- **Persistence:** Lightweight JSON disk state (`server/data.json`) and local image store (`server/uploads/` served via `express.static('/uploads')`)—zero database binaries, keeping the source repository well under 10 MB.

---

## Local Setup Instructions

### Prerequisites
- Node.js 20+ and npm
- A Google Gemini API key

### 1. Configure Environment Variables
Create `.env` in the repository root (`campus-trace-ai/.env`):

```env
GEMINI_API_KEY=your_gemini_api_key_here
PORT=5000
```

### 2. Install & Start the Backend (`server/`)
```bash
cd server
npm install
npm start
```
The Express + Gemini 4-Agent server runs on `http://localhost:5000` (`GET /api/health`, `GET /api/state`, `POST /api/reports`, `POST /api/matches/:matchId/questions`, `POST /api/matches/:matchId/verify`, and static `/uploads/*`).

### 3. Install & Start the Frontend (`client/`)
In a second terminal:
```bash
cd client
npm install
npm run dev
```
Open `http://localhost:5173/` in your browser. Submit real Lost/Found photos and descriptions (or click **"Load Sample Test Case"** inside the empty-state card) to watch the 4-agent Gemini pipeline run end to end.
