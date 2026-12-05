import { getCurrentProfile } from './deckLogic.js'

const KEY_ACTIONS = new Map([
  ['ArrowLeft', 'left'],
  ['ArrowRight', 'right'],
  ['ArrowUp', 'up'],
  ['Backspace', 'undo'],
])

const SWIPE_ACTIONS = new Set(['left', 'right', 'up'])

function isTextEntryTarget(target) {
  if (!target) return false
  if (target.isContentEditable) return true
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return true

  return typeof target.closest === 'function' && Boolean(
    target.closest('input, textarea, select, [contenteditable="true"]'),
  )
}

export function getKeyboardAction(event) {
  if (event.repeat || isTextEntryTarget(event.target)) return null
  return KEY_ACTIONS.get(event.key) ?? null
}

export function getPointerAction(start, end, { cancelled = false } = {}) {
  if (cancelled || !start || !end) return null

  const deltaX = end.x - start.x
  const deltaY = end.y - start.y

  if (deltaX > 50) return 'right'
  if (deltaX < -50) return 'left'

  // Upward dragging is a coursework convention: more than 50px and vertically dominant means `up`.
  if (deltaY < -50 && Math.abs(deltaY) > Math.abs(deltaX)) return 'up'
  return null
}

export function dispatchDeckAction(state, action, dispatch, isBusy = false) {
  if (isBusy) return false

  if (action === 'undo') {
    if (state.history.length === 0) return false
    dispatch({ type: 'undo' })
    return true
  }

  if (!SWIPE_ACTIONS.has(action) || !getCurrentProfile(state)) return false
  dispatch({ type: 'swipe', direction: action })
  return true
}

export function handleDeckKeyDown(event, state, dispatch, isBusy = false) {
  const action = getKeyboardAction(event)
  if (!action || !dispatchDeckAction(state, action, dispatch, isBusy)) return false

  event.preventDefault()
  return true
}
