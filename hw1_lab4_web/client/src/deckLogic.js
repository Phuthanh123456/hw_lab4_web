const SWIPE_ACTIONS = new Set(['left', 'right', 'up'])

export function sortProfiles(profiles) {
  return [...profiles].sort((first, second) => {
    const orderDifference = first.order - second.order
    if (orderDifference !== 0) return orderDifference

    return String(first.id).localeCompare(String(second.id))
  })
}

export function createDeckState(profiles) {
  return {
    profiles: sortProfiles(profiles),
    history: [],
  }
}

export function getCurrentProfile(state) {
  return state.profiles[state.history.length] ?? null
}

export function getRemainingCount(state) {
  return Math.max(0, state.profiles.length - state.history.length)
}

export function getScore(history) {
  return history.reduce(
    (score, swipe) => score + (swipe.action === 'right' ? 10 : -5),
    0,
  )
}

export function applySwipe(state, action) {
  const profile = getCurrentProfile(state)
  if (!profile || !SWIPE_ACTIONS.has(action)) return state

  return {
    ...state,
    history: [...state.history, { profileId: profile.id, action }],
  }
}

export function undoSwipe(state) {
  if (state.history.length === 0) return state

  return {
    ...state,
    history: state.history.slice(0, -1),
  }
}

export function deckReducer(state, action) {
  if (action.type === 'swipe') return applySwipe(state, action.direction)
  if (action.type === 'undo') return undoSwipe(state)
  return state
}
