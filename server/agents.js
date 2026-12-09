import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, "../.env") });

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const MODEL = "gemini-2.5-flash";

const MIME_BY_EXT = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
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

// AGENT 1: Deep Multimodal Vision & Intake Agent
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
  const prompt = `You are the Vision & Intake Agent for CampusTrace AI, a campus Lost & Found security platform.
Analyze this ${type} item report carefully.

PROVIDED METADATA:
- Title: ${title || "(Not provided — generate from image)"}
- Description: ${description || "(Not provided — generate from image)"}
- Campus Location: ${location}
- Timestamp: ${timestamp}
- Image Attached: ${hasImage ? "YES — inspect actual pixels closely" : "NO — infer from text only"}

INSTRUCTIONS:
1. If an image is attached, inspect the actual pixels carefully to extract:
   - Exact object type (category) and brand/model logos
   - Material/texture (e.g., matte polycarbonate, brushed aluminum, woven nylon, coated stainless steel)
   - Color & gradients (primaryColor)
   - Any serial numbers, barcodes, or ID text — MASK sensitive characters with '***' in maskedIdentifiers for privacy
   - Visible wear-and-tear marks, stickers, engravings, cable wear, case scratches, or background surroundings
2. Provide a clean, accurate generatedTitle (3-7 words) and generatedDescription (1-2 clear sentences). If the user left title or description blank, these will be used as the item's title/description.
3. CRITICAL SECURITY REQUIREMENT: Extract AT LEAST 3 concrete, non-obvious hiddenSecurityMarkers (specific sticker design & corner placement, exact fray/scuff location, connector bend, lockscreen wallpaper subject, strap color, small dent position, partial barcode digits, etc.) that only the true owner would know. Keep visibleFeatures high-level and public-safe, while placing specific verifying details in hiddenSecurityMarkers.`;

  const contents = [{ text: prompt }];
  if (hasImage) {
    contents.push({
      inlineData: { data: imageBase64, mimeType },
    });
  }

  const response = await ai.models.generateContent({
    model: MODEL,
    contents,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          generatedTitle: { type: Type.STRING },
          generatedDescription: { type: Type.STRING },
          category: { type: Type.STRING },
          brand: { type: Type.STRING },
          material: { type: Type.STRING },
          primaryColor: { type: Type.STRING },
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
          "maskedIdentifiers",
          "visibleFeatures",
          "hiddenSecurityMarkers",
          "agentSummary",
        ],
      },
    },
  });

  return JSON.parse(response.text);
}

// AGENT 2: Cross-Modal & Spatial-Temporal Matching Agent
export async function runSpatialTemporalMatcherAgent(newItem, oppositeItems, uploadsDir) {
  if (!oppositeItems.length) return [];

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

  const promptText = `You are the Cross-Modal & Spatial-Temporal Matching Agent for CampusTrace AI.
Compare the NEW ${newItem.type} item against EXISTING ${oppositeItems[0].type} candidate items.

EVALUATION CRITERIA:
1. visualScore (0-100): Direct visual comparison between attached photos (if both have photos, inspect shapes, colors, logos, materials, wear, stickers pixel-by-pixel) and visual attributes.
2. semanticScore (0-100): Conceptual match ignoring wording differences (e.g., "power adapter" vs "laptop charger", "thermos" vs "water bottle").
3. spatialScore (0-100): Campus zone proximity between Main Library, Cafeteria, Academic Block A, Auditorium, and Sports Complex (adjacent walking corridors score higher).
4. temporalScore (0-100): Temporal validity — a FOUND report must logically occur at or after the LOST timestamp (if Found is significantly before Lost without plausible reporting delay, penalize heavily).
5. confidence (0-100): Overall weighted match confidence.

NEW ITEM:
${JSON.stringify(sanitizeForMatch(newItem))}

CANDIDATES:
${JSON.stringify(oppositeItems.map(sanitizeForMatch))}

Return ONLY genuine matches with confidence >= 70. Do not force matches between unrelated object categories.`;

  const contents = [{ text: promptText }];

  const newImgPart = readImagePartFromUrl(uploadsDir, newItem.imageUrl, newItem.mimeType);
  if (newImgPart) {
    contents.push({ text: `IMAGE FOR NEW ITEM (${newItem.id} - ${newItem.title}):` });
    contents.push(newImgPart);
  }

  for (const cand of oppositeItems.slice(0, 6)) {
    const candImgPart = readImagePartFromUrl(uploadsDir, cand.imageUrl, cand.mimeType);
    if (candImgPart) {
      contents.push({ text: `IMAGE FOR CANDIDATE (${cand.id} - ${cand.title}):` });
      contents.push(candImgPart);
    }
  }

  const response = await ai.models.generateContent({
    model: MODEL,
    contents,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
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
      },
    },
  });

  return JSON.parse(response.text).matches || [];
}

// AGENT 3: Strict Ownership Verification Agent
export async function generateVerificationQuestions(foundItem, uploadsDir) {
  const promptText = `You are the Ownership Verification Agent for CampusTrace AI.
Generate 3 specific, concise security questions to verify the true owner of this FOUND item.

STRICT RULES:
- Base questions ONLY on concrete hidden markers, non-obvious physical details, or private finder notes below (and the attached image if present).
- NEVER give away, hint at, or reveal the answer inside the question wording (e.g., do NOT ask "Is there an astronaut sticker on the corner?"; instead ask "Describe any sticker or decal on the power brick and where it is placed.").
- Ask questions that require specific details (placement, color, text/symbol, damage location) so generic guesses fail.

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

  const response = await ai.models.generateContent({
    model: MODEL,
    contents,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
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
      },
    },
  });

  return JSON.parse(response.text).questions;
}

export async function evaluateVerificationAnswers(foundItem, questions, userAnswers, uploadsDir) {
  const promptText = `You are the strict Ownership Verification Evaluator for CampusTrace AI.
Grade the claimant's answers strictly on factual accuracy against the FOUND item's hidden security markers, private finder note, and attached photo (if available).

STRICT GRADING POLICY:
- Accept minor wording variations when the factual detail is accurate and specific (e.g., "orange velcro tie" vs "burnt-orange cable strap").
- REJECT generic, vague, or unspecific guesses (e.g., "it has a scratch", "there is a sticker", "dark color", "normal wear") unless the claimant specifies WHAT it is or WHERE it is located.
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

  const response = await ai.models.generateContent({
    model: MODEL,
    contents,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          verified: { type: Type.BOOLEAN },
          score: { type: Type.NUMBER },
          feedback: { type: Type.STRING },
        },
        required: ["verified", "score", "feedback"],
      },
    },
  });

  return JSON.parse(response.text);
}

// AGENT 4: Recovery Coordinator Agent
export function runRecoveryCoordinatorAgent(foundItem) {
  const pin = `CT-${Math.floor(1000 + Math.random() * 9000)}`;
  return {
    releasePin: pin,
    pickupPoint: `${foundItem.location} — Smart Security Desk / Locker #B4`,
    instructions: `Present release code ${pin} with your Campus ID to retrieve your ${foundItem.title}.`,
  };
}