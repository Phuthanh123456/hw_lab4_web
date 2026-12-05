const metricKeys = ['sanctionSeverity', 'evidenceStrength', 'precedentAlignment'];

export function computeMatrix(dossierData) {
  const caseData = dossierData?.case;
  const hasValidRatings = metricKeys.every((key) => (
    Number.isInteger(caseData?.[key])
    && caseData[key] >= 1
    && caseData[key] <= 5
  ));

  if (!hasValidRatings) {
    return {
      unavailable: true,
      reason: 'A required dossier rating is unavailable.',
    };
  }

  const { sanctionSeverity, evidenceStrength, precedentAlignment } = caseData;
  const score = (sanctionSeverity + (6 - evidenceStrength) + (6 - precedentAlignment)) / 3;

  let label = 'Lower disparity';
  if (score >= 4) label = 'High disparity';
  else if (score >= 3) label = 'Review';

  return {
    score,
    label,
    metrics: [
      { key: 'sanctionSeverity', value: sanctionSeverity },
      { key: 'evidenceStrength', value: evidenceStrength },
      { key: 'precedentAlignment', value: precedentAlignment },
    ],
  };
}
