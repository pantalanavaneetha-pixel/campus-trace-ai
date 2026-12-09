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
import {
  ALLOWED_IMAGE_MIMES,
  MAX_IMAGE_BYTES,
  sanitizeText,
  validateReportInput,
  sanitizeItemForPublic,
  sanitizeMatchForPublic,
  sanitizeStateForPublic,
  isMatchLocked,
  applyVerificationOutcome,
} from "./security.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, "../.env") });

const DEFAULT_DATA_PATH = path.join(__dirname, "data.json");
const DEFAULT_UPLOADS_DIR = path.join(__dirname, "uploads");
const DEFAULT_CLIENT_DIST = path.join(__dirname, "../client/dist");

const EXT_BY_MIME = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};

/**
 * Creates a configured CampusTrace AI Express application instance.
 *
 * @param {object} [options]
 * @param {string} [options.dataPath] - JSON persistence file path.
 * @param {string} [options.uploadsDir] - Directory for persisted image uploads.
 * @param {string} [options.clientDistDir] - Built frontend static bundle directory.
 * @param {object} [options.agents] - Optional agent overrides for isolated testing.
 * @returns {import("express").Express}
 */
export function createApp({
  dataFile,
  dataPath = dataFile || DEFAULT_DATA_PATH,
  uploadsDir = DEFAULT_UPLOADS_DIR,
  clientDistDir = DEFAULT_CLIENT_DIST,
  agents = {},
} = {}) {
  const visionAgent = agents.runVisionIntakeAgent || runVisionIntakeAgent;
  const matcherAgent = agents.runSpatialTemporalMatcherAgent || runSpatialTemporalMatcherAgent;
  const questionAgent = agents.generateVerificationQuestions || generateVerificationQuestions;
  const evalAgent = agents.evaluateVerificationAnswers || evaluateVerificationAnswers;
  const recoveryAgent = agents.runRecoveryCoordinatorAgent || runRecoveryCoordinatorAgent;

  fs.mkdirSync(uploadsDir, { recursive: true });

  const app = express();
  app.disable("x-powered-by");

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_IMAGE_BYTES },
    fileFilter: (_req, file, cb) => {
      if (ALLOWED_IMAGE_MIMES.has(file.mimetype?.toLowerCase())) {
        cb(null, true);
      } else {
        cb(new Error("Unsupported image format. Allowed types: image/jpeg, image/png, image/webp."));
      }
    },
  });

  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    next();
  });

  app.use(cors());
  app.use(express.json({ limit: "3mb" }));
  app.use("/uploads", express.static(uploadsDir));
  if (clientDistDir && fs.existsSync(clientDistDir)) {
    app.use(express.static(clientDistDir));
  }

  function loadState() {
    try {
      if (fs.existsSync(dataPath)) {
        const raw = JSON.parse(fs.readFileSync(dataPath, "utf-8"));
        return {
          items: Array.isArray(raw.items) ? raw.items : [],
          matches: Array.isArray(raw.matches) ? raw.matches : [],
          agentLogs: Array.isArray(raw.agentLogs) ? raw.agentLogs : [],
        };
      }
    } catch (err) {
      console.error("Failed to read state file, starting fresh:", err.message);
    }
    return { items: [], matches: [], agentLogs: [] };
  }

  let { items, matches, agentLogs } = loadState();

  function saveState() {
    try {
      fs.writeFileSync(
        dataPath,
        JSON.stringify({ items, matches, agentLogs }, null, 2),
        "utf-8"
      );
    } catch (err) {
      console.error("Failed to persist state:", err.message);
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

  function persistUploadedImage(itemId, buffer, mimeType) {
    if (!buffer || !mimeType) return null;
    const ext = EXT_BY_MIME[mimeType.toLowerCase()];
    if (!ext) return null;
    const filename = `${itemId}${ext}`;
    fs.writeFileSync(path.join(uploadsDir, filename), buffer);
    return `/uploads/${filename}`;
  }

  function handleUpload(req, res, next) {
    upload.single("image")(req, res, (err) => {
      if (err) {
        const msg =
          err.code === "LIMIT_FILE_SIZE"
            ? "Image exceeds maximum allowed size of 2 MB."
            : err.message;
        return res.status(400).json({ error: msg });
      }
      return next();
    });
  }

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, hasApiKey: Boolean(process.env.GEMINI_API_KEY) });
  });

  app.get("/api/state", (_req, res) => {
    res.json(sanitizeStateForPublic({ items, matches, agentLogs }));
  });

  app.post("/api/analyze-preview", handleUpload, async (req, res) => {
    try {
      let imageBuffer = req.file ? req.file.buffer : null;
      const mimeType = req.file
        ? req.file.mimetype?.toLowerCase()
        : req.body.mimeType
          ? String(req.body.mimeType).toLowerCase().trim()
          : null;

      if (!imageBuffer && req.body.imageBase64) {
        imageBuffer = Buffer.from(String(req.body.imageBase64), "base64");
      }

      const rawTitle = sanitizeText(req.body.title, 140);
      const rawDescription = sanitizeText(req.body.description, 1000);
      const rawType = sanitizeText(req.body.type, 16).toUpperCase();
      const type = rawType === "FOUND" ? "FOUND" : "LOST";
      const location = sanitizeText(req.body.location, 80) || "Block A";

      if (imageBuffer && imageBuffer.length > 0) {
        if (!mimeType || !ALLOWED_IMAGE_MIMES.has(mimeType)) {
          return res.status(400).json({
            error: "Unsupported image format. Allowed types: image/jpeg, image/png, image/webp.",
          });
        }
        if (imageBuffer.length > MAX_IMAGE_BYTES) {
          return res.status(400).json({
            error: "Image exceeds maximum allowed size of 2 MB.",
          });
        }
      } else if (!rawTitle && !rawDescription) {
        return res.status(400).json({
          error: "Provide an image or item text to run Vision preview analysis.",
        });
      }

      const extracted = await visionAgent({
        type,
        title: rawTitle || "(Auto-identify from image)",
        description: rawDescription,
        location,
        timestamp: new Date().toISOString(),
        imageBase64: imageBuffer ? imageBuffer.toString("base64") : null,
        mimeType: imageBuffer ? mimeType : null,
      });

      const { hiddenSecurityMarkers = [], ...publicExtracted } = extracted || {};
      return res.json({
        preview: {
          ...publicExtracted,
          hiddenMarkerCount: Array.isArray(hiddenSecurityMarkers)
            ? hiddenSecurityMarkers.length
            : 0,
        },
      });
    } catch (err) {
      return res.status(500).json({ error: err.message || "Vision preview error" });
    }
  });

  app.post("/api/reports", handleUpload, async (req, res) => {
    try {
      let imageBuffer = req.file ? req.file.buffer : null;
      const mimeType = req.file ? req.file.mimetype : req.body.mimeType || null;
      if (!imageBuffer && req.body.imageBase64) {
        imageBuffer = Buffer.from(String(req.body.imageBase64), "base64");
      }

      const check = validateReportInput({
        type: req.body.type,
        title: req.body.title,
        description: req.body.description,
        location: req.body.location,
        timestamp: req.body.timestamp,
        privateNote: req.body.privateNote,
        imageBuffer,
        mimeType,
      });

      if (!check.valid) {
        return res.status(400).json({ error: check.error });
      }

      const { type, title, description, location, timestamp, privateNote, mimeType: validMime } =
        check.sanitized;

      const imageBase64 = imageBuffer ? imageBuffer.toString("base64") : null;
      const itemId = `item-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      const savedImageUrl = persistUploadedImage(itemId, imageBuffer, validMime);

      addLog(
        "Vision & Intake Agent",
        "violet",
        `Inspecting ${type} report: "${title}" at ${location}...`
      );

      const extracted = await visionAgent({
        type,
        title,
        description,
        location,
        timestamp,
        imageBase64,
        mimeType: validMime,
      });

      if (!Array.isArray(extracted.hiddenSecurityMarkers)) {
        extracted.hiddenSecurityMarkers = [];
      }
      if (privateNote && !extracted.hiddenSecurityMarkers.includes(privateNote)) {
        extracted.hiddenSecurityMarkers.push(privateNote);
      }

      const finalDescription =
        description || sanitizeText(extracted.generatedDescription || extracted.agentSummary, 1000);

      const newItem = {
        id: itemId,
        type,
        title,
        description: finalDescription,
        location,
        timestamp,
        imageUrl: savedImageUrl,
        mimeType: validMime,
        privateNote,
        extracted,
        status: "OPEN",
      };

      items.unshift(newItem);
      addLog(
        "Vision & Intake Agent",
        "violet",
        `Extracted ${extracted.category} (${extracted.brand}, ${extracted.primaryColor})${extracted.piiRedacted ? " · PII redacted" : ""} + ${extracted.hiddenSecurityMarkers.length} private marker(s).`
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
        const foundMatches = await matcherAgent(newItem, candidates, uploadsDir);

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
            attempts: 0,
            failedAttempts: 0,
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
      return res.json({
        item: sanitizeItemForPublic(newItem),
        newMatches: newMatches.map(sanitizeMatchForPublic),
        state: sanitizeStateForPublic({ items, matches, agentLogs }),
      });
    } catch (err) {
      console.error(err);
      saveState();
      return res.status(500).json({ error: err.message || "Agent pipeline error" });
    }
  });

  app.post("/api/matches/:matchId/questions", async (req, res) => {
    try {
      const match = matches.find((m) => m.id === req.params.matchId);
      if (!match) return res.status(404).json({ error: "Match not found" });
      if (isMatchLocked(match)) {
        return res.status(423).json({
          error: "This match is locked after 3 failed verification attempts.",
          locked: true,
        });
      }

      const foundItem = items.find((i) => i.id === match.foundItemId);
      if (!foundItem) return res.status(404).json({ error: "Found item not found" });

      if (!match.questions || match.questions.length === 0) {
        addLog(
          "Ownership Verifier",
          "emerald",
          `Generating dynamic hidden-marker security challenge for "${foundItem.title}"...`
        );
        match.questions = await questionAgent(foundItem, uploadsDir);
        saveState();
      }

      // Never expose expectedHint or hiddenSecurityMarkers to frontend
      return res.json({
        questions: match.questions.map(({ id, question }) => ({ id, question })),
      });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  app.post("/api/matches/:matchId/verify", async (req, res) => {
    try {
      const match = matches.find((m) => m.id === req.params.matchId);
      if (!match) return res.status(404).json({ error: "Match not found" });

      if (isMatchLocked(match)) {
        match.status = "LOCKED";
        saveState();
        return res.status(423).json({
          verified: false,
          locked: true,
          score: 0,
          failedAttempts: match.failedAttempts || 3,
          attempts: match.attempts || 0,
          feedback:
            "Anti-fraud lockout triggered: maximum 3 failed verification attempts reached.",
          recovery: null,
          state: sanitizeStateForPublic({ items, matches, agentLogs }),
        });
      }

      const foundItem = items.find((i) => i.id === match.foundItemId);
      const lostItem = items.find((i) => i.id === match.lostItemId);
      if (!foundItem) return res.status(404).json({ error: "Found item not found" });

      const sanitizedAnswers = {};
      const rawAnswers = req.body?.answers || {};
      for (const [k, v] of Object.entries(rawAnswers)) {
        sanitizedAnswers[sanitizeText(k, 32)] = sanitizeText(v, 300);
      }

      const evalResult = await evalAgent(
        foundItem,
        match.questions,
        sanitizedAnswers,
        uploadsDir
      );

      const outcome = applyVerificationOutcome(match, evalResult);

      if (outcome.verified) {
        if (foundItem) foundItem.status = "READY_FOR_PICKUP";
        if (lostItem) lostItem.status = "READY_FOR_PICKUP";
        match.recovery = recoveryAgent(foundItem);
        addLog("Ownership Verifier", "emerald", `Ownership VERIFIED (${evalResult.score}%).`);
        addLog(
          "Recovery Coordinator",
          "emerald",
          `Issued pickup token ${match.recovery.releasePin} at ${match.recovery.pickupPoint}.`
        );
      } else if (outcome.locked) {
        addLog(
          "Ownership Verifier",
          "amber",
          `Match LOCKED after ${outcome.failedAttempts} failed verification attempts.`
        );
      } else {
        addLog(
          "Ownership Verifier",
          "amber",
          `Verification failed (attempt #${outcome.attempts}, failure ${outcome.failedAttempts}/3, ${evalResult.score}%): ${evalResult.feedback}`
        );
      }

      saveState();
      return res.json({
        ...evalResult,
        locked: outcome.locked,
        failedAttempts: outcome.failedAttempts,
        attempts: outcome.attempts,
        recovery: match.recovery,
        state: sanitizeStateForPublic({ items, matches, agentLogs }),
      });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  app.post("/api/matches/:matchId/complete", (req, res) => {
    try {
      const match = matches.find((m) => m.id === req.params.matchId);
      if (!match) return res.status(404).json({ error: "Match not found" });

      if (match.status !== "VERIFIED" && match.status !== "COMPLETED") {
        return res.status(400).json({
          error: "Match must pass ownership verification before confirming retrieval.",
        });
      }

      const foundItem = items.find((i) => i.id === match.foundItemId);
      const lostItem = items.find((i) => i.id === match.lostItemId);

      if (match.status !== "COMPLETED") {
        match.status = "COMPLETED";
        match.retrievedAt = new Date().toISOString();
        if (foundItem) foundItem.status = "RECOVERED";
        if (lostItem) lostItem.status = "RECOVERED";
        addLog(
          "Recovery Coordinator",
          "emerald",
          `Handoff complete: "${foundItem?.title || match.foundTitle}" confirmed retrieved. Both Lost & Found beacons marked RECOVERED.`
        );
        saveState();
      }

      return res.json({
        ok: true,
        match: sanitizeMatchForPublic(match),
        state: sanitizeStateForPublic({ items, matches, agentLogs }),
      });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "API route not found" });
  });

  if (clientDistDir && fs.existsSync(path.join(clientDistDir, "index.html"))) {
    app.get("*", (_req, res) => {
      res.sendFile(path.join(clientDistDir, "index.html"));
    });
  }

  return app;
}

const isMainEntry =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMainEntry) {
  const app = createApp();
  const PORT = process.env.PORT || 8080;
  app.listen(PORT, () => {
    console.log(`CampusTrace AI server listening on port ${PORT}`);
  });
}