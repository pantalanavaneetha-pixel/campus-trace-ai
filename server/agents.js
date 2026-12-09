import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, "../.env") });

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
export const PRIMARY_MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";
export const FALLBACK_MODEL = "gemini-3.5-flash-lite";

const MIME_BY_EXT = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
};

function readImagePartFromUrl(uploadsDir, imageUrl, fallbackMimeType) {
  if (!imageUrl || !uploadsDir) return null;
  try {
    const filename = path.basename(imageUrl);
    const fullPath = path.join(uploadsDir, filename);
    if (!fs.existsSync(fullPath)) return null;
    const ext = path.extname(filename).toLowerCase();
    const mimeType = MIME_BY_EXT[ext] || fallbackMimeType || "image/jpeg";
    const data = fs.readFileSync(fullPath).toString("base64");
    return { inlineData: { data, mimeType } };
  } catch {
    return null;
  }
}

async function generateJsonWithRetry(contents, responseSchema, maxRetries = 3) {
  let activeModel = PRIMARY_MODEL;
  let lastErr;

  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    try {
      const response = await ai.models.generateContent({
        model: activeModel,
        contents,
        config: {
          responseMimeType: "application/json",
          responseSchema,
        },
      });
      return JSON.parse(response.text);
    } catch (err) {
      lastErr = err;
      const status = err?.status || err?.code;
      const msg = String(err?.message || "");

      const isModelNotFound =
        status === 404 || msg.includes("NOT_FOUND") || msg.includes("no longer available");
      if (isModelNotFound && activeModel !== FALLBACK_MODEL) {
        activeModel = FALLBACK_MODEL;
        continue;
      }

      const isTransient =
        status === 503 || status === 429 || msg.includes("503") || msg.includes("UNAVAILABLE");
      if (!isTransient || attempt === maxRetries) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 1200 * (attempt + 1)));
    }
  }
  throw lastErr;
}

/**
 * Evaluates strict temporal causality (`Found >= Lost`).
 *
 * @param {string} lostTimestamp - ISO timestamp when the item was lost.
 * @param {string} foundTimestamp - ISO timestamp when the item was found.
 * @returns {{ valid: boolean, deltaMinutes: number, temporalScore: number, reason: string }}
 */
export function evaluateTemporalCausality(lostTimestamp, foundTimestamp) {
  const lostMs = Date.parse(lostTimestamp);
  const foundMs = Date.parse(foundTimestamp);

  if (Number.isNaN(lostMs) || Number.isNaN(foundMs)) {
    return {
      valid: false,
      deltaMinutes: 0,
      temporalScore: 0,
      reason: "Invalid timestamp provided for temporal causality check.",
    };
  }

  const deltaMinutes = Math.round((foundMs - lostMs) / 60000);
  if (foundMs < lostMs) {
    return {
      valid: false,
      deltaMinutes,
      temporalScore: 0,
      reason: `Temporal violation: Found timestamp precedes Lost timestamp by ${Math.abs(deltaMinutes)} minute(s).`,
    };
  }

  const temporalScore = deltaMinutes <= 180 ? 100 : deltaMinutes <= 720 ? 90 : 78;
  return {
    valid: true,
    deltaMinutes,
    temporalScore,
    reason: `Found occurs ${deltaMinutes} minute(s) after Lost.`,
  };
}

/**
 * Filters candidate opposite-type items using strict temporal causality (`Found >= Lost`).
 *
 * @param {object} newItem - Newly submitted item report.
 * @param {object[]} oppositeItems - Open opposite-type candidate reports.
 * @returns {object[]} Causally valid candidates.
 */
export function filterCausalCandidates(newItem, oppositeItems) {
  return oppositeItems.filter((candidate) => {
    const lostTs = newItem.type === "LOST" ? newItem.timestamp : candidate.timestamp;
    const foundTs = newItem.type === "FOUND" ? newItem.timestamp : candidate.timestamp;
    return evaluateTemporalCausality(lostTs, foundTs).valid;
  });
}

