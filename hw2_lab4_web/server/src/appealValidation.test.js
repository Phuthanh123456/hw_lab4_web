import test from 'node:test';
import assert from 'node:assert/strict';
import { validateAppeal } from './appealValidation.js';

const validPayload = {
  playerID: 'himass',
  appellantName: 'Alex Example',
  contactEmail: 'alex@example.com',
  grounds: 'This is a sufficiently detailed explanation of the appeal grounds.',
  requestedOutcome: 'Please review the submitted case materials.',
  evidenceUrls: ['https://example.com/evidence'],
};

test('server validation rejects empty fields and identifies each required field', () => {
  const result = validateAppeal({ playerID: 'himass' });
  assert.equal(result.isValid, false);
  for (const field of ['appellantName', 'contactEmail', 'grounds', 'requestedOutcome']) {
    assert.ok(result.errors[field]);
  }
});

test('server validation accepts the shared frontend contract', () => {
  assert.deepEqual(validateAppeal(validPayload), { isValid: true, errors: {} });
  const { evidenceUrls, ...withoutEvidence } = validPayload;
  assert.deepEqual(validateAppeal(withoutEvidence), { isValid: true, errors: {} });
});

test('server validation rejects unsupported players, malformed evidence, and unknown fields', () => {
  const result = validateAppeal({
    ...validPayload,
    playerID: 'other-player',
    evidenceUrls: ['javascript:alert(1)'],
    extra: true,
  });
  assert.equal(result.isValid, false);
  assert.ok(result.errors.playerID);
  assert.ok(result.errors.evidenceUrls);
  assert.ok(result.errors._form);
});
