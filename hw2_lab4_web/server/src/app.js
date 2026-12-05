import express from 'express';
import { randomUUID } from 'node:crypto';
import { Appeal } from './models/Appeal.js';
import { Dossier } from './models/Dossier.js';
import { computeMatrix } from './computeMatrix.js';
import { normalizeAppealPayload, validateAppeal } from './appealValidation.js';

const pendingStatuses = ['submitted', 'under_review'];
const SLA_DURATION_MS = 72 * 60 * 60 * 1000;

function sendError(response, status, code, message, fieldErrors) {
  const error = { code, message };
  if (fieldErrors && Object.keys(fieldErrors).length > 0) error.fieldErrors = fieldErrors;
  return response.status(status).json({ error });
}

function serializeDossier(dossier, latestAppeal) {
  const plain = typeof dossier.toObject === 'function' ? dossier.toObject() : dossier;
  return {
    ...plain,
    _id: plain._id?.toString(),
    slaExpiresAt: latestAppeal?.slaExpiresAt ? new Date(latestAppeal.slaExpiresAt).toISOString() : null,
  };
}

function serializeAppeal(appeal) {
  if (!appeal) return null;
  const plain = typeof appeal.toObject === 'function' ? appeal.toObject() : appeal;
  return {
    appealID: plain.appealID ?? plain._id?.toString(),
    playerID: plain.playerID,
    appellantName: plain.appellantName,
    contactEmail: plain.contactEmail,
    grounds: plain.grounds,
    requestedOutcome: plain.requestedOutcome,
    evidenceUrls: plain.evidenceUrls ?? [],
    status: plain.status,
    submittedAt: new Date(plain.submittedAt).toISOString(),
    slaExpiresAt: new Date(plain.slaExpiresAt).toISOString(),
  };
}

function isPendingAppealDuplicate(error) {
  return error?.code === 11000
    && (error.keyPattern?.dossierId || error.message?.includes('uniq_pending_appeal_per_dossier'));
}

export function createApp({
  DossierModel = Dossier,
  AppealModel = Appeal,
  clock = () => new Date(),
  idFactory = randomUUID,
} = {}) {
  const app = express();
  app.use(express.json({ limit: '32kb' }));

  app.get('/api/health', (_request, response) => {
    response.status(200).json({ status: 'ok' });
  });

  app.get('/api/dossiers/:playerID', async (request, response) => {
    const rawPlayerID = request.params.playerID;
    if (!/^[a-z0-9-]{1,32}$/i.test(rawPlayerID)) {
      return sendError(response, 400, 'INVALID_PLAYER_ID', 'Player ID format is invalid.');
    }

    const playerID = rawPlayerID.toLowerCase();
    const dossier = await DossierModel.findOne({ playerID }).lean();
    if (!dossier) {
      return sendError(response, 404, 'DOSSIER_NOT_FOUND', 'No dossier exists for this player.');
    }

    const latestAppeal = await AppealModel.findOne({ dossierId: dossier._id })
      .sort({ submittedAt: -1 })
      .lean();
    return response.status(200).json({
      dossier: serializeDossier(dossier, latestAppeal),
      matrix: computeMatrix(dossier),
      latestAppeal: serializeAppeal(latestAppeal),
    });
  });

  app.post('/api/appeals', async (request, response) => {
    const validation = validateAppeal(request.body);
    if (!validation.isValid) {
      return sendError(response, 400, 'VALIDATION_ERROR', 'Please correct the highlighted fields.', validation.errors);
    }

    const payload = normalizeAppealPayload(request.body);
    const dossier = await DossierModel.findOne({ playerID: payload.playerID }).lean();
    if (!dossier) {
      return sendError(response, 404, 'DOSSIER_NOT_FOUND', 'No dossier exists for this player.');
    }

    const existingPending = await AppealModel.findOne({
      dossierId: dossier._id,
      status: { $in: pendingStatuses },
    }).lean();
    if (existingPending) {
      return sendError(response, 409, 'APPEAL_ALREADY_PENDING', 'An appeal is already pending for this dossier.');
    }

    const submittedAt = new Date(clock());
    const slaExpiresAt = new Date(submittedAt.getTime() + SLA_DURATION_MS);
    try {
      const appeal = await AppealModel.create({
        ...payload,
        appealID: idFactory(),
        dossierId: dossier._id,
        status: 'submitted',
        submittedAt,
        slaExpiresAt,
      });
      return response.status(201).json({ appeal: serializeAppeal(appeal) });
    } catch (error) {
      if (isPendingAppealDuplicate(error)) {
        return sendError(response, 409, 'APPEAL_ALREADY_PENDING', 'An appeal is already pending for this dossier.');
      }
      throw error;
    }
  });

  app.use((error, _request, response, next) => {
    if (response.headersSent) return next(error);
    if (error?.type === 'entity.parse.failed') {
      return sendError(response, 400, 'VALIDATION_ERROR', 'Request body must be valid JSON.');
    }
    return sendError(response, 500, 'INTERNAL_ERROR', 'An unexpected server error occurred.');
  });

  return app;
}
