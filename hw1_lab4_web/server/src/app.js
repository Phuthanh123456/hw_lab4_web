import express from 'express'
import mongoose from 'mongoose'
import { ApiError } from './errors.js'
import { Profile } from './models/Profile.js'
import { Swipe } from './models/Swipe.js'
import { scoreSwipes, validateSessionId, validateSwipePayload } from './validation.js'

const PROFILE_ORDER = { order: 1, _id: 1 }
const SWIPE_HISTORY_ORDER = { createdAt: 1, _id: 1 }
const SWIPE_LATEST_ORDER = { createdAt: -1, _id: -1 }

function profileId(profile) {
  return String(profile._id ?? profile.id)
}

function serializeProfile(profile) {
  return {
    id: profileId(profile),
    name: profile.name,
    age: profile.age,
    bio: profile.bio,
    imageUrl: profile.imageUrl ?? '',
    order: profile.order,
  }
}

function serializeSwipe(swipe) {
  return {
    id: String(swipe._id ?? swipe.id),
    sessionId: swipe.sessionId,
    profileId: String(swipe.profileId?._id ?? swipe.profileId),
    action: swipe.action,
    createdAt: swipe.createdAt,
  }
}

async function findProfiles(ProfileModel) {
  return ProfileModel.find({}).sort(PROFILE_ORDER).lean()
}

async function readSessionState(ProfileModel, SwipeModel, sessionId) {
  const [profiles, swipes] = await Promise.all([
    findProfiles(ProfileModel),
    SwipeModel.find({ sessionId }).sort(SWIPE_HISTORY_ORDER).lean(),
  ])
  const nextProfile = profiles[swipes.length] ?? null
  const serializedSwipes = swipes.map(serializeSwipe)

  return {
    sessionId,
    swipes: serializedSwipes,
    progress: serializedSwipes.length,
    score: scoreSwipes(serializedSwipes),
    nextProfileId: nextProfile ? profileId(nextProfile) : null,
  }
}

function requireDatabase(isDatabaseReady) {
  if (!isDatabaseReady()) {
    throw new ApiError(503, 'DATABASE_UNAVAILABLE', 'Database is temporarily unavailable.')
  }
}

function errorHandler(error, request, response, next, isDatabaseReady) {
  if (response.headersSent) return next(error)

  if (error instanceof ApiError) {
    return response.status(error.status).json({
      error: { code: error.code, message: error.message },
    })
  }

  if (error?.type === 'entity.parse.failed') {
    return response.status(400).json({
      error: { code: 'INVALID_JSON', message: 'Request body must be valid JSON.' },
    })
  }

  if (error?.code === 11000) {
    return response.status(409).json({
      error: { code: 'SWIPE_CONFLICT', message: 'This profile already has an active swipe in the session.' },
    })
  }

  if (error?.name === 'ValidationError' || error?.name === 'CastError') {
    return response.status(400).json({
      error: { code: 'INVALID_DATA', message: 'Request data is invalid.' },
    })
  }

  const mongoUnavailable = !isDatabaseReady() ||
    ['MongoNetworkError', 'MongoServerSelectionError', 'MongooseServerSelectionError'].includes(error?.name)
  const status = mongoUnavailable ? 503 : 500
  const code = mongoUnavailable ? 'DATABASE_UNAVAILABLE' : 'INTERNAL_ERROR'
  const message = mongoUnavailable ? 'Database is temporarily unavailable.' : 'Internal server error.'

  console.error(`[api] ${request.method} ${request.path}: ${error?.name ?? 'Error'}`)
  return response.status(status).json({ error: { code, message } })
}

export function createApp({
  ProfileModel = Profile,
  SwipeModel = Swipe,
  isDatabaseReady = () => mongoose.connection.readyState === 1,
} = {}) {
  const app = express()
  app.use(express.json())

  app.get('/api/health', (_request, response) => {
    response.json({
      status: 'ok',
      database: isDatabaseReady() ? 'connected' : 'disconnected',
    })
  })

  app.get('/api/profiles', async (_request, response) => {
    requireDatabase(isDatabaseReady)
    const profiles = await findProfiles(ProfileModel)
    response.json({ profiles: profiles.map(serializeProfile) })
  })

  app.post('/api/swipe', async (request, response) => {
    requireDatabase(isDatabaseReady)
    const validation = validateSwipePayload(request.body)
    if (validation.error) {
      throw new ApiError(400, validation.error.code, validation.error.message)
    }

    const { sessionId, profileId: requestedProfileId, action } = validation.value
    const profiles = await findProfiles(ProfileModel)
    const profile = profiles.find((entry) => profileId(entry).toLowerCase() === requestedProfileId)
    if (!profile) {
      throw new ApiError(404, 'PROFILE_NOT_FOUND', 'Profile was not found.')
    }

    const history = await SwipeModel.find({ sessionId }).sort(SWIPE_HISTORY_ORDER).lean()
    const nextProfile = profiles[history.length]
    if (!nextProfile || profileId(nextProfile).toLowerCase() !== requestedProfileId) {
      throw new ApiError(409, 'PROFILE_OUT_OF_ORDER', 'Swipe must target the next profile in the deck.')
    }

    const swipe = await SwipeModel.create({ sessionId, profileId: profile._id, action })
    const session = await readSessionState(ProfileModel, SwipeModel, sessionId)
    response.status(201).json({ swipe: serializeSwipe(swipe), session })
  })

  app.get('/api/session/:sessionId', async (request, response) => {
    requireDatabase(isDatabaseReady)
    const sessionId = validateSessionId(request.params.sessionId)
    if (!sessionId) {
      throw new ApiError(400, 'INVALID_SESSION_ID', 'sessionId must be a valid UUID.')
    }

    const session = await readSessionState(ProfileModel, SwipeModel, sessionId)
    response.json({ session })
  })

  app.post('/api/undo', async (request, response) => {
    requireDatabase(isDatabaseReady)
    const sessionId = validateSessionId(request.body?.sessionId)
    if (!sessionId) {
      throw new ApiError(400, 'INVALID_SESSION_ID', 'sessionId must be a valid UUID.')
    }

    const latest = await SwipeModel.findOne({ sessionId }).sort(SWIPE_LATEST_ORDER).lean()
    let undone = null
    if (latest) {
      const result = await SwipeModel.deleteOne({ _id: latest._id, sessionId })
      if (result.deletedCount) undone = serializeSwipe(latest)
    }

    const session = await readSessionState(ProfileModel, SwipeModel, sessionId)
    response.json({ undone, session })
  })

  app.use((error, request, response, next) => (
    errorHandler(error, request, response, next, isDatabaseReady)
  ))
  return app
}

const app = createApp()
export default app
