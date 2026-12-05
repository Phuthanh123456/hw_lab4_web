import mongoose from 'mongoose'

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

const swipeSchema = new mongoose.Schema({
  sessionId: {
    type: String,
    required: true,
    lowercase: true,
    match: UUID_PATTERN,
  },
  profileId: { type: mongoose.Schema.Types.ObjectId, ref: 'Profile', required: true },
  action: { type: String, enum: ['left', 'right', 'up'], required: true },
  createdAt: { type: Date, default: Date.now, immutable: true },
}, { versionKey: false })

swipeSchema.index({ sessionId: 1, profileId: 1 }, { unique: true })
swipeSchema.index({ sessionId: 1, createdAt: 1, _id: 1 })

export const Swipe = mongoose.models.Swipe || mongoose.model('Swipe', swipeSchema)
