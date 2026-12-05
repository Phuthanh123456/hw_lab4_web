import assert from 'node:assert/strict'
import test from 'node:test'
import { createDeckState } from './deckLogic.js'
import {
  dispatchDeckAction,
  getKeyboardAction,
  getPointerAction,
  handleDeckKeyDown,
} from './deckInput.js'

const deck = createDeckState([
  { id: 'a', name: 'A', order: 1 },
  { id: 'b', name: 'B', order: 2 },
])

test('maps only the agreed keyboard keys and ignores repeats and text entry', () => {
  assert.equal(getKeyboardAction({ key: 'ArrowLeft' }), 'left')
  assert.equal(getKeyboardAction({ key: 'ArrowRight' }), 'right')
  assert.equal(getKeyboardAction({ key: 'ArrowUp' }), 'up')
  assert.equal(getKeyboardAction({ key: 'Backspace' }), 'undo')
  assert.equal(getKeyboardAction({ key: 'ArrowLeft', repeat: true }), null)
  assert.equal(getKeyboardAction({ key: 'ArrowRight', target: { tagName: 'INPUT' } }), null)
  assert.equal(getKeyboardAction({ key: 'Backspace', target: { isContentEditable: true } }), null)
  assert.equal(getKeyboardAction({ key: 'Enter' }), null)
})

test('prevents the browser default only when the keyboard action is dispatched', () => {
  const dispatched = []
  let prevented = 0
  const event = {
    key: 'ArrowLeft',
    repeat: false,
    target: { tagName: 'SECTION' },
    preventDefault() { prevented += 1 },
  }

  assert.equal(handleDeckKeyDown(event, deck, (action) => dispatched.push(action)), true)
  assert.deepEqual(dispatched, [{ type: 'swipe', direction: 'left' }])
  assert.equal(prevented, 1)

  const noUndoEvent = { ...event, key: 'Backspace', preventDefault() { prevented += 1 } }
  assert.equal(handleDeckKeyDown(noUndoEvent, deck, () => assert.fail('must not dispatch')), false)
  assert.equal(prevented, 1)

  const repeatedEvent = { ...event, repeat: true }
  assert.equal(handleDeckKeyDown(repeatedEvent, deck, () => assert.fail('must not dispatch')), false)
  assert.equal(prevented, 1)

  const exhaustedDeck = { ...deck, history: [
    { profileId: 'a', action: 'left' },
    { profileId: 'b', action: 'right' },
  ] }
  const exhaustedEvent = { ...event, key: 'ArrowRight', preventDefault() { prevented += 1 } }
  assert.equal(handleDeckKeyDown(exhaustedEvent, exhaustedDeck, () => assert.fail('must not dispatch')), false)
  assert.equal(prevented, 1)

  const inputEvent = { ...event, target: { tagName: 'TEXTAREA' }, preventDefault() { prevented += 1 } }
  assert.equal(handleDeckKeyDown(inputEvent, deck, () => assert.fail('must not dispatch')), false)
  assert.equal(prevented, 1)
})

test('uses strict horizontal pointer thresholds and the documented upward gesture', () => {
  const start = { x: 100, y: 100 }

  assert.equal(getPointerAction(start, { x: 150, y: 100 }), null)
  assert.equal(getPointerAction(start, { x: 50, y: 100 }), null)
  assert.equal(getPointerAction(start, { x: 151, y: 100 }), 'right')
  assert.equal(getPointerAction(start, { x: 49, y: 100 }), 'left')
  assert.equal(getPointerAction(start, { x: 100, y: 49 }), 'up')
  assert.equal(getPointerAction(start, { x: 145, y: 40 }), 'up')
  assert.equal(getPointerAction(start, { x: 150, y: 40 }, { cancelled: true }), null)
})

test('keyboard, pointer and buttons dispatch through the same deck action shape', () => {
  const dispatchCalls = []
  const dispatch = (action) => dispatchCalls.push(action)

  handleDeckKeyDown({
    key: 'ArrowRight',
    repeat: false,
    target: { tagName: 'SECTION' },
    preventDefault() {},
  }, deck, dispatch)
  dispatchDeckAction(deck, getPointerAction({ x: 80, y: 80 }, { x: 132, y: 80 }), dispatch)
  dispatchDeckAction(deck, 'up', dispatch) // Visible action button

  assert.deepEqual(dispatchCalls, [
    { type: 'swipe', direction: 'right' },
    { type: 'swipe', direction: 'right' },
    { type: 'swipe', direction: 'up' },
  ])
})

test('drops additional actions while a request is pending', () => {
  let dispatchCount = 0
  const dispatch = () => { dispatchCount += 1 }
  let prevented = 0

  assert.equal(dispatchDeckAction(deck, 'right', dispatch, true), false)
  assert.equal(handleDeckKeyDown({
    key: 'ArrowLeft',
    repeat: false,
    target: { tagName: 'SECTION' },
    preventDefault() { prevented += 1 },
  }, deck, dispatch, true), false)
  assert.equal(dispatchCount, 0)
  assert.equal(prevented, 0)
})

test('pointer cancellation does not create a swipe action', () => {
  assert.equal(getPointerAction({ x: 10, y: 10 }, { x: 100, y: 10 }, { cancelled: true }), null)
})
