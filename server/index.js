import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import multer from "multer";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import {
  runVisionIntakeAgent,
  runSpatialTemporalMatcherAgent,
  generateVerificationQuestions,
  evaluateVerificationAnswers,
  runRecoveryCoordinatorAgent,
} from "./agents.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, "../.env") });

const DATA_PATH = path.join(__dirname, "data.json");
const UPLOADS_DIR = path.join(__dirname, "uploads");
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const EXT_BY_MIME = {
  "image/jpeg": ".jpg",
  "image/jpg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
};

const app = express();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

app.use(cors());
app.use(express.json({ limit: "6mb" }));
app.use("/uploads", express.static(UPLOADS_DIR));

// Persistent JSON disk storage (keeps repo strictly <10MB with zero DB binaries)
function loadState() {
  try {
    if (fs.existsSync(DATA_PATH)) {
      const raw = JSON.parse(fs.readFileSync(DATA_PATH, "utf-8"));
      return {
        items: Array.isArray(raw.items) ? raw.items : [],
        matches: Array.isArray(raw.matches) ? raw.matches : [],
        agentLogs: Array.isArray(raw.agentLogs) ? raw.agentLogs : [],
      };
    }
  } catch (err) {
    console.error("Failed to read data.json, starting fresh:", err.message);
  }
  return { items: [], matches: [], agentLogs: [] };
}

let { items, matches, agentLogs } = loadState();

function saveState() {
  try {
    fs.writeFileSync(
      DATA_PATH,
      JSON.stringify({ items, matches, agentLogs }, null, 2),
      "utf-8"
    );
  } catch (err) {
    console.error("Failed to persist state to data.json:", err.message);
  }
}

function addLog(agent, color, message) {
  const entry = {
    id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    agent,
    color,
    message,
    timestamp: new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    }),
  };
  agentLogs.unshift(entry);
  agentLogs = agentLogs.slice(0, 60);
  return entry;
}

// Strip hiddenSecurityMarkers, privateNote, and expectedHint from all public API responses
function sanitizeItemForPublic(item) {
  const { privateNote: _ignoredNote, extracted = {}, ...rest } = item;
  const { hiddenSecurityMarkers = [], ...publicExtracted } = extracted;
  return {
    ...rest,
    extracted: {
      ...publicExtracted,
      hiddenMarkerCount: hiddenSecurityMarkers.length,
    },
  };
}

function sanitizeMatchForPublic(match) {
  return {
    ...match,
    questions: (match.questions || []).map(({ id, question }) => ({ id, question })),
  };
}

function sanitizeStateForPublic() {
  return {
    items: items.map(sanitizeItemForPublic),
    matches: matches.map(sanitizeMatchForPublic),
    agentLogs,
  };
}

function persistUploadedImage(itemId, buffer, mimeType) {
  if (!buffer || !mimeType) return null;
  const ext = EXT_BY_MIME[mimeType.toLowerCase()];
  if (!ext) return null;
  const filename = `${itemId}${ext}`;
  fs.writeFileSync(path.join(UPLOADS_DIR, filename), buffer);
  return `/uploads/${filename}`;
}

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, hasApiKey: Boolean(process.env.GEMINI_API_KEY) });
});

app.get("/api/state", (_req, res) => {
  res.json(sanitizeStateForPublic());
});

