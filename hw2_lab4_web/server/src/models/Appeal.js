import mongoose from 'mongoose';

const appealSchema = new mongoose.Schema({
  appealID: { type: String, required: true, unique: true, immutable: true },
  dossierId: { type: mongoose.Schema.Types.ObjectId, ref: 'Dossier', required: true, immutable: true },
  playerID: { type: String, required: true, lowercase: true, trim: true, immutable: true },
  appellantName: { type: String, required: true, trim: true },
  contactEmail: { type: String, required: true, trim: true, lowercase: true },
  grounds: { type: String, required: true, trim: true },
  requestedOutcome: { type: String, required: true, trim: true },
  evidenceUrls: { type: [String], default: [] },
  status: {
    type: String,
    enum: ['submitted', 'under_review', 'accepted', 'rejected'],
    default: 'submitted',
    required: true,
  },
  submittedAt: { type: Date, required: true, immutable: true },
  slaExpiresAt: { type: Date, required: true, immutable: true },
}, { timestamps: true, strict: true });

appealSchema.index(
  { dossierId: 1 },
  {
    unique: true,
    name: 'uniq_pending_appeal_per_dossier',
    partialFilterExpression: { status: { $in: ['submitted', 'under_review'] } },
  },
);

export const Appeal = mongoose.models.Appeal ?? mongoose.model('Appeal', appealSchema);
