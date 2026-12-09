const API_BASE =
  import.meta.env.VITE_API_URL ?? (import.meta.env.DEV ? 'http://localhost:5000' : '');

export async function fetchHealth() {
  const res = await fetch(`${API_BASE}/api/health`);
  if (!res.ok) throw new Error('Backend health check failed');
  return res.json();
}

export async function fetchServerState() {
  const res = await fetch(`${API_BASE}/api/state`);
  if (!res.ok) throw new Error('Failed to fetch server state');
  return res.json();
}

export async function analyzePreviewImage({ type, title, description, location, file }) {
  const formData = new FormData();
  formData.append('type', (type || 'LOST').toUpperCase());
  if (title) formData.append('title', title);
  if (description) formData.append('description', description);
  if (location) formData.append('location', location);
  if (file) formData.append('image', file);

  const res = await fetch(`${API_BASE}/api/analyze-preview`, {
    method: 'POST',
    body: formData,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Preview analysis failed (${res.status})`);
  }
  return data.preview;
}

export async function submitReportToServer({
  type,
  title,
  description,
  location,
  timestamp,
  privateNote,
  file,
  imageBase64,
  mimeType,
}) {
  const formData = new FormData();
  formData.append('type', type.toUpperCase());
  if (title) formData.append('title', title);
  if (description) formData.append('description', description);
  formData.append('location', location);
  formData.append('timestamp', timestamp || new Date().toISOString());
  if (privateNote) formData.append('privateNote', privateNote);

  if (file) {
    formData.append('image', file);
  } else if (imageBase64 && mimeType) {
    formData.append('imageBase64', imageBase64);
    formData.append('mimeType', mimeType);
  }

  const res = await fetch(`${API_BASE}/api/reports`, {
    method: 'POST',
    body: formData,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Server returned ${res.status}`);
  }
  return data;
}

export async function fetchMatchQuestions(matchId) {
  const res = await fetch(`${API_BASE}/api/matches/${encodeURIComponent(matchId)}/questions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Failed to generate verification questions (${res.status})`);
  }
  return data;
}

export async function verifyMatchAnswers(matchId, answers) {
  const res = await fetch(`${API_BASE}/api/matches/${encodeURIComponent(matchId)}/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ answers }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok && res.status !== 423) {
    throw new Error(data.error || `Verification failed (${res.status})`);
  }
  return data;
}

export async function completeMatchRetrieval(matchId) {
  const res = await fetch(`${API_BASE}/api/matches/${encodeURIComponent(matchId)}/complete`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Could not complete retrieval (${res.status})`);
  }
  return data;
}

export function normalizeServerItem(serverItem, localPreviewUrl) {
  const extracted = serverItem.extracted || {};
  const tags = [
    extracted.category,
    extracted.brand,
    extracted.primaryColor,
    extracted.material,
    ...(extracted.visibleFeatures || []).slice(0, 2),
  ].filter(Boolean);

  const resolvedImageUrl =
    localPreviewUrl ||
    (serverItem.imageUrl
      ? serverItem.imageUrl.startsWith('http')
        ? serverItem.imageUrl
        : `${API_BASE}${serverItem.imageUrl}`
      : undefined);

  return {
    id: serverItem.id,
    type: (serverItem.type || 'LOST').toLowerCase(),
    title: serverItem.title,
    description: serverItem.description,
    location: serverItem.location,
    timestamp: serverItem.timestamp || new Date().toISOString(),
    imageUrl: resolvedImageUrl,
    tags: [...new Set(tags)].slice(0, 5),
    hiddenMarkerCount: extracted.hiddenMarkerCount || 0,
    extracted,
    status: serverItem.status || 'OPEN',
  };
}

export function normalizeServerMatch(serverMatch) {
  return {
    id: serverMatch.id,
    lostId: serverMatch.lostItemId,
    foundId: serverMatch.foundItemId,
    lostTitle: serverMatch.lostTitle,
    foundTitle: serverMatch.foundTitle,
    location: serverMatch.location,
    overallScore: serverMatch.confidence ?? 0,
    visionScore: serverMatch.visualScore ?? 0,
    semanticScore: serverMatch.semanticScore,
    spatialScore: serverMatch.spatialScore ?? 0,
    temporalScore: serverMatch.temporalScore ?? 0,
    reasoning: serverMatch.reasoning || 'Matched by Spatial-Temporal Matcher Agent.',
    verified: serverMatch.status === 'VERIFIED' || serverMatch.status === 'COMPLETED',
    completed: serverMatch.status === 'COMPLETED',
    retrievedAt: serverMatch.retrievedAt || null,
    locked: serverMatch.status === 'LOCKED' || (serverMatch.failedAttempts || 0) >= 3,
    failedAttempts: serverMatch.failedAttempts || 0,
    attempts: serverMatch.attempts || 0,
    status: serverMatch.status || 'PENDING_VERIFICATION',
    questions: serverMatch.questions || [],
    recovery: serverMatch.recovery || null,
  };
}

export function normalizeServerLog(serverLog) {
  const agentName = serverLog.agent || 'Vision & Intake Agent';
  const colorToId = {
    violet: 'vision',
    amber: 'spatial',
    emerald: agentName.toLowerCase().includes('coordinator') ? 'coordinator' : 'verifier',
  };

  return {
    id: serverLog.id,
    agentId: colorToId[serverLog.color] || 'vision',
    agentName,
    color: serverLog.color || 'violet',
    message: serverLog.message,
    timestamp: serverLog.timestamp || '',
  };
}
