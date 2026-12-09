const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000';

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
  formData.append('title', title);
  formData.append('description', description);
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
  if (!res.ok) {
    throw new Error(data.error || `Verification failed (${res.status})`);
  }
  return data;
}

/**
 * Normalizes a server item into the UI item shape.
 */
export function normalizeServerItem(serverItem, localPreviewUrl) {
  const extracted = serverItem.extracted || {};
  const tags = [
    extracted.category,
    extracted.brand,
    extracted.primaryColor,
    ...(extracted.visibleFeatures || []).slice(0, 2),
  ].filter(Boolean);

  return {
    id: serverItem.id,
    isLive: true,
    type: (serverItem.type || 'LOST').toLowerCase(),
    title: serverItem.title,
    description: serverItem.description,
    location: serverItem.location,
    subLocation: serverItem.status === 'RECOVERED' ? 'Recovered' : 'Live AI Beacon',
    timestamp: serverItem.timestamp || new Date().toISOString(),
    imageUrl: localPreviewUrl || undefined,
    tags: tags.length ? tags : [serverItem.type || 'LIVE'],
    hiddenDetails:
      (extracted.hiddenSecurityMarkers || []).join(', ') || serverItem.privateNote || '',
    extracted,
    status: serverItem.status || 'OPEN',
    radarOffset: {
      dAngle: ((serverItem.id?.charCodeAt(serverItem.id.length - 1) || 5) % 13) - 6,
      dRadius: ((serverItem.id?.charCodeAt(serverItem.id.length - 2) || 4) % 9) - 4,
    },
  };
}

/**
 * Normalizes a server match into the UI match shape.
 */
export function normalizeServerMatch(serverMatch) {
  return {
    id: serverMatch.id,
    isLive: true,
    lostId: serverMatch.lostItemId,
    foundId: serverMatch.foundItemId,
    overallScore: serverMatch.confidence ?? 0,
    visionScore: serverMatch.visualScore ?? 0,
    spatialScore: serverMatch.spatialScore ?? 0,
    temporalScore: serverMatch.temporalScore ?? 0,
    spatialReasoning: serverMatch.reasoning || 'Matched by Spatial-Temporal Matcher Agent.',
    verified: serverMatch.status === 'VERIFIED',
    status: serverMatch.status,
    questions: serverMatch.questions || [],
    pickupDetails: serverMatch.recovery
      ? {
          desk: serverMatch.recovery.pickupPoint,
          locker: 'Verified Campus Handoff',
          coordinates: serverMatch.recovery.instructions,
          handoffPin: serverMatch.recovery.releasePin,
          hours: 'Ready for immediate pickup',
        }
      : null,
  };
}

/**
 * Normalizes a server agentLog entry into the UI log shape.
 */
export function normalizeServerLog(serverLog) {
  const colorToAgent = {
    violet: 'vision',
    amber: 'spatial',
    emerald: 'verification',
  };

  return {
    id: serverLog.id,
    isLive: true,
    agent: colorToAgent[serverLog.color] || 'vision',
    agentLabel: serverLog.agent,
    time: serverLog.timestamp || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
    title: serverLog.agent || 'Agent Event',
    detail: serverLog.message,
    metric: 'LIVE AI',
  };
}