/**
 * AGENT 1: VisionIntakeAgent
 *
 * Inspects multimodal image (`inlineData`) and text metadata using Gemini structured JSON output.
 * Automatically detects and redacts PII (student ID numbers, phone numbers, emails) and
 * isolates private `hiddenSecurityMarkers` that are never exposed on public endpoints.
 *
 * @param {object} input
 * @param {"LOST"|"FOUND"} input.type
 * @param {string} input.title
 * @param {string} input.description
 * @param {string} input.location
 * @param {string} input.timestamp
 * @param {string|null} [input.imageBase64]
 * @param {string|null} [input.mimeType]
 * @returns {Promise<{
 *   generatedTitle: string,
 *   generatedDescription: string,
 *   category: string,
 *   brand: string,
 *   material: string,
 *   primaryColor: string,
 *   piiRedacted: boolean,
 *   maskedIdentifiers: string[],
 *   visibleFeatures: string[],
 *   hiddenSecurityMarkers: string[],
 *   agentSummary: string
 * }>}
 */
export async function runVisionIntakeAgent({
  type,
  title,
  description,
  location,
  timestamp,
  imageBase64,
  mimeType,
}) {
  const hasImage = Boolean(imageBase64 && mimeType);
  const prompt = `You are the VisionIntakeAgent for CampusTrace AI, a privacy-first campus Lost & Found platform.
Analyze this ${type} item report carefully.

PROVIDED METADATA:
- Title: ${title}
- Description: ${description || "(None provided)"}
- Campus Location: ${location}
- Timestamp: ${timestamp}
- Image Attached: ${hasImage ? "YES — inspect actual pixels closely" : "NO — analyze text metadata"}

INSTRUCTIONS:
1. If an image is attached, inspect the actual pixels to extract:
   - Exact object type (category), brand/model logos, material/texture, and primaryColor.
   - Visible wear-and-tear marks, stickers, engravings, cable wear, or background surroundings.
2. AUTOMATIC PII DETECTION & REDACTION:
   - Detect any sensitive Personal Identifiable Information (student ID card numbers, phone numbers, email addresses, full serial numbers, license plates) visible in the image or text.
   - Set piiRedacted = true if any PII was detected and mask sensitive digits/characters with '***' in maskedIdentifiers.
   - NEVER include raw unmasked PII in generatedDescription, visibleFeatures, or agentSummary.
3. HIDDEN SECURITY MARKERS:
   - If an image IS attached: Extract AT LEAST 3 concrete, non-obvious hiddenSecurityMarkers visible in the pixels (sticker design & placement, exact fray/scuff location, connector bend, lockscreen wallpaper, strap color, small dent position, partial masked barcode) that only the true owner would know.
   - If NO image is attached: Extract hiddenSecurityMarkers strictly from details explicitly mentioned in the provided text without inventing unseen damage or debris.`;

  const contents = [{ text: prompt }];
  if (hasImage) {
    contents.push({
      inlineData: { data: imageBase64, mimeType },
    });
  }

  return generateJsonWithRetry(contents, {
    type: Type.OBJECT,
    properties: {
      generatedTitle: { type: Type.STRING },
      generatedDescription: { type: Type.STRING },
      category: { type: Type.STRING },
      brand: { type: Type.STRING },
      material: { type: Type.STRING },
      primaryColor: { type: Type.STRING },
      piiRedacted: { type: Type.BOOLEAN },
      maskedIdentifiers: { type: Type.ARRAY, items: { type: Type.STRING } },
      visibleFeatures: { type: Type.ARRAY, items: { type: Type.STRING } },
      hiddenSecurityMarkers: { type: Type.ARRAY, items: { type: Type.STRING } },
      agentSummary: { type: Type.STRING },
    },
    required: [
      "generatedTitle",
      "generatedDescription",
      "category",
      "brand",
      "material",
      "primaryColor",
      "piiRedacted",
      "maskedIdentifiers",
      "visibleFeatures",
      "hiddenSecurityMarkers",
      "agentSummary",
    ],
  });
}

/**
 * AGENT 2: SpatialTemporalMatcherAgent
 *
 * Performs cross-modal comparison across open opposite-type reports using both
 * uploaded photos (`server/uploads/`), semantic attributes, campus zone proximity
 * (`Block A`, `Block B`, `Block C`, `Canteen`, `Play Ground`, `Parking`), and strict
 * temporal causality (`Found >= Lost`).
 *
 * @param {object} newItem - Newly ingested item record.
 * @param {object[]} oppositeItems - Open opposite-type candidate records.
 * @param {string} [uploadsDir] - Absolute path to `server/uploads/`.
 * @returns {Promise<Array<{
 *   candidateId: string,
 *   confidence: number,
 *   visualScore: number,
 *   semanticScore: number,
 *   spatialScore: number,
 *   temporalScore: number,
 *   reasoning: string
 * }>>}
 */
