const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const OBJECT_ID_PATTERN = /^[0-9a-f]{24}$/i
const ACTIONS = new Set(['left', 'right', 'up'])

export function isValidSessionId(value) {
  return typeof value === 'string' && UUID_PATTERN.test(value)
}

export function validateSessionId(value) {
  return isValidSessionId(value) ? value.toLowerCase() : null
}

export function validateSwipePayload(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: { code: 'INVALID_PAYLOAD', message: 'A JSON object is required.' } }
  }

  const sessionId = validateSessionId(body.sessionId)
  if (!sessionId) {
    return { error: { code: 'INVALID_SESSION_ID', message: 'sessionId must be a valid UUID.' } }
  }

  if (typeof body.profileId !== 'string' || !OBJECT_ID_PATTERN.test(body.profileId)) {
    return { error: { code: 'INVALID_PROFILE_ID', message: 'profileId must be a valid profile id.' } }
  }

  if (typeof body.action !== 'string' || !ACTIONS.has(body.action)) {
    return { error: { code: 'INVALID_ACTION', message: 'action must be left, right, or up.' } }
  }

  return {
    value: {
      sessionId,
      profileId: body.profileId.toLowerCase(),
      action: body.action,
    },
  }
}

export function scoreSwipes(swipes) {
  return swipes.reduce((score, swipe) => score + (swipe.action === 'right' ? 10 : -5), 0)
}
