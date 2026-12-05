import assert from 'node:assert/strict'
import test from 'node:test'
import {
  applySwipe,
  createDeckState,
  getCurrentProfile,
  getRemainingCount,
  getScore,
  sortProfiles,
  undoSwipe,
} from './deckLogic.js'

const profiles = [
  { id: 'p-c', name: 'Chi', order: 3 },
  { id: 'p-b', name: 'Bao', order: 1 },
  { id: 'p-a', name: 'An', order: 1 },
]

test('orders profiles by order, then by stable id', () => {
  assert.deepEqual(
    sortProfiles(profiles).map((profile) => profile.id),
    ['p-a', 'p-b', 'p-c'],
  )
})

test('scores history with right +10 and every other action -5', () => {
  const history = [
    { profileId: 'p-a', action: 'right' },
    { profileId: 'p-b', action: 'left' },
    { profileId: 'p-c', action: 'up' },
  ]

  assert.equal(getScore(history), 0)
  assert.equal(getScore([]), 0)
})

test('each swipe handles one profile and consecutive undo restores the LIFO card', () => {
  let state = createDeckState(profiles)

  assert.equal(getCurrentProfile(state).id, 'p-a')
  state = applySwipe(state, 'right')
  assert.equal(getRemainingCount(state), 2)
  assert.equal(getCurrentProfile(state).id, 'p-b')

  state = applySwipe(state, 'up')
  assert.equal(getRemainingCount(state), 1)
  assert.equal(getCurrentProfile(state).id, 'p-c')
  assert.equal(getScore(state.history), 5)

  state = undoSwipe(state)
  assert.equal(getCurrentProfile(state).id, 'p-b')
  assert.equal(getRemainingCount(state), 2)
  assert.equal(getScore(state.history), 10)

  state = undoSwipe(state)
  assert.equal(getCurrentProfile(state).id, 'p-a')
  assert.equal(getRemainingCount(state), 3)
  assert.equal(getScore(state.history), 0)
})

test('undo brings the last handled profile back even after the deck was exhausted', () => {
  let state = createDeckState([{ id: 'only-profile', name: 'Lan', order: 1 }])
  state = applySwipe(state, 'left')

  assert.equal(getCurrentProfile(state), null)
  assert.equal(getRemainingCount(state), 0)

  state = undoSwipe(state)

  assert.equal(getCurrentProfile(state).id, 'only-profile')
  assert.equal(getRemainingCount(state), 1)
})

test('an empty deck has no current profile and safely ignores swipe and undo', () => {
  const state = createDeckState([])

  assert.equal(getCurrentProfile(state), null)
  assert.equal(getRemainingCount(state), 0)
  assert.equal(getScore(state.history), 0)
  assert.strictEqual(applySwipe(state, 'right'), state)
  assert.strictEqual(undoSwipe(state), state)
})
