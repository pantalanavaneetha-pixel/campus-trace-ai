import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, "../.env") });

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const MODEL = "gemini-2.5-flash";

// AGENT 1: Vision & Intake Agent
export async function runVisionIntakeAgent({ type, title, description, location, timestamp, imageBase64, mimeType }) {
    const prompt = `You are the Vision & Intake Agent for CampusTrace AI.
Analyze this ${type} campus item report and extract structured attributes.
Title: ${title}
Description: ${description}
Location: ${location}
Timestamp: ${timestamp}

CRITICAL: For FOUND items, identify any subtle/hidden visual or physical details (stickers, scratches, lockscreen wallpaper, initials, unique wear) that only the true owner would know, and place them in hiddenSecurityMarkers.`;

    const contents = [{ text: prompt }];
    if (imageBase64 && mimeType) {
        contents.push({
            inlineData: { data: imageBase64, mimeType }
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
                    category: { type: Type.STRING },
                    brand: { type: Type.STRING },
                    primaryColor: { type: Type.STRING },
                    visibleFeatures: { type: Type.ARRAY, items: { type: Type.STRING } },
                    hiddenSecurityMarkers: { type: Type.ARRAY, items: { type: Type.STRING } },
                    agentSummary: { type: Type.STRING }
                },
                required: ["category", "brand", "primaryColor", "visibleFeatures", "hiddenSecurityMarkers", "agentSummary"]
            }
        }
    });

    return JSON.parse(response.text);
}

// AGENT 2: Spatial-Temporal Matching Agent
export async function runSpatialTemporalMatcherAgent(newItem, oppositeItems) {
    if (!oppositeItems.length) return [];

    const prompt = `You are the Spatial-Temporal Matching Agent.
Compare the NEW ${newItem.type} item against EXISTING ${oppositeItems[0].type} items.
Evaluate:
1. Visual & semantic similarity (ignore keyword differences like "charger" vs "adapter").
2. Campus location proximity (${newItem.location} vs candidate locations).
3. Temporal validity (Found timestamp must logically occur at or after Lost timestamp).

NEW ITEM: ${JSON.stringify(newItem)}
CANDIDATES: ${JSON.stringify(oppositeItems)}

Return matches with confidence >= 75.`;

    const response = await ai.models.generateContent({
        model: MODEL,
        contents: prompt,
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
                                spatialScore: { type: Type.NUMBER },
                                temporalScore: { type: Type.NUMBER },
                                reasoning: { type: Type.STRING }
                            },
                            required: ["candidateId", "confidence", "visualScore", "spatialScore", "temporalScore", "reasoning"]
                        }
                    }
                },
                required: ["matches"]
            }
        }
    });

    return JSON.parse(response.text).matches || [];
}

// AGENT 3: Ownership Verification Agent (Question Generator + Answer Evaluator)
export async function generateVerificationQuestions(foundItem) {
    const prompt = `You are the Ownership Verification Agent.
Generate 2 specific, concise security questions to verify the true owner of this FOUND item.
Base questions ONLY on the hidden markers or specific physical traits below—do NOT give away the answer in the question!

FOUND ITEM: ${JSON.stringify({
        title: foundItem.title,
        category: foundItem.extracted?.category,
        hiddenMarkers: foundItem.extracted?.hiddenSecurityMarkers,
        privateNote: foundItem.privateNote
    })}`;

    const response = await ai.models.generateContent({
        model: MODEL,
        contents: prompt,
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
                                expectedHint: { type: Type.STRING }
                            },
                            required: ["id", "question", "expectedHint"]
                        }
                    }
                },
                required: ["questions"]
            }
        }
    });

    return JSON.parse(response.text).questions;
}

export async function evaluateVerificationAnswers(foundItem, questions, userAnswers) {
    const prompt = `You are the Ownership Verification Agent.
Grade the claimant's answers against the actual hidden markers of the FOUND item. Be fair to minor wording differences, but reject vague guesses or wrong facts.

FOUND ITEM DETAILS: ${JSON.stringify({
        title: foundItem.title,
        hiddenMarkers: foundItem.extracted?.hiddenSecurityMarkers,
        privateNote: foundItem.privateNote
    })}
QUESTIONS & EXPECTED HINTS: ${JSON.stringify(questions)}
CLAIMANT ANSWERS: ${JSON.stringify(userAnswers)}`;

    const response = await ai.models.generateContent({
        model: MODEL,
        contents: prompt,
        config: {
            responseMimeType: "application/json",
            responseSchema: {
                type: Type.OBJECT,
                properties: {
                    verified: { type: Type.BOOLEAN },
                    score: { type: Type.NUMBER },
                    feedback: { type: Type.STRING }
                },
                required: ["verified", "score", "feedback"]
            }
        }
    });

    return JSON.parse(response.text);
}

// AGENT 4: Recovery Coordinator Agent
export function runRecoveryCoordinatorAgent(foundItem) {
    const pin = `CT-${Math.floor(1000 + Math.random() * 9000)}`;
    return {
        releasePin: pin,
        pickupPoint: `${foundItem.location} — Smart Security Desk / Locker #B4`,
        instructions: `Present release code ${pin} with your Campus ID to retrieve your ${foundItem.title}.`
    };
}