export async function runSpatialTemporalMatcherAgent(newItem, oppositeItems, uploadsDir) {
  const causalCandidates = filterCausalCandidates(newItem, oppositeItems);
  if (!causalCandidates.length) return [];

  const sanitizeForMatch = (item) => ({
    id: item.id,
    type: item.type,
    title: item.title,
    description: item.description,
    location: item.location,
    timestamp: item.timestamp,
    hasImage: Boolean(item.imageUrl),
    extracted: item.extracted,
  });

  const promptText = `You are the SpatialTemporalMatcherAgent for CampusTrace AI.
Compare the NEW ${newItem.type} item against EXISTING ${causalCandidates[0].type} candidate items.

EVALUATION CRITERIA:
1. visualScore (0-100): Direct pixel comparison between attached photos (if both have photos) and extracted visual attributes.
2. semanticScore (0-100): Conceptual match ignoring wording differences (e.g., "earbuds" vs "airdopes", "power adapter" vs "laptop charger").
3. spatialScore (0-100): Campus zone proximity across Block A, Block B, Block C, Canteen, Play Ground, and Parking.
4. temporalScore (0-100): Temporal alignment (all candidates here already satisfy Found >= Lost; closer deltas score higher).
5. confidence (0-100): Overall weighted match confidence.

NEW ITEM:
${JSON.stringify(sanitizeForMatch(newItem))}

CANDIDATES:
${JSON.stringify(causalCandidates.map(sanitizeForMatch))}

Return ONLY genuine matches with confidence >= 75. Never match unrelated object categories.`;

  const contents = [{ text: promptText }];

  const newImgPart = readImagePartFromUrl(uploadsDir, newItem.imageUrl, newItem.mimeType);
  if (newImgPart) {
    contents.push({ text: `IMAGE FOR NEW ITEM (${newItem.id} - ${newItem.title}):` });
    contents.push(newImgPart);
  }

  for (const cand of causalCandidates.slice(0, 6)) {
    const candImgPart = readImagePartFromUrl(uploadsDir, cand.imageUrl, cand.mimeType);
    if (candImgPart) {
      contents.push({ text: `IMAGE FOR CANDIDATE (${cand.id} - ${cand.title}):` });
      contents.push(candImgPart);
    }
  }

  const parsed = await generateJsonWithRetry(contents, {
    type: Type.OBJECT,
    properties: {
      matches: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            candidateId: { type: Type.STRING },
            confidence: { type: Type.NUMBER },
            visualScore: { type: Type.NUMBER },
            semanticScore: { type: Type.NUMBER },
            spatialScore: { type: Type.NUMBER },
            temporalScore: { type: Type.NUMBER },
            reasoning: { type: Type.STRING },
          },
          required: [
            "candidateId",
            "confidence",
            "visualScore",
            "semanticScore",
            "spatialScore",
            "temporalScore",
            "reasoning",
          ],
        },
      },
    },
    required: ["matches"],
  });

  const validIds = new Set(causalCandidates.map((c) => c.id));
  return (parsed.matches || []).filter(
    (m) => validIds.has(m.candidateId) && Number(m.confidence) >= 75
  );
}

/**
 * AGENT 3a: OwnershipVerificationAgent — Dynamic Question Generator
 *
 * Generates 2–3 specific security questions based solely on private `hiddenSecurityMarkers`,
 * `privateNote`, and the Found item's image without leaking answers inside question prompts.
 *
 * @param {object} foundItem - Internal Found item record.
 * @param {string} [uploadsDir] - Absolute path to `server/uploads/`.
 * @returns {Promise<Array<{ id: string, question: string, expectedHint: string }>>}
 */
