import assert from 'node:assert/strict'
import { once } from 'node:events'
import test from 'node:test'
import { createApp } from './app.js'

const SESSION_ID = '123e4567-e89b-42d3-a456-426614174000'
const PROFILE_A = '64b000000000000000000001'
const PROFILE_B = '64b000000000000000000002'

function makeQuery(read, calls, kind) {
  let sortOrder
  const query = {
    sort(order) {
      sortOrder = order
      calls.push({ kind, sort: order })
      return query
    },
    lean() {
      calls.push({ kind, lean: true })
      return Promise.resolve(read(sortOrder))
    },
  }
  return query
}

function sortByFields(items, order = {}) {
  return [...items].sort((left, right) => {
    for (const [field, direction] of Object.entries(order)) {
      const a = String(left[field] ?? '')
      const b = String(right[field] ?? '')
      if (a !== b) return a < b ? -direction : direction
    }
    return 0
  })
}

function makeHarness({ profiles = [], swipes = [], databaseReady = true, profileReadError } = {}) {
  const calls = []
  const state = {
    profiles: profiles.map((profile) => ({ ...profile })),
    swipes: swipes.map((swipe) => ({ ...swipe })),
    calls,
    createCalls: [],
  }

  const ProfileModel = {
    find() {
      calls.push({ kind: 'profiles.find' })
      return makeQuery((sort) => {
        if (profileReadError) throw profileReadError
        return sortByFields(state.profiles, sort)
      }, calls, 'profiles')
    },
  }

  const SwipeModel = {
    find({ sessionId }) {
      calls.push({ kind: 'swipes.find', sessionId })
      return makeQuery(
        (sort) => sortByFields(state.swipes.filter((swipe) => swipe.sessionId === sessionId), sort),
        calls,
        'swipes',
      )
    },
    findOne({ sessionId }) {
      calls.push({ kind: 'swipes.findOne', sessionId })
      return makeQuery(
        (sort) => sortByFields(state.swipes.filter((swipe) => swipe.sessionId === sessionId), sort)[0] ?? null,
        calls,
        'swipes.latest',
      )
    },
    async create(swipe) {
      state.createCalls.push({ ...swipe })
      const created = {
        _id: `swipe-${state.swipes.length + 1}`,
        ...swipe,
        createdAt: new Date(Date.UTC(2026, 0, 1, 0, 0, state.swipes.length)),
      }
      state.swipes.push(created)
      return created
    },
    async deleteOne({ _id }) {
      const oldLength = state.swipes.length
      state.swipes = state.swipes.filter((swipe) => String(swipe._id) !== String(_id))
      return { deletedCount: oldLength - state.swipes.length }
    },
  }

  const app = createApp({
    ProfileModel,
    SwipeModel,
    isDatabaseReady: () => databaseReady,
  })

  return { app, state }
}

async function listen(app, testContext) {
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  testContext.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve())
  }))
  return `http://127.0.0.1:${server.address().port}`
}

const profileFixtures = [
  { _id: PROFILE_B, name: 'Bao', age: 29, bio: 'Profile B', imageUrl: '', order: 2 },
  { _id: PROFILE_A, name: 'An', age: 27, bio: 'Profile A', imageUrl: '', order: 1 },
]

test('GET /api/profiles uses lean documents and returns stable deck order', async (t) => {
  const { app, state } = makeHarness({ profiles: profileFixtures })
  const baseUrl = await listen(app, t)

  const response = await fetch(`${baseUrl}/api/profiles`)
  const body = await response.json()

  assert.equal(response.status, 200)
  assert.deepEqual(body.profiles.map((profile) => profile.id), [PROFILE_A, PROFILE_B])
  assert.ok(state.calls.some((call) => call.kind === 'profiles' && call.lean))
  assert.ok(state.calls.some((call) => call.kind === 'profiles' && call.sort?.order === 1))
})

test('GET /api/profiles returns an empty list when the seed has not run', async (t) => {
  const { app } = makeHarness()
  const baseUrl = await listen(app, t)

  const response = await fetch(`${baseUrl}/api/profiles`)
  const body = await response.json()

  assert.equal(response.status, 200)
  assert.deepEqual(body, { profiles: [] })
})

test('POST /api/swipe rejects invalid payloads with 400 without writing', async (t) => {
  const { app, state } = makeHarness({ profiles: profileFixtures })
  const baseUrl = await listen(app, t)

  const response = await fetch(`${baseUrl}/api/swipe`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ sessionId: SESSION_ID, profileId: PROFILE_A, action: 'maybe' }),
  })
  const body = await response.json()

  assert.equal(response.status, 400)
  assert.equal(body.error.code, 'INVALID_ACTION')
  assert.equal(state.createCalls.length, 0)
})

