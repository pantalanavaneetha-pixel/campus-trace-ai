import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "path";

import {
  sanitizeText,
  validateReportInput,
  sanitizeItemForPublic,
  sanitizeMatchForPublic,
  sanitizeStateForPublic,
  MAX_IMAGE_BYTES,
} from "../security.js";
import {
  evaluateTemporalCausality,
  filterCausalCandidates,
  runRecoveryCoordinatorAgent,
} from "../agents.js";
import { createApp } from "../index.js";

test("1. Input validation & XSS string sanitization", () => {
  const dirty = '<script>alert("xss")</script><b>Dell</b> Charger <img src=x onerror=alert(1)> javascript:void(0)';
  const cleaned = sanitizeText(dirty);
  assert.equal(cleaned.includes("<script>"), false);
  assert.equal(cleaned.includes("<b>"), false);
  assert.equal(cleaned.includes("onerror="), false);
  assert.equal(cleaned.includes("javascript:"), false);
  assert.match(cleaned, /Dell Charger/);

  // Invalid type rejected
  const badType = validateReportInput({
    type: "STOLEN",
    title: "Wallet",
    location: "Block A",
    timestamp: new Date().toISOString(),
  });
  assert.equal(badType.valid, false);

  // Empty title or location rejected
  assert.equal(
    validateReportInput({
      type: "LOST",
      title: "   ",
      location: "Block A",
      timestamp: new Date().toISOString(),
    }).valid,
    false
  );
  assert.equal(
    validateReportInput({
      type: "LOST",
      title: "Keys",
      location: "",
      timestamp: new Date().toISOString(),
    }).valid,
    false
  );

  // Invalid ISO timestamp rejected
  assert.equal(
    validateReportInput({
      type: "FOUND",
      title: "Keys",
      location: "Canteen",
      timestamp: "not-a-date",
    }).valid,
    false
  );

  // Disallowed MIME type rejected
  assert.equal(
    validateReportInput({
      type: "FOUND",
      title: "Keys",
      location: "Canteen",
      timestamp: new Date().toISOString(),
      imageBuffer: Buffer.from([1, 2, 3]),
      mimeType: "image/gif",
    }).valid,
    false
  );

  // Oversized (>2 MB) image rejected
  assert.equal(
    validateReportInput({
      type: "FOUND",
      title: "Keys",
      location: "Canteen",
      timestamp: new Date().toISOString(),
      imageBuffer: Buffer.alloc(MAX_IMAGE_BYTES + 1),
      mimeType: "image/jpeg",
    }).valid,
    false
  );

  // Valid payload passes & sanitizes XSS
  const ok = validateReportInput({
    type: "lost",
    title: "<script>bad()</script>Blue Earbuds",
    description: "Left near <i>Block B</i>",
    location: "Block B",
    timestamp: "2026-12-09T10:00:00Z",
    imageBuffer: Buffer.from([0xff, 0xd8, 0xff]),
    mimeType: "image/jpeg",
  });
  assert.equal(ok.valid, true);
  assert.equal(ok.sanitized.type, "LOST");
  assert.equal(ok.sanitized.title, "Blue Earbuds");
  assert.equal(ok.sanitized.description, "Left near Block B");
});

test("2. Temporal causality filtering rejects Found < Lost and accepts Found >= Lost", () => {
  const lostTime = "2026-12-09T10:00:00.000Z";
  const earlierFoundTime = "2026-12-09T09:30:00.000Z";
  const laterFoundTime = "2026-12-09T10:45:00.000Z";

  const invalid = evaluateTemporalCausality(lostTime, earlierFoundTime);
  assert.equal(invalid.valid, false);
  assert.equal(invalid.temporalScore, 0);

  const valid = evaluateTemporalCausality(lostTime, laterFoundTime);
  assert.equal(valid.valid, true);
  assert.ok(valid.temporalScore >= 90);

  const newLost = { id: "lost-1", type: "LOST", timestamp: lostTime };
  const candidates = [
    { id: "found-too-early", type: "FOUND", timestamp: earlierFoundTime },
    { id: "found-valid", type: "FOUND", timestamp: laterFoundTime },
  ];
  const filtered = filterCausalCandidates(newLost, candidates);
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].id, "found-valid");
});

