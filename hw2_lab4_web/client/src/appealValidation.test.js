import { describe, expect, it } from 'vitest';
import { buildAppealPayload, validateAppeal } from './appealValidation.js';

const emptyValues = {
  playerID: 'himass',
  appellantName: '',
  contactEmail: '',
  grounds: '',
  requestedOutcome: '',
  evidenceUrls: [],
};

const validValues = {
  playerID: 'himass',
  appellantName: 'Alex Example',
  contactEmail: 'alex@example.com',
  grounds: 'This is a sufficiently detailed explanation of the appeal grounds.',
  requestedOutcome: 'Please review the submitted case materials.',
  evidenceUrls: ['https://example.com/evidence'],
};

describe('appeal validation and payload', () => {
  it('reports synchronous errors for an empty form', () => {
    const result = validateAppeal(emptyValues);

    expect(result.isValid).toBe(false);
    expect(result.errors.appellantName).toBeTruthy();
    expect(result.errors.contactEmail).toBeTruthy();
    expect(result.errors.grounds).toBeTruthy();
    expect(result.errors.requestedOutcome).toBeTruthy();
  });

  it('rejects malformed and too-short values, then accepts corrected values', () => {
    const invalidResult = validateAppeal({
      ...validValues,
      appellantName: 'A',
      contactEmail: 'not-an-email',
      grounds: 'Too short',
      requestedOutcome: 'No',
      evidenceUrls: ['javascript:alert(1)'],
    });
    expect(invalidResult.isValid).toBe(false);
    expect(Object.keys(invalidResult.errors)).toEqual(expect.arrayContaining([
      'appellantName', 'contactEmail', 'grounds', 'requestedOutcome', 'evidenceUrls',
    ]));

    expect(validateAppeal(validValues)).toEqual({ isValid: true, errors: {} });
  });

  it('builds a cleaned payload using the currently routed player ID', () => {
    const payload = buildAppealPayload('tanvuu', {
      ...validValues,
      playerID: 'himass',
      appellantName: ' Alex Example ',
      contactEmail: ' alex@example.com ',
      evidenceUrls: ['', ' https://example.com/one ', '  '],
    });

    expect(payload).toEqual({
      playerID: 'tanvuu',
      appellantName: 'Alex Example',
      contactEmail: 'alex@example.com',
      grounds: validValues.grounds,
      requestedOutcome: validValues.requestedOutcome,
      evidenceUrls: ['https://example.com/one'],
    });
  });

  it('accepts omitted optional evidence links as an empty list', () => {
    const { evidenceUrls, ...withoutEvidence } = validValues;
    expect(validateAppeal(withoutEvidence)).toEqual({ isValid: true, errors: {} });
    expect(buildAppealPayload('himass', withoutEvidence).evidenceUrls).toEqual([]);
  });
});
