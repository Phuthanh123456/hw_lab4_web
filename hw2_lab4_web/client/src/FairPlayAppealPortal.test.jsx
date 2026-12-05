import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import App from './App.jsx';
import { getDossier, postAppeal, TribunalApiError } from './dossierApi.js';

vi.mock('./dossierApi.js', () => ({
  getDossier: vi.fn(),
  postAppeal: vi.fn(),
  TribunalApiError: class TribunalApiError extends Error {
    constructor(details) { super(details.message); Object.assign(this, details); }
  },
}));

afterEach(cleanup);

const demos = {
  himass: {
    dossier: {
      _id: 'd1', playerID: 'himass', displayName: 'Himass', demo: true, slaExpiresAt: null,
      case: { sanctionSeverity: 4, evidenceStrength: 2, precedentAlignment: 2, status: 'demo' },
    },
    latestAppeal: null,
  },
  tanvuu: {
    dossier: {
      _id: 'd2', playerID: 'tanvuu', displayName: 'TanVuu', demo: true, slaExpiresAt: null,
      case: { sanctionSeverity: 2, evidenceStrength: 5, precedentAlignment: 5, status: 'demo' },
    },
    latestAppeal: null,
  },
};

beforeEach(() => {
  getDossier.mockImplementation(async (playerID) => {
    if (demos[playerID]) return demos[playerID];
    throw new TribunalApiError({ status: 404, code: 'DOSSIER_NOT_FOUND', message: 'No dossier exists for this player.' });
  });
  postAppeal.mockResolvedValue({ appeal: { appealID: 'appeal-001', playerID: 'himass', slaExpiresAt: null } });
});

function renderAt(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

describe('FairPlayAppealPortal API-backed routes and matrix', () => {
  it.each([
    ['/dossier/himass', 'Himass', '4.0'],
    ['/dossier/tanvuu', 'TanVuu', '1.3'],
  ])('loads the %s dossier directly with matching title and active navigation', async (path, name, score) => {
    const { container } = renderAt(path);
    await screen.findByRole('heading', { name });

    const navigation = within(screen.getByRole('navigation', { name: 'Player dossiers' }));
    expect(navigation.getByRole('link', { name: new RegExp(name) }).getAttribute('aria-current')).toBe('page');
    expect(container.querySelector('.matrix-result strong').textContent.replace(/\s+/g, ' ').trim()).toBe(`${score} / 5`);
    expect(screen.getByRole('table', { name: /demo inputs/i })).toBeTruthy();
    expect(getDossier).toHaveBeenCalledWith(path.endsWith('himass') ? 'himass' : 'tanvuu', expect.objectContaining({ signal: expect.any(AbortSignal) }));
  });

  it('shows an explicit 404 for an unsupported player ID', async () => {
    renderAt('/dossier/not-a-player');

    expect((await screen.findByRole('alert')).textContent).toContain('404 - Dossier not found');
    const navigation = within(screen.getByRole('navigation', { name: 'Player dossiers' }));
    expect(navigation.getByRole('link', { name: /tanvuu/i }).getAttribute('aria-current')).not.toBe('page');
  });

  it('shows an inactive SLA state for the demo dossier without an active deadline', async () => {
    renderAt('/dossier/himass');
    const slaPanel = await screen.findByRole('region', { name: 'Appeal response SLA' });

    expect(slaPanel.textContent).toContain('NOT STARTED');
    expect(slaPanel.textContent).toContain('No submitted appeal or active SLA deadline');
    expect(slaPanel.querySelector('[aria-live]')).toBeNull();
  });

  it('updates the dossier title, active link, and matrix when switching players', async () => {
    const { container } = renderAt('/dossier/himass');
    await screen.findByRole('heading', { name: 'Himass' });
    const navigation = within(screen.getByRole('navigation', { name: 'Player dossiers' }));
    fireEvent.click(navigation.getByRole('link', { name: /tanvuu/i }));

    await screen.findByRole('heading', { name: 'TanVuu' });
    expect(navigation.getByRole('link', { name: /tanvuu/i }).getAttribute('aria-current')).toBe('page');
    expect(container.querySelector('.matrix-result strong').textContent.replace(/\s+/g, ' ').trim()).toBe('1.3 / 5');
  });

  it('shows a connection error and retries dossier loading', async () => {
    getDossier
      .mockRejectedValueOnce(new TribunalApiError({ code: 'NETWORK_ERROR', message: 'Could not connect to the tribunal API. Check the connection and retry.' }))
      .mockResolvedValueOnce(demos.himass);
    renderAt('/dossier/himass');

    expect(await screen.findByRole('heading', { name: 'Could not load this dossier' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Retry loading dossier' }));
    expect(await screen.findByRole('heading', { name: 'Himass' })).toBeTruthy();
    expect(getDossier).toHaveBeenCalledTimes(2);
  });
});