test("3. Zero-leak serialization strips hiddenSecurityMarkers, privateNote, and expectedHint", () => {
  const internalItem = {
    id: "item-1",
    type: "FOUND",
    title: "Dell Charger",
    privateNote: "Orange velcro strap",
    extracted: {
      category: "Electronics",
      brand: "Dell",
      primaryColor: "Black",
      visibleFeatures: ["USB-C connector"],
      hiddenSecurityMarkers: ["Astronaut sticker on corner", "Orange velcro strap"],
    },
  };

  const publicItem = sanitizeItemForPublic(internalItem);
  assert.equal("privateNote" in publicItem, false);
  assert.equal("hiddenSecurityMarkers" in publicItem.extracted, false);
  assert.equal(publicItem.extracted.hiddenMarkerCount, 2);

  const internalMatch = {
    id: "match-1",
    questions: [
      { id: "q1", question: "Describe the sticker on the corner.", expectedHint: "Astronaut" },
    ],
  };

  const publicMatch = sanitizeMatchForPublic(internalMatch);
  assert.equal("expectedHint" in publicMatch.questions[0], false);
  assert.equal(publicMatch.questions[0].question, "Describe the sticker on the corner.");

  const stateJson = JSON.stringify(
    sanitizeStateForPublic({ items: [internalItem], matches: [internalMatch], agentLogs: [] })
  );
  assert.equal(stateJson.includes("expectedHint"), false);
  assert.equal(stateJson.includes("hiddenSecurityMarkers"), false);
  assert.equal(stateJson.includes("privateNote"), false);
});

