import mongoose from 'mongoose'

const profileSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  age: { type: Number, required: true, min: 18, max: 120 },
  bio: { type: String, required: true, trim: true, maxlength: 500 },
  imageUrl: { type: String, default: '', trim: true, maxlength: 2048 },
  order: { type: Number, required: true, min: 0, validate: Number.isInteger },
}, { versionKey: false })

profileSchema.index({ order: 1, _id: 1 })

export const Profile = mongoose.models.Profile || mongoose.model('Profile', profileSchema)
