const allowedPlayerIDs = new Set(['himass', 'tanvuu']);
const allowedFields = new Set([
  'playerID',
  'appellantName',
  'contactEmail',
  'grounds',
  'requestedOutcome',
  'evidenceUrls',
]);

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

export function normalizeAppealPayload(payload) {
  return {
    playerID: trimmedString(payload?.playerID).toLowerCase(),
    appellantName: trimmedString(payload?.appellantName),
    contactEmail: trimmedString(payload?.contactEmail),
    grounds: trimmedString(payload?.grounds),
    requestedOutcome: trimmedString(payload?.requestedOutcome),
    evidenceUrls: payload?.evidenceUrls === undefined
      ? []
      : Array.isArray(payload.evidenceUrls)
      ? payload.evidenceUrls.map(trimmedString).filter(Boolean)
      : payload.evidenceUrls,
  };
}

export function validateAppeal(payload) {
  const errors = {};
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return {
      isValid: false,
      errors: { _form: 'Submit an appeal as a JSON object.' },
    };
  }

  const unknownFields = Object.keys(payload).filter((key) => !allowedFields.has(key));
  if (unknownFields.length > 0) {
    errors._form = `Remove unsupported field(s): ${unknownFields.join(', ')}.`;
  }

  const values = normalizeAppealPayload(payload);
  if (!allowedPlayerIDs.has(values.playerID)) {
    errors.playerID = 'Choose a supported player dossier.';
  }
  if (values.appellantName.length < 2 || values.appellantName.length > 80) {
    errors.appellantName = 'Enter a name between 2 and 80 characters.';
  }
  if (values.contactEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.contactEmail)) {
    errors.contactEmail = 'Enter a valid email address (up to 254 characters).';
  }
  if (values.grounds.length < 50 || values.grounds.length > 2000) {
    errors.grounds = 'Enter between 50 and 2000 characters.';
  }
  if (values.requestedOutcome.length < 20 || values.requestedOutcome.length > 500) {
    errors.requestedOutcome = 'Enter between 20 and 500 characters.';
  }

  if (!Array.isArray(values.evidenceUrls)) {
    errors.evidenceUrls = 'Evidence links must be provided as a list.';
  } else if (values.evidenceUrls.length > 5) {
    errors.evidenceUrls = 'Provide no more than 5 evidence links.';
  } else if (values.evidenceUrls.some((url) => !isValidEvidenceUrl(url))) {
    errors.evidenceUrls = 'Use absolute HTTP or HTTPS URLs up to 2048 characters each.';
  }

  return { isValid: Object.keys(errors).length === 0, errors };
}

export { allowedPlayerIDs };