export async function generateVerificationQuestions(foundItem, uploadsDir) {
  const promptText = `You are the OwnershipVerificationAgent for CampusTrace AI.
Generate 2 to 3 specific, concise security questions to verify the true owner of this FOUND item.

STRICT RULES:
- Base questions ONLY on concrete hidden markers, non-obvious physical details, or private finder notes below (and the attached image if present).
- NEVER reveal, hint at, or give away the expected answer inside the question wording.
- Ask questions requiring concrete factual details (placement, color, symbol/text, damage location) so generic guesses fail.

FOUND ITEM:
${JSON.stringify({
    title: foundItem.title,
    category: foundItem.extracted?.category,
    brand: foundItem.extracted?.brand,
    material: foundItem.extracted?.material,
    hiddenMarkers: foundItem.extracted?.hiddenSecurityMarkers,
    privateNote: foundItem.privateNote,
  })}`;

  const contents = [{ text: promptText }];
  const foundImgPart = readImagePartFromUrl(uploadsDir, foundItem.imageUrl, foundItem.mimeType);
  if (foundImgPart) {
    contents.push(foundImgPart);
  }

  const parsed = await generateJsonWithRetry(contents, {
    type: Type.OBJECT,
    properties: {
      questions: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            id: { type: Type.STRING },
            question: { type: Type.STRING },
            expectedHint: { type: Type.STRING },
          },
          required: ["id", "question", "expectedHint"],
        },
      },
    },
    required: ["questions"],
  });

  return parsed.questions;
}

/**
 * AGENT 3b: OwnershipVerificationAgent — Semantic Answer Evaluator
 *
 * Grades claimant answers semantically against hidden visual markers, private finder notes,
 * and the Found item photo, rejecting vague guesses while accepting genuine paraphrases.
 *
 * @param {object} foundItem - Internal Found item record.
 * @param {Array<{ id: string, question: string, expectedHint: string }>} questions
 * @param {Record<string, string>} userAnswers - Claimant answers keyed by question ID.
 * @param {string} [uploadsDir] - Absolute path to `server/uploads/`.
 * @returns {Promise<{ verified: boolean, score: number, feedback: string }>}
 */
export async function evaluateVerificationAnswers(foundItem, questions, userAnswers, uploadsDir) {
  const promptText = `You are the OwnershipVerificationAgent evaluator for CampusTrace AI.
Grade the claimant's answers semantically against the FOUND item's hidden security markers, private finder note, and attached photo (if available).

STRICT GRADING POLICY:
- Accept minor wording variations when the factual detail is accurate and specific (e.g., "orange velcro tie" vs "burnt-orange cable strap").
- REJECT generic, vague, or unspecific guesses (e.g., "it has a scratch", "there is a sticker", "dark color") unless the claimant specifies WHAT it is or WHERE it is located.
- Set verified = true ONLY if overall score >= 75 and at least the majority of concrete hidden details match accurately.
- Never reveal exact hidden answers in feedback if verified = false.

FOUND ITEM DETAILS:
${JSON.stringify({
    title: foundItem.title,
    hiddenMarkers: foundItem.extracted?.hiddenSecurityMarkers,
    privateNote: foundItem.privateNote,
  })}

QUESTIONS & EXPECTED ANSWERS:
${JSON.stringify(questions)}

CLAIMANT ANSWERS:
${JSON.stringify(userAnswers)}`;

  const contents = [{ text: promptText }];
  const foundImgPart = readImagePartFromUrl(uploadsDir, foundItem.imageUrl, foundItem.mimeType);
  if (foundImgPart) {
    contents.push(foundImgPart);
  }

  return generateJsonWithRetry(contents, {
    type: Type.OBJECT,
    properties: {
      verified: { type: Type.BOOLEAN },
      score: { type: Type.NUMBER },
      feedback: { type: Type.STRING },
    },
    required: ["verified", "score", "feedback"],
  });
}

/**
 * AGENT 4: RecoveryCoordinatorAgent
 *
 * Generates a single-use `CT-XXXX` release token and campus pickup desk instructions
 * once ownership verification succeeds.
 *
 * @param {object} foundItem - Verified Found item record.
 * @returns {{ releasePin: string, pickupPoint: string, instructions: string }}
 */
export function runRecoveryCoordinatorAgent(foundItem) {
  const pin = `CT-${Math.floor(1000 + Math.random() * 9000)}`;
  return {
    releasePin: pin,
    pickupPoint: `${foundItem.location} — Smart Security Desk / Locker #B4`,
    instructions: `Present release code ${pin} with your Campus ID to retrieve your ${foundItem.title}.`,
  };
}