import assert from 'node:assert/strict'
import test from 'node:test'
import { getCurrentProfile, getScore, getRemainingCount } from './deckLogic.js'
import {
  ApiError,
  getOrCreateSessionId,
  loadDeckSession,
  restoreDeckState,
  sendSwipe,
  sendUndo,
} from './deckApi.js'

const SESSION_ID = '123e4567-e89b-42d3-a456-426614174000'
const PROFILE_A = '64b000000000000000000001'
const PROFILE_B = '64b000000000000000000002'

function jsonResponse(value, status = 200) {
  return new Response(JSON.stringify(value), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

test('keeps an anonymous session id in local storage across app loads', () => {
  const entries = new Map()
  const storage = {
    getItem: (key) => entries.get(key) ?? null,
    setItem: (key, value) => entries.set(key, value),
  }

  assert.equal(getOrCreateSessionId(storage, () => SESSION_ID), SESSION_ID)
  assert.equal(getOrCreateSessionId(storage, () => 'new-id'), SESSION_ID)
  assert.equal(entries.get('hw1-session-id'), SESSION_ID)
})

test('loads profiles and persisted session history, then derives card and score', async () => {
  const requests = []
  const fetchImpl = async (url) => {
    requests.push(url)
    if (url === '/api/profiles') {
      return jsonResponse({ profiles: [
        { id: PROFILE_A, name: 'An', age: 27, bio: 'A', imageUrl: '', order: 1 },
        { id: PROFILE_B, name: 'Bao', age: 29, bio: 'B', imageUrl: '', order: 2 },
      ] })
    }
    return jsonResponse({ session: {
      sessionId: SESSION_ID,
      swipes: [{ id: 'swipe-a', sessionId: SESSION_ID, profileId: PROFILE_A, action: 'right' }],
      progress: 1,
      score: 10,
      nextProfileId: PROFILE_B,
    } })
  }

  const loaded = await loadDeckSession(SESSION_ID, fetchImpl)
  const state = restoreDeckState(loaded.profiles, loaded.session)

  assert.deepEqual(requests.sort(), ['/api/profiles', `/api/session/${SESSION_ID}`].sort())
  assert.equal(getCurrentProfile(state).id, PROFILE_B)
  assert.equal(getRemainingCount(state), 1)
  assert.equal(getScore(state.history), 10)
})

test('posts swipe and undo to the contract endpoints', async () => {
  const requests = []
  const fetchImpl = async (url, options) => {
    requests.push({ url, options })
    return jsonResponse(url === '/api/swipe'
      ? { swipe: { profileId: PROFILE_A, action: 'right' }, session: { swipes: [] } }
      : { undone: null, session: { swipes: [] } }, url === '/api/swipe' ? 201 : 200)
  }

  await sendSwipe(SESSION_ID, PROFILE_A, 'right', fetchImpl)
  await sendUndo(SESSION_ID, fetchImpl)

  assert.equal(requests[0].url, '/api/swipe')
  assert.deepEqual(JSON.parse(requests[0].options.body), {
    sessionId: SESSION_ID,
    profileId: PROFILE_A,
    action: 'right',
  })
  assert.equal(requests[1].url, '/api/undo')
  assert.deepEqual(JSON.parse(requests[1].options.body), { sessionId: SESSION_ID })
})

test('surfaces API errors safely and preserves network failures for retry UI', async () => {
  await assert.rejects(
    sendSwipe(SESSION_ID, PROFILE_A, 'left', async () => jsonResponse({
      error: { code: 'INTERNAL_ERROR', message: 'Internal server error.' },
    }, 500)),
    (error) => error instanceof ApiError && error.status === 500 && error.message === 'Internal server error.',
  )

  await assert.rejects(
    sendUndo(SESSION_ID, async () => { throw new TypeError('Failed to fetch') }),
    TypeError,
  )
})
