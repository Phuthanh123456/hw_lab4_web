import mongoose from 'mongoose';

const rating = { type: Number, min: 1, max: 5, required: true };
const dossierSchema = new mongoose.Schema({
  playerID: { type: String, required: true, unique: true, lowercase: true, trim: true },
  displayName: { type: String, required: true, trim: true },
  demo: { type: Boolean, default: false },
  teamName: { type: String, default: null },
  eventName: { type: String, default: null },
  case: {
    caseID: { type: String, default: null },
    allegation: { type: String, default: null },
    sanctionType: { type: String, default: null },
    sanctionDays: { type: Number, default: null },
    sanctionSeverity: rating,
    evidenceSummary: { type: String, default: null },
    evidenceStrength: rating,
    precedentAlignment: rating,
    status: { type: String, default: 'demo' },
  },
}, { timestamps: true, strict: true });

export const Dossier = mongoose.models.Dossier ?? mongoose.model('Dossier', dossierSchema);
