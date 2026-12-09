import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import multer from "multer";
import path from "path";
import { fileURLToPath } from "url";
import {
    runVisionIntakeAgent,
    runSpatialTemporalMatcherAgent,
    generateVerificationQuestions,
    evaluateVerificationAnswers,
    runRecoveryCoordinatorAgent
} from "./agents.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, "../.env") });

const app = express();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 2 * 1024 * 1024 } });

app.use(cors());
app.use(express.json({ limit: "2mb" }));

// Lightweight in-memory state (keeps repo strictly <10MB with zero DB binaries)
let items = [];
let matches = [];
let agentLogs = [];

function addLog(agent, color, message) {
    const entry = {
        id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        agent,
        color,
        message,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })
    };
    agentLogs.unshift(entry);
    agentLogs = agentLogs.slice(0, 40);
    return entry;
}

app.get("/api/health", (_req, res) => {
    res.json({ ok: true, hasApiKey: Boolean(process.env.GEMINI_API_KEY) });
});

app.get("/api/state", (_req, res) => {
    res.json({ items, matches, agentLogs });
});

app.post("/api/reports", upload.single("image"), async (req, res) => {
    try {
        const { type, title, description, location, timestamp, privateNote } = req.body;
        const imageBase64 = req.file ? req.file.buffer.toString("base64") : req.body.imageBase64 || null;
        const mimeType = req.file ? req.file.mimetype : req.body.mimeType || null;

        addLog("Vision & Intake Agent", "violet", `Analyzing ${type} report: "${title}" at ${location}...`);
        const extracted = await runVisionIntakeAgent({
            type,
            title,
            description,
            location,
            timestamp,
            imageBase64,
            mimeType
        });

        if (privateNote && !extracted.hiddenSecurityMarkers.includes(privateNote)) {
            extracted.hiddenSecurityMarkers.push(privateNote);
        }

        const newItem = {
            id: `item-${Date.now()}`,
            type,
            title,
            description,
            location,
            timestamp: timestamp || new Date().toISOString(),
            privateNote: privateNote || "",
            extracted,
            status: "OPEN"
        };
        items.unshift(newItem);
        addLog("Vision & Intake Agent", "violet", `Extracted ${extracted.category} (${extracted.brand}, ${extracted.primaryColor}).`);

        const oppositeType = type === "LOST" ? "FOUND" : "LOST";
        const candidates = items.filter((i) => i.type === oppositeType && i.status === "OPEN");

        let newMatches = [];
        if (candidates.length > 0) {
            addLog("Spatial-Temporal Matcher", "amber", `Scanning ${candidates.length} ${oppositeType} candidate(s) across campus zones...`);
            const foundMatches = await runSpatialTemporalMatcherAgent(newItem, candidates);

            for (const m of foundMatches) {
                const lostItem = type === "LOST" ? newItem : candidates.find((c) => c.id === m.candidateId);
                const foundItem = type === "FOUND" ? newItem : candidates.find((c) => c.id === m.candidateId);
                if (!lostItem || !foundItem) continue;

                const matchObj = {
                    id: `match-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                    lostItemId: lostItem.id,
                    foundItemId: foundItem.id,
                    lostTitle: lostItem.title,
                    foundTitle: foundItem.title,
                    location: foundItem.location,
                    confidence: m.confidence,
                    visualScore: m.visualScore,
                    spatialScore: m.spatialScore,
                    temporalScore: m.temporalScore,
                    reasoning: m.reasoning,
                    status: "PENDING_VERIFICATION",
                    questions: [],
                    recovery: null
                };
                matches.unshift(matchObj);
                newMatches.push(matchObj);
                addLog("Spatial-Temporal Matcher", "amber", `High-confidence match (${m.confidence}%): "${lostItem.title}" ↔ "${foundItem.title}".`);
            }
        }

        res.json({ item: newItem, newMatches, state: { items, matches, agentLogs } });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: err.message || "Agent pipeline error" });
    }
});

app.post("/api/matches/:matchId/questions", async (req, res) => {
    try {
        const match = matches.find((m) => m.id === req.params.matchId);
        if (!match) return res.status(404).json({ error: "Match not found" });

        const foundItem = items.find((i) => i.id === match.foundItemId);
        if (!match.questions || match.questions.length === 0) {
            addLog("Ownership Verifier", "emerald", `Generating dynamic hidden-marker security challenge for "${foundItem.title}"...`);
            match.questions = await generateVerificationQuestions(foundItem);
        }

        res.json({ questions: match.questions.map(({ id, question }) => ({ id, question })) });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post("/api/matches/:matchId/verify", async (req, res) => {
    try {
        const match = matches.find((m) => m.id === req.params.matchId);
        if (!match) return res.status(404).json({ error: "Match not found" });

        const foundItem = items.find((i) => i.id === match.foundItemId);
        const lostItem = items.find((i) => i.id === match.lostItemId);
        const result = await evaluateVerificationAnswers(foundItem, match.questions, req.body.answers || {});

        if (result.verified) {
            match.status = "VERIFIED";
            if (foundItem) foundItem.status = "RECOVERED";
            if (lostItem) lostItem.status = "RECOVERED";
            match.recovery = runRecoveryCoordinatorAgent(foundItem);
            addLog("Ownership Verifier", "emerald", `Ownership VERIFIED (${result.score}%).`);
            addLog("Recovery Coordinator", "emerald", `Issued pickup token ${match.recovery.releasePin} at ${match.recovery.pickupPoint}.`);
        } else {
            addLog("Ownership Verifier", "amber", `Verification failed (${result.score}%): ${result.feedback}`);
        }

        res.json({ ...result, recovery: match.recovery, state: { items, matches, agentLogs } });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
    console.log(`CampusTrace AI 4-Agent Server running on http://localhost:${PORT}`);
});