import { createDeckState } from './deckLogic.js'

const SESSION_STORAGE_KEY = 'hw1-session-id'

export class ApiError extends Error {
  constructor(status, code, message) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

export function getOrCreateSessionId(storage, createId) {
  const savedId = storage.getItem(SESSION_STORAGE_KEY)
  if (savedId) return savedId

  const sessionId = createId()
  storage.setItem(SESSION_STORAGE_KEY, sessionId)
  return sessionId
}

async function requestJson(path, options, fetchImpl) {
  const response = await fetchImpl(path, options)
  let payload = null

  try {
    payload = await response.json()
  } catch {
    // Preserve a simple API error if a proxy or server returns a non-JSON response.
  }

  if (!response.ok) {
    throw new ApiError(
      response.status,
      payload?.error?.code ?? 'API_ERROR',
      payload?.error?.message ?? 'Request failed. Please try again.',
    )
  }

  return payload
}

export async function loadDeckSession(sessionId, fetchImpl = globalThis.fetch) {
  const [profileResult, sessionResult] = await Promise.all([
    requestJson('/api/profiles', { method: 'GET' }, fetchImpl),
    requestJson(`/api/session/${encodeURIComponent(sessionId)}`, { method: 'GET' }, fetchImpl),
  ])

  if (!Array.isArray(profileResult?.profiles) || !Array.isArray(sessionResult?.session?.swipes)) {
    throw new ApiError(502, 'INVALID_API_RESPONSE', 'The server returned an invalid deck response.')
  }

  return {
    profiles: profileResult.profiles,
    session: sessionResult.session,
  }
}

export async function sendSwipe(sessionId, profileId, action, fetchImpl = globalThis.fetch) {
  return requestJson('/api/swipe', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ sessionId, profileId, action }),
  }, fetchImpl)
}

export async function sendUndo(sessionId, fetchImpl = globalThis.fetch) {
  return requestJson('/api/undo', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ sessionId }),
  }, fetchImpl)
}

export function restoreDeckState(profiles, session) {
  if (!Array.isArray(session?.swipes)) {
    throw new ApiError(502, 'INVALID_API_RESPONSE', 'The server returned invalid session history.')
  }

  const state = createDeckState(profiles)
  return {
    ...state,
    history: session.swipes.map((swipe) => ({
      profileId: String(swipe.profileId),
      action: swipe.action,
    })),
  }
}
