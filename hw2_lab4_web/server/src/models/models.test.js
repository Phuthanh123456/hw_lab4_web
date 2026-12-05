import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { Appeal } from './Appeal.js';
import { Dossier } from './Dossier.js';

test('demo dossier model accepts the three required 1-5 matrix ratings', () => {
  const dossier = new Dossier({
    playerID: 'himass',
    displayName: 'Himass',
    demo: true,
    case: { sanctionSeverity: 4, evidenceStrength: 2, precedentAlignment: 2, status: 'demo' },
  });
  assert.equal(dossier.validateSync(), undefined);
  assert.equal(dossier.case.allegation, null);
});

test('dossier model rejects a matrix rating outside its contracted range', () => {
  const dossier = new Dossier({
    playerID: 'tanvuu',
    displayName: 'TanVuu',
    demo: true,
    case: { sanctionSeverity: 6, evidenceStrength: 2, precedentAlignment: 2 },
  });
  const validationError = dossier.validateSync();
  assert.ok(validationError);
  assert.ok(validationError.errors['case.sanctionSeverity']);
});

test('appeal model stores player reference and immutable absolute SLA dates', () => {
  const submittedAt = new Date('2026-12-05T12:00:00.000Z');
  const appeal = new Appeal({
    appealID: 'appeal-1',
    dossierId: new mongoose.Types.ObjectId(),
    playerID: 'himass',
    appellantName: 'Alex Example',
    contactEmail: 'alex@example.com',
    grounds: 'This is a sufficiently detailed explanation of the appeal grounds.',
    requestedOutcome: 'Please review the submitted case materials.',
    evidenceUrls: [],
    status: 'submitted',
    submittedAt,
    slaExpiresAt: new Date(submittedAt.getTime() + 72 * 60 * 60 * 1000),
  });
  assert.equal(appeal.validateSync(), undefined);
  assert.equal(appeal.slaExpiresAt.toISOString(), '2026-12-08T12:00:00.000Z');
});

test('appeal schema defines a unique partial index for pending dossier appeals', () => {
  const pendingIndex = Appeal.schema.indexes().find(([keys, options]) => (
    keys.dossierId === 1 && options.name === 'uniq_pending_appeal_per_dossier'
  ));
  assert.ok(pendingIndex);
  assert.deepEqual(pendingIndex[1].partialFilterExpression, {
    status: { $in: ['submitted', 'under_review'] },
  });
});
