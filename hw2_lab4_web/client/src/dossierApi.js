export class TribunalApiError extends Error {
  constructor({ status = 0, code = 'API_ERROR', message, fieldErrors = {} }) {
    super(message);
    this.name = 'TribunalApiError';
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

async function requestJson(path, options = {}) {
  let response;
  try {
    response = await fetch(path, options);
  } catch (error) {
    if (options.signal?.aborted) throw error;
    throw new TribunalApiError({
      code: 'NETWORK_ERROR',
      message: 'Could not connect to the tribunal API. Check the connection and retry.',
    });
  }

  let body;
  try {
    body = await response.json();
  } catch {
    throw new TribunalApiError({
      status: response.status,
      code: 'INVALID_RESPONSE',
      message: 'The tribunal API returned an unreadable response. Retry the request.',
    });
  }

  if (!response.ok) {
    const error = body?.error ?? {};
    throw new TribunalApiError({
      status: response.status,
      code: error.code ?? 'API_ERROR',
      message: error.message ?? 'The tribunal API could not complete the request.',
      fieldErrors: error.fieldErrors ?? {},
    });
  }

  return body;
}

export function getDossier(playerID, { signal } = {}) {
  return requestJson(`/api/dossiers/${encodeURIComponent(playerID)}`, { signal });
}

export function postAppeal(payload) {
  return requestJson('/api/appeals', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}