test("4. Integration: 3-strike lockout, zero-leak endpoints, and CT-XXXX recovery pass generation", async (t) => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "campustrace-test-"));
  const dataPath = path.join(tmpDir, "data.json");
  const uploadsDir = path.join(tmpDir, "uploads");

  const mockAgents = {
    async runVisionIntakeAgent({ title, description }) {
      return {
        generatedTitle: title,
        generatedDescription: description || "Blue earbuds case",
        category: "Electronics",
        brand: "Boat",
        material: "Polycarbonate",
        primaryColor: "Blue",
        piiRedacted: true,
        maskedIdentifiers: ["ID-***123"],
        visibleFeatures: ["Matte blue case"],
        hiddenSecurityMarkers: [
          "Red lightning sticker inside lid",
          "Initials SK etched inside",
        ],
        agentSummary: "Extracted attributes and redacted PII.",
      };
    },
    async runSpatialTemporalMatcherAgent(_newItem, candidates) {
      return candidates.map((c) => ({
        candidateId: c.id,
        confidence: 95,
        visualScore: 94,
        semanticScore: 98,
        spatialScore: 100,
        temporalScore: 95,
        reasoning: "Co-located in Block A with valid causal timeline.",
      }));
    },
    async generateVerificationQuestions() {
      return [
        { id: "q1", question: "What sticker is inside the lid?", expectedHint: "Red lightning" },
        { id: "q2", question: "What initials are etched inside?", expectedHint: "SK" },
      ];
    },
    async evaluateVerificationAnswers(_found, _qs, answers) {
      const combined = Object.values(answers).join(" ").toLowerCase();
      if (combined.includes("lightning") && combined.includes("sk")) {
        return { verified: true, score: 100, feedback: "Exact hidden markers confirmed." };
      }
      return { verified: false, score: 10, feedback: "Incorrect hidden marker details." };
    },
    runRecoveryCoordinatorAgent,
  };

  const app = createApp({ dataPath, uploadsDir, agents: mockAgents });
  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  t.after(() => {
    server.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const req = async (p, body) => {
    const res = await fetch(`${baseUrl}${p}`, {
      method: body ? "POST" : "GET",
      headers: { "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: res.status, data: await res.json() };
  };

  // Verify /api/analyze-preview returns public metadata without leaking hiddenSecurityMarkers or mutating state
  const badPreview = await req("/api/analyze-preview", {
    type: "LOST",
    imageBase64: Buffer.from([1, 2, 3]).toString("base64"),
    mimeType: "image/gif",
  });
  assert.equal(badPreview.status, 400);

  const previewRes = await req("/api/analyze-preview", {
    type: "LOST",
    title: "Boat Earbuds",
    location: "Block A",
    imageBase64: Buffer.from([0xff, 0xd8, 0xff]).toString("base64"),
    mimeType: "image/jpeg",
  });
  assert.equal(previewRes.status, 200);
  assert.equal(previewRes.data.preview.category, "Electronics");
  assert.equal("hiddenSecurityMarkers" in previewRes.data.preview, false);
  const preState = await req("/api/state");
  assert.equal(preState.data.items.length, 0);

  // Submit Found & Lost pair
  const foundTime = "2026-12-09T11:00:00.000Z";
  const lostTime = "2026-12-09T10:15:00.000Z";

  const found = await req("/api/reports", {
    type: "FOUND",
    title: "Boat Airdopes 161",
    description: "Found in Block A",
    location: "Block A",
    timestamp: foundTime,
    privateNote: "Red lightning sticker",
  });
  assert.equal(found.status, 200);

  const lost = await req("/api/reports", {
    type: "LOST",
    title: "Blue Boat Earbuds",
    description: "Lost in Block A",
    location: "Block A",
    timestamp: lostTime,
  });
  assert.equal(lost.status, 200);
  const matchId = lost.data.newMatches[0].id;

  // Verify zero-leak on /questions and /api/state
  const qRes = await req(`/api/matches/${matchId}/questions`, {});
  assert.equal(qRes.status, 200);
  assert.equal(JSON.stringify(qRes.data).includes("expectedHint"), false);
  const stateRes = await req("/api/state");
  assert.equal(JSON.stringify(stateRes.data).includes("hiddenSecurityMarkers"), false);

  // 3 failed attempts -> LOCKED
  for (let i = 1; i <= 3; i += 1) {
    const fail = await req(`/api/matches/${matchId}/verify`, {
      answers: { q1: "wrong", q2: "guess" },
    });
    assert.equal(fail.status, 200);
    assert.equal(fail.data.verified, false);
    assert.equal(fail.data.failedAttempts, i);
    assert.equal(fail.data.locked, i === 3);
  }

  // 4th attempt is blocked with HTTP 423 even with correct answers
  const lockedRes = await req(`/api/matches/${matchId}/verify`, {
    answers: { q1: "Red lightning", q2: "SK" },
  });
  assert.equal(lockedRes.status, 423);
  assert.equal(lockedRes.data.locked, true);

  // Submit a second Lost item to create a fresh match and verify true owner pass -> CT-XXXX + RECOVERED
  const lost2 = await req("/api/reports", {
    type: "LOST",
    title: "Blue Boat Airdopes Case",
    description: "Lost near Block A stairs",
    location: "Block A",
    timestamp: lostTime,
  });
  const match2Id = lost2.data.newMatches[0].id;
  await req(`/api/matches/${match2Id}/questions`, {});
  const passRes = await req(`/api/matches/${match2Id}/verify`, {
    answers: { q1: "Red lightning sticker", q2: "Initials SK" },
  });
  assert.equal(passRes.status, 200);
  assert.equal(passRes.data.verified, true);
  assert.match(passRes.data.recovery.releasePin, /^CT-\d{4}$/);
  assert.equal(
    passRes.data.state.items.find((i) => i.id === found.data.item.id)?.status,
    "READY_FOR_PICKUP"
  );

  // Confirm Item Retrieved -> COMPLETED & RECOVERED
  const completeRes = await req(`/api/matches/${match2Id}/complete`, {});
  assert.equal(completeRes.status, 200);
  assert.equal(completeRes.data.ok, true);
  assert.equal(completeRes.data.match.status, "COMPLETED");
  assert.equal(
    completeRes.data.state.items.find((i) => i.id === found.data.item.id)?.status,
    "RECOVERED"
  );
  assert.equal(
    completeRes.data.state.items.find((i) => i.id === lost2.data.item.id)?.status,
    "RECOVERED"
  );
});

test("5. Production SPA static serving, /api 404 isolation, and security headers", async (t) => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "campustrace-spa-"));
  const distDir = path.join(tmpDir, "dist");
  fs.mkdirSync(distDir, { recursive: true });
  fs.writeFileSync(path.join(distDir, "index.html"), "<!doctype html><html><body>CampusTrace SPA</body></html>");

  const app = createApp({
    dataPath: path.join(tmpDir, "data.json"),
    uploadsDir: path.join(tmpDir, "uploads"),
    clientDistDir: distDir,
  });

  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  t.after(() => {
    server.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  const spaRes = await fetch(`${baseUrl}/verify/match-123`);
  assert.equal(spaRes.status, 200);
  assert.equal(spaRes.headers.get("x-content-type-options"), "nosniff");
  assert.equal(spaRes.headers.get("x-frame-options"), "DENY");
  const spaHtml = await spaRes.text();
  assert.match(spaHtml, /CampusTrace SPA/);

  const api404 = await fetch(`${baseUrl}/api/nonexistent`);
  assert.equal(api404.status, 404);
  const apiJson = await api404.json();
  assert.equal(apiJson.error, "API route not found");
});
