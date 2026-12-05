import { useEffect, useRef, useState } from 'react'
import {
  createDeckState,
  deckReducer,
  getCurrentProfile,
  getRemainingCount,
  getScore,
} from './deckLogic.js'
import {
  dispatchDeckAction,
  getPointerAction,
  handleDeckKeyDown,
} from './deckInput.js'
import {
  ApiError,
  getOrCreateSessionId,
  loadDeckSession,
  restoreDeckState,
  sendSwipe,
  sendUndo,
} from './deckApi.js'

const actions = [
  { direction: 'left', label: 'Pass', score: '−5', symbol: '←', tone: 'quiet' },
  { direction: 'up', label: 'Skip', score: '−5', symbol: '↑', tone: 'quiet' },
  { direction: 'right', label: 'LIKE', score: '+10', symbol: '→', tone: 'like' },
]

function errorMessage(error) {
  if (error instanceof ApiError) return error.message
  return 'Không thể kết nối máy chủ. Kiểm tra mạng rồi thử lại.'
}

function createSessionId() {
  return getOrCreateSessionId(window.localStorage, () => window.crypto.randomUUID())
}

export default function SwipeDeck() {
  const [state, setState] = useState(() => createDeckState([]))
  const [loadStatus, setLoadStatus] = useState('loading')
  const [busy, setBusy] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [actionError, setActionError] = useState('')
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 })
  const pointerStart = useRef(null)
  const sessionIdRef = useRef(null)
  const pendingRef = useRef(false)
  const currentProfile = getCurrentProfile(state)
  const remainingCount = getRemainingCount(state)
  const score = getScore(state.history)
  const handledCount = state.history.length

  useEffect(() => {
    let active = true

    async function loadInitialDeck() {
      try {
        const sessionId = createSessionId()
        sessionIdRef.current = sessionId
        const loaded = await loadDeckSession(sessionId)
        if (!active) return
        setState(restoreDeckState(loaded.profiles, loaded.session))
        setLoadStatus('ready')
      } catch (error) {
        if (!active) return
        setLoadError(errorMessage(error))
        setLoadStatus('error')
      }
    }

    void loadInitialDeck()
    return () => { active = false }
  }, [])

  async function reloadDeck() {
    setLoadStatus('loading')
    setLoadError('')
    try {
      const sessionId = sessionIdRef.current ?? createSessionId()
      sessionIdRef.current = sessionId
      const loaded = await loadDeckSession(sessionId)
      setState(restoreDeckState(loaded.profiles, loaded.session))
      setLoadStatus('ready')
    } catch (error) {
      setLoadError(errorMessage(error))
      setLoadStatus('error')
    }
  }

  async function persistAction(action) {
    if (pendingRef.current || loadStatus !== 'ready') return
    if (action === 'undo' ? state.history.length === 0 : !currentProfile) return

    pendingRef.current = true
    setBusy(true)
    setActionError('')

    try {
      const sessionId = sessionIdRef.current ?? createSessionId()
      sessionIdRef.current = sessionId
      const result = action === 'undo'
        ? await sendUndo(sessionId)
        : await sendSwipe(sessionId, currentProfile.id, action)
      setState((previous) => restoreDeckState(previous.profiles, result.session))
    } catch (error) {
      // A failed response can be ambiguous if the server committed before the network dropped.
      // Re-read persisted history when possible; otherwise leave the local deck unchanged.
      try {
        const sessionId = sessionIdRef.current ?? createSessionId()
        sessionIdRef.current = sessionId
        const loaded = await loadDeckSession(sessionId)
        setState(restoreDeckState(loaded.profiles, loaded.session))
      } catch {
        // Keep the last confirmed state and let the user retry synchronization.
      }
      setActionError(errorMessage(error))
    } finally {
      pendingRef.current = false
      setBusy(false)
    }
  }

  async function retrySessionSync() {
    if (pendingRef.current) return
    pendingRef.current = true
    setBusy(true)
    setActionError('')
    try {
      const sessionId = sessionIdRef.current ?? createSessionId()
      sessionIdRef.current = sessionId
      const loaded = await loadDeckSession(sessionId)
      setState(restoreDeckState(loaded.profiles, loaded.session))
    } catch (error) {
      setActionError(errorMessage(error))
    } finally {
      pendingRef.current = false
      setBusy(false)
    }
  }

  function scheduleAction(reducerAction) {
    const action = reducerAction.type === 'undo' ? 'undo' : reducerAction.direction
    void persistAction(action)
  }

  function performAction(action) {
    return dispatchDeckAction(
      state,
      action,
      scheduleAction,
      pendingRef.current || loadStatus !== 'ready' || Boolean(actionError),
    )
  }

  function startPointer(event) {
    if (!event.isPrimary || event.button !== 0 || !currentProfile || pendingRef.current || actionError) return
    event.currentTarget.setPointerCapture(event.pointerId)
    pointerStart.current = {
      pointerId: event.pointerId,
      pointerType: event.pointerType,
      x: event.clientX,
      y: event.clientY,
    }
  }

  function movePointer(event) {
    if (pointerStart.current?.pointerId !== event.pointerId) return
    setDragOffset({
      x: event.clientX - pointerStart.current.x,
      y: event.clientY - pointerStart.current.y,
    })
  }

  function finishPointer(event, cancelled = false) {
    const start = pointerStart.current
    if (!start || start.pointerId !== event.pointerId) return

    pointerStart.current = null
    setDragOffset({ x: 0, y: 0 })
    const action = getPointerAction(
      start,
      { x: event.clientX, y: event.clientY },
      { cancelled },
    )
    if (action) performAction(action)
  }

  const cardStyle = {
    '--drag-x': `${dragOffset.x}px`,
    '--drag-y': `${dragOffset.y}px`,
    '--drag-rotate': `${dragOffset.x * 0.035}deg`,
  }
  const controlsDisabled = loadStatus !== 'ready' || busy || Boolean(actionError) || !currentProfile

  return (
    <section
      className="swipe-deck"
      aria-label="Deck hồ sơ hẹn hò"
      aria-describedby="deck-keyboard-help"
      tabIndex={0}
      onKeyDown={(event) => handleDeckKeyDown(
        event,
        state,
        scheduleAction,
        pendingRef.current || loadStatus !== 'ready' || Boolean(actionError),
      )}
    >
      <div className="deck-toolbar">
        <div className="deck-counter" aria-live="polite">
          <span className="counter-label">CÒN LẠI</span>
          <strong>{remainingCount}</strong>
          <span>hồ sơ</span>
        </div>
        <div className="score-card" aria-live="polite" aria-atomic="true">
          <span className="score-caption">ĐIỂM CẢM TÍNH</span>
          <strong>{score > 0 ? `+${score}` : score}</strong>
        </div>
      </div>

      {loadStatus === 'loading' ? (
        <div className="deck-loading" role="status">Đang tải hồ sơ và lịch sử phiên…</div>
      ) : loadStatus === 'error' ? (
        <div className="deck-load-error" role="alert">
          <span>{loadError}</span>
          <button type="button" className="retry-button" onClick={reloadDeck}>Thử tải lại</button>
        </div>
      ) : currentProfile ? (
        <article
          key={currentProfile.id}
          className={`profile-card${dragOffset.x || dragOffset.y ? ' is-dragging' : ''}`}
          style={cardStyle}
          aria-label={`Hồ sơ ${currentProfile.name}, ${currentProfile.age} tuổi`}
          onPointerDown={startPointer}
          onPointerMove={movePointer}
          onPointerUp={(event) => finishPointer(event)}
          onPointerCancel={(event) => finishPointer(event, true)}
          onDragStart={(event) => event.preventDefault()}
        >
          <div className={`profile-art profile-art--${handledCount % 4}`} aria-hidden="true">
            <span className="art-number">NO. {String(handledCount + 1).padStart(2, '0')}</span>
            <div className="portrait-orbit">
              <span className="portrait-initial">{currentProfile.name.slice(0, 1)}</span>
            </div>
            <span className="art-caption">A LITTLE<br />MYSTERY</span>
            <span className="profile-stamp">HỒ SƠ<br />{String(handledCount + 1).padStart(2, '0')}</span>
          </div>
          <div className="profile-copy">
            <div className="profile-heading">
              <h2>{currentProfile.name}</h2>
              <span>{currentProfile.age}</span>
            </div>
            <p>{currentProfile.bio}</p>
            <span className="profile-prompt">Một buổi hẹn lý tưởng bắt đầu từ…</span>
          </div>
          <span className="swipe-hint" aria-hidden="true">KÉO THẺ ĐỂ CHỌN</span>
        </article>
      ) : state.profiles.length === 0 ? (
        <div className="deck-empty" role="status">
          <span className="complete-mark" aria-hidden="true">✳</span>
          <p className="complete-eyebrow">DECK TRỐNG</p>
          <h2>Chưa có hồ sơ nào để xem.</h2>
          <p>Thử tải lại danh sách hồ sơ.</p>
          <button type="button" className="retry-button" onClick={reloadDeck}>Tải lại hồ sơ</button>
        </div>
      ) : (
        <div className="deck-complete" role="status">
          <span className="complete-mark" aria-hidden="true">✳</span>
          <p className="complete-eyebrow">HẾT HỒ SƠ</p>
          <h2>Vậy là đủ rung động hôm nay.</h2>
          <p>Điểm cảm tính của bạn là <strong>{score}</strong>.</p>
          <p className="complete-note">Bạn có thể hoàn tác lựa chọn cuối cùng để xem lại hồ sơ.</p>
        </div>
      )}

      {actionError && (
        <div className="action-error" role="alert">
          <span>{actionError} UI giữ lựa chọn cuối cùng đã xác nhận.</span>
          <button type="button" className="retry-button" disabled={busy} onClick={retrySessionSync}>
            Đồng bộ lại
          </button>
        </div>
      )}

      <div className="deck-controls" role="group" aria-label="Thao tác hồ sơ">
        <button
          className="undo-button"
          type="button"
          disabled={loadStatus !== 'ready' || busy || Boolean(actionError) || state.history.length === 0}
          onClick={() => performAction('undo')}
          aria-label="Undo lựa chọn gần nhất, phím Backspace"
        >
          <span aria-hidden="true">↶</span>
          <span>Undo</span>
          <kbd>⌫</kbd>
        </button>
        <div className="choice-buttons">
          {actions.map((action) => (
            <button
              key={action.direction}
              className={`choice-button choice-button--${action.tone}`}
              type="button"
              disabled={controlsDisabled}
              onClick={() => performAction(action.direction)}
              aria-label={`${action.label}, ${action.score}`}
            >
              <span className="choice-symbol" aria-hidden="true">{action.symbol}</span>
              <span className="choice-label">{action.label}</span>
              <span className="choice-score">{action.score}</span>
            </button>
          ))}
        </div>
      </div>

      <p className="keyboard-hint" id="deck-keyboard-help">
        Focus deck bằng Tab · ← Pass <span>·</span> ↑ Skip <span>·</span> → Like <span>·</span> Backspace Undo
        <br />Kéo ngang hơn 50 px để chọn; kéo lên hơn 50 px là Skip.
        {busy && <span className="saving-note">Đang lưu lựa chọn…</span>}
      </p>
    </section>
  )
}
