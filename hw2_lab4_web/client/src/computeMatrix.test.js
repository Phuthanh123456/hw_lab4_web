import { describe, expect, it } from 'vitest';
import { computeMatrix } from './computeMatrix.js';

describe('computeMatrix', () => {
  it('calculates a project-choice score from the three dossier ratings', () => {
    const dossierData = {
      case: {
        sanctionSeverity: 4,
        evidenceStrength: 2,
        precedentAlignment: 2,
      },
    };

    expect(computeMatrix(dossierData)).toEqual({
      score: 4,
      label: 'High disparity',
      metrics: [
        { key: 'sanctionSeverity', value: 4 },
        { key: 'evidenceStrength', value: 2 },
        { key: 'precedentAlignment', value: 2 },
      ],
    });
  });

  it('changes its score when dossier inputs change', () => {
    const lowDossier = {
      case: {
        sanctionSeverity: 2,
        evidenceStrength: 5,
        precedentAlignment: 5,
      },
    };
    const highDossier = {
      case: {
        sanctionSeverity: 5,
        evidenceStrength: 1,
        precedentAlignment: 1,
      },
    };

    expect(computeMatrix(highDossier).score).toBeGreaterThan(computeMatrix(lowDossier).score);
    expect(computeMatrix(lowDossier).label).toBe('Lower disparity');
    expect(computeMatrix(highDossier).label).toBe('High disparity');
  });

  it('returns an unavailable result when a required dossier rating is missing', () => {
    expect(computeMatrix({ case: { sanctionSeverity: 3, evidenceStrength: 4 } })).toEqual({
      unavailable: true,
      reason: 'A required dossier rating is unavailable.',
    });
  });
});
