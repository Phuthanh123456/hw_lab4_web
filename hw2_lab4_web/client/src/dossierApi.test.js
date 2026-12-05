import { afterEach, describe, expect, it, vi } from 'vitest';
import { getDossier, postAppeal, TribunalApiError } from './dossierApi.js';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('dossierApi', () => {
  it('loads a dossier through the contract endpoint and forwards abort signals', async () => {
    const controller = new AbortController();
    const body = { dossier: { playerID: 'himass' }, latestAppeal: null };
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => body });
    vi.stubGlobal('fetch', fetchMock);

    await expect(getDossier('himass', { signal: controller.signal })).resolves.toEqual(body);
    expect(fetchMock).toHaveBeenCalledWith('/api/dossiers/himass', { signal: controller.signal });
  });

  it('posts appeal JSON and reports API validation errors', async () => {
    const payload = { playerID: 'tanvuu', appellantName: 'Alex Example' };
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 400,
      json: async () => ({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Please correct the highlighted fields.',
          fieldErrors: { contactEmail: 'Enter a valid email address.' },
        },
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    await expect(postAppeal(payload)).rejects.toMatchObject({
      name: 'TribunalApiError',
      status: 400,
      code: 'VALIDATION_ERROR',
      fieldErrors: { contactEmail: 'Enter a valid email address.' },
    });
    expect(fetchMock).toHaveBeenCalledWith('/api/appeals', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  });

  it('returns the persisted appeal receipt from a successful POST', async () => {
    const receipt = {
      appeal: {
        appealID: 'appeal-123',
        playerID: 'himass',
        submittedAt: '2026-12-05T12:00:00.000Z',
        slaExpiresAt: '2026-12-08T12:00:00.000Z',
      },
    };
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, status: 201, json: async () => receipt }));

    await expect(postAppeal({ playerID: 'himass' })).resolves.toEqual(receipt);
  });

  it('converts network failures to a user-safe retry message', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('connection refused')));
    await expect(getDossier('himass')).rejects.toBeInstanceOf(TribunalApiError);
    await expect(getDossier('himass')).rejects.toMatchObject({
      code: 'NETWORK_ERROR',
      message: 'Could not connect to the tribunal API. Check the connection and retry.',
    });
  });
});
