import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from './app.js';

const basePayload = {
  playerID: 'himass',
  appellantName: 'Alex Example',
  contactEmail: 'alex@example.com',
  grounds: 'This is a sufficiently detailed explanation of the appeal grounds.',
  requestedOutcome: 'Please review the submitted case materials.',
  evidenceUrls: ['https://example.com/evidence'],
};

const dossier = {
  _id: 'dossier-1',
  playerID: 'himass',
  displayName: 'Himass',
  demo: true,
  case: { sanctionSeverity: 4, evidenceStrength: 2, precedentAlignment: 2, status: 'demo' },
};

function query(value) {
  return {
    sort() { return this; },
    async lean() { return value; },
  };
}

function makeModels({ foundDossier = dossier, pending = null, latest = null, create } = {}) {
  return {
    DossierModel: {
      findOne: ({ playerID }) => query(foundDossier?.playerID === playerID ? foundDossier : null),
    },
    AppealModel: {
      findOne: (filter) => query(filter.status ? pending : latest),
      create: create ?? (async (value) => ({ _id: 'mongo-appeal-id', ...value })),
    },
  };
}

test('GET /api/dossiers/:playerID returns dossier, matrix, and stored appeal deadline', async () => {
  const latestAppeal = {
    appealID: 'appeal-1',
    playerID: 'himass',
    submittedAt: new Date('2026-12-01T12:00:00.000Z'),
    slaExpiresAt: new Date('2026-12-04T12:00:00.000Z'),
    status: 'submitted',
  };
  const app = createApp(makeModels({ latest: latestAppeal }));
  const response = await request(app).get('/api/dossiers/HIMASS');

  assert.equal(response.status, 200);
  assert.equal(response.body.dossier.playerID, 'himass');
  assert.equal(response.body.dossier.slaExpiresAt, '2026-12-04T12:00:00.000Z');
  assert.equal(response.body.latestAppeal.appealID, 'appeal-1');
  assert.equal(response.body.latestAppeal.slaExpiresAt, '2026-12-04T12:00:00.000Z');
  assert.equal(response.body.matrix.score, 4);
});

test('GET validates malformed IDs and returns 404 for a missing dossier', async () => {
  const app = createApp(makeModels());
  const invalid = await request(app).get('/api/dossiers/bad%20id');
  const missing = await request(app).get('/api/dossiers/unknown-player');

  assert.equal(invalid.status, 400);
  assert.equal(invalid.body.error.code, 'INVALID_PLAYER_ID');
  assert.equal(missing.status, 404);
  assert.equal(missing.body.error.code, 'DOSSIER_NOT_FOUND');
});

test('POST rejects invalid form payloads before saving', async () => {
  let createCalls = 0;
  const models = makeModels({ create: async () => { createCalls += 1; } });
  const app = createApp(models);
  const response = await request(app).post('/api/appeals').send({ ...basePayload, contactEmail: 'bad' });

  assert.equal(response.status, 400);
  assert.equal(response.body.error.code, 'VALIDATION_ERROR');
  assert.ok(response.body.error.fieldErrors.contactEmail);
  assert.equal(createCalls, 0);
});

test('POST checks that the player dossier exists', async () => {
  const app = createApp(makeModels({ foundDossier: null }));
  const response = await request(app).post('/api/appeals').send(basePayload);

  assert.equal(response.status, 404);
  assert.equal(response.body.error.code, 'DOSSIER_NOT_FOUND');
});

test('POST stores appeal and an absolute 72-hour deadline, then returns 201 and appeal ID', async () => {
  let saved;
  const app = createApp({
    ...makeModels({ create: async (value) => { saved = value; return { _id: 'mongo-id', ...value }; } }),
    clock: () => new Date('2026-12-05T12:00:00.000Z'),
    idFactory: () => 'appeal-123',
  });
  const response = await request(app).post('/api/appeals').send({
    ...basePayload,
    appellantName: ' Alex Example ',
    evidenceUrls: ['', 'https://example.com/evidence '],
  });

  assert.equal(response.status, 201);
  assert.equal(response.body.appeal.appealID, 'appeal-123');
  assert.equal(response.body.appeal.playerID, 'himass');
  assert.equal(response.body.appeal.appellantName, 'Alex Example');
  assert.deepEqual(response.body.appeal.evidenceUrls, ['https://example.com/evidence']);
  assert.equal(response.body.appeal.submittedAt, '2026-12-05T12:00:00.000Z');
  assert.equal(response.body.appeal.slaExpiresAt, '2026-12-08T12:00:00.000Z');
  assert.equal(saved.dossierId, dossier._id);
  assert.equal(saved.slaExpiresAt.toISOString(), '2026-12-08T12:00:00.000Z');
});

test('POST rejects a second pending appeal with 409', async () => {
  const app = createApp(makeModels({ pending: { appealID: 'existing' } }));
  const response = await request(app).post('/api/appeals').send(basePayload);

  assert.equal(response.status, 409);
  assert.equal(response.body.error.code, 'APPEAL_ALREADY_PENDING');
});

test('unexpected database errors return a generic envelope without internal details', async () => {
  const models = makeModels();
  models.DossierModel.findOne = () => ({ lean: async () => { throw new Error('mongodb://private-secret'); } });
  const app = createApp(models);
  const response = await request(app).get('/api/dossiers/himass');

  assert.equal(response.status, 500);
  assert.equal(response.body.error.code, 'INTERNAL_ERROR');
  assert.equal(JSON.stringify(response.body).includes('private-secret'), false);
  assert.equal(JSON.stringify(response.body).includes('stack'), false);
});
