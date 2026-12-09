/**
 * Security, Input Validation, Zero-Leak Sanitization, and Anti-Fraud Helpers
 * for CampusTrace AI.
 */

export const ALLOWED_IMAGE_MIMES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

export const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB
export const MAX_VERIFICATION_FAILURES = 3;

/**
 * Strips HTML tags, script blocks, dangerous URI schemes, and inline event handlers
 * from user-supplied text to prevent stored XSS.
 *
 * @param {unknown} value - Raw input value.
 * @param {number} [maxLen=500] - Maximum allowed character length.
 * @returns {string} Sanitized plain-text string.
 */
export function sanitizeText(value, maxLen = 500) {
  if (value === null || value === undefined) return "";
  return String(value)
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]*>/g, "")
    .replace(/(?:javascript|vbscript|data\s*:\s*text\/html)\s*:/gi, "")
    .replace(/\bon\w+\s*=/gi, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
}

/**
 * Validates and sanitizes incoming Lost/Found report payloads and image uploads.
 *
 * @param {object} payload - Raw report fields and optional image buffer/MIME.
 * @returns {{ valid: boolean, error?: string, sanitized?: object }}
 */
export function validateReportInput(payload = {}) {
  const type = sanitizeText(payload.type, 16).toUpperCase();
  if (type !== "LOST" && type !== "FOUND") {
    return { valid: false, error: "Invalid report type. Must be LOST or FOUND." };
  }

  const title = sanitizeText(payload.title, 140);
  if (!title) {
    return { valid: false, error: "Item title is required and cannot be empty." };
  }

  const location = sanitizeText(payload.location, 80);
  if (!location) {
    return { valid: false, error: "Campus location is required and cannot be empty." };
  }

  const description = sanitizeText(payload.description, 1000);
  const privateNote = sanitizeText(payload.privateNote, 400);

  const rawTs = payload.timestamp ? String(payload.timestamp).trim() : new Date().toISOString();
  const parsedMs = Date.parse(rawTs);
  if (Number.isNaN(parsedMs)) {
    return { valid: false, error: "Invalid ISO timestamp." };
  }
  const timestamp = new Date(parsedMs).toISOString();

  const hasImageBuffer = Boolean(payload.imageBuffer && payload.imageBuffer.length > 0);
  const mimeType = payload.mimeType ? String(payload.mimeType).toLowerCase().trim() : null;

  if (hasImageBuffer || mimeType) {
    if (!mimeType || !ALLOWED_IMAGE_MIMES.has(mimeType)) {
      return {
        valid: false,
        error: "Unsupported image format. Allowed types: image/jpeg, image/png, image/webp.",
      };
    }
    if (hasImageBuffer && payload.imageBuffer.length > MAX_IMAGE_BYTES) {
      return {
        valid: false,
        error: "Image exceeds maximum allowed size of 2 MB.",
      };
    }
  }

  return {
    valid: true,
    sanitized: {
      type,
      title,
      description,
      location,
      timestamp,
      privateNote,
      mimeType: hasImageBuffer ? mimeType : null,
    },
  };
}

/**
 * Strips private verification fields (`privateNote`, `hiddenSecurityMarkers`)
 * from an item before sending it to any public endpoint.
 *
 * @param {object} item - Internal item record.
 * @returns {object} Public-safe item object.
 */
export function sanitizeItemForPublic(item) {
  const { privateNote: _ignoredNote, extracted = {}, ...rest } = item;
  const { hiddenSecurityMarkers = [], ...publicExtracted } = extracted;
  return {
    ...rest,
    extracted: {
      ...publicExtracted,
      hiddenMarkerCount: Array.isArray(hiddenSecurityMarkers)
        ? hiddenSecurityMarkers.length
        : 0,
    },
  };
}

/**
 * Strips `expectedHint` from match security questions before sending to client.
 *
 * @param {object} match - Internal match record.
 * @returns {object} Public-safe match object.
 */
export function sanitizeMatchForPublic(match) {
  return {
    ...match,
    questions: (match.questions || []).map(({ id, question }) => ({ id, question })),
  };
}

/**
 * Produces a public-safe snapshot of server state with zero secret leakage.
 *
 * @param {{ items: object[], matches: object[], agentLogs: object[] }} state
 * @returns {{ items: object[], matches: object[], agentLogs: object[] }}
 */
export function sanitizeStateForPublic({ items = [], matches = [], agentLogs = [] }) {
  return {
    items: items.map(sanitizeItemForPublic),
    matches: matches.map(sanitizeMatchForPublic),
    agentLogs,
  };
}

/**
 * Checks whether a match is already locked out due to the 3-strike anti-fraud policy.
 *
 * @param {object} match - Match record.
 * @returns {boolean}
 */
export function isMatchLocked(match) {
  return (
    match?.status === "LOCKED" ||
    (match?.failedAttempts || 0) >= MAX_VERIFICATION_FAILURES
  );
}

/**
 * Applies an evaluation outcome to a match record, enforcing the 3-strike anti-fraud lockout.
 *
 * @param {object} match - Mutable match record.
 * @param {{ verified: boolean, score: number, feedback: string }} evalResult
 * @returns {{ locked: boolean, verified: boolean, failedAttempts: number, attempts: number }}
 */
export function applyVerificationOutcome(match, evalResult) {
  if (isMatchLocked(match)) {
    match.status = "LOCKED";
    return {
      locked: true,
      verified: false,
      failedAttempts: match.failedAttempts || MAX_VERIFICATION_FAILURES,
      attempts: match.attempts || 0,
    };
  }

  match.attempts = (match.attempts || 0) + 1;

  if (evalResult.verified) {
    match.status = "VERIFIED";
    return {
      locked: false,
      verified: true,
      failedAttempts: match.failedAttempts || 0,
      attempts: match.attempts,
    };
  }

  match.failedAttempts = (match.failedAttempts || 0) + 1;
  if (match.failedAttempts >= MAX_VERIFICATION_FAILURES) {
    match.status = "LOCKED";
  }

  return {
    locked: match.status === "LOCKED",
    verified: false,
    failedAttempts: match.failedAttempts,
    attempts: match.attempts,
  };
}