app.post("/api/reports", upload.single("image"), async (req, res) => {
  try {
    const type = (req.body.type || "LOST").toUpperCase();
    const rawTitle = (req.body.title || "").trim();
    const rawDescription = (req.body.description || "").trim();
    const location = req.body.location || "Main Library";
    const timestamp = req.body.timestamp || new Date().toISOString();
    const privateNote = (req.body.privateNote || "").trim();

    let imageBuffer = req.file ? req.file.buffer : null;
    let mimeType = req.file ? req.file.mimetype : req.body.mimeType || null;
    if (!imageBuffer && req.body.imageBase64) {
      imageBuffer = Buffer.from(req.body.imageBase64, "base64");
    }
    const imageBase64 = imageBuffer ? imageBuffer.toString("base64") : null;

    if (!rawTitle && !imageBase64) {
      return res.status(400).json({
        error: "Please provide either an item title/description or upload an image.",
      });
    }

    const itemId = `item-${Date.now()}`;
    const savedImageUrl = persistUploadedImage(itemId, imageBuffer, mimeType);

    addLog(
      "Vision & Intake Agent",
      "violet",
      `Inspecting ${type} report${rawTitle ? `: "${rawTitle}"` : " from uploaded photo"} at ${location}...`
    );

    const extracted = await runVisionIntakeAgent({
      type,
      title: rawTitle,
      description: rawDescription,
      location,
      timestamp,
      imageBase64,
      mimeType,
    });

    if (privateNote && !extracted.hiddenSecurityMarkers.includes(privateNote)) {
      extracted.hiddenSecurityMarkers.push(privateNote);
    }

    const finalTitle = rawTitle || extracted.generatedTitle || `${extracted.brand} ${extracted.category}`;
    const finalDescription = rawDescription || extracted.generatedDescription || extracted.agentSummary;

    const newItem = {
      id: itemId,
      type,
      title: finalTitle,
      description: finalDescription,
      location,
      timestamp,
      imageUrl: savedImageUrl,
      mimeType: mimeType || null,
      privateNote,
      extracted,
      status: "OPEN",
    };

    items.unshift(newItem);
    addLog(
      "Vision & Intake Agent",
      "violet",
      `Extracted ${extracted.category} (${extracted.brand}, ${extracted.primaryColor}, ${extracted.material}) + ${extracted.hiddenSecurityMarkers.length} private verification marker(s).`
    );

    const oppositeType = type === "LOST" ? "FOUND" : "LOST";
    const candidates = items.filter((i) => i.type === oppositeType && i.status === "OPEN");

    const newMatches = [];
    if (candidates.length > 0) {
      addLog(
        "Spatial-Temporal Matcher",
        "amber",
        `Running cross-modal comparison against ${candidates.length} ${oppositeType} candidate(s)...`
      );
      const foundMatches = await runSpatialTemporalMatcherAgent(
        newItem,
        candidates,
        UPLOADS_DIR
      );

      for (const m of foundMatches) {
        const lostItem =
          type === "LOST" ? newItem : candidates.find((c) => c.id === m.candidateId);
        const foundItem =
          type === "FOUND" ? newItem : candidates.find((c) => c.id === m.candidateId);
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
          semanticScore: m.semanticScore,
          spatialScore: m.spatialScore,
          temporalScore: m.temporalScore,
          reasoning: m.reasoning,
          status: "PENDING_VERIFICATION",
          questions: [],
          recovery: null,
        };
        matches.unshift(matchObj);
        newMatches.push(matchObj);
        addLog(
          "Spatial-Temporal Matcher",
          "amber",
          `Match (${m.confidence}%): "${lostItem.title}" ↔ "${foundItem.title}" [Visual ${m.visualScore}%, Semantic ${m.semanticScore}%, Spatial ${m.spatialScore}%, Temporal ${m.temporalScore}%].`
        );
      }
    }

    saveState();
    res.json({
      item: sanitizeItemForPublic(newItem),
      newMatches: newMatches.map(sanitizeMatchForPublic),
      state: sanitizeStateForPublic(),
    });
  } catch (err) {
    console.error(err);
    saveState();
    res.status(500).json({ error: err.message || "Agent pipeline error" });
  }
});

app.post("/api/matches/:matchId/questions", async (req, res) => {
  try {
    const match = matches.find((m) => m.id === req.params.matchId);
    if (!match) return res.status(404).json({ error: "Match not found" });

    const foundItem = items.find((i) => i.id === match.foundItemId);
    if (!foundItem) return res.status(404).json({ error: "Found item not found" });

    if (!match.questions || match.questions.length === 0) {
      addLog(
        "Ownership Verifier",
        "emerald",
        `Generating dynamic hidden-marker security challenge for "${foundItem.title}"...`
      );
      match.questions = await generateVerificationQuestions(foundItem, UPLOADS_DIR);
      saveState();
    }

    // Never expose expectedHint to frontend
    res.json({
      questions: match.questions.map(({ id, question }) => ({ id, question })),
    });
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
    if (!foundItem) return res.status(404).json({ error: "Found item not found" });

    const result = await evaluateVerificationAnswers(
      foundItem,
      match.questions,
      req.body.answers || {},
      UPLOADS_DIR
    );

    if (result.verified) {
      match.status = "VERIFIED";
      if (foundItem) foundItem.status = "RECOVERED";
      if (lostItem) lostItem.status = "RECOVERED";
      match.recovery = runRecoveryCoordinatorAgent(foundItem);
      addLog("Ownership Verifier", "emerald", `Ownership VERIFIED (${result.score}%).`);
      addLog(
        "Recovery Coordinator",
        "emerald",
        `Issued pickup token ${match.recovery.releasePin} at ${match.recovery.pickupPoint}.`
      );
    } else {
      addLog(
        "Ownership Verifier",
        "amber",
        `Verification failed (${result.score}%): ${result.feedback}`
      );
    }

    saveState();
    res.json({
      ...result,
      recovery: match.recovery,
      state: sanitizeStateForPublic(),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`CampusTrace AI 4-Agent Server running on http://localhost:${PORT}`);
});