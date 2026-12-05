const metricKeys = ['sanctionSeverity', 'evidenceStrength', 'precedentAlignment'];

export function computeMatrix(dossierData) {
  const caseData = dossierData?.case;
  const valid = metricKeys.every((key) => (
    Number.isInteger(caseData?.[key]) && caseData[key] >= 1 && caseData[key] <= 5
  ));
  if (!valid) return { unavailable: true, reason: 'A required dossier rating is unavailable.' };

  const { sanctionSeverity, evidenceStrength, precedentAlignment } = caseData;
  const score = (sanctionSeverity + (6 - evidenceStrength) + (6 - precedentAlignment)) / 3;
  return {
    score,
    label: score >= 4 ? 'High disparity' : score >= 3 ? 'Review' : 'Lower disparity',
    metrics: metricKeys.map((key) => ({ key, value: caseData[key] })),
  };
}
