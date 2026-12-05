const allowedPlayerIDs = new Set(['himass', 'tanvuu']);

function trimmedString(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function isValidEvidenceUrl(value) {
  if (typeof value !== 'string' || value.length > 2048) return false;
  try {
    const parsed = new URL(value);
    return ['http:', 'https:'].includes(parsed.protocol) && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

export function validateAppeal(values) {
  const errors = {};
  const playerID = trimmedString(values?.playerID).toLowerCase();
  const appellantName = trimmedString(values?.appellantName);
  const contactEmail = trimmedString(values?.contactEmail);
  const grounds = trimmedString(values?.grounds);
  const requestedOutcome = trimmedString(values?.requestedOutcome);
  const evidenceUrls = values?.evidenceUrls === undefined ? [] : values.evidenceUrls;

  if (!allowedPlayerIDs.has(playerID)) {
    errors.playerID = 'Choose a supported player dossier.';
  }
  if (appellantName.length < 2 || appellantName.length > 80) {
    errors.appellantName = 'Enter a name between 2 and 80 characters.';
  }
  if (contactEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) {
    errors.contactEmail = 'Enter a valid email address (up to 254 characters).';
  }
  if (grounds.length < 50 || grounds.length > 2000) {
    errors.grounds = 'Enter between 50 and 2000 characters.';
  }
  if (requestedOutcome.length < 20 || requestedOutcome.length > 500) {
    errors.requestedOutcome = 'Enter between 20 and 500 characters.';
  }
  if (!Array.isArray(evidenceUrls)) {
    errors.evidenceUrls = 'Evidence links must be provided as a list.';
  } else {
    const nonEmptyUrls = evidenceUrls.map(trimmedString).filter(Boolean);
    if (nonEmptyUrls.length > 5) {
      errors.evidenceUrls = 'Provide no more than 5 evidence links.';
    } else if (nonEmptyUrls.some((url) => !isValidEvidenceUrl(url))) {
      errors.evidenceUrls = 'Use absolute HTTP or HTTPS URLs up to 2048 characters each.';
    }
  }

  return { isValid: Object.keys(errors).length === 0, errors };
}

export function buildAppealPayload(playerID, values) {
  return {
    playerID: trimmedString(playerID).toLowerCase(),
    appellantName: trimmedString(values?.appellantName),
    contactEmail: trimmedString(values?.contactEmail),
    grounds: trimmedString(values?.grounds),
    requestedOutcome: trimmedString(values?.requestedOutcome),
    evidenceUrls: Array.isArray(values?.evidenceUrls)
      ? values.evidenceUrls.map(trimmedString).filter(Boolean)
      : [],
  };
}