test('POST /api/swipe awaits creation and returns the updated session with 201', async (t) => {
  const { app, state } = makeHarness({ profiles: profileFixtures })
  const baseUrl = await listen(app, t)

  const response = await fetch(`${baseUrl}/api/swipe`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ sessionId: SESSION_ID, profileId: PROFILE_A, action: 'right' }),
  })
  const body = await response.json()

  assert.equal(response.status, 201)
  assert.deepEqual(state.createCalls, [{ sessionId: SESSION_ID, profileId: PROFILE_A, action: 'right' }])
  assert.equal(body.swipe.profileId, PROFILE_A)
  assert.equal(body.session.progress, 1)
  assert.equal(body.session.score, 10)
  assert.equal(body.session.nextProfileId, PROFILE_B)
})

test('POST /api/swipe rejects a profile that is not next in the ordered deck', async (t) => {
  const { app, state } = makeHarness({ profiles: profileFixtures })
  const baseUrl = await listen(app, t)

  const response = await fetch(`${baseUrl}/api/swipe`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ sessionId: SESSION_ID, profileId: PROFILE_B, action: 'left' }),
  })
  const body = await response.json()

  assert.equal(response.status, 409)
  assert.equal(body.error.code, 'PROFILE_OUT_OF_ORDER')
  assert.equal(state.createCalls.length, 0)
})

test('session history can be read and undo removes the latest swipe by LIFO', async (t) => {
  const { app } = makeHarness({
    profiles: profileFixtures,
    swipes: [
      { _id: 'swipe-a', sessionId: SESSION_ID, profileId: PROFILE_A, action: 'right', createdAt: new Date(1000) },
      { _id: 'swipe-b', sessionId: SESSION_ID, profileId: PROFILE_B, action: 'up', createdAt: new Date(2000) },
    ],
  })
  const baseUrl = await listen(app, t)

  const historyResponse = await fetch(`${baseUrl}/api/session/${SESSION_ID}`)
  const historyBody = await historyResponse.json()
  assert.equal(historyResponse.status, 200)
  assert.deepEqual(historyBody.session.swipes.map((swipe) => swipe.id), ['swipe-a', 'swipe-b'])
  assert.equal(historyBody.session.score, 5)

  const undoResponse = await fetch(`${baseUrl}/api/undo`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ sessionId: SESSION_ID }),
  })
  const undoBody = await undoResponse.json()
  assert.equal(undoResponse.status, 200)
  assert.equal(undoBody.undone.id, 'swipe-b')
  assert.equal(undoBody.session.progress, 1)
  assert.equal(undoBody.session.score, 10)
  assert.equal(undoBody.session.nextProfileId, PROFILE_B)
})

test('undo on a new session is a safe no-op', async (t) => {
  const { app } = makeHarness({ profiles: profileFixtures })
  const baseUrl = await listen(app, t)

  const response = await fetch(`${baseUrl}/api/undo`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ sessionId: SESSION_ID }),
  })
  const body = await response.json()

  assert.equal(response.status, 200)
  assert.equal(body.undone, null)
  assert.equal(body.session.progress, 0)
  assert.equal(body.session.score, 0)
  assert.equal(body.session.nextProfileId, PROFILE_A)
})

test('system errors return a generic response without stack or connection details', async (t) => {
  const secretConnectionString = 'mongodb://private-user:private-password@db.internal:27017/private-db'
  const { app } = makeHarness({
    profileReadError: new Error(`query failed for ${secretConnectionString}`),
  })
  const baseUrl = await listen(app, t)

  const response = await fetch(`${baseUrl}/api/profiles`)
  const body = await response.text()

  assert.equal(response.status, 500)
  assert.match(body, /Internal server error/)
  assert.doesNotMatch(body, /private-password|db\.internal|stack/i)
})

test('database-unavailable requests return 503 without calling models', async (t) => {
  const { app, state } = makeHarness({ profiles: profileFixtures, databaseReady: false })
  const baseUrl = await listen(app, t)

  const response = await fetch(`${baseUrl}/api/profiles`)
  const body = await response.json()

  assert.equal(response.status, 503)
  assert.equal(body.error.code, 'DATABASE_UNAVAILABLE')
  assert.equal(state.calls.length, 0)
})
