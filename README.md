# CampusTrace AI — Multimodal Multi-Agent Lost & Found Platform

CampusTrace AI is an AI-powered campus lost-and-found platform that replaces keyword bulletin boards with a **4-Agent Gemini 2.5 Flash pipeline**, an interactive **Campus Radar & Glassmorphic Beacon** dashboard, and zero-leak **Dynamic Ownership Verification**.

---

## 4-Agent Gemini Architecture

Every submitted Lost or Found report is processed autonomously by four specialized agents in `server/agents.js` and `server/index.js`:

1. **Vision & Intake Agent** (`#7C3AED` Violet)
   - Analyzes item photos (`image/png`, `image/jpeg`, `image/webp`, etc. via `multer` memory upload) and text descriptions using `gemini-2.5-flash` structured JSON output.
   - Extracts `category`, `brand`, `primaryColor`, `visibleFeatures`, and **isolates `hiddenSecurityMarkers`** (e.g., stickers, scratches, lockscreen wallpapers, unique wear) kept private for ownership verification.
2. **Spatial-Temporal Matching Agent** (`#F59E0B` Amber)
   - Compares new reports against open opposite-type reports (`LOST` ↔ `FOUND`), scoring semantic/visual similarity (`visualScore`), campus location proximity (`spatialScore`), and chronological validity (`temporalScore`) across 5 campus hubs:
     - `Main Library` · `Cafeteria` · `Academic Block A` · `Auditorium` · `Sports Complex`
3. **Ownership Verification Agent** (`#10B981` Emerald)
   - **Question Generator:** Dynamically creates concise, zero-leak security questions based solely on the Found item's private `hiddenSecurityMarkers` and `privateNote`.
   - **Answer Evaluator:** Grades the claimant's responses fairly against the hidden markers and returns a confidence score and feedback.
4. **Recovery Coordinator Agent** (`#10B981` Emerald)
   - Upon passing verification, marks both items `RECOVERED`, unlocks campus pickup location details, and generates a single-use release PIN (`CT-XXXX`).

---

## Tech Stack

- **Frontend (`client/`):** React 19, Vite 8, Tailwind CSS v4 (`@tailwindcss/vite`), Framer Motion, Lucide React
- **Backend (`server/`):** Node.js (ESM), Express 4, Multer (2 MB in-memory image buffer), `@google/genai` (`gemini-2.5-flash`), `dotenv`, `cors`
- **State & Assets:** Lightweight in-memory server state + inline SVG illustrations (`<10 KB` total) with zero binary database bloat (`<1 MB` source repo).

---

## Key UI Views

- **Live Multi-Agent Radar Dashboard:** 3-column split view with Lost vs. Found beacon cards on the left, an animated concentric **Radar Scanner** with match trajectory arcs in the center, and a live color-coded **Agent Collaboration Feed** on the right.
- **Submit Report (Lost / Found Toggle):** Drag-and-drop image card, quick test sample chips, campus location dropdown, timestamp picker, and private hidden-detail input for Found items.
- **Dynamic Ownership Verification Modal:** Interactive challenge powered by Gemini for live matches (plus instant local verification for the 3 pre-loaded **Load Demo Scenarios** cases: Dell Laptop Charger, Student ID Card, and Matte Blue Water Bottle).

---

## Local Setup & Run Instructions

### Prerequisites
- Node.js 20+ and npm
- A Google Gemini API key

### 1. Configure Environment Variables
Create a `.env` file in the repository root (`campus-trace-ai/.env`):

```env
GEMINI_API_KEY=your_gemini_api_key_here
PORT=5000
```

### 2. Start the 4-Agent Backend (`server/`)
```bash
cd server
npm install
npm start
```
The Express + Gemini server runs on `http://localhost:5000` (`GET /api/health`, `GET /api/state`, `POST /api/reports`, `POST /api/matches/:matchId/questions`, `POST /api/matches/:matchId/verify`).

### 3. Start the Frontend (`client/`)
In a second terminal:
```bash
cd client
npm install
npm run dev
```
Open `http://localhost:5173/` in your browser. Click **"Load Demo Scenarios"** in the top navbar to explore pre-loaded cases immediately, or submit new Lost/Found reports to trigger the live 4-agent Gemini pipeline.